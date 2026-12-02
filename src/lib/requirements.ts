// "Will this get me the visa?" Official funds rules, each with its source and the
// date the figure was checked against that source. Never invent a figure: rules
// without a fixed amount say so.
import type { AssetClassId, RequirementResult } from "./types";

export type Accommodation = "hotel" | "hosted" | "none";

export interface RequirementInput {
  ruleId: string;
  months?: number; // UK Student: months of living costs (1 to 9)
  days?: number; // Schengen: length of stay in days
  entries?: number; // Portugal: number of entries
  accommodation?: Accommodation; // France, Belgium
  amount?: number; // rental / custom: amount required
  currency?: string; // rental / custom: currency of the amount
  accepted?: AssetClassId[]; // classes the reviewer counts (default: all but speculative/look-alike)
}

export interface Rule {
  id: string;
  group: "UK" | "Schengen" | "Other";
  title: string;
  currency: string;
  daysRequired: number; // consecutive days funds must be held (0 = no holding rule in the source)
  source: string;
  sourceName: string;
  checkedOn: string;
  needs: ("months" | "days" | "entries" | "accommodation" | "amount")[];
  /** Returns the amount required, or null when the rule sets no fixed amount for this case. */
  amount(i: RequirementInput): number | null;
  note: (i: RequirementInput) => string;
}

const EU_TABLE = "https://home-affairs.ec.europa.eu/document/download/9bf9a98f-3bd1-4e14-9b39-c9087a08a32f_en?filename=Reference_amounts_table.pdf";
const EU_NAME = "European Commission, Reference amounts for crossing the external border (table dated 8 June 2026)";
const EU_CHECKED = "2026-12-02";
const clamp = (n: number | undefined, lo: number, hi: number, d: number) => Math.min(hi, Math.max(lo, Math.round(n ?? d)));

export const RULES: Rule[] = [
  {
    id: "uk-student-london",
    group: "UK",
    title: "UK Student visa, course in London",
    currency: "gbp",
    daysRequired: 28,
    source: "https://www.gov.uk/student-visa/money",
    sourceName: "GOV.UK, Student visa: money you need",
    checkedOn: "2026-12-02",
    needs: ["months"],
    amount: (i) => 1570 * clamp(i.months, 1, 9, 9),
    note: (i) =>
      `£1,570 a month for ${clamp(i.months, 1, 9, 9)} month(s) of living costs, held for 28 days in a row ending within 31 days of applying. Course fees on your CAS and money for dependants are extra.`,
  },
  {
    id: "uk-student-outside",
    group: "UK",
    title: "UK Student visa, course outside London",
    currency: "gbp",
    daysRequired: 28,
    source: "https://www.gov.uk/student-visa/money",
    sourceName: "GOV.UK, Student visa: money you need",
    checkedOn: "2026-12-02",
    needs: ["months"],
    amount: (i) => 1203 * clamp(i.months, 1, 9, 9),
    note: (i) =>
      `£1,203 a month for ${clamp(i.months, 1, 9, 9)} month(s) of living costs, held for 28 days in a row ending within 31 days of applying. Course fees on your CAS and money for dependants are extra.`,
  },
  {
    id: "uk-skilled-worker",
    group: "UK",
    title: "UK Skilled Worker visa, personal savings",
    currency: "gbp",
    daysRequired: 28,
    source: "https://www.gov.uk/skilled-worker-visa/how-much-it-costs",
    sourceName: "GOV.UK, Skilled Worker visa: how much it costs",
    checkedOn: "2026-12-02",
    needs: [],
    amount: () => 1270,
    note: () =>
      "At least £1,270, held for 28 days in a row, with day 28 within 31 days of applying. Not needed if your sponsor certifies maintenance or you've been in the UK on a valid visa for 12 months.",
  },
  {
    id: "uk-visitor",
    group: "UK",
    title: "UK Standard Visitor visa",
    currency: "gbp",
    daysRequired: 0,
    source: "https://www.gov.uk/standard-visitor",
    sourceName: "GOV.UK, Standard Visitor visa",
    checkedOn: "2026-12-02",
    needs: [],
    amount: () => null,
    note: () => "GOV.UK sets no fixed amount: you must show you can support yourself and any dependants during the trip.",
  },
  {
    id: "schengen-fr",
    group: "Schengen",
    title: "France, short stay",
    currency: "eur",
    daysRequired: 0,
    source: EU_TABLE,
    sourceName: EU_NAME,
    checkedOn: EU_CHECKED,
    needs: ["days", "accommodation"],
    amount: (i) => {
      const d = clamp(i.days, 1, 90, 14);
      const perDay = i.accommodation === "hosted" ? 32.5 : i.accommodation === "none" ? 120 : 65;
      return perDay * d;
    },
    note: (i) =>
      `€65 a day with a hotel booking, €32.50 with proof of accommodation, €120 with none. ${clamp(i.days, 1, 90, 14)} day(s).`,
  },
  {
    id: "schengen-de",
    group: "Schengen",
    title: "Germany, short stay",
    currency: "eur",
    daysRequired: 0,
    source: EU_TABLE,
    sourceName: EU_NAME,
    checkedOn: EU_CHECKED,
    needs: ["days"],
    amount: (i) => 45 * clamp(i.days, 1, 90, 14),
    note: (i) => `€45 a day for ${clamp(i.days, 1, 90, 14)} day(s).`,
  },
  {
    id: "schengen-es",
    group: "Schengen",
    title: "Spain, short stay",
    currency: "eur",
    daysRequired: 0,
    source: EU_TABLE,
    sourceName: EU_NAME,
    checkedOn: EU_CHECKED,
    needs: ["days"],
    amount: (i) => Math.max(122.1 * clamp(i.days, 1, 90, 14), 1098.9),
    note: (i) => `€122.10 a day for ${clamp(i.days, 1, 90, 14)} day(s), and never less than €1,098.90 in total.`,
  },
  {
    id: "schengen-it",
    group: "Schengen",
    title: "Italy, short stay",
    currency: "eur",
    daysRequired: 0,
    source: EU_TABLE,
    sourceName: EU_NAME,
    checkedOn: EU_CHECKED,
    needs: ["days"],
    amount: (i) => (clamp(i.days, 1, 90, 5) <= 5 ? 269.6 : null),
    note: (i) =>
      clamp(i.days, 1, 90, 5) <= 5
        ? "€269.60 in total for a stay of 1 to 5 days."
        : "The EU table gives €269.60 only for stays of 1 to 5 days. For longer stays, check with the Italian consulate.",
  },
  {
    id: "schengen-nl",
    group: "Schengen",
    title: "Netherlands, short stay",
    currency: "eur",
    daysRequired: 0,
    source: EU_TABLE,
    sourceName: EU_NAME,
    checkedOn: EU_CHECKED,
    needs: ["days"],
    amount: (i) => 55 * clamp(i.days, 1, 90, 14),
    note: (i) => `€55 a day for ${clamp(i.days, 1, 90, 14)} day(s).`,
  },
  {
    id: "schengen-pt",
    group: "Schengen",
    title: "Portugal, short stay",
    currency: "eur",
    daysRequired: 0,
    source: EU_TABLE,
    sourceName: EU_NAME,
    checkedOn: EU_CHECKED,
    needs: ["days", "entries"],
    amount: (i) => 75 * clamp(i.entries, 1, 10, 1) + 40 * clamp(i.days, 1, 90, 14),
    note: (i) => `€75 per entry (${clamp(i.entries, 1, 10, 1)}) plus €40 a day for ${clamp(i.days, 1, 90, 14)} day(s).`,
  },
  {
    id: "schengen-be",
    group: "Schengen",
    title: "Belgium, short stay",
    currency: "eur",
    daysRequired: 0,
    source: EU_TABLE,
    sourceName: EU_NAME,
    checkedOn: EU_CHECKED,
    needs: ["days", "accommodation"],
    amount: (i) => (i.accommodation === "hosted" ? 45 : 95) * clamp(i.days, 1, 90, 14),
    note: (i) => `€45 a day staying with a private individual, €95 a day at a hotel. ${clamp(i.days, 1, 90, 14)} day(s).`,
  },
  {
    id: "rental",
    group: "Other",
    title: "Renting a home",
    currency: "usd",
    daysRequired: 0,
    source: "",
    sourceName: "Amount set by the landlord or agent",
    checkedOn: "",
    needs: ["amount"],
    amount: (i) => (i.amount && i.amount > 0 ? i.amount : null),
    note: () => "The amount your landlord or agent asked to see (for example 12 months' rent).",
  },
  {
    id: "custom",
    group: "Other",
    title: "Another amount I was asked for",
    currency: "usd",
    daysRequired: 28,
    source: "",
    sourceName: "Amount set by the requester",
    checkedOn: "",
    needs: ["amount"],
    amount: (i) => (i.amount && i.amount > 0 ? i.amount : null),
    note: () => "The amount you were asked to show, held for 28 days in a row.",
  },
];

export const DEFAULT_ACCEPTED: AssetClassId[] = ["cash", "stocks", "commodities", "crypto"];

export function ruleById(id: string): Rule | undefined {
  return RULES.find((r) => r.id === id);
}

/**
 * Compares a rule with what was actually held.
 * @param dailyUsd value of the accepted classes at each day's close, oldest first, last = today
 * @param usdToRule how many units of the rule's currency one US dollar buys
 */
export function evaluateRequirement(input: RequirementInput, dailyUsd: number[], usdToRule: number): RequirementResult | null {
  const rule = ruleById(input.ruleId);
  if (!rule) return null;
  const currency = rule.needs.includes("amount") ? (input.currency ?? rule.currency).toLowerCase() : rule.currency;
  const required = rule.amount(input);
  const accepted = input.accepted?.length ? input.accepted : DEFAULT_ACCEPTED;
  const daily = dailyUsd.map((v) => v * usdToRule);
  const today = daily.at(-1) ?? 0;
  const window = rule.daysRequired > 0 ? daily.slice(-rule.daysRequired) : [today];
  const held = window.length ? Math.min(...window) : 0;

  const base = {
    ruleId: rule.id,
    title: rule.title,
    currency,
    accepted,
    daysRequired: rule.daysRequired,
    source: rule.source,
    checkedOn: rule.checkedOn,
    note: rule.note(input),
  };

  if (required === null) {
    return { ...base, requiredAmount: 0, heldAmount: round(held), daysHeld: 0, verdict: "no_fixed_amount", shortBy: 0 };
  }

  let daysHeld = 0;
  for (let i = daily.length - 1; i >= 0 && daily[i] >= required; i--) daysHeld++;

  let verdict: RequirementResult["verdict"];
  if (rule.daysRequired > 0 && daily.length < rule.daysRequired) verdict = today >= required ? "too_recent" : "short";
  else if (held >= required) verdict = "meets";
  else if (today >= required) verdict = "too_recent";
  else verdict = "short";

  return {
    ...base,
    requiredAmount: round(required),
    heldAmount: round(held),
    daysHeld,
    verdict,
    shortBy: verdict === "short" ? round(required - held) : 0,
  };
}

const round = (n: number) => Math.round(n * 100) / 100;
