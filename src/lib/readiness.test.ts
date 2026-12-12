import { describe, expect, it } from "vitest";
import { readiness, readyIcs } from "./readiness";
import type { Statement } from "./types";

const NOW = 1_797_000_000;
const DAY = 86400;

function statement(p: {
  verdict: "meets" | "short" | "too_recent" | "no_fixed_amount";
  cash: number;
  crypto: number;
  required: number;
  daysRequired?: number;
  daysHeld?: number;
  stressed?: number;
  speculative?: number;
}): Statement {
  return {
    fiat: "gbp",
    usdToFiat: 0.8,
    issuedAt: NOW,
    classes: [
      { cls: "cash", valueUsd: p.cash, realisableUsd: p.cash },
      { cls: "crypto", valueUsd: p.crypto, realisableUsd: p.crypto },
      { cls: "speculative", valueUsd: p.speculative ?? 0, realisableUsd: p.speculative ?? 0 },
    ],
    requirement: {
      ruleId: "uk-student-london",
      title: "UK Student visa, course in London",
      currency: "gbp",
      requiredAmount: p.required,
      heldAmount: 0,
      daysRequired: p.daysRequired ?? 28,
      daysHeld: p.daysHeld ?? 0,
      accepted: ["cash", "stocks", "commodities", "crypto"],
      verdict: p.verdict,
      shortBy: 0,
      usdToRule: 0.8,
    },
    stress:
      p.stressed === undefined
        ? undefined
        : {
            falls: [{ symbol: "SOL", fallPct: -40, from: NOW - 100 * DAY, valueUsd: p.crypto }],
            rule: { currency: "gbp", requiredAmount: p.required, stressedAmount: p.stressed, stillMeets: p.stressed >= p.required },
          },
  } as unknown as Statement;
}

describe("Ready by", () => {
  it("ready now, safe in a bad month", () => {
    // £8,000 cash + £8,000 crypto; a 40% fall leaves £8,000 + £4,800
    const r = readiness(statement({ verdict: "meets", cash: 10_000, crypto: 10_000, required: 12_000, daysHeld: 40, stressed: 12_800 }))!;
    expect(r.status).toBe("ready");
    expect(r.readyOn).toBe(NOW);
    expect(r.stress!.safe).toBe(true);
    expect(r.stress!.worst).toEqual({ symbol: "SOL", fallPct: -40 });
  });

  it("waiting: counts the days left and suggests a buffer", () => {
    // counted £16,000; required £14,130; a bad month leaves £8,000 + £4,800 = £12,800
    const r = readiness(statement({ verdict: "too_recent", cash: 10_000, crypto: 10_000, required: 14_130, daysHeld: 12, stressed: 12_800 }))!;
    expect(r.status).toBe("waiting");
    expect(r.daysLeft).toBe(16);
    expect(r.readyOn).toBe(NOW + 16 * DAY);
    expect(r.stress!.safe).toBe(false);
    expect(r.stress!.addStable).toBe(1_330);
    // each £1 of crypto moved to stablecoins saves 40p: 1,330 / 0.4 = 3,325, rounded up to 3,330
    expect(r.stress!.moveToStable).toBe(3_330);
  });

  it("short: tops up from today's value, then waits the full period", () => {
    const r = readiness(statement({ verdict: "short", cash: 5_000, crypto: 5_000, required: 14_130, speculative: 2_500 }))!;
    expect(r.status).toBe("short");
    expect(r.today).toBe(8_000);
    expect(r.topUp).toBe(6_130);
    expect(r.readyOn).toBe(NOW + 28 * DAY);
    expect(r.uncounted).toBe(2_000);
  });

  it("no holding period: ready the same day once topped up", () => {
    const r = readiness(statement({ verdict: "short", cash: 500, crypto: 0, required: 910, daysRequired: 0 }))!;
    expect(r.topUp).toBe(510);
    expect(r.readyOn).toBe(NOW);
  });

  it("nothing to plan without a fixed amount", () => {
    expect(readiness(statement({ verdict: "no_fixed_amount", cash: 1, crypto: 1, required: 0 }))).toBeNull();
  });

  it("writes a calendar file with a reminder 2 days before", () => {
    const ics = readyIcs({ readyOn: Date.UTC(2027, 0, 6) / 1000, title: "Make your Avowry statement", detail: "UK Student visa", url: "https://avowry.vercel.app/app/new" });
    expect(ics).toContain("DTSTART;VALUE=DATE:20270106");
    expect(ics).toContain("TRIGGER:-P2D");
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
  });
});
