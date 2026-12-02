import { describe, expect, it } from "vitest";
import { mismatches, newCode, validCode, type NewRequest } from "./requests";
import { hit } from "./limit";
import type { SealedDocument } from "./types";

const req: NewRequest = {
  label: "Harbour Lettings",
  requirement: { ruleId: "uk-student-london", months: 9, currency: "gbp" },
  fiat: "gbp",
  seasoningDays: 28,
  disclosure: "totals",
  reviewerLanguage: "en",
};

function doc(over: { fiat?: string; days?: number; requiredAmount?: number; ruleId?: string; accepted?: string[] } = {}): SealedDocument {
  return {
    statement: {
      fiat: over.fiat ?? "gbp",
      seasoning: { days: over.days ?? 28 },
      holdings: [],
      totals: { marketFiat: 20000 },
      requirement: {
        ruleId: over.ruleId ?? "uk-student-london",
        requiredAmount: over.requiredAmount ?? 14130,
        accepted: over.accepted ?? ["cash", "stocks"],
      },
    },
    declaration: {},
  } as unknown as SealedDocument;
}

describe("reviewer requests", () => {
  it("accepts a statement made for the request", () => {
    expect(mismatches(req, doc())).toEqual([]);
  });

  it("refuses a different currency, period, rule or amount", () => {
    expect(mismatches(req, doc({ fiat: "usd" }))[0]).toMatch(/GBP/);
    expect(mismatches(req, doc({ days: 60 }))[0]).toMatch(/28 days/);
    expect(mismatches(req, doc({ ruleId: "uk-skilled-worker" }))[0]).toMatch(/different rule/);
    expect(mismatches(req, doc({ requiredAmount: 1570 }))[0]).toMatch(/different amount/);
  });

  it("refuses asset types the reviewer won't count", () => {
    const strict = { ...req, requirement: { ...req.requirement!, accepted: ["cash" as const] } };
    expect(mismatches(strict, doc({ accepted: ["cash", "crypto"] }))[0]).toMatch(/won't accept/);
  });

  it("refuses a totals-only statement when every asset was asked for", () => {
    expect(mismatches({ ...req, disclosure: "itemised" }, doc())[0]).toMatch(/every asset/);
  });

  it("makes readable, valid codes", () => {
    for (let i = 0; i < 50; i++) expect(validCode(newCode())).toBe(true);
    expect(validCode("abc")).toBe(false);
  });
});

describe("rate limits", () => {
  it("lets the limit through, then asks to wait", async () => {
    const rule = { name: `test-${Math.random()}`, limit: 3, windowSec: 60 };
    for (let i = 0; i < 3; i++) expect(await hit(rule, "me")).toBe(0);
    expect(await hit(rule, "me")).toBeGreaterThan(0);
    expect(await hit(rule, "someone-else")).toBe(0);
  });
});

import { evaluateRequirement, ruleById } from "./requirements";

describe("new country rules", () => {
  it("uses the official figures", () => {
    expect(ruleById("uk-partner-savings")!.amount({ ruleId: "uk-partner-savings" })).toBe(88500);
    expect(ruleById("canada-study")!.amount({ ruleId: "canada-study" })).toBe(23448);
    expect(ruleById("australia-student")!.amount({ ruleId: "australia-student" })).toBe(29710);
    expect(ruleById("nz-student")!.amount({ ruleId: "nz-student", months: 12 })).toBe(20000);
    expect(ruleById("nz-student")!.amount({ ruleId: "nz-student", months: 6 })).toBe(10002);
    expect(ruleById("us-student")!.amount({ ruleId: "us-student" })).toBeNull();
    expect(ruleById("us-student")!.amount({ ruleId: "us-student", amount: 61000 })).toBe(61000);
  });

  it("needs six months of history for the UK partner rule", () => {
    const flat = (n: number) => Array(n).fill(100000);
    expect(evaluateRequirement({ ruleId: "uk-partner-savings" }, flat(90), 1)!.verdict).toBe("too_recent");
    expect(evaluateRequirement({ ruleId: "uk-partner-savings" }, flat(184), 1)!.verdict).toBe("meets");
  });
});
