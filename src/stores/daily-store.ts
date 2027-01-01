"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getDailyDate } from "@/lib/game/daily";
import { DAILY_CHALLENGE_COUNT } from "@/lib/game/constants";

interface DailyResult {
  date: string;
  totalPnl: number;
  tradesWon: number;
  totalTrades: number;
  completed: boolean;
  trades: {
    asset: string;
    direction: "long" | "short";
    pnl: number;
    isWin: boolean;
  }[];
}

interface DailyStore {
  currentDate: string | null;
  currentIndex: number;
  totalPnl: number;
  tradesWon: number;
  completed: boolean;
  trades: DailyResult["trades"];
  pastResults: DailyResult[];

  startDaily: (date: string) => void;
  recordDailyTrade: (trade: DailyResult["trades"][0]) => void;
  getTodayResult: () => DailyResult | null;
  isCompletedToday: (date: string) => boolean;
}


export const useDailyStore = create<DailyStore>()(
  persist(
    (set, get) => ({
      currentDate: null,
      currentIndex: 0,
      totalPnl: 0,
      tradesWon: 0,
      completed: false,
      trades: [],
      pastResults: [],

      startDaily: (date) => {
        const state = get();
        // Already started today
        if (state.currentDate === date) return;
        set({
          currentDate: date,
          currentIndex: 0,
          totalPnl: 0,
          tradesWon: 0,
          completed: false,
          trades: [],
        });
      },

      recordDailyTrade: (trade) => {
        set((state) => {
          const trades = [...state.trades, trade];
          const totals = {
            trades,
            currentIndex: state.currentIndex + 1,
            totalPnl: Math.round((state.totalPnl + trade.pnl) * 100) / 100,
            tradesWon: state.tradesWon + (trade.isWin ? 1 : 0),
          };
          if (totals.currentIndex < DAILY_CHALLENGE_COUNT) return totals;

          // The last trade completes the day, even if the player leaves before
          // seeing the summary
          const result: DailyResult = {
            date: state.currentDate || getDailyDate(),
            totalPnl: totals.totalPnl,
            tradesWon: totals.tradesWon,
            totalTrades: trades.length,
            completed: true,
            trades,
          };
          return {
            ...totals,
            completed: true,
            pastResults: [result, ...state.pastResults].slice(0, 100), // keep 100 days
          };
        });
      },

      getTodayResult: () => {
        const state = get();
        const today = getDailyDate();
        return state.pastResults.find((r) => r.date === today) || null;
      },

      isCompletedToday: (date) => {
        const state = get();
        return state.currentDate === date && state.completed;
      },
    }),
    {
      name: "swipetrade-daily",
    },
  ),
);

export { DAILY_CHALLENGE_COUNT };
