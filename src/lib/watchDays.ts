// "Still held": the daily record kept for an issued statement. Pure helpers, safe
// for the browser; fetching lives in watch.ts (server only).
import type { AssetClassId } from "./types";

export interface WatchDay {
  day: number; // UTC day start, unix s
  at: number; // when this check ran
  valueFiat: number; // worth today in the statement currency (look-alikes excluded)
  ruleAmount: number | null; // accepted classes, in the rule's currency
  meets: boolean | null; // ruleAmount >= requiredAmount, when a rule with an amount applies
}

export interface WatchRule {
  title: string;
  currency: string;
  requiredAmount: number;
  accepted: AssetClassId[];
}

export interface WatchEntry {
  attestation: string;
  cluster: string;
  wallets: string[]; // server only, never returned to the browser
  fiat: string;
  issuedAt: number;
  expiresAt: number;
  baselineFiat: number; // worth when issued
  rule: WatchRule | null;
  days: WatchDay[];
  lastChecked: number;
}

/** What the check page receives: everything except the wallet list. */
export type PublicWatch = Omit<WatchEntry, "wallets"> & { summary: WatchSummary };

export interface WatchSummary {
  checkedDays: number;
  status: "held" | "dropped" | "below_at_issue" | "no_rule" | "not_checked";
  firstDropDay: number | null;
  lowestFiat: number | null;
  latestFiat: number | null;
}

const DAY = 86_400;

/** Adds or replaces the record for that UTC day, oldest first. */
export function recordDay(days: WatchDay[], rec: WatchDay): WatchDay[] {
  const out = days.filter((d) => d.day !== rec.day);
  out.push(rec);
  out.sort((a, b) => a.day - b.day);
  return out.slice(-400);
}

export function dayOf(ts: number): number {
  return Math.floor(ts / DAY) * DAY;
}

export function summarize(e: Pick<WatchEntry, "days" | "rule">): WatchSummary {
  const days = e.days;
  if (!days.length) return { checkedDays: 0, status: "not_checked", firstDropDay: null, lowestFiat: null, latestFiat: null };
  const drop = days.find((d) => d.meets === false);
  const belowAtIssue = days[0].meets === false;
  const lowest = Math.min(...days.map((d) => d.valueFiat));
  const hasRule = !!e.rule && e.rule.requiredAmount > 0;
  return {
    checkedDays: days.length,
    status: !hasRule ? "no_rule" : belowAtIssue ? "below_at_issue" : drop ? "dropped" : "held",
    firstDropDay: drop?.day ?? null,
    lowestFiat: lowest,
    latestFiat: days[days.length - 1].valueFiat,
  };
}

export function toPublic(e: WatchEntry): PublicWatch {
  const { wallets: _w, ...rest } = e;
  void _w;
  return { ...rest, summary: summarize(e) };
}
