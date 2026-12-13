import { describe, expect, it } from "vitest";
import { evaluateRequirement, ruleById } from "./requirements";

describe("cashing out to a bank (source of funds)", () => {
  it("has an official source and checks the amount the holder plans to move", () => {
    const r = ruleById("bank-source")!;
    expect(r.source).toMatch(/^https:\/\/www\.gov\.uk\//);
    expect(r.daysRequired).toBe(0);
    const ok = evaluateRequirement({ ruleId: "bank-source", amount: 5000, currency: "gbp" }, [7000, 7000], 0.8)!;
    expect(ok.verdict).toBe("meets");
    const short = evaluateRequirement({ ruleId: "bank-source", amount: 9000, currency: "gbp" }, [7000, 7000], 0.8)!;
    expect(short.verdict).toBe("short");
    expect(short.shortBy).toBeCloseTo(3400);
  });
});
