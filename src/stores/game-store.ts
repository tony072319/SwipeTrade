"use client";

import { useState } from "react";
import { createStore, useStore } from "zustand";
import type { ChartData } from "@/types/chart";
import type { Direction, TradeResult } from "@/types/trade";
import type { GamePhase } from "@/types/game";

export interface Game {
  phase: GamePhase;
  chart: ChartData | null;
  direction: Direction | null;
  result: TradeResult | null;

  setChart: (chart: ChartData) => void;
  setLoading: () => void;
  submitSwipe: (direction: Direction) => void;
  setRevealing: () => void;
  setResult: (result: TradeResult) => void;
  reset: () => void;
}

const EMPTY = { phase: "loading", chart: null, direction: null, result: null } as const;

const createGame = () =>
  createStore<Game>()((set) => ({
    ...EMPTY,
    setChart: (chart) => set({ chart, phase: "viewing" }),
    setLoading: () => set(EMPTY),
    submitSwipe: (direction) => set({ direction, phase: "swiped" }),
    setRevealing: () => set({ phase: "revealing" }),
    setResult: (result) => set({ result, phase: "result" }),
    reset: () => set(EMPTY),
  }));

/**
 * The game on one page. Each mode has its own, so that nothing left over from
 * another (an open chart, a result, a running timer) can act on this one.
 */
export function useGame(): Game {
  const [store] = useState(createGame);
  return useStore(store);
}
