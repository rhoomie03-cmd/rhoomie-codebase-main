"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

// Figma "Alert" (Success / Error / Info), also used for toasts
// such as "Saved", "Reported", "Reset", "Code sent".
type Tone = "success" | "error" | "info";

const tones: Record<Tone, { box: string; icon: IconName }> = {
  success: { box: "bg-success-bg text-success", icon: "check" },
  error: { box: "bg-error-bg text-error", icon: "warn" },
  info: { box: "bg-mist text-teal-deep", icon: "info" },
};

export function Alert({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  const t = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-center gap-3 rounded-field px-4 py-3 text-body-s font-semibold ${t.box}`}
    >
      <Icon name={t.icon} size={20} className="shrink-0" />
      <span>{children}</span>
    </div>
  );
}

type Toast = { id: number; tone: Tone; text: string };
const ToastCtx = createContext<(text: string, tone?: Tone) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const show = useCallback((text: string, tone: Tone = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, tone, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto w-full max-w-[460px] shadow-e2 rounded-field">
            <Alert tone={t.tone}>{t.text}</Alert>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
