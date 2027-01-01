import type { ChartData } from "./chart";

export type GamePhase =
  | "loading"    // fetching chart data
  | "viewing"    // user is reading the chart
  | "swiped"     // user has swiped, about to reveal
  | "revealing"  // candles animating in
  | "result"     // P&L shown, waiting for next
  ;

export interface DailyChallenge {
  date: string;
  charts: ChartData[];
  currentIndex: number;
  totalPnl: number;
  tradesWon: number;
  completed: boolean;
}
