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
  group: "UK" | "Schengen" | "Study" | "Other";
  /** Largest month count the picker offers (default 9). */
  monthsMax?: number;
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

/** A Schengen short-stay rule from the EU table: a daily rate, or a custom formula on the number of days. */
function perDay(
  id: string,
  title: string,
  currency: string,
  rate: number,
  total: (days: number) => number = (d) => rate * d,
  words: (days: number) => string = (d) => `${currency === "eur" ? "€" : currency.toUpperCase() + " "}${rate.toLocaleString("en")} a day for ${d} day(s).`,
): Rule {
  const days = (i: RequirementInput) => clamp(i.days, 1, 90, 14);
  return {
    id,
    group: "Schengen",
    title,
    currency,
    daysRequired: 0,
    source: EU_TABLE,
    sourceName: EU_NAME,
    checkedOn: "2026-12-10",
    needs: ["days"],
    amount: (i) => total(days(i)),
    note: (i) => words(days(i)),
  };
}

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
    id: "uk-partner-savings",
    group: "UK",
    title: "UK partner or spouse visa, savings only",
    currency: "gbp",
    daysRequired: 184,
    source: "https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-fm-family-members",
    sourceName: "GOV.UK, Immigration Rules Appendix FM (E-ECP.3.1) and Appendix FM-SE",
    checkedOn: "2026-12-02",
    needs: [],
    // £16,000 plus 2.5 times the whole £29,000 income requirement, when there is no income to count
    amount: () => 16000 + 2.5 * 29000,
    note: () =>
      "With no income counted: £16,000 plus 2.5 times the £29,000 income requirement, held throughout the 6 months before applying. The rules count cash savings in a bank account; money moved from investments in that time can count if you owned it for the whole 6 months, which is what this statement shows.",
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
  // Added 10 Dec 2026 from the same EU table (dated 8 June 2026), adult rates only.
  // Left out on purpose: Austria, Cyprus, Finland (case by case), Bulgaria, Liechtenstein
  // and Norway (wording too loose to compute), Iceland (ISK has no CoinGecko rate).
  {
    id: "schengen-hr",
    group: "Schengen",
    title: "Croatia, short stay",
    currency: "eur",
    daysRequired: 0,
    source: EU_TABLE,
    sourceName: EU_NAME,
    checkedOn: "2026-12-10",
    needs: ["days", "accommodation"],
    amount: (i) => (i.accommodation === "none" ? 70 : 30) * clamp(i.days, 1, 90, 14),
    note: (i) =>
      `€70 a day, or €30 a day with a certified letter of guarantee from Croatia, a tourist booking or a similar document. ${clamp(i.days, 1, 90, 14)} day(s).`,
  },
  perDay("schengen-cz", "Czechia, short stay", "czk", 0, (d) => (d <= 30 ? 1565 * d : 46950 + 6260 * Math.floor(d / 30)), (d) =>
    d <= 30 ? `CZK 1,565 a day for ${d} day(s), for stays up to 30 days.` : `CZK 46,950 plus CZK 6,260 for each whole month, for stays over 30 days (${d} days).`,
  ),
  perDay("schengen-dk", "Denmark, short stay", "dkk", 350),
  perDay("schengen-ee", "Estonia, short stay", "eur", 70),
  perDay("schengen-gr", "Greece, short stay", "eur", 50, (d) => (d <= 5 ? 300 : 50 * d), (d) =>
    d <= 5 ? "€300 for a stay of up to 5 days." : `€50 a day for ${d} day(s).`,
  ),
  perDay("schengen-hu", "Hungary, short stay", "eur", 40),
  perDay("schengen-lv", "Latvia, short stay", "eur", 14, (d) => (d > 30 ? Math.max(14 * d, 700) : 14 * d), (d) =>
    d > 30 ? `€14 a day for ${d} days, and no less than €700 for stays over 30 days.` : `€14 a day for ${d} day(s).`,
  ),
  perDay("schengen-lt", "Lithuania, short stay", "eur", 50),
  perDay("schengen-lu", "Luxembourg, short stay", "eur", 67),
  perDay("schengen-mt", "Malta, short stay", "eur", 48),
  perDay("schengen-pl", "Poland, short stay", "pln", 75, (d) => (d <= 4 ? 300 : 75 * d), (d) =>
    d <= 4 ? "PLN 300 for a stay of up to 4 days." : `PLN 75 a day for ${d} days.`,
  ),
  perDay("schengen-ro", "Romania, short stay", "eur", 50, (d) => Math.max(50 * d, 500), (d) => `€50 a day for ${d} day(s), and no less than €500 in total.`),
  perDay("schengen-sk", "Slovakia, short stay", "eur", 56),
  perDay("schengen-si", "Slovenia, short stay", "eur", 70),
  perDay("schengen-se", "Sweden, short stay", "sek", 700),
  perDay("schengen-ch", "Switzerland, short stay", "chf", 100),

  {
    id: "canada-study",
    group: "Study",
    title: "Canada study permit, outside Quebec",
    currency: "cad",
    daysRequired: 0,
    source: "https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/financial-support.html",
    sourceName: "Government of Canada, Study permit: proof of financial support",
    checkedOn: "2026-12-02",
    needs: [],
    amount: () => 23448,
    note: () =>
      "CAN$23,448 for a year of living costs for one student, for applications from 1 September 2026. Tuition and travel are extra. Quebec sets its own amount.",
  },
  {
    id: "australia-student",
    group: "Study",
    title: "Australia Student visa (subclass 500)",
    currency: "aud",
    daysRequired: 0,
    source: "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500",
    sourceName: "Australian Department of Home Affairs, Student visa (subclass 500)",
    checkedOn: "2026-12-02",
    needs: [],
    amount: () => 29710,
    note: () =>
      "AUD29,710 for 12 months of living costs for the student. The first year of course fees, travel, and costs for any family coming with you are extra.",
  },
  {
    id: "nz-student",
    group: "Study",
    title: "New Zealand student visa, tertiary or English study",
    currency: "nzd",
    daysRequired: 0,
    monthsMax: 12,
    source: "https://www.immigration.govt.nz/process-to-apply/applying-for-a-visa/providing-evidence-and-documents-to-support-your-visa-application/student-fund-requirements/",
    sourceName: "Immigration New Zealand, Student fund requirements",
    checkedOn: "2026-12-02",
    needs: ["months"],
    amount: (i) => {
      const m = clamp(i.months, 1, 12, 12);
      return m >= 12 ? 20000 : 1667 * m;
    },
    note: (i) => {
      const m = clamp(i.months, 1, 12, 12);
      return m >= 12
        ? "NZD 20,000 for each year of study of a year or more. Tuition is extra."
        : `NZD 1,667 a month for ${m} month(s) of study. Tuition is extra.`;
    },
  },
  {
    id: "us-student",
    group: "Study",
    title: "US student visa (F-1), amount on your I-20",
    currency: "usd",
    daysRequired: 0,
    source: "https://studyinthestates.dhs.gov/students/prepare/financial-ability",
    sourceName: "US Department of Homeland Security, Study in the States: financial ability",
    checkedOn: "2026-12-02",
    needs: ["amount"],
    amount: (i) => (i.amount && i.amount > 0 ? i.amount : null),
    note: () =>
      "The US sets no fixed figure: you need enough to cover tuition and living costs for your studies. Enter the amount your school asked you to show for your I-20.",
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
    id: "bank-source",
    group: "Other",
    title: "Cashing out to my bank (source of funds)",
    currency: "gbp",
    daysRequired: 0,
    source: "https://www.gov.uk/hmrc-internal-manuals/economic-crime-supervision-handbook/ecsh33358",
    sourceName: "HMRC, Economic Crime Supervision Handbook: source of funds and source of wealth",
    checkedOn: "2026-12-13",
    needs: ["amount"],
    amount: (i) => (i.amount && i.amount > 0 ? i.amount : null),
    note: () =>
      "The amount you plan to move to your bank. Banks have to ask where money came from before they accept it, and HMRC lists crypto wallets as evidence of wealth. This statement shows every deposit traced to a purchase, an exchange, your own wallet or a source you name.",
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
