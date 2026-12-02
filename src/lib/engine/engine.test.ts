import { describe, expect, it } from "vitest";
import { realisableUsd } from "./realisable";
import { computeSeasoning, DAY, dayStart } from "./seasoning";
import { traceHolding } from "./provenance";
import { buildStatement, canonicalJson, statementHash } from "./statement";
import { NATIVE_SOL, WRAPPED_SOL, type Holding, type PriceHistory } from "../types";

const W = "WaLLet1111111111111111111111111111111111111";
const W2 = "WaLLet2222222222222222222222222222222222222";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const NOW = dayStart(Date.UTC(2026, 11, 1) / 1000) + 12 * 3600;

const holding = (o: Partial<Holding>): Holding => ({
  wallet: W,
  address: USDC,
  symbol: "USDC",
  name: "USD Coin",
  decimals: 6,
  amount: 1000,
  priceUsd: 1,
  valueUsd: 1000,
  reserveUsd: 1e9,
  coingeckoId: "usd-coin",
  isNative: false,
  ...o,
});

function flatPrices(token: string, price: number, days = 120): PriceHistory {
  const m = new Map<number, number>();
  for (let i = 0; i < days; i++) m.set(dayStart(NOW) - i * DAY, price);
  return new Map([[token, m]]);
}

describe("realisable", () => {
  it("deep stablecoin is ~full value", () => {
    expect(realisableUsd(holding({}))).toBeCloseTo(1000, 0);
  });
  it("thin pool cuts value hard", () => {
    // $10k pool, selling $5k into a $5k side => $2.5k
    expect(realisableUsd(holding({ valueUsd: 5000, reserveUsd: 10_000, coingeckoId: null }))).toBe(2500);
  });
  it("unlisted token with no liquidity is 0, never guessed", () => {
    expect(realisableUsd(holding({ reserveUsd: null, coingeckoId: null }))).toBe(0);
  });
  it("listed coin without on-chain reserve counts in full", () => {
    expect(realisableUsd(holding({ reserveUsd: null, coingeckoId: "solana", valueUsd: 300 }))).toBe(300);
  });
  it("unvalued look-alike is 0", () => {
    expect(realisableUsd(holding({ valueUsd: null }))).toBe(0);
  });
});

describe("seasoning", () => {
  it("floor is the balance before a recent deposit", () => {
    const r = computeSeasoning({
      holdings: [holding({})],
      transfers: [
        {
          wallet: W,
          txHash: "t1",
          timestamp: NOW - 5 * DAY,
          direction: "in",
          token: USDC,
          amount: 600,
          from: "X",
          to: W,
          symbol: "USDC",
        },
      ],
      nativeDeltas: [],
      prices: flatPrices(USDC, 1),
      days: 28,
      now: NOW,
    });
    expect(r.floorUsd).toBeCloseTo(400);
    expect(r.series).toHaveLength(28);
    expect(r.gaps).toEqual([]);
  });

  it("missing history clamps to 0 and says so", () => {
    const r = computeSeasoning({
      holdings: [holding({ amount: 100, valueUsd: 100 })],
      transfers: [
        { wallet: W, txHash: "t", timestamp: NOW - DAY * 2, direction: "in", token: USDC, amount: 500, from: "X", to: W, symbol: "USDC" },
      ],
      nativeDeltas: [],
      prices: flatPrices(USDC, 1),
      days: 10,
      now: NOW,
    });
    expect(r.floorUsd).toBe(0);
    expect(r.gaps.length).toBe(1);
  });

  it("a busy wallet counts days before the history it could read as 0", () => {
    const r = computeSeasoning({
      holdings: [holding({ knownSince: NOW - 3 * DAY })],
      transfers: [],
      nativeDeltas: [],
      prices: flatPrices(USDC, 1),
      days: 10,
      now: NOW,
    });
    expect(r.floorUsd).toBe(0);
    expect(r.series.at(-1)!.valueUsd).toBeCloseTo(1000);
    expect(r.series.filter((d) => d.valueUsd > 0).length).toBe(4); // day ends from 60h ago onwards are fully known
  });

  it("native SOL uses RPC deltas and the wrapped SOL price", () => {
    const sol = holding({ address: NATIVE_SOL, symbol: "SOL", amount: 10, priceUsd: 200, valueUsd: 2000, isNative: true, coingeckoId: "solana" });
    const r = computeSeasoning({
      holdings: [sol],
      transfers: [],
      nativeDeltas: [{ wallet: W, txHash: "s", timestamp: NOW - 3 * DAY, deltaSol: 4, counterparty: null }],
      prices: flatPrices(WRAPPED_SOL, 200),
      days: 28,
      now: NOW,
    });
    expect(r.floorUsd).toBeCloseTo(1200);
  });
});

describe("provenance", () => {
  it("classifies bought, own wallet, declared and received", () => {
    const h = holding({ wallet: W, address: BONK, symbol: "BONK", amount: 400, priceUsd: 1, valueUsd: 400, coingeckoId: "bonk" });
    const base = { wallet: W, direction: "in" as const, token: BONK, to: W, symbol: "BONK" };
    const p = traceHolding({
      holding: h,
      transfers: [
        { ...base, txHash: "buy", timestamp: NOW - 1 * DAY, amount: 100, from: "pool" },
        { ...base, txHash: "own", timestamp: NOW - 2 * DAY, amount: 100, from: W2 },
        { ...base, txHash: "cex", timestamp: NOW - 3 * DAY, amount: 100, from: "EXCH" },
        { ...base, txHash: "anon", timestamp: NOW - 4 * DAY, amount: 50, from: "ANON" },
      ],
      trades: [
        { wallet: W, txHash: "buy", timestamp: NOW - DAY, kind: "buy", fromToken: USDC, toToken: BONK, fromAmount: 100, toAmount: 100, volumeUsd: 100, poolDex: "raydium" },
      ],
      nativeDeltas: [],
      ownWallets: [W, W2],
      labels: { EXCH: "My Binance account" },
      prices: flatPrices(BONK, 1),
    });
    const by = Object.fromEntries(p.shares.map((s) => [s.origin, s.valueUsd]));
    expect(by).toEqual({ bought: 100, own_wallet: 100, declared: 100, received: 50, before_window: 50 });
    expect(p.events.find((e) => e.txHash === "cex")?.label).toBe("My Binance account");
  });
});

describe("statement", () => {
  const input = {
    wallets: [W],
    holdings: [holding({}), holding({ address: "LOOK", symbol: "USDC", valueUsd: null, priceUsd: null })],
    transfers: [],
    trades: [],
    nativeDeltas: [],
    prices: flatPrices(USDC, 1),
    usdToFiat: 1500,
    fiat: "ngn",
    purpose: "visa" as const,
    disclosure: "totals" as const,
    seasoningDays: 28,
    labels: {},
    notes: [],
    now: NOW,
    walletCommitment: { salt: "s", hash: "h" },
  };

  it("totals in fiat, excludes look-alikes, hides detail for totals-only", () => {
    const s = buildStatement(input);
    expect(s.totals.marketFiat).toBe(1_500_000);
    expect(s.notValued).toHaveLength(1);
    expect(s.holdings).toEqual([]);
    expect(s.seasoning.floorFiat).toBe(1_500_000);
  });

  it("hash is stable regardless of key order", async () => {
    const s = buildStatement(input);
    const reverseKeys = (v: unknown): unknown =>
      Array.isArray(v)
        ? v.map(reverseKeys)
        : v && typeof v === "object"
          ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, reverseKeys(x)]))
          : v;
    const shuffled = reverseKeys(s);
    expect(JSON.stringify(shuffled)).not.toBe(JSON.stringify(s));
    expect(canonicalJson(shuffled)).toBe(canonicalJson(s));
    expect(await statementHash(s)).toMatch(/^[0-9a-f]{64}$/);
    const tampered = { ...s, totals: { ...s.totals, marketFiat: s.totals.marketFiat + 1 } };
    expect(await statementHash(tampered)).not.toBe(await statementHash(s));
  });
});
