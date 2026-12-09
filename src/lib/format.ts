import type { Origin, Statement } from "./types";

export function money(amount: number, fiat: string, opts: { code?: boolean; locale?: string } = {}): string {
  try {
    return new Intl.NumberFormat(opts.locale ?? "en-GB", {
      style: "currency",
      currency: fiat.toUpperCase(),
      currencyDisplay: opts.code ? "code" : "narrowSymbol",
      notation: Math.abs(amount) >= 1e6 ? "compact" : "standard",
      maximumFractionDigits: Math.abs(amount) >= 1e6 ? 2 : 0,
    }).format(amount);
  } catch {
    return `${Math.round(amount).toLocaleString("en-GB")} ${fiat.toUpperCase()}`;
  }
}

export function day(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export const ORIGIN_LABEL: Record<Origin, string> = {
  bought: "Bought on a Solana exchange",
  exchange: "Withdrawn from a known exchange",
  before_window: "Held before this period",
  own_wallet: "Moved from the holder's own wallet",
  declared: "Received from a source the holder named",
  received: "Received from an unnamed address",
};

export function short(addr: string): string {
  return addr.length > 10 ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : addr;
}

/** The one plain-English sentence a non-crypto reader sees. */
export function summarySentence(s: Statement, opts: { code?: boolean } = {}): string {
  const f = s.fiat;
  const m = (n: number, c: string) => money(n, c, opts);
  const w = s.wallets.length === 1 ? "1 wallet" : `${s.wallets.length} wallets`;
  const total = s.totals.marketUsd || 1;
  const bought = s.provenance.shares.find((x) => x.origin === "bought")?.valueUsd ?? 0;
  const held = s.provenance.shares.find((x) => x.origin === "before_window")?.valueUsd ?? 0;
  const fromExchange = s.provenance.shares.find((x) => x.origin === "exchange")?.valueUsd ?? 0;
  const parts = [
    `The holder controls ${w} worth ${m(s.totals.marketFiat, f)} today (about ${m(
      s.totals.realisableFiat,
      f,
    )} if sold now).`,
  ];
  // the requirement line already states the held-every-day figure when it's met
  const reqCoversFloor = s.requirement?.verdict === "meets" && s.requirement.daysRequired > 0;
  if (!reqCoversFloor)
    parts.push(`At least ${m(s.seasoning.floorFiat, f)} was held every day for the last ${s.seasoning.days} days.`);
  if (s.totals.marketUsd > 0) {
    const explained = Math.round(((bought + held + fromExchange) / total) * 100);
    parts.push(
      fromExchange > 0
        ? `${explained}% of today's value was bought on-chain, withdrawn from a known exchange, or held before this period.`
        : `${explained}% of today's value was bought on-chain or held before this period.`,
    );
  }
  // ignore rounding-level amounts: under $10 or under 0.5% of the total
  const unnamed = s.provenance.unexplainedInflowsUsd;
  if (unnamed >= 10 && unnamed / total >= 0.005) {
    parts.push(`${m(unnamed * s.usdToFiat, f)} came from addresses the holder did not name.`);
  } else {
    parts.push("No meaningful amount came from unnamed addresses.");
  }
  const req = requirementSentence(s, opts);
  return req ? `${req} ${parts.join(" ")}` : parts.join(" ");
}

/** One line answering "does this meet the rule?", or null when no rule was chosen. */
export function requirementSentence(s: Statement, opts: { code?: boolean } = {}): string | null {
  const r = s.requirement;
  if (!r) return null;
  const m = (n: number) => money(n, r.currency, opts);
  switch (r.verdict) {
    case "meets":
      return r.daysRequired > 0
        ? `Meets the ${r.title} funds rule: ${m(r.requiredAmount)} required, and at least ${m(r.heldAmount)} was held every day for ${r.daysRequired} days.`
        : `Meets the ${r.title} funds rule: ${m(r.requiredAmount)} required, ${m(r.heldAmount)} held today.`;
    case "too_recent":
      return `Has enough for the ${r.title} rule today, but has held it for only ${r.daysHeld} of the ${r.daysRequired} days required.`;
    case "short":
      return `Does not yet meet the ${r.title} funds rule: ${m(r.requiredAmount)} required, short by ${m(r.shortBy)}.`;
    case "no_fixed_amount":
      return `The ${r.title} has no fixed funds amount; the reviewer decides what is enough.`;
  }
}

/** One factual line about the worst-month price-fall check, or null when it wasn't run. */
export function stressSentence(s: Statement, opts: { code?: boolean } = {}): string | null {
  const x = s.stress;
  if (!x || x.todayUsd <= 0) return null;
  const f = s.fiat;
  const lead = x.falls[0];
  const what = lead ? ` (${lead.symbol} ${lead.fallPct.toLocaleString("en-GB")}% in the 4 weeks from ${day(lead.from)})` : "";
  let line =
    x.falls.length === 0 && x.noHistory.length === 0
      ? `These funds are held in cash equivalents, so a fall in crypto prices would not change them (${money(x.stressedFiat, f, opts)} if sold now).`
      : `If each asset fell as much as in its worst 4 weeks of the past year${what}, these funds would be worth ${money(x.stressedFiat, f, opts)} if sold.`;
  if (x.rule) {
    const m = (n: number) => money(n, x.rule!.currency, opts);
    line += x.rule.stillMeets
      ? ` That is still above the ${m(x.rule.requiredAmount)} required.`
      : ` That would be below the ${m(x.rule.requiredAmount)} required.`;
  }
  if (x.noHistory.length) line += ` ${x.noHistory.join(", ")} counted as zero here (under a year of daily prices).`;
  return line;
}