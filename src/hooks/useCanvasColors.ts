"use client";

import { useSettingsStore } from "@/stores/settings-store";

// The colors of globals.css, which a canvas cannot take from a class
export const CANVAS_COLORS = {
  dark: { profit: "#00dc82", loss: "#ff4757", muted: "#7b8aa1" },
  light: { profit: "#047857", loss: "#dc2626", muted: "#64748b" },
};

/** Colors for drawing on a canvas. They change with the theme, so a drawing has to depend on them. */
export function useCanvasColors() {
  return CANVAS_COLORS[useSettingsStore((s) => s.theme)];
}
