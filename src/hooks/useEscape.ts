"use client";

import { useEffect } from "react";

/** Escape closes a dialog, while it is open. */
export function useEscape(onClose: () => void, open = true) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, open]);
}
