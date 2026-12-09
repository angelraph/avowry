import { realisableUsd } from "./realisable";
import { computeSeasoning, DAY } from "./seasoning";
import { mergeShares, traceHolding } from "./provenance";
import { computeStress, type StressItem } from "./stress";
import { DEFAULT_ACCEPTED, evaluateRequirement, type RequirementInput } from "../requirements";
import type {
  AssetClassId,
  ClassTotal,
  Disclosure,
  Holding,
  NativeDelta,
  PriceHistory,
  ProvenanceEvent,
  ProvenanceShare,
  Purpose,
  RequirementResult,
  Statement,
  StatementHolding,
  Trade,
  Transfer,
} from "../types";
import { WRAPPED_SOL } from "../types";

export const METHOD =
  "avowry-method/2: if sold now = sell into exchange order books within 2% (CoinGecko tickers depth), then into Solana pool liquidity as a constant-product pool; " +
  "held every day = lowest end-of-day value rebuilt from transfers; where it came from = newest inflows explain today's balance first; " +
  "asset classes from CoinGecko categories, ranks and RWA data; price-fall check = each asset's worst 28-day fall in a year of CoinGecko daily closes applied to if sold now (cash counts as no fall, under a year of history counts as zero). These are Avowry calculations, not CoinGecko fields.";

export const VALIDITY_DAYS = 30;
export const DUST_USD = 1;
const CLASS_ORDER: AssetClassId[] = ["cash", "stocks", "commodities", "crypto", "speculative", "lookalike"];

export interface ClassInfo {
  cls: AssetClassId;
  label: string;
  tracks: { name: string; symbol: string; assetType: string } | null;
}

export interface BuildInput {
  wallets: string[];
  holdings: Holding[];
  transfers: Transfer[];
  trades: Trade[];
  nativeDeltas: NativeDelta[];
  prices: PriceHistory;
  usdToFiat: number;
  fiat: string;
  purpose: Purpose;
  disclosure: Disclosure;
  seasoningDays: number;
  labels: Record<string, string>;
  notes: string[];
  now: number;
  walletCommitment: { salt: string; hash: string };
  /** Asset class for each holding; defaults to listed = crypto, unlisted = speculative. */
  classify?: (h: Holding) => ClassInfo;
  requirement?: RequirementInput | null;
  reviewerLanguage?: "en" | "fr" | "de" | "es" | "it" | "nl" | "pt";
  /** Units of the requirement's currency per US dollar. */
  usdToRequirement?: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Token price beside the average across all tokenized versions of the same asset, when CoinGecko has both. */
function tokenizedMarket(h: Holding, ci: ClassInfo): StatementHolding["tokenizedMarket"] {
  if (!ci.tracks || !h.tokenizedAvgUsd || !h.priceUsd || h.tokenizedAvgUsd <= 0) return null;
  return {
    name: ci.tracks.name,
    priceUsd: round2(h.priceUsd),
    avgUsd: round2(h.tokenizedAvgUsd),
    diffPct: Math.round((h.priceUsd / h.tokenizedAvgUsd - 1) * 1000) / 10,
  };
}

/** Drops origin shares too small to matter (under $1 or 0.1% of the total). */
function significant(shares: ProvenanceShare[]): ProvenanceShare[] {
  const total = shares.reduce((a, b) => a + b.valueUsd, 0);
  return shares.filter((s) => s.valueUsd >= 1 && s.valueUsd >= total * 0.001);
}

const defaultClass = (h: Holding): ClassInfo => ({
  cls: h.isNative || h.coingeckoId ? "crypto" : "speculative",
  label: h.name,
  tracks: null,
});

export function buildStatement(input: BuildInput): Statement {
  const { holdings, usdToFiat, disclosure, now } = input;
  const classify = input.classify ?? defaultClass;
  const info = new Map<Holding, ClassInfo>(holdings.map((h) => [h, classify(h)]));

  const valuedAll = holdings.filter((h) => h.valueUsd !== null && h.valueUsd > 0);
  const lookalikes = valuedAll.filter((h) => info.get(h)!.cls === "lookalike");
  const counted = valuedAll.filter((h) => info.get(h)!.cls !== "lookalike");
  const notValued = holdings
    .filter((h) => h.valueUsd === null)
    .map((h) => ({ symbol: h.symbol, address: h.address, amount: h.amount }));

  const seasoning = computeSeasoning({
    holdings: counted,
    transfers: input.transfers,
    nativeDeltas: input.nativeDeltas,
    prices: input.prices,
    days: input.seasoningDays,
    now,
    groupOf: (h) => info.get(h)!.cls,
    dustUsd: DUST_USD,
  });

  const allShares: ProvenanceShare[] = [];
  const allEvents: ProvenanceEvent[] = [];
  const rows: StatementHolding[] = [];
  const byClass = new Map<AssetClassId, ClassTotal>();
  const dust = { count: 0, valueUsd: 0 };
  let marketUsd = 0;
  let realUsd = 0;

  for (const h of counted) {
    const ci = info.get(h)!;
    const p = traceHolding({
      holding: h,
      transfers: input.transfers,
      trades: input.trades,
      nativeDeltas: input.nativeDeltas,
      ownWallets: input.wallets,
      labels: input.labels,
      prices: input.prices,
    });
    const r = realisableUsd(h);
    marketUsd += h.valueUsd!;
    realUsd += r;
    allShares.push(...p.shares);
    const c = byClass.get(ci.cls) ?? { cls: ci.cls, valueUsd: 0, realisableUsd: 0 };
    c.valueUsd += h.valueUsd!;
    c.realisableUsd += r;
    byClass.set(ci.cls, c);

    if (h.valueUsd! < DUST_USD) {
      dust.count++;
      dust.valueUsd += h.valueUsd!;
      continue;
    }
    allEvents.push(...p.events);
    rows.push({
      network: h.network ?? "solana",
      symbol: h.symbol,
      name: h.name,
      label: ci.label,
      cls: ci.cls,
      tracks: ci.tracks,
      address: h.address,
      amount: h.amount,
      valueUsd: round2(h.valueUsd!),
      realisableUsd: round2(r),
      origins: significant(mergeShares(p.shares)).map((s) => ({ ...s, valueUsd: round2(s.valueUsd) })),
      costBasisUsd: h.avgBuyUsd ? round2(h.avgBuyUsd * h.amount) : null,
      risk: h.risk ?? null,
      tokenizedMarket: tokenizedMarket(h, ci),
    });
  }
  rows.sort((a, b) => b.valueUsd - a.valueUsd);
  allEvents.sort((a, b) => b.timestamp - a.timestamp);
  const merged = mergeShares(allShares);
  const unexplained = round2(merged.find((s) => s.origin === "received")?.valueUsd ?? 0);
  const shares = significant(merged).map((s) => ({ ...s, valueUsd: round2(s.valueUsd) }));

  const classes: ClassTotal[] = CLASS_ORDER.filter((c) => byClass.has(c)).map((c) => {
    const t = byClass.get(c)!;
    return { cls: c, valueUsd: round2(t.valueUsd), realisableUsd: round2(t.realisableUsd) };
  });
  if (lookalikes.length) classes.push({ cls: "lookalike", valueUsd: 0, realisableUsd: 0 });

  // cost basis of today's holdings where the wallet's average buy price is known
  let costUsd = 0;
  let coveredValue = 0;
  for (const h of counted) {
    if (!h.avgBuyUsd || h.avgBuyUsd <= 0) continue;
    costUsd += h.avgBuyUsd * h.amount;
    coveredValue += h.valueUsd!;
  }

  let requirement: RequirementResult | null = null;
  if (input.requirement) {
    const accepted = input.requirement.accepted?.length ? input.requirement.accepted : DEFAULT_ACCEPTED;
    const daily = seasoning.series.map((_, i) =>
      accepted.reduce((sum, cls) => sum + (seasoning.byGroup[cls]?.[i] ?? 0), 0),
    );
    const usdToRule = input.usdToRequirement ?? usdToFiat;
    const evaluated = evaluateRequirement({ ...input.requirement, accepted }, daily, usdToRule);
    requirement = evaluated ? { ...evaluated, usdToRule } : null;
  }

  const stressItems: StressItem[] = counted.map((h) => ({
    symbol: h.symbol,
    cls: info.get(h)!.cls,
    realisableUsd: realisableUsd(h),
    key: h.isNative && (h.network ?? "solana") === "solana" ? WRAPPED_SOL : h.address,
  }));
  const stress = computeStress({
    items: stressItems,
    prices: input.prices,
    now,
    usdToFiat,
    rule:
      requirement && requirement.requiredAmount > 0
        ? { requiredAmount: requirement.requiredAmount, accepted: requirement.accepted, usdToRule: input.usdToRequirement ?? usdToFiat, currency: requirement.currency }
        : null,
  });

  const notes = [...input.notes, ...seasoning.gaps];
  if (holdings.length >= 50)
    notes.push("Only the wallet's 50 largest holdings are included (CoinGecko balances limit).");

  return {
    schema: "avowry.statement/2",
    issuedAt: now,
    expiresAt: now + VALIDITY_DAYS * DAY,
    purpose: input.purpose,
    fiat: input.fiat,
    usdToFiat,
    wallets: [...input.wallets].sort(),
    totals: {
      marketUsd: round2(marketUsd),
      realisableUsd: round2(realUsd),
      marketFiat: round2(marketUsd * usdToFiat),
      realisableFiat: round2(realUsd * usdToFiat),
    },
    seasoning: {
      days: seasoning.days,
      floorUsd: round2(seasoning.floorUsd),
      floorFiat: round2(seasoning.floorUsd * usdToFiat),
      floorDay: seasoning.floorDay,
      series: seasoning.series.map((p) => ({ day: p.day, valueUsd: round2(p.valueUsd) })),
    },
    provenance: {
      shares,
      unexplainedInflowsUsd: unexplained,
      events: disclosure === "itemised" ? allEvents : [],
    },
    holdings: disclosure === "itemised" ? rows : [],
    classes,
    costBasis: { costUsd: round2(costUsd), valueUsd: round2(coveredValue), coveredShare: marketUsd > 0 ? round2(coveredValue / marketUsd) : 0 },
    notValued,
    lookalikes: lookalikes.map((h) => ({ symbol: h.symbol, address: h.address, valueUsd: round2(h.valueUsd!) })),
    dust: { count: dust.count, valueUsd: round2(dust.valueUsd) },
    requirement,
    stress,
    reviewerLanguage: input.reviewerLanguage ?? "en",
    walletCommitment: input.walletCommitment,
    notes,
    method: METHOD,
    attribution: "Data by CoinGecko API",
  };
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** SHA-256 over a random salt and the sorted wallet list. Only this goes on-chain. */
export async function walletCommitment(wallets: string[], salt: string): Promise<string> {
  return sha256Hex(`${salt}|${[...wallets].sort().join(",")}`);
}

/** JSON with sorted keys, so the same statement always hashes the same. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
    .join(",")}}`;
}

/** Fingerprint of any canonical document (a statement, or statement + declaration). */
export async function statementHash(doc: unknown): Promise<string> {
  return sha256Hex(canonicalJson(doc));
}
