import type { TimeFrame } from "@/types/chart";
import type { Setup } from "@/lib/game/setups";

export interface Scenario {
  id: string;
  title: string;
  description: string;
  hint: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  /** What all of its charts show */
  setup: Setup;
  /** What the assets are called on its card */
  market?: string;
  /** Any asset when left out */
  assets?: string[];
  timeframe: TimeFrame;
  betAmount: number;
}

const BIG_COINS = ["BTC", "ETH", "SOL", "BNB", "XRP", "ADA", "DOGE", "AVAX", "LINK", "LTC"];

export const SCENARIOS: Scenario[] = [
  {
    id: "trend-follow",
    title: "Ride the Trend",
    description: "Identify the current trend direction and trade with it.",
    hint: "Look for higher highs and higher lows (uptrend) or lower highs and lower lows (downtrend).",
    difficulty: "beginner",
    setup: "trend",
    market: "Crypto",
    assets: BIG_COINS,
    timeframe: "1D",
    betAmount: 1000,
  },
  {
    id: "reversal-spot",
    title: "Reversal Spotter",
    description: "Find the reversal signal and trade against the current trend.",
    hint: "Watch the last candles for exhaustion: long wicks, a doji, or a strong candle against the trend.",
    difficulty: "intermediate",
    setup: "reversal",
    market: "Crypto",
    assets: BIG_COINS,
    timeframe: "4h",
    betAmount: 500,
  },
  {
    id: "volatile-crypto",
    title: "Volatile Waters",
    description: "Navigate a highly volatile crypto chart with big swings.",
    hint: "Don't chase the last few candles. In volatile markets, they reverse about as often as they go on.",
    difficulty: "advanced",
    setup: "volatile",
    market: "Crypto",
    assets: ["SOL", "AVAX", "DOGE", "SUI", "NEAR", "APT", "PEPE", "FET", "RENDER", "INJ"],
    timeframe: "1h",
    betAmount: 500,
  },
  {
    id: "blue-chip",
    title: "Blue Chip Steady",
    description: "Read a steady stock chart where moves are subtle.",
    hint: "Subtle clues matter: a slight drift up or down, or candle bodies that keep growing.",
    difficulty: "beginner",
    setup: "calm",
    market: "Stocks",
    assets: ["AAPL", "MSFT", "JNJ", "KO", "PEP", "WMT", "MCD", "COST", "V", "JPM"],
    timeframe: "1D",
    betAmount: 1000,
  },
  {
    id: "breakout",
    title: "Breakout Trader",
    description: "Find the tight range, then judge whether the breakout will hold.",
    hint: "A strong candle out of a tight range can start a move, but about half of all breakouts fail.",
    difficulty: "intermediate",
    setup: "breakout",
    market: "Tech stocks",
    assets: ["TSLA", "NVDA", "AMD", "META", "AMZN", "GOOGL", "NFLX", "AVGO", "MU", "CRM"],
    timeframe: "4h",
    betAmount: 750,
  },
  {
    id: "momentum",
    title: "Momentum Play",
    description: "Catch the momentum move on a fast-moving chart.",
    hint: "Three green/red candles with growing bodies show strong momentum, but it fades about half the time.",
    difficulty: "advanced",
    setup: "momentum",
    timeframe: "1h",
    betAmount: 500,
  },
  {
    id: "etf-tracker",
    title: "ETF Navigator",
    description: "Read broad market ETFs — they move differently than individual stocks.",
    hint: "ETFs are less volatile. Focus on gradual trends and support zones.",
    difficulty: "beginner",
    setup: "calm",
    market: "ETFs",
    assets: ["SPY", "QQQ", "DIA", "IWM"],
    timeframe: "1D",
    betAmount: 1000,
  },
  {
    id: "gold-safe-haven",
    title: "Gold Rush",
    description: "Trade gold ETF — a classic safe-haven asset with unique patterns.",
    hint: "Gold tends to trend for long periods. Look for momentum and avoid counter-trend trades.",
    difficulty: "intermediate",
    setup: "trend",
    market: "GLD",
    assets: ["GLD"],
    timeframe: "1D",
    betAmount: 750,
  },
  {
    id: "meme-stock",
    title: "Meme Stock Madness",
    description: "Navigate the chaos of a volatile growth stock.",
    hint: "Extreme moves can reverse fast. Look for exhaustion signals like long wicks after big moves.",
    difficulty: "advanced",
    setup: "volatile",
    market: "Growth stocks",
    assets: ["PLTR", "HOOD", "RIVN", "LCID", "SOFI", "RBLX", "SNAP", "COIN", "U"],
    timeframe: "1h",
    betAmount: 500,
  },
  {
    id: "pharma-play",
    title: "Healthcare Sector",
    description: "Trade a healthcare stock with its unique catalysts and patterns.",
    hint: "Pharma stocks can gap. Focus on the trend before the gap, not the gap itself.",
    difficulty: "intermediate",
    setup: "gap",
    market: "Healthcare stocks",
    assets: ["LLY", "PFE", "MRNA", "ABBV", "JNJ"],
    timeframe: "4h",
    betAmount: 750,
  },
  {
    id: "energy-trade",
    title: "Energy Markets",
    description: "Read energy sector charts driven by oil and macro events.",
    hint: "Look for a tight range, then a strong candle out of it. Breakouts can start a trend, or fail.",
    difficulty: "intermediate",
    setup: "breakout",
    market: "Energy",
    assets: ["XOM", "CVX", "XLE"],
    timeframe: "1D",
    betAmount: 750,
  },
  {
    id: "defi-altcoin",
    title: "DeFi Deep Dive",
    description: "Trade a DeFi protocol token with its own market dynamics.",
    hint: "Altcoins often swing harder than BTC. Expect bigger moves, and fast reversals.",
    difficulty: "advanced",
    setup: "volatile",
    market: "DeFi tokens",
    assets: ["AAVE", "UNI", "SKY", "INJ"],
    timeframe: "4h",
    betAmount: 500,
  },
];
