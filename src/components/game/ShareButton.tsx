"use client";

import { useEffect, useState, type ReactNode } from "react";
import { shareText } from "@/lib/share";

interface ShareButtonProps {
  /** Built on click, when window is available */
  getText: () => string;
  className?: string;
  children: ReactNode;
}

const MESSAGES = { copied: "Copied!", failed: "Couldn't copy" } as const;

export default function ShareButton({ getText, className, children }: ShareButtonProps) {
  const [status, setStatus] = useState<keyof typeof MESSAGES | null>(null);

  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(null), 2000);
    return () => clearTimeout(t);
  }, [status]);

  return (
    <button
      onClick={async () => {
        const outcome = await shareText(getText());
        if (outcome !== "shared") setStatus(outcome);
      }}
      className={className}
    >
      <span aria-live="polite">{status ? MESSAGES[status] : children}</span>
    </button>
  );
}
