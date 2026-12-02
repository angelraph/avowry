// Plain-language description of a reviewer request, shared by the server and the browser.
import { DEFAULT_ACCEPTED, ruleById, type RequirementInput } from "./requirements";
import { money } from "./format";
import type { AssetClassId } from "./types";

export interface RequestLike {
  label: string;
  requirement?: RequirementInput | null;
  fiat: string;
  seasoningDays: number;
  disclosure: "totals" | "itemised";
}

const CLASS_WORDS: Record<AssetClassId, string> = {
  cash: "cash equivalents",
  stocks: "tokenized stocks and funds",
  commodities: "tokenized gold and commodities",
  crypto: "major crypto",
  speculative: "small, thinly traded tokens",
  lookalike: "look-alike tokens",
};

export function requestTitle(r: RequestLike): string {
  const rule = r.requirement ? ruleById(r.requirement.ruleId) : undefined;
  return rule?.title ?? "Proof of funds";
}

/** "£14,130 held every day for 28 days" or null when the rule sets no amount. */
export function requestAmount(r: RequestLike): string | null {
  if (!r.requirement) return null;
  const rule = ruleById(r.requirement.ruleId);
  if (!rule) return null;
  const amount = rule.amount(r.requirement);
  if (amount === null) return null;
  const cur = rule.needs.includes("amount") ? (r.requirement.currency ?? r.fiat) : rule.currency;
  const days = rule.daysRequired || r.seasoningDays;
  return `${money(amount, cur)} held every day for ${days} days`;
}

export function requestLines(r: RequestLike): string[] {
  const accepted = r.requirement?.accepted?.length ? r.requirement.accepted : DEFAULT_ACCEPTED;
  const lines = [
    `Amounts in ${r.fiat.toUpperCase()}, looking back ${r.seasoningDays} days`,
    r.disclosure === "itemised" ? "Every asset and transaction listed" : "Totals only",
  ];
  if (r.requirement) lines.push(`Counts ${accepted.map((c) => CLASS_WORDS[c]).join(", ")}`);
  return lines;
}
