import { describe, expect, it } from "vitest";
import { computeStress, worstFall } from "./stress";
import { DAY, dayStart } from "./seasoning";
import type { PriceHistory } from "../types";

const now = dayStart(Date.UTC(2026, 11, 9) / 1000);

/** A year of daily closes from a function of days-ago. */
function series(f: (daysAgo: number) => number, days = 365): Map<number, number> {
  const m = new Map<number, number>();
  for (let i = 0; i <= days; i++) m.set(now - i * DAY, f(i));
  return m;
}

describe("worst 28-day fall", () => {
  it("is zero for a price that never fell", () => {
    expect(worstFall(series((i) => 1000 - i), now)!.fall).toBe(0);
  });

  it("finds the worst four weeks", () => {
    // flat at 100, then a drop to 60 over days 200..172 ago, then flat again
    const s = series((i) => (i > 200 ? 100 : i < 172 ? 60 : 100 - ((200 - i) / 28) * 40));
    const w = worstFall(s, now)!;
    expect(w.fall).toBeCloseTo(-0.4, 5);
    expect(w.from).toBe(now - 200 * DAY);
  });

  it("refuses to judge with too little history", () => {
    expect(worstFall(series(() => 1, 90), now)).toBeNull();
    expect(worstFall(undefined, now)).toBeNull();
  });
});

describe("price-fall check", () => {
  const prices: PriceHistory = new Map([
    ["BTC", series((i) => (i > 100 ? 100 : i < 72 ? 75 : 100 - ((100 - i) / 28) * 25))], // worst -25%
  ]);

  it("counts cash as no fall and applies each asset's own fall", () => {
    const r = computeStress({
      items: [
        { symbol: "USDC", cls: "cash", realisableUsd: 10_000, key: "USDC" },
        { symbol: "BTC", cls: "crypto", realisableUsd: 10_000, key: "BTC" },
      ],
      prices,
      now,
      usdToFiat: 0.8,
    })!;
    expect(r.todayUsd).toBe(20_000);
    expect(r.stressedUsd).toBe(17_500);
    expect(r.stressedFiat).toBe(14_000);
    expect(r.falls[0]).toMatchObject({ symbol: "BTC", fallPct: -25 });
  });

  it("counts a token without a year of history as zero, never a guess", () => {
    const r = computeStress({
      items: [{ symbol: "NEW", cls: "speculative", realisableUsd: 5_000, key: "NEW" }],
      prices,
      now,
      usdToFiat: 1,
    })!;
    expect(r.stressedUsd).toBe(0);
    expect(r.noHistory).toEqual(["NEW"]);
  });

  it("says whether the rule would still be met, counting only accepted classes", () => {
    const base = {
      prices,
      now,
      usdToFiat: 1,
      items: [
        { symbol: "USDC", cls: "cash" as const, realisableUsd: 10_000, key: "USDC" },
        { symbol: "BTC", cls: "crypto" as const, realisableUsd: 10_000, key: "BTC" },
      ],
    };
    const meets = computeStress({ ...base, rule: { requiredAmount: 17_000, accepted: ["cash", "crypto"], usdToRule: 1, currency: "usd" } })!;
    expect(meets.rule).toMatchObject({ stressedAmount: 17_500, stillMeets: true });
    const cashOnly = computeStress({ ...base, rule: { requiredAmount: 17_000, accepted: ["cash"], usdToRule: 1, currency: "usd" } })!;
    expect(cashOnly.rule).toMatchObject({ stressedAmount: 10_000, stillMeets: false });
  });

  it("never counts look-alikes", () => {
    expect(computeStress({ items: [{ symbol: "USDC", cls: "lookalike", realisableUsd: 50, key: "x" }], prices, now, usdToFiat: 1 })).toBeNull();
  });
});
