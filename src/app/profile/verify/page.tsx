"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMember } from "@/components/app/MemberShell";
import { Button, ButtonLink, Spinner } from "@/components/Button";
import { Icon, type IconName } from "@/components/Icon";
import { getSupabase } from "@/lib/supabase/client";
import { friendly, safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";

// Figma "Verify profile", "Camera permission", "Selfie", "Selfie · Checking", "Selfie · Verified".
// Optional, after photos, and always skippable. There is no government ID anywhere:
// the Verified profile badge means a confirmed phone number. The selfie is compared
// automatically with the profile photos (verify-selfie Edge Function, Amazon
// Rekognition); a match adds the "Photo verified" badge. The selfie is deleted after
// the check and never shown on the profile.
type Stage = "intro" | "camera" | "sending" | "checking" | "verified" | "pending" | "rejected";
type Reason = "no_face" | "many_faces" | "no_match" | "no_photos";

const REJECT_TEXT: Record<Reason, string> = {
  no_face: "We couldn't see your face clearly. Find good light, take off sunglasses and keep your face inside the oval.",
  many_faces: "We saw more than one face. Make sure only you are in the frame.",
  no_match: "Your selfie didn't match your profile photos. Try again in better light, or add a clearer photo of your face.",
  no_photos: "Add at least one profile photo that shows your face, then try again.",
};

const STEPS: { icon: IconName; title: string; body: string }[] = [
  { icon: "camera", title: "1. Allow camera", body: "Only while you verify" },
  { icon: "thumb", title: "2. Copy the pose", body: "Thumbs up by your face" },
  { icon: "shield", title: "3. Instant check", body: "Matched to your profile photos" },
];

export default function VerifySelfiePage() {
  const { session, profile } = useMember();
  const router = useRouter();
  const [stage, setStage] = useState<Stage>(
    profile.selfie_status === "verified" ? "verified" : profile.selfie_status === "pending" ? "pending" : "intro",
  );
  const [reason, setReason] = useState<Reason>("no_match");
  const [error, setError] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => () => stream.current?.getTracks().forEach((t) => t.stop()), []);

  async function openCamera() {
    setError(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 720, height: 960 }, audio: false });
      stream.current = s;
      setStage("camera");
      requestAnimationFrame(() => {
        if (video.current) {
          video.current.srcObject = s;
          video.current.play().catch(() => {});
        }
      });
    } catch {
      setError("We couldn't open your camera. Allow camera access in your browser settings, or skip for now.");
    }
  }

  function stopCamera() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }

  async function capture() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight));
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    canvas.getContext("2d")!.drawImage(v, 0, 0, canvas.width, canvas.height);
    stopCamera();
    setStage("sending");
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.8));
    if (!blob) {
      setStage("intro");
      return setError("Couldn't take the photo. Try again.");
    }
    const sb = getSupabase();
    const path = `${session.user.id}/${crypto.randomUUID()}.jpg`;
    const { error: upErr } = await sb.storage.from("selfie-checks").upload(path, blob, { contentType: "image/jpeg" });
    const { error } = upErr ? { error: upErr.message } : await safeCall(() => sb.rpc("submit_selfie"));
    if (error) {
      setStage("intro");
      return setError(friendly(error));
    }
    track("selfie_submitted");
    setStage("checking");
    const { data, error: fnErr } = await sb.functions.invoke<{ status: Stage; reason?: Reason; error?: string }>(
      "verify-selfie",
      { body: { path } },
    );
    if (fnErr || !data) {
      // Check not available right now: the selfie waits for the team.
      const status = (fnErr as { context?: Response } | null)?.context?.status;
      if (status === 429) {
        setStage("intro");
        return setError("Too many tries today. Try again tomorrow, or skip for now.");
      }
      return setStage("pending");
    }
    track("selfie_checked", { status: data.status });
    if (data.status === "rejected") setReason(data.reason ?? "no_match");
    setStage(data.status === "verified" || data.status === "rejected" ? data.status : "pending");
  }

  if (stage === "camera" || stage === "sending" || stage === "checking") {
    return (
      <main className="flex flex-1 flex-col items-center gap-5 bg-ink px-5 py-6">
        <div className="flex w-full max-w-[560px] items-center justify-between">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setStage("intro");
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-bg px-4 py-2 text-label-s font-semibold text-teal"
          >
            <Icon name="back" size={16} /> Back
          </button>
          <p className="text-label-m font-semibold text-on-dark">Copy this pose</p>
          <span className="w-16" />
        </div>
        <div className="relative aspect-[4/5] w-full max-w-[340px] overflow-hidden rounded-card bg-teal-deep">
          <video ref={video} playsInline muted className="absolute inset-0 size-full -scale-x-100 object-cover" />
          <span className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-field bg-bg px-3 py-2 text-label-s font-semibold text-ink">
            <Icon name="thumb" size={16} className="text-teal" /> Thumbs up next to your face
          </span>
          <span className="pointer-events-none absolute left-1/2 top-[18%] h-[58%] w-[62%] -translate-x-1/2 rounded-[50%] border-2 border-dashed border-bg" />
          {stage !== "camera" ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/60 text-on-dark">
              <Spinner className="size-8" />
              <p className="text-label-m font-semibold">
                {stage === "sending" ? "Sending your selfie…" : "Checking against your photos…"}
              </p>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={capture}
          disabled={stage !== "camera"}
          aria-label="Take selfie"
          className="flex size-16 items-center justify-center rounded-full border-4 border-bg disabled:opacity-50"
        >
          <span className="size-12 rounded-full bg-bg" />
        </button>
        <p className="text-body-s text-on-dark-muted">Good light, no sunglasses, face inside the oval.</p>
      </main>
    );
  }

  return (
    <main className="flex flex-1 items-start justify-center bg-gradient-mist px-5 py-10 md:py-16">
      <div className="flex w-full max-w-[560px] flex-col items-center gap-5 rounded-card bg-bg p-7 text-center shadow-e2 md:p-10">
        {stage === "verified" ? (
          <>
            <span className="flex size-16 items-center justify-center rounded-full bg-gradient-teal-hero text-marigold">
              <Icon name="check" size={30} />
            </span>
            <h1 className="text-h2 font-bold text-ink">Photo verified</h1>
            <p className="text-body-m text-muted">
              Your selfie matches your profile photos, so your profile now shows a Photo verified badge. We&apos;ve deleted the
              selfie. If you add a new photo later, you&apos;ll need to verify again.
            </p>
            <ButtonLink href="/profile/live" full>
              Continue <Icon name="arrow" size={18} />
            </ButtonLink>
          </>
        ) : stage === "pending" ? (
          <>
            <span className="flex size-16 items-center justify-center rounded-full bg-gradient-teal-hero text-marigold">
              <Icon name="check" size={30} />
            </span>
            <h1 className="text-h2 font-bold text-ink">Selfie received</h1>
            <p className="text-body-m text-muted">
              Thanks! We&apos;ll finish checking it against your profile photos shortly and then delete it. Your phone number is
              already confirmed, so your Verified profile badge is live.
            </p>
            <ButtonLink href="/profile/live" full>
              Continue <Icon name="arrow" size={18} />
            </ButtonLink>
            <button type="button" onClick={openCamera} className="text-label-m font-semibold text-teal hover:underline">
              Take another selfie
            </button>
            {error ? <p className="text-body-s text-error">{error}</p> : null}
          </>
        ) : stage === "rejected" ? (
          <>
            <span className="flex size-16 items-center justify-center rounded-full bg-mist text-teal">
              <Icon name="camera" size={28} />
            </span>
            <h1 className="text-h2 font-bold text-ink">Let&apos;s try that again</h1>
            <p className="text-body-m text-muted">{REJECT_TEXT[reason]}</p>
            {error ? <p className="text-body-s text-error">{error}</p> : null}
            <Button full onClick={openCamera}>
              Try again <Icon name="camera" size={18} />
            </Button>
            {reason === "no_photos" || reason === "no_match" ? (
              <Link href="/profile/4" className="text-label-m font-semibold text-teal hover:underline">
                Change my photos
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => router.push("/profile/live")}
              className="text-label-m font-semibold text-muted hover:text-teal"
            >
              Skip for now
            </button>
          </>
        ) : (
          <>
            <span className="flex size-16 items-center justify-center rounded-full bg-gradient-teal-hero text-marigold">
              <Icon name="shield" size={28} />
            </span>
            <h1 className="text-h2 font-bold text-ink md:text-display-m">Add a selfie check</h1>
            <p className="text-body-m text-muted">
              Optional. Take a quick selfie and we match it with your profile photos in a few seconds, then delete it. A match
              adds a Photo verified badge, and verified profiles get more replies. No government ID needed.
            </p>
            <div className="grid w-full gap-3 sm:grid-cols-3">
              {STEPS.map((s) => (
                <div key={s.title} className="flex items-start gap-2 rounded-field bg-mist p-3 text-left">
                  <Icon name={s.icon} size={18} className="mt-0.5 shrink-0 text-teal" />
                  <div>
                    <p className="text-label-s font-semibold text-ink">{s.title}</p>
                    <p className="text-label-s text-muted">{s.body}</p>
                  </div>
                </div>
              ))}
            </div>
            {error ? <p className="text-body-s text-error">{error}</p> : null}
            <Button full onClick={openCamera}>
              Verify now <Icon name="camera" size={18} />
            </Button>
            <button
              type="button"
              onClick={() => router.push("/profile/live")}
              className="text-label-m font-semibold text-teal hover:underline"
            >
              Skip for now
            </button>
            <p className="flex items-center gap-1.5 text-body-s text-muted">
              <Icon name="lock" size={14} /> Your selfie is never shown on your profile.
            </p>
            <Link href="/profile/4" className="text-label-s font-semibold text-muted hover:text-teal">
              ← Back to photos
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
