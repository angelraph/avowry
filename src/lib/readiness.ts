// "Ready by": when the holder will meet the rule they picked, how much more they need,
// and whether a month like the worst of the past year would push them under it.
// Built only from the statement's own figures (CoinGecko prices and history).
// A plan from past data, never a forecast. Shown to the holder only.
import type { Statement } from "./types";

const DAY = 86400;

export interface Readiness {
  status: "ready" | "waiting" | "short";
  currency: string;
  required: number;
  /** what the rule counts today, in the rule currency */
  today: number;
  daysRequired: number;
  daysHeld: number;
  /** unix seconds: the day the rule is met if nothing moves (after the top-up, when short) */
  readyOn: number;
  daysLeft: number;
  /** extra needed today, in the rule currency (0 unless short) */
  topUp: number;
  /** tokens the holder left out of the rule, valued if sold now */
  uncounted: number;
  /** null when there's no price history to judge a bad month */
  stress: {
    worst: { symbol: string; fallPct: number } | null;
    /** what the counted funds would be after a worst-month fall */
    stressed: number;
    safe: boolean;
    /** stablecoins to add so a worst month still clears the rule */
    addStable: number;
    /** or: how much of the counted crypto to move into stablecoins (null if that can't cover it) */
    moveToStable: number | null;
  } | null;
}

export function readiness(s: Statement): Readiness | null {
  const r = s.requirement;
  if (!r || r.verdict === "no_fixed_amount" || r.requiredAmount <= 0) return null;
  const rate = r.usdToRule ?? (r.currency === s.fiat ? s.usdToFiat : null);
  if (!rate) return null;

  const accepted = new Set(r.accepted);
  const counted = s.classes.filter((c) => accepted.has(c.cls));
  const today = counted.reduce((a, c) => a + c.valueUsd, 0) * rate;
  const uncounted = s.classes.filter((c) => !accepted.has(c.cls) && c.cls !== "lookalike").reduce((a, c) => a + c.realisableUsd, 0) * rate;
  const required = r.requiredAmount;
  const now = s.issuedAt;

  let status: Readiness["status"];
  let daysLeft = 0;
  let topUp = 0;
  if (r.verdict === "meets") status = "ready";
  else if (r.verdict === "too_recent") {
    status = "waiting";
    daysLeft = Math.max(1, r.daysRequired - r.daysHeld);
  } else {
    status = "short";
    topUp = Math.max(0, required - today);
    daysLeft = r.daysRequired;
  }

  return {
    status,
    currency: r.currency,
    required,
    today: round(today),
    daysRequired: r.daysRequired,
    daysHeld: r.daysHeld,
    readyOn: now + daysLeft * DAY,
    daysLeft,
    topUp: ceil(topUp),
    uncounted: round(uncounted),
    stress: stressPlan(s, rate, required, topUp),
  };
}

/**
 * The worst-month check against the rule. Cash doesn't fall, so the fix is either new
 * stablecoins or moving some counted crypto into stablecoins.
 */
function stressPlan(s: Statement, rate: number, required: number, topUp: number): Readiness["stress"] {
  const st = s.stress?.rule;
  if (!s.stress || !st) return null;
  const accepted = new Set(s.requirement!.accepted);
  const cashNow = s.classes.filter((c) => c.cls === "cash" && accepted.has(c.cls)).reduce((a, c) => a + c.realisableUsd, 0) * rate;
  const volatileNow = s.classes.filter((c) => c.cls !== "cash" && accepted.has(c.cls)).reduce((a, c) => a + c.realisableUsd, 0) * rate;
  // a top-up is assumed to arrive as stablecoins, which don't fall
  const stressed = st.stressedAmount + topUp;
  const gap = Math.max(0, required - stressed);
  const volatileStressed = Math.max(0, st.stressedAmount - cashNow);
  const keep = volatileNow > 0 ? volatileStressed / volatileNow : 1; // share left after the fall
  const perMoved = 1 - keep; // each unit moved to stablecoins saves this much
  const move = gap > 0 && perMoved > 0 ? gap / perMoved : 0;
  const worst = s.stress.falls.length ? [...s.stress.falls].sort((a, b) => a.fallPct - b.fallPct)[0] : null;
  return {
    worst: worst && worst.fallPct < 0 ? { symbol: worst.symbol, fallPct: worst.fallPct } : null,
    stressed: round(stressed),
    safe: gap === 0,
    addStable: ceil(gap),
    moveToStable: gap > 0 && move <= volatileNow ? ceil(move) : null,
  };
}

/** A calendar file reminding the holder to make the statement on the ready date. */
export function readyIcs(p: { readyOn: number; title: string; detail: string; url: string }): string {
  const d = new Date(p.readyOn * 1000);
  const ymd = (x: Date) => `${x.getUTCFullYear()}${String(x.getUTCMonth() + 1).padStart(2, "0")}${String(x.getUTCDate()).padStart(2, "0")}`;
  const next = new Date(d.getTime() + DAY * 1000);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const esc = (t: string) => t.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Avowry//Ready by//EN",
    "BEGIN:VEVENT",
    `UID:avowry-${p.readyOn}-${Math.random().toString(36).slice(2)}@avowry.vercel.app`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd(d)}`,
    `DTEND;VALUE=DATE:${ymd(next)}`,
    `SUMMARY:${esc(p.title)}`,
    `DESCRIPTION:${esc(`${p.detail}\n${p.url}`)}`,
    `URL:${p.url}`,
    "BEGIN:VALARM",
    "TRIGGER:-P2D",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(p.title)} in 2 days`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

const round = (n: number) => Math.round(n * 100) / 100;
/** Round up to a sensible unit so a top-up is never a few pennies short. */
const ceil = (n: number) => (n <= 0 ? 0 : n < 100 ? Math.ceil(n) : Math.ceil(n / 10) * 10);
