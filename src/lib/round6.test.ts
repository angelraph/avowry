import { describe, expect, it } from "vitest";
import bs58 from "bs58";
import { ruleById } from "./requirements";
import { base58Signature } from "./actions";
import { shortfallTips } from "./shortfall";
import type { Statement } from "./types";

describe("new Schengen rules (EU table, 8 June 2026)", () => {
  const amt = (id: string, days: number, extra = {}) => ruleById(id)!.amount({ ruleId: id, days, ...extra });
  it("uses the table's figures", () => {
    expect(amt("schengen-cz", 10)).toBe(15650);
    expect(amt("schengen-cz", 61)).toBe(46950 + 2 * 6260);
    expect(amt("schengen-gr", 4)).toBe(300);
    expect(amt("schengen-gr", 10)).toBe(500);
    expect(amt("schengen-lv", 31)).toBe(700);
    expect(amt("schengen-pl", 3)).toBe(300);
    expect(amt("schengen-pl", 10)).toBe(750);
    expect(amt("schengen-ro", 5)).toBe(500);
    expect(amt("schengen-ch", 7)).toBe(700);
    expect(ruleById("schengen-se")!.currency).toBe("sek");
    expect(amt("schengen-hr", 10, { accommodation: "none" })).toBe(700);
    expect(amt("schengen-hr", 10, { accommodation: "hotel" })).toBe(300);
  });
});

describe("Blink signatures", () => {
  const raw = new Uint8Array(64).map((_, i) => i + 1);
  it("keeps base58 and converts base64", () => {
    expect(base58Signature(bs58.encode(raw))).toBe(bs58.encode(raw));
    expect(base58Signature(Buffer.from(raw).toString("base64"))).toBe(bs58.encode(raw));
  });
});

describe("shortfall help", () => {
  const base = {
    fiat: "eur",
    usdToFiat: 0.9,
    seasoning: { days: 28 },
    classes: [
      { cls: "cash", valueUsd: 500, realisableUsd: 500 },
      { cls: "speculative", valueUsd: 800, realisableUsd: 600 },
    ],
    requirement: {
      ruleId: "schengen-fr",
      currency: "eur",
      requiredAmount: 910,
      heldAmount: 450,
      shortBy: 460,
      daysRequired: 0,
      daysHeld: 28,
      verdict: "short",
      accepted: ["cash", "stocks", "commodities", "crypto"],
      usdToRule: 0.9,
    },
  } as unknown as Statement;

  it("explains the gap and the uncounted tokens", () => {
    const h = shortfallTips(base, { ruleId: "schengen-fr", days: 14, accommodation: "hotel" })!;
    expect(h.gap).toContain("short of");
    expect(h.tips.some((t) => t.title.includes("isn't counted") && t.body.includes("cover the gap"))).toBe(true);
    expect(h.tips.some((t) => t.title === "Check where you'll stay")).toBe(true);
  });

  it("says nothing when the rule is met", () => {
    const met = { ...base, requirement: { ...base.requirement!, verdict: "meets" } } as Statement;
    expect(shortfallTips(met, null)).toBeNull();
  });
});
