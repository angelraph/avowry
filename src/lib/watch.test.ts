import { describe, expect, it } from "vitest";
import { dayOf, recordDay, summarize, toPublic, type WatchDay, type WatchEntry } from "./watchDays";

const D = 86_400;
const d0 = dayOf(Date.UTC(2026, 11, 1) / 1000);
const rec = (i: number, valueFiat: number, meets: boolean | null): WatchDay => ({ day: d0 + i * D, at: d0 + i * D + 3600, valueFiat, ruleAmount: valueFiat, meets });
const rule = { title: "UK Student", currency: "gbp", requiredAmount: 13_000, accepted: ["cash" as const, "crypto" as const] };

describe("still held record", () => {
  it("keeps one record per day, oldest first, replacing a same-day check", () => {
    let days: WatchDay[] = [];
    days = recordDay(days, rec(1, 100, null));
    days = recordDay(days, rec(0, 90, null));
    days = recordDay(days, { ...rec(1, 120, null), at: d0 + D + 7200 });
    expect(days.map((d) => d.valueFiat)).toEqual([90, 120]);
  });

  it("says held when every day met the rule", () => {
    const s = summarize({ rule, days: [rec(0, 14_000, true), rec(1, 13_500, true)] });
    expect(s).toMatchObject({ status: "held", checkedDays: 2, lowestFiat: 13_500, latestFiat: 13_500, firstDropDay: null });
  });

  it("reports the first day the funds fell below the rule", () => {
    const s = summarize({ rule, days: [rec(0, 14_000, true), rec(1, 2_000, false), rec(2, 14_000, true)] });
    expect(s.status).toBe("dropped");
    expect(s.firstDropDay).toBe(d0 + D);
  });

  it("doesn't call it a drop when the rule wasn't met at issue", () => {
    const s = summarize({ rule, days: [rec(0, 500, false), rec(1, 500, false)] });
    expect(s.status).toBe("below_at_issue");
  });

  it("has no verdict without a rule amount", () => {
    expect(summarize({ rule: null, days: [rec(0, 10, null)] }).status).toBe("no_rule");
    expect(summarize({ rule: null, days: [] }).status).toBe("not_checked");
  });

  it("never sends the wallet list to the browser", () => {
    const e: WatchEntry = {
      attestation: "A",
      cluster: "devnet",
      wallets: ["secret-wallet"],
      fiat: "gbp",
      issuedAt: d0,
      expiresAt: d0 + 30 * D,
      baselineFiat: 14_000,
      rule,
      days: [rec(0, 14_000, true)],
      lastChecked: d0,
    };
    const p = toPublic(e);
    expect("wallets" in p).toBe(false);
    expect(JSON.stringify(p)).not.toContain("secret-wallet");
    expect(p.summary.status).toBe("held");
  });
});
