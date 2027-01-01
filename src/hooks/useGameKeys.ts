"use client";

import { useEffect } from "react";
import type { Direction } from "@/types/trade";

interface GameKeys {
  /** ← or S for short, → or L for long */
  onPick?: (direction: Direction) => void;
  /** Space or Enter */
  onNext?: () => void;
  /** R */
  onRetry?: () => void;
}

/** Keyboard control shared by all modes. Leave a handler out while it does not apply. */
export function useGameKeys({ onPick, onNext, onRetry }: GameKeys) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+L, Cmd+R and the like belong to the browser
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("input, textarea")) return;
      if (document.querySelector("[aria-modal=true]")) return;

      let action: (() => void) | undefined;
      switch (e.key) {
        case "ArrowLeft":
        case "s":
        case "S":
          action = onPick && (() => onPick("short"));
          break;
        case "ArrowRight":
        case "l":
        case "L":
          action = onPick && (() => onPick("long"));
          break;
        case " ":
        case "Enter":
          // Someone tabbing through the page is pressing the button in focus
          if (!target?.matches(":is(button, a):focus-visible")) action = onNext;
          break;
        case "r":
        case "R":
          action = onRetry;
          break;
      }
      if (!action) return;
      e.preventDefault();
      action();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onPick, onNext, onRetry]);
}
