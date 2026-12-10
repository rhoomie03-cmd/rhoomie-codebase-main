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
// the Verified profile badge means a confirmed phone number. The selfie is an extra
// check our team compares with the profile photos; it goes to private storage and
// is never shown on the profile.
type Stage = "intro" | "camera" | "sending" | "done";

const STEPS: { icon: IconName; title: string; body: string }[] = [
  { icon: "camera", title: "1. Allow camera", body: "Only while you verify" },
  { icon: "thumb", title: "2. Copy the pose", body: "Thumbs up by your face" },
  { icon: "shield", title: "3. We check it", body: "Against your profile photos" },
];

export default function VerifySelfiePage() {
  const { session, profile } = useMember();
  const router = useRouter();
  const [stage, setStage] = useState<Stage>(profile.selfie_status === "pending" || profile.selfie_status === "verified" ? "done" : "intro");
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
    const { error: upErr } = await sb.storage
      .from("selfie-checks")
      .upload(`${session.user.id}/${crypto.randomUUID()}.jpg`, blob, { contentType: "image/jpeg" });
    const { error } = upErr ? { error: upErr.message } : await safeCall(() => sb.rpc("submit_selfie"));
    if (error) {
      setStage("intro");
      return setError(friendly(error));
    }
    track("selfie_submitted");
    setStage("done");
  }

  if (stage === "camera" || stage === "sending") {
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
          {stage === "sending" ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/60 text-on-dark">
              <Spinner className="size-8" />
              <p className="text-label-m font-semibold">Sending your selfie…</p>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={capture}
          disabled={stage === "sending"}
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
        {stage === "done" ? (
          <>
            <span className="flex size-16 items-center justify-center rounded-full bg-gradient-teal-hero text-marigold">
              <Icon name="check" size={30} />
            </span>
            <h1 className="text-h2 font-bold text-ink">Selfie received</h1>
            <p className="text-body-m text-muted">
              Thanks! Our team checks it against your profile photos and then deletes it. Your phone number is already confirmed,
              so your Verified profile badge is live.
            </p>
            <ButtonLink href="/profile/live" full>
              Continue <Icon name="arrow" size={18} />
            </ButtonLink>
          </>
        ) : (
          <>
            <span className="flex size-16 items-center justify-center rounded-full bg-gradient-teal-hero text-marigold">
              <Icon name="shield" size={28} />
            </span>
            <h1 className="text-h2 font-bold text-ink md:text-display-m">Add a selfie check</h1>
            <p className="text-body-m text-muted">
              Optional. Take a quick selfie copying a pose. We compare it with your profile photos, then delete it. Profiles with a
              selfie check get more replies. No government ID needed.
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
