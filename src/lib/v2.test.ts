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
      expect(r.source).toMatch(
        /^https:\/\/(www\.gov\.uk|home-affairs\.ec\.europa\.eu|www\.canada\.ca|immi\.homeaffairs\.gov\.au|www\.immigration\.govt\.nz|studyinthestates\.dhs\.gov)\//,
      );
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

describe("exchange deposits and cost basis", () => {
  it("labels a deposit from a verified exchange wallet", async () => {
    const { traceHolding } = await import("./engine/provenance");
    const coinbase = "H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS";
    const p = traceHolding({
      holding: h({ wallet: "W", address: "USDC", symbol: "USDC", amount: 100, priceUsd: 1, valueUsd: 100, coingeckoId: "usd-coin" }),
      transfers: [{ wallet: "W", txHash: "t", timestamp: 1, direction: "in", token: "USDC", amount: 100, from: coinbase, to: "W", symbol: "USDC" }],
      trades: [],
      nativeDeltas: [],
      ownWallets: ["W"],
      labels: { [coinbase]: "something the holder typed" },
      prices: new Map(),
    });
    expect(p.shares).toEqual([{ origin: "exchange", valueUsd: 100 }]);
    expect(p.events[0].label).toBe("Coinbase");
  });

  it("works out cost basis from the average buy price", async () => {
    const { buildStatement } = await import("./engine/statement");
    const s = buildStatement({
      wallets: ["W"],
      holdings: [h({ amount: 10, priceUsd: 50, valueUsd: 500, avgBuyUsd: 40, coingeckoId: "x" }), h({ address: "B", amount: 1, valueUsd: 500, coingeckoId: "y" })],
      transfers: [],
      trades: [],
      nativeDeltas: [],
      prices: new Map(),
      usdToFiat: 1,
      fiat: "usd",
      purpose: "other",
      disclosure: "itemised",
      seasoningDays: 28,
      labels: {},
      notes: [],
      now: 1796126400,
      walletCommitment: { salt: "s", hash: "h" },
    });
    expect(s.costBasis).toEqual({ costUsd: 400, valueUsd: 500, coveredShare: 0.5 });
    expect(s.holdings.find((x) => x.address === "A")?.costBasisUsd).toBe(400);
  });
});

describe("reviewer-language summaries", () => {
  it("writes the French summary with French money formatting", async () => {
    const { buildStatement } = await import("./engine/statement");
    const { translatedSummary } = await import("./i18n");
    const s = buildStatement({
      wallets: ["W"],
      holdings: [h({ amount: 2000, priceUsd: 1, valueUsd: 2000, coingeckoId: "usd-coin" })],
      transfers: [],
      trades: [],
      nativeDeltas: [],
      prices: new Map(),
      usdToFiat: 0.92,
      fiat: "eur",
      purpose: "visa",
      disclosure: "totals",
      seasoningDays: 28,
      labels: {},
      notes: [],
      now: 1796126400,
      walletCommitment: { salt: "s", hash: "h" },
      requirement: { ruleId: "schengen-fr", days: 10, accommodation: "hotel" },
      usdToRequirement: 0.92,
      reviewerLanguage: "fr",
    });
    const t = translatedSummary(s, "fr")!;
    expect(s.reviewerLanguage).toBe("fr");
    expect(t.title).toBe("Résumé en français");
    expect(t.text).toContain("Satisfait à l'exigence de ressources");
    expect(t.text).toMatch(/650\s?€/);
    expect(translatedSummary(s, "en")).toBeNull();
  });
});

describe("ethereum wallets", () => {
  it("verifies a real personal_sign signature and rejects a forged one", async () => {
    const { privateKeyToAccount, generatePrivateKey } = await import("viem/accounts");
    const { verifyWalletSignature } = await import("./declaration");
    const acct = privateKeyToAccount(generatePrivateKey());
    const msg = "Avowry declaration test";
    const sig = await acct.signMessage({ message: msg });
    expect(await verifyWalletSignature(msg, acct.address.toLowerCase(), sig)).toBe(true);
    expect(await verifyWalletSignature("something else", acct.address.toLowerCase(), sig)).toBe(false);
  }, 30_000); // loading viem's crypto is slow on a busy machine
  it("normalises EVM addresses and keeps Solana ones as they are", async () => {
    const { normalizeWallet, txUrl } = await import("./chains");
    expect(normalizeWallet("0xAbCdEf0000000000000000000000000000000001")).toBe("0xabcdef0000000000000000000000000000000001");
    expect(normalizeWallet("E9LBfA9FkqXnNF86WqN4fQJmDNUEevJruvGUJ1tPDA8E")).toBe("E9LBfA9FkqXnNF86WqN4fQJmDNUEevJruvGUJ1tPDA8E");
    expect(txUrl("base", "0x1")).toBe("https://basescan.org/tx/0x1");
  });
});
