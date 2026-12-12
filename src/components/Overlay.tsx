"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

// Renders a full-screen pop-up straight into <body>, so a parent card's hover
// transform or overflow can't trap or clip it. Locks page scroll and closes on Escape.
export function Overlay({
  onClose,
  children,
}: {
  onClose?: () => void;
  children: ReactNode;
}) {
  // false during server render, true in the browser, without a set-state-in-effect.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  useEffect(() => {
    const { body } = document;
    const prev = body.style.overflow;
    body.style.overflow = "hidden";
    return () => {
      body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return mounted ? createPortal(children, document.body) : null;
}
