// Groups holdings the way a bank officer reads them. Avowry's labels, built from
// CoinGecko categories, ranks and RWA data; not CoinGecko fields themselves.
import type { Holding } from "./types";

export type AssetClass = "cash" | "stocks" | "commodities" | "crypto" | "speculative" | "lookalike";

export const CLASS_LABEL: Record<AssetClass, string> = {
  cash: "Cash equivalents",
  stocks: "Tokenized stocks and funds",
  commodities: "Tokenized gold and commodities",
  crypto: "Major crypto",
  speculative: "Small and speculative tokens",
  lookalike: "Look-alike tokens (counted as 0)",
};

export const CLASS_NOTE: Record<AssetClass, string> = {
  cash: "Dollar or euro stablecoins, tokenized treasuries and money-market funds.",
  stocks: "On-chain tokens that track a listed share or ETF.",
  commodities: "Tokens backed by gold, silver or other commodities.",
  crypto: "Widely traded coins listed on CoinGecko.",
  speculative: "Thinly traded tokens. Valued only at what they'd fetch if sold now.",
  lookalike: "Tokens using a famous name or ticker but not the real asset.",
};

export const CLASS_ORDER: AssetClass[] = ["cash", "stocks", "commodities", "crypto", "speculative", "lookalike"];

const CASH = [/stablecoin/i, /money market/i, /treasur/i, /t-bill/i, /bank deposit/i];
const STOCKS = [/tokenized stock/i, /tokenized exchange-traded fund/i, /tokenized etf/i, /pre-ipo/i, /tokenized closed-end/i];
const COMMODITIES = [/tokenized gold/i, /tokenized silver/i, /tokenized commodit/i, /commodity-backed/i];
/** Chain ecosystems are not issuers ("Solana Ecosystem", "BNB Chain Ecosystem"…). */
const CHAIN = /^(solana|ethereum|bnb chain|binance smart chain|arbitrum|base|polygon|avalanche|hyperliquid|monad|optimism|ton|tron|sui|aptos|mantle|ink|x layer|sei|linea|zksync|sonic|berachain|unichain|world chain|cronos|fantom|near|cosmos|starknet|blast|scroll|celo|gnosis|metis|kaia|plasma|stable|katana)\b/i;

/** The issuer's display name from CoinGecko's issuer category, e.g. "BackedFi xStocks Ecosystem" → "xStocks". */
export function issuerFrom(categories: string[]): string | null {
  const c = categories.find((x) => /ecosystem$/i.test(x) && !CHAIN.test(x));
  if (!c) return null;
  if (/xstocks/i.test(c)) return "xStocks";
  return c.replace(/\s*ecosystem$/i, "").trim() || null;
}

/** Tickers that scammers copy. A token using one without the real CoinGecko id is a look-alike. */
const FAMOUS: Record<string, string[]> = {
  BTC: ["bitcoin", "wrapped-bitcoin", "coinbase-wrapped-btc"],
  ETH: ["ethereum", "weth", "wrapped-eth"],
  SOL: ["solana", "wrapped-solana"],
  USDC: ["usd-coin"],
  USDT: ["tether"],
  BNB: ["binancecoin"],
  XRP: ["ripple"],
  JUP: ["jupiter-exchange-solana"],
  WIF: ["dogwifcoin"],
  BONK: ["bonk"],
  TRUMP: ["official-trump"],
};

export interface CoinMeta {
  categories: string[];
  rank: number | null;
}

export interface RwaRef {
  id: string;
  symbol: string;
  name: string;
  assetType: string;
}

export interface Classified {
  cls: AssetClass;
  issuer: string | null; // e.g. "xStocks"
  tracks: RwaRef | null; // e.g. Tesla (stock)
  label: string; // plain name for the statement
}

const norm = (s: string | null | undefined) => (s ?? "").replace(/^\$/, "").trim().toUpperCase();

export function isLookalike(h: Holding): boolean {
  const ids = FAMOUS[norm(h.symbol)];
  if (!ids) return false;
  return !h.coingeckoId || !ids.includes(h.coingeckoId);
}

/** Finds the underlying listed asset of a tokenized stock from its symbol (TSLAx → TSLA, NVDAon → NVDA). */
export function findTracked(symbol: string, rwas: RwaRef[]): RwaRef | null {
  const s = (symbol ?? "").toLowerCase();
  if (!s) return null;
  const bySymbol = new Map(rwas.filter((r) => r.symbol).map((r) => [r.symbol.toLowerCase(), r]));
  for (const suffix of ["x", "on", "b", "r", ".d", "d"]) {
    if (s.length > suffix.length + 1 && s.endsWith(suffix)) {
      const hit = bySymbol.get(s.slice(0, -suffix.length));
      if (hit) return hit;
    }
  }
  return bySymbol.get(s) ?? null;
}

export function classify(h: Holding, meta: CoinMeta | undefined, rwas: RwaRef[]): Classified {
  if (isLookalike(h)) return { cls: "lookalike", issuer: null, tracks: null, label: `${h.symbol} (not the real ${norm(h.symbol)})` };
  const cats = meta?.categories ?? [];
  const has = (res: RegExp[]) => cats.some((c) => res.some((r) => r.test(c)));
  const issuer = issuerFrom(cats);

  if (h.coingeckoId && has(CASH)) return { cls: "cash", issuer, tracks: null, label: h.name };
  if (h.coingeckoId && has(STOCKS)) {
    const tracks = findTracked(h.symbol, rwas);
    const label = tracks
      ? `${tracks.name} ${tracks.assetType === "etf" ? "fund units" : "shares"}${issuer ? `, tokenized by ${issuer}` : ""}`
      : h.name;
    return { cls: "stocks", issuer, tracks, label };
  }
  if (h.coingeckoId && has(COMMODITIES)) return { cls: "commodities", issuer, tracks: findTracked(h.symbol, rwas), label: h.name };
  if (h.isNative || (h.coingeckoId && meta?.rank !== null && meta?.rank !== undefined && meta.rank <= 300))
    return { cls: "crypto", issuer: null, tracks: null, label: h.isNative ? "Solana (SOL)" : h.name };
  return { cls: "speculative", issuer: null, tracks: null, label: h.name };
}
