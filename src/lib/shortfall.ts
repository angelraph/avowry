// When a statement doesn't meet the chosen rule: why, in plain words, and what the
// holder can actually do. Built only from the statement's own figures; shown to the
// holder in the builder, never to the reviewer.
import { CLASS_LABEL } from "./assetClass";
import { money } from "./format";
import { ruleById, type RequirementInput } from "./requirements";
import type { Statement } from "./types";

export interface Tip {
  title: string;
  body: string;
}

export function shortfallTips(s: Statement, input: RequirementInput | null): { gap: string; tips: Tip[] } | null {
  const r = s.requirement;
  if (!r || (r.verdict !== "short" && r.verdict !== "too_recent")) return null;
  const rate = r.usdToRule ?? (r.currency === s.fiat ? s.usdToFiat : null);
  const m = (n: number) => money(n, r.currency);
  const rule = ruleById(r.ruleId);
  const tips: Tip[] = [];

  const accepted = new Set(r.accepted);
  const todayAcceptedUsd = s.classes.filter((c) => accepted.has(c.cls)).reduce((a, c) => a + c.valueUsd, 0);
  const left = s.classes.filter((c) => !accepted.has(c.cls) && c.cls !== "lookalike" && c.realisableUsd >= 1);
  const leftUsd = left.reduce((a, c) => a + c.realisableUsd, 0);

  if (r.verdict === "too_recent")
    tips.push({
      title: "The money arrived too recently",
      body: `You have enough now, but the rule asks for it to be held for ${r.daysRequired} days in a row and you're at ${r.daysHeld}. Keep it in the same wallets and make the statement again in ${Math.max(1, r.daysRequired - r.daysHeld)} day(s).`,
    });
  else if (rate && r.daysRequired > 0 && todayAcceptedUsd * rate >= r.requiredAmount)
    tips.push({
      title: "You hold enough today, but not on every day",
      body: `Today you hold about ${m(todayAcceptedUsd * rate)} in what this rule counts, but the rule looks at your lowest balance over the last ${s.seasoning.days} days, which was ${m(r.heldAmount)}. Money counts from the day it arrived.`,
    });

  if (rate && leftUsd * rate >= 1)
    tips.push({
      title: `${m(leftUsd * rate)} isn't counted for this rule`,
      body: `It's held in ${left.map((c) => CLASS_LABEL[c.cls].toLowerCase()).join(" and ")}. Under "Count towards the rule" you can include them${leftUsd * rate >= r.shortBy && r.shortBy > 0 ? ", which would cover the gap" : ""}. The reviewer will see that you did, and those tokens count only at what they'd fetch if sold now.`,
    });

  if (rule?.needs.includes("accommodation") && input?.accommodation !== "hosted")
    tips.push({
      title: "Check where you'll stay",
      body: "The amount depends on accommodation. With a host or other proof of accommodation it's lower, so pick the option that matches your trip.",
    });
  if (rule?.needs.includes("days"))
    tips.push({ title: "Check the length of stay", body: "The amount is per day. Make sure the number of days matches your trip, not more." });
  if (rule?.needs.includes("months"))
    tips.push({ title: "Check the number of months", body: "The amount is per month of the course, up to the rule's limit. Make sure it matches your offer letter." });

  tips.push({
    title: "Add another wallet you own",
    body: "Funds in your other Solana, Ethereum or Base wallets count too. Prove each one with a free signature.",
  });
  tips.push({
    title: "You can still issue it",
    body: "The statement records the facts as they are and says so plainly. The reviewer makes the decision, not Avowry.",
  });

  const gap = r.verdict === "short" && r.shortBy > 0 ? `${m(r.shortBy)} short of ${m(r.requiredAmount)}` : `${r.daysHeld} of ${r.daysRequired} days held`;
  return { gap, tips };
}
