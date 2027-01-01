"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useEscape } from "@/hooks/useEscape";

interface BottomSheetProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  /** For a panel that stays open after a choice */
  doneButton?: boolean;
  children: ReactNode;
}

/** A panel that slides up over the page, covering the navigation bar. */
export default function BottomSheet({ title, subtitle, onClose, doneButton, children }: BottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => sheetRef.current?.focus({ preventScroll: true }), []);

  useEscape(onClose);

  return (
    <>
      <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="fixed inset-x-0 bottom-0 z-[60] mx-auto flex max-h-[90dvh] max-w-md flex-col rounded-t-2xl border-t border-glass-border bg-surface-secondary animate-slide-up pb-[env(safe-area-inset-bottom)] outline-none"
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border" />
        <div className="shrink-0 px-4 pt-4 pb-2">
          <h2 className="text-lg font-bold">{title}</h2>
          {subtitle && <p className="text-xs text-text-muted">{subtitle}</p>}
        </div>
        {/* Always leaves some of the page to tap on, and scrolls when it has to */}
        <div className="flex min-h-0 flex-col overflow-y-auto">{children}</div>
        {doneButton && (
          <div className="shrink-0 px-4 pt-3 pb-6">
            <button
              onClick={onClose}
              className="w-full rounded-xl bg-accent py-3 text-sm font-bold text-white transition-all hover:bg-accent/90 active:scale-[0.98]"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </>
  );
}
