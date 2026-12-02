import { describe, expect, it } from "vitest";
import { classify, findTracked, isLookalike, issuerFrom, type RwaRef } from "./assetClass";
import { evaluateRequirement, ruleById, RULES } from "./requirements";
import { realisableUsd } from "./engine/realisable";
import { walletCommitment } from "./engine/statement";
import type { Holding } from "./types";

const h = (o: Partial<Holding>): Holding => ({
  wallet: "W",
  address: "A",
  symbol: "X",
  name: "X",
  decimals: 6,
  amount: 1,
  priceUsd: 1,
  valueUsd: 1000,
  reserveUsd: null,
  coingeckoId: null,
  isNative: false,
  ...o,
});

// Real categories returned by CoinGecko /coins/sp500-xstock on 2 Dec 2026
const SPYX_CATS = [
  "Tokenized Assets",
  "BNB Chain Ecosystem",
  "Solana Ecosystem",
  "Real World Assets (RWA)",
  "Tokenized Exchange-Traded Funds (ETFs)",
  "BackedFi xStocks Ecosystem",
];
const RWAS: RwaRef[] = [
  { id: "spdr-s-p-500-etf-trust", symbol: "spy", name: "SPDR S&P 500 ETF Trust", assetType: "etf" },
  { id: "tesla", symbol: "tsla", name: "Tesla", assetType: "stock" },
];

describe("asset classes", () => {
  it("names the issuer, not the chain", () => {
    expect(issuerFrom(SPYX_CATS)).toBe("xStocks");
    expect(issuerFrom(["Solana Ecosystem", "Ondo Tokenized Assets", "Ondo Ecosystem"])).toBe("Ondo");
    expect(issuerFrom(["Solana Ecosystem"])).toBeNull();
  });
  it("labels a tokenized ETF the way a bank reads it", () => {
    const c = classify(h({ symbol: "SPYx", coingeckoId: "sp500-xstock" }), { categories: SPYX_CATS, rank: 279 }, RWAS);
    expect(c.cls).toBe("stocks");
    expect(c.label).toBe("SPDR S&P 500 ETF Trust fund units, tokenized by xStocks");
  });
  it("finds the tracked share from xStocks and Ondo symbols", () => {
    expect(findTracked("TSLAx", RWAS)?.name).toBe("Tesla");
    expect(findTracked("TSLAon", RWAS)?.name).toBe("Tesla");
    expect(findTracked("BONK", RWAS)).toBeNull();
  });
  it("stablecoins and treasuries are cash", () => {
    expect(classify(h({ coingeckoId: "usd-coin" }), { categories: ["Stablecoins"], rank: 6 }, []).cls).toBe("cash");
    expect(classify(h({ coingeckoId: "ondo-us-dollar-yield" }), { categories: ["Tokenized Treasuries"], rank: 200 }, []).cls).toBe("cash");
  });
  it("catches look-alikes using famous tickers", () => {
    expect(isLookalike(h({ symbol: "BTC", coingeckoId: null }))).toBe(true);
    expect(isLookalike(h({ symbol: "$WIF", coingeckoId: "dogwifcoin" }))).toBe(false);
    expect(isLookalike(h({ symbol: "USDC", coingeckoId: "usd-coin" }))).toBe(false);
    expect(classify(h({ symbol: "BTC" }), undefined, []).cls).toBe("lookalike");
  });
  it("ranks decide major crypto vs speculative", () => {
    expect(classify(h({ coingeckoId: "render-token" }), { categories: [], rank: 60 }, []).cls).toBe("crypto");
    expect(classify(h({ coingeckoId: "tiny" }), { categories: [], rank: 4000 }, []).cls).toBe("speculative");
    expect(classify(h({ isNative: true, symbol: "SOL", coingeckoId: "solana" }), undefined, []).cls).toBe("crypto");
  });
});

describe("if sold now with exchange depth", () => {
  it("uses order books first at 2% below market", () => {
    expect(realisableUsd(h({ valueUsd: 1_000_000, exchangeDepthUsd: 25_000_000, reserveUsd: 100_000, coingeckoId: "render-token" }))).toBeCloseTo(980_000);
  });
  it("spills the rest into pool liquidity", () => {
    // 100k via books -> 98k; 100k more into a 200k pool (100k side) -> 50k
    expect(realisableUsd(h({ valueUsd: 200_000, exchangeDepthUsd: 100_000, reserveUsd: 200_000 }))).toBeCloseTo(148_000);
  });
});

describe("visa requirements", () => {
  const flat = (v: number, n = 28) => new Array(n).fill(v);
  it("UK Student London: 9 months x £1,570 held 28 days", () => {
    const r = evaluateRequirement({ ruleId: "uk-student-london", months: 9 }, flat(20000), 0.8)!;
    expect(r.requiredAmount).toBe(14130);
    expect(r.heldAmount).toBe(16000);
    expect(r.verdict).toBe("meets");
  });
  it("too recent when the money arrived inside the 28 days", () => {
    const daily = [...flat(1000, 20), ...flat(30000, 8)];
    const r = evaluateRequirement({ ruleId: "uk-student-outside", months: 9 }, daily, 1)!;
    expect(r.verdict).toBe("too_recent");
    expect(r.daysHeld).toBe(8);
  });
  it("short by the gap to the lowest day", () => {
    const r = evaluateRequirement({ ruleId: "uk-skilled-worker" }, flat(1000), 1)!;
    expect(r.verdict).toBe("short");
    expect(r.shortBy).toBe(270);
  });
  it("France depends on accommodation; Spain has a minimum", () => {
    expect(evaluateRequirement({ ruleId: "schengen-fr", days: 10, accommodation: "none" }, flat(5000), 1)!.requiredAmount).toBe(1200);
    expect(evaluateRequirement({ ruleId: "schengen-fr", days: 10, accommodation: "hosted" }, flat(5000), 1)!.requiredAmount).toBe(325);
    expect(evaluateRequirement({ ruleId: "schengen-es", days: 3 }, flat(5000), 1)!.requiredAmount).toBe(1098.9);
  });
  it("never invents a figure", () => {
    expect(evaluateRequirement({ ruleId: "uk-visitor" }, flat(1), 1)!.verdict).toBe("no_fixed_amount");
    expect(evaluateRequirement({ ruleId: "schengen-it", days: 20 }, flat(1), 1)!.verdict).toBe("no_fixed_amount");
  });
  it("every official rule cites a source and a check date", () => {
    for (const r of RULES.filter((x) => x.group !== "Other")) {
      expect(r.source).toMatch(/^https:\/\/(www\.gov\.uk|home-affairs\.ec\.europa\.eu)\//);
      expect(r.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(ruleById("nope")).toBeUndefined();
  });
});

describe("wallet commitment", () => {
  it("is order-independent and salted", async () => {
    const a = await walletCommitment(["B", "A"], "salt1");
    expect(a).toBe(await walletCommitment(["A", "B"], "salt1"));
    expect(a).not.toBe(await walletCommitment(["A", "B"], "salt2"));
  });
});
