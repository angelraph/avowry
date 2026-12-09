// Shared types. CoinGecko response shapes follow docs.coingecko.com (Pro API).
// Numeric fields arrive as strings from CoinGecko and are parsed in the client layer.

export const NATIVE_SOL = "11111111111111111111111111111111";
export const WRAPPED_SOL = "So11111111111111111111111111111111111111112";

/** One priced holding, normalised from /onchain/wallets/{a}/balances. */
export interface Holding {
  wallet: string;
  network?: string; // "solana" (default) or an EVM network id like "eth" or "base"
  address: string; // token mint (NATIVE_SOL for native SOL)
  symbol: string;
  name: string;
  decimals: number;
  amount: number;
  priceUsd: number | null;
  valueUsd: number | null; // null => CoinGecko could not value it (e.g. look-alike token)
  reserveUsd: number | null; // total pool liquidity across pools
  exchangeDepthUsd?: number | null; // $ sellable within 2% on exchanges (CoinGecko tickers)
  avgBuyUsd?: number | null; // average buy price from CoinGecko wallet PnL
  risk?: TokenRisk | null; // from CoinGecko token info, for small tokens
  /** Average price across every tokenized version of the same stock or fund (CoinGecko RWA markets). */
  tokenizedAvgUsd?: number | null;
  coingeckoId: string | null;
  isNative: boolean;
  /** True when no daily history exists (e.g. native ETH), so it only counts toward today. */
  historyUnknown?: boolean;
  /** History before this time couldn't be read in full (very busy wallet); earlier days count as 0. */
  knownSince?: number;
}

/** Safety signals for a small token, from CoinGecko token info. */
export interface TokenRisk {
  gtScore: number | null; // GeckoTerminal score, 0 to 100
  flags: string[]; // plain-English warnings
  /** Share of supply held by the 10 largest wallets, in percent (CoinGecko top holders). */
  top10Pct?: number | null;
}

/** SPL token transfer from /onchain/networks/solana/wallets/{a}/transfers. */
export interface Transfer {
  wallet: string;
  network?: string;
  txHash: string;
  timestamp: number; // unix seconds
  direction: "in" | "out";
  token: string;
  amount: number;
  from: string;
  to: string;
  symbol: string;
}

/** Swap from /onchain/networks/solana/wallets/{a}/trades. */
export interface Trade {
  wallet: string;
  network?: string;
  txHash: string;
  timestamp: number;
  kind: "buy" | "sell";
  fromToken: string;
  toToken: string;
  fromAmount: number;
  toAmount: number;
  volumeUsd: number;
  poolDex: string;
}

/** Per-token stats from /onchain/wallets/{a}/pnl. */
export interface TokenPnl {
  wallet: string;
  address: string;
  symbol: string;
  totalBuyUsd: number;
  totalBuyCount: number;
  totalSellUsd: number;
  averageBuyPriceUsd: number;
}

/** Native SOL balance change reconstructed from Solana RPC (pre/post balances). */
export interface NativeDelta {
  wallet: string;
  txHash: string;
  timestamp: number;
  deltaSol: number; // positive = SOL came in
  counterparty: string | null; // the account that lost the most SOL in that tx, if any
}

/** Daily USD close per token: token address -> (UTC day start, unix s) -> price. */
export type PriceHistory = Map<string, Map<number, number>>;

export type Purpose = "visa" | "bank" | "rental" | "loan" | "other";
export type Disclosure = "totals" | "itemised";

export type Origin =
  | "bought" // swap into this token found in wallet trades
  | "exchange" // transfer in from a verified exchange hot wallet (e.g. Binance, Coinbase)
  | "own_wallet" // transfer in from another wallet the holder proved they control
  | "declared" // transfer in from an address the holder labelled (self-declared, not verified)
  | "received" // transfer in from an unlinked, unlabelled address
  | "before_window"; // already held before the lookback window began

export interface ProvenanceEvent {
  network?: string;
  token: string;
  symbol: string;
  timestamp: number;
  txHash: string;
  origin: Exclude<Origin, "before_window">;
  amount: number;
  valueUsd: number | null; // value at the time, when known
  counterparty: string | null; // sender address or DEX
  label: string | null; // holder's own label for the counterparty
}

export interface ProvenanceShare {
  origin: Origin;
  valueUsd: number;
}

export interface SeasoningResult {
  days: number;
  floorUsd: number; // lowest end-of-day valued balance in the window
  floorDay: number; // unix s of the day the floor happened
  series: { day: number; valueUsd: number }[];
  gaps: string[]; // honest notes where data was missing
}

export type AssetClassId = "cash" | "stocks" | "commodities" | "crypto" | "speculative" | "lookalike";

export interface StatementHolding {
  network?: string;
  symbol: string;
  name: string;
  label: string; // plain-English name, e.g. "Tesla shares, tokenized by xStocks"
  cls: AssetClassId;
  tracks: { name: string; symbol: string; assetType: string } | null;
  address: string;
  amount: number;
  valueUsd: number;
  realisableUsd: number;
  origins: ProvenanceShare[];
  costBasisUsd: number | null; // amount held x average buy price, when the wallet bought it
  risk: TokenRisk | null;
  /** This token's price next to the average of all tokenized versions of the same asset. */
  tokenizedMarket?: { name: string; priceUsd: number; avgUsd: number; diffPct: number } | null;
}

/** What today's funds would be after each asset's worst 28-day fall of the past year. */
export interface StressResult {
  windowDays: number;
  lookbackDays: number;
  todayUsd: number; // if sold now, today
  stressedUsd: number;
  stressedFiat: number;
  falls: { symbol: string; fallPct: number; from: number; valueUsd: number }[]; // largest holdings first
  noHistory: string[]; // counted as zero: under a year of daily prices
  rule: { currency: string; requiredAmount: number; stressedAmount: number; stillMeets: boolean } | null;
}

export interface ClassTotal {
  cls: AssetClassId;
  valueUsd: number;
  realisableUsd: number;
}

export interface RequirementResult {
  ruleId: string;
  title: string; // "UK Student visa, studying in London, 9 months"
  currency: string; // rule currency, e.g. "gbp"
  requiredAmount: number; // in rule currency
  heldAmount: number; // floor in rule currency, counting only accepted classes
  daysRequired: number;
  daysHeld: number; // consecutive days at or above the requirement, ending today
  accepted: AssetClassId[];
  verdict: "meets" | "short" | "too_recent" | "no_fixed_amount";
  shortBy: number; // in rule currency, when short
  source: string; // official URL
  checkedOn: string; // ISO date the figure was last checked against the source
  note: string;
  /** Units of the rule currency per US dollar, as used for this check. */
  usdToRule?: number;
}

export interface Statement {
  schema: "avowry.statement/2";
  issuedAt: number;
  expiresAt: number;
  purpose: Purpose;
  fiat: string;
  usdToFiat: number;
  wallets: string[];
  totals: {
    marketUsd: number;
    realisableUsd: number;
    marketFiat: number;
    realisableFiat: number;
  };
  seasoning: {
    days: number;
    floorUsd: number;
    floorFiat: number;
    floorDay: number;
    series: { day: number; valueUsd: number }[];
  };
  provenance: {
    shares: ProvenanceShare[];
    unexplainedInflowsUsd: number;
    events: ProvenanceEvent[]; // empty when disclosure = totals
  };
  holdings: StatementHolding[]; // empty when disclosure = totals
  classes: ClassTotal[]; // always shown, even for totals-only statements
  /** Cost of today's holdings where the purchase price is known (CoinGecko wallet PnL). */
  costBasis: { costUsd: number; valueUsd: number; coveredShare: number };
  notValued: { symbol: string; address: string; amount: number }[];
  lookalikes: { symbol: string; address: string; valueUsd: number }[];
  dust: { count: number; valueUsd: number };
  requirement: RequirementResult | null;
  /** Worst-month-of-the-year check. Absent on statements made before it existed. */
  stress?: StressResult | null;
  /** Language for a translated summary alongside the English one ("en" = English only). */
  reviewerLanguage: "en" | "fr" | "de" | "es" | "it" | "nl" | "pt";
  /** SHA-256(salt ‖ sorted wallets); this goes on-chain instead of the addresses. */
  walletCommitment: { salt: string; hash: string };
  notes: string[];
  method: string;
  attribution: "Data by CoinGecko API";
}

/** The holder's signed declaration, made over the finished statement's fingerprint. */
export interface Declaration {
  name: string; // as the holder typed it; declared, not ID-checked
  statementHash: string; // fingerprint of the statement the holder signed
  message: string; // exact text each wallet signed
  signatures: { wallet: string; signature: string }[]; // base58 ed25519
}

/** What the PDF carries and what the on-chain fingerprint covers. */
export interface SealedDocument {
  statement: Statement;
  declaration: Declaration;
}
