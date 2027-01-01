import type { Asset, AssetType, TimeFrame } from "@/types/chart";

export const CRYPTO_ASSETS: Asset[] = [
  // Top 20 by market cap
  { symbol: "BTC", name: "Bitcoin", type: "crypto" },
  { symbol: "ETH", name: "Ethereum", type: "crypto" },
  { symbol: "SOL", name: "Solana", type: "crypto" },
  { symbol: "BNB", name: "BNB", type: "crypto" },
  { symbol: "XRP", name: "XRP", type: "crypto" },
  { symbol: "ADA", name: "Cardano", type: "crypto" },
  { symbol: "DOGE", name: "Dogecoin", type: "crypto" },
  { symbol: "AVAX", name: "Avalanche", type: "crypto" },
  { symbol: "DOT", name: "Polkadot", type: "crypto" },
  { symbol: "POL", name: "Polygon", type: "crypto" },
  { symbol: "LINK", name: "Chainlink", type: "crypto" },
  { symbol: "UNI", name: "Uniswap", type: "crypto" },
  { symbol: "ATOM", name: "Cosmos", type: "crypto" },
  { symbol: "LTC", name: "Litecoin", type: "crypto" },
  { symbol: "NEAR", name: "NEAR", type: "crypto" },
  // Additional popular coins
  { symbol: "TRX", name: "TRON", type: "crypto" },
  { symbol: "SHIB", name: "Shiba Inu", type: "crypto" },
  { symbol: "APT", name: "Aptos", type: "crypto" },
  { symbol: "FIL", name: "Filecoin", type: "crypto" },
  { symbol: "ARB", name: "Arbitrum", type: "crypto" },
  { symbol: "OP", name: "Optimism", type: "crypto" },
  { symbol: "SUI", name: "Sui", type: "crypto" },
  { symbol: "INJ", name: "Injective", type: "crypto" },
  { symbol: "AAVE", name: "Aave", type: "crypto" },
  { symbol: "SKY", name: "Sky (Maker)", type: "crypto" },
  { symbol: "PEPE", name: "Pepe", type: "crypto" },
  { symbol: "RENDER", name: "Render", type: "crypto" },
  { symbol: "FET", name: "Fetch.ai", type: "crypto" },
  { symbol: "ALGO", name: "Algorand", type: "crypto" },
  { symbol: "HBAR", name: "Hedera", type: "crypto" },
  { symbol: "XLM", name: "Stellar", type: "crypto" },
];

export const STOCK_ASSETS: Asset[] = [
  // Mega-cap Tech
  { symbol: "AAPL", name: "Apple", type: "stock" },
  { symbol: "MSFT", name: "Microsoft", type: "stock" },
  { symbol: "GOOGL", name: "Alphabet", type: "stock" },
  { symbol: "AMZN", name: "Amazon", type: "stock" },
  { symbol: "NVDA", name: "NVIDIA", type: "stock" },
  { symbol: "META", name: "Meta", type: "stock" },
  { symbol: "TSLA", name: "Tesla", type: "stock" },
  // Tech & Semiconductors
  { symbol: "AMD", name: "AMD", type: "stock" },
  { symbol: "NFLX", name: "Netflix", type: "stock" },
  { symbol: "CRM", name: "Salesforce", type: "stock" },
  { symbol: "INTC", name: "Intel", type: "stock" },
  { symbol: "AVGO", name: "Broadcom", type: "stock" },
  { symbol: "ORCL", name: "Oracle", type: "stock" },
  { symbol: "ADBE", name: "Adobe", type: "stock" },
  { symbol: "QCOM", name: "Qualcomm", type: "stock" },
  { symbol: "MU", name: "Micron", type: "stock" },
  { symbol: "UBER", name: "Uber", type: "stock" },
  { symbol: "SHOP", name: "Shopify", type: "stock" },
  { symbol: "XYZ", name: "Block", type: "stock" },
  { symbol: "PLTR", name: "Palantir", type: "stock" },
  { symbol: "SNAP", name: "Snap", type: "stock" },
  // Finance
  { symbol: "JPM", name: "JPMorgan", type: "stock" },
  { symbol: "V", name: "Visa", type: "stock" },
  { symbol: "MA", name: "Mastercard", type: "stock" },
  { symbol: "BAC", name: "Bank of America", type: "stock" },
  { symbol: "GS", name: "Goldman Sachs", type: "stock" },
  { symbol: "PYPL", name: "PayPal", type: "stock" },
  { symbol: "COIN", name: "Coinbase", type: "stock" },
  // Healthcare
  { symbol: "JNJ", name: "J&J", type: "stock" },
  { symbol: "UNH", name: "UnitedHealth", type: "stock" },
  { symbol: "PFE", name: "Pfizer", type: "stock" },
  { symbol: "ABBV", name: "AbbVie", type: "stock" },
  { symbol: "LLY", name: "Eli Lilly", type: "stock" },
  { symbol: "MRNA", name: "Moderna", type: "stock" },
  // Consumer / Retail
  { symbol: "WMT", name: "Walmart", type: "stock" },
  { symbol: "COST", name: "Costco", type: "stock" },
  { symbol: "NKE", name: "Nike", type: "stock" },
  { symbol: "SBUX", name: "Starbucks", type: "stock" },
  { symbol: "MCD", name: "McDonald's", type: "stock" },
  { symbol: "DIS", name: "Disney", type: "stock" },
  { symbol: "KO", name: "Coca-Cola", type: "stock" },
  { symbol: "PEP", name: "PepsiCo", type: "stock" },
  // Industrial / Energy / Other
  { symbol: "BA", name: "Boeing", type: "stock" },
  { symbol: "XOM", name: "Exxon Mobil", type: "stock" },
  { symbol: "CVX", name: "Chevron", type: "stock" },
  { symbol: "CAT", name: "Caterpillar", type: "stock" },
  { symbol: "GE", name: "GE Aerospace", type: "stock" },
  // Telecom & Media
  { symbol: "T", name: "AT&T", type: "stock" },
  { symbol: "VZ", name: "Verizon", type: "stock" },
  { symbol: "TMUS", name: "T-Mobile", type: "stock" },
  { symbol: "CMCSA", name: "Comcast", type: "stock" },
  // Real Estate
  { symbol: "AMT", name: "American Tower", type: "stock" },
  { symbol: "O", name: "Realty Income", type: "stock" },
  // Materials & Mining
  { symbol: "FCX", name: "Freeport-McMoRan", type: "stock" },
  { symbol: "NEM", name: "Newmont", type: "stock" },
  { symbol: "LIN", name: "Linde", type: "stock" },
  // Transport & Logistics
  { symbol: "UPS", name: "UPS", type: "stock" },
  { symbol: "FDX", name: "FedEx", type: "stock" },
  { symbol: "DAL", name: "Delta Air Lines", type: "stock" },
  { symbol: "UAL", name: "United Airlines", type: "stock" },
  // Additional Growth / Meme
  { symbol: "RIVN", name: "Rivian", type: "stock" },
  { symbol: "LCID", name: "Lucid Group", type: "stock" },
  { symbol: "SOFI", name: "SoFi", type: "stock" },
  { symbol: "HOOD", name: "Robinhood", type: "stock" },
  { symbol: "RBLX", name: "Roblox", type: "stock" },
  { symbol: "U", name: "Unity Software", type: "stock" },
  // ETFs
  { symbol: "SPY", name: "S&P 500 ETF", type: "stock" },
  { symbol: "QQQ", name: "Nasdaq 100 ETF", type: "stock" },
  { symbol: "IWM", name: "Russell 2000 ETF", type: "stock" },
  { symbol: "DIA", name: "Dow Jones ETF", type: "stock" },
  { symbol: "ARKK", name: "ARK Innovation ETF", type: "stock" },
  { symbol: "XLF", name: "Financial Select ETF", type: "stock" },
  { symbol: "XLE", name: "Energy Select ETF", type: "stock" },
  { symbol: "GLD", name: "Gold ETF", type: "stock" },
  { symbol: "TLT", name: "20yr Treasury ETF", type: "stock" },
];

export const ALL_ASSETS: Asset[] = [...CRYPTO_ASSETS, ...STOCK_ASSETS];

// Tickers that were renamed. Players may still have the old ones saved.
const RENAMED: Record<string, string> = { MATIC: "POL", MKR: "SKY", SQ: "XYZ" };

export function findAsset(symbol: string): Asset | undefined {
  const current = RENAMED[symbol] ?? symbol;
  return ALL_ASSETS.find((a) => a.symbol === current);
}

export const TIMEFRAMES_BY_TYPE: Record<AssetType, TimeFrame[]> = {
  crypto: ["1m", "5m", "15m", "1h", "4h", "1D"],
  stock: ["1m", "5m", "15m", "1h", "4h", "1D"],
};

export const TIMEFRAME_LABELS: Record<TimeFrame, string> = {
  "1m": "1 Min",
  "5m": "5 Min",
  "15m": "15 Min",
  "1h": "1 Hour",
  "4h": "4 Hour",
  "1D": "1 Day",
};
