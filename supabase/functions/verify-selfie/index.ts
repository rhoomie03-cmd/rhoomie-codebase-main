// Automatic selfie check → "Photo verified" badge.
//
// The app uploads a selfie to the private `selfie-checks` bucket, then calls this
// function. We compare the selfie with the member's profile photos using Amazon
// Rekognition CompareFaces (≈ $0.001 per comparison), save the result on their
// profile with the service role, and delete the selfie straight away.
//
// Deploy:   supabase functions deploy verify-selfie
// Secrets:  supabase secrets set AWS_ACCESS_KEY_ID="..." AWS_SECRET_ACCESS_KEY="..." \
//             AWS_REGION="ap-south-1"
// The AWS user only needs the `rekognition:CompareFaces` and `rekognition:DetectFaces` permissions.
// Until the AWS secrets are set, selfies stay "pending" for the team to review by hand.
import { createClient } from "npm:@supabase/supabase-js@2";
import { CompareFacesCommand, DetectFacesCommand, RekognitionClient } from "npm:@aws-sdk/client-rekognition@3";

const MATCH_THRESHOLD = 90; // % similarity Rekognition must report for a match
const MAX_PHOTOS = 3; // profile photos compared, first one first
const MAX_TRIES_PER_DAY = 5; // cost guard

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

type Result =
  | { status: "verified" }
  | { status: "rejected"; reason: "no_face" | "many_faces" | "no_match" | "no_photos" }
  | { status: "pending" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: auth } = await asUser.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return json({ error: "Log in first" }, 401);

  const { path } = (await req.json().catch(() => ({}))) as { path?: string };
  if (!path || !path.startsWith(`${uid}/`) || path.includes("..")) return json({ error: "Bad selfie path" }, 400);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: me, error: meErr } = await admin
    .from("profiles")
    .select("photo_paths,selfie_status,selfie_attempts,selfie_window_start")
    .eq("id", uid)
    .single();
  if (meErr || !me) return json({ error: "Profile not found" }, 404);
  if (me.selfie_status === "verified") {
    await admin.storage.from("selfie-checks").remove([path]);
    return json({ status: "verified" } satisfies Result);
  }

  const awsKey = Deno.env.get("AWS_ACCESS_KEY_ID");
  const awsSecret = Deno.env.get("AWS_SECRET_ACCESS_KEY");
  // Not set up yet: keep the selfie for manual review.
  if (!awsKey || !awsSecret) return json({ status: "pending" } satisfies Result);

  // At most MAX_TRIES_PER_DAY checks in any 24-hour window.
  const windowStart = me.selfie_window_start ? new Date(me.selfie_window_start).getTime() : 0;
  const freshWindow = Date.now() - windowStart > 24 * 60 * 60 * 1000;
  const tries = freshWindow ? 0 : me.selfie_attempts ?? 0;
  if (tries >= MAX_TRIES_PER_DAY) {
    await admin.storage.from("selfie-checks").remove([path]);
    return json({ error: "Too many tries today. Try again tomorrow." }, 429);
  }
  await admin
    .from("profiles")
    .update({
      selfie_attempts: tries + 1,
      selfie_window_start: freshWindow ? new Date().toISOString() : me.selfie_window_start,
    })
    .eq("id", uid);

  const bytes = async (bucket: string, p: string) => {
    const { data } = await admin.storage.from(bucket).download(p);
    return data ? new Uint8Array(await data.arrayBuffer()) : null;
  };

  let result: Result = { status: "rejected", reason: "no_match" };
  let best = 0;
  try {
    const selfie = await bytes("selfie-checks", path);
    if (!selfie) return json({ error: "Selfie not found. Try again." }, 404);
    const photos = ((me.photo_paths ?? []) as string[]).slice(0, MAX_PHOTOS);
    if (photos.length === 0) result = { status: "rejected", reason: "no_photos" };

    const rek = new RekognitionClient({
      region: Deno.env.get("AWS_REGION") ?? "ap-south-1",
      credentials: { accessKeyId: awsKey, secretAccessKey: awsSecret },
    });
    // The selfie must show exactly one clear face.
    const faces = (await rek.send(new DetectFacesCommand({ Image: { Bytes: selfie } }))).FaceDetails ?? [];
    const clear = faces.filter((f) => (f.Confidence ?? 0) >= 90);
    if (clear.length === 0) result = { status: "rejected", reason: "no_face" };
    else if (clear.length > 1) result = { status: "rejected", reason: "many_faces" };

    for (const p of result.status === "rejected" && result.reason !== "no_match" ? [] : photos) {
      const target = await bytes("profile-photos", p);
      if (!target) continue;
      try {
        const out = await rek.send(
          new CompareFacesCommand({
            SourceImage: { Bytes: selfie },
            TargetImage: { Bytes: target },
            SimilarityThreshold: 80,
            QualityFilter: "AUTO",
          }),
        );
        const sim = Math.max(0, ...(out.FaceMatches ?? []).map((m) => m.Similarity ?? 0));
        best = Math.max(best, sim);
        if (sim >= MATCH_THRESHOLD) {
          result = { status: "verified" };
          break;
        }
      } catch (e) {
        // No face found in this profile photo: try the next one.
        if ((e as { name?: string }).name === "InvalidParameterException") continue;
        throw e;
      }
    }
  } catch (e) {
    console.error("verify-selfie failed", (e as Error).message);
    // Leave it with the team rather than wrongly rejecting someone.
    return json({ status: "pending" } satisfies Result);
  }

  await admin
    .from("profiles")
    .update({
      selfie_status: result.status,
      selfie_similarity: best || null,
      photo_verified_at: result.status === "verified" ? new Date().toISOString() : null,
    })
    .eq("id", uid);
  // The selfie is only needed for the check.
  await admin.storage.from("selfie-checks").remove([path]);
  return json(result);
});
