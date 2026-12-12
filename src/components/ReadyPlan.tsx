"use client";

import { readiness, readyIcs } from "@/lib/readiness";
import { shortfallTips } from "@/lib/shortfall";
import { day, money } from "@/lib/format";
import type { RequirementInput } from "@/lib/requirements";
import type { Statement } from "@/lib/types";

/**
 * "Ready by": the holder's plan for the rule they picked. When they'll meet it, what to
 * add, and how much buffer keeps them safe through a month like the worst of the past
 * year. Only the holder sees this.
 */
export function ReadyPlan({ s, input }: { s: Statement; input: RequirementInput | null }) {
  const p = readiness(s);
  if (!p) return null;
  const m = (n: number) => money(n, p.currency);
  const help = shortfallTips(s, input);
  const r = s.requirement!;
  const hasClock = p.daysRequired > 0;

  const headline =
    p.status === "ready" ? "You're ready now" : p.status === "waiting" ? `Ready on ${day(p.readyOn)}` : `Add ${m(p.topUp)} to get ready`;
  const sub =
    p.status === "ready"
      ? `You meet ${r.title}: ${m(p.required)} needed${hasClock ? `, held every day for ${p.daysRequired} days` : ""}.`
      : p.status === "waiting"
        ? `You hold enough. Keep it where it is for ${p.daysLeft} more day${p.daysLeft > 1 ? "s" : ""} and you meet ${r.title}.`
        : hasClock
          ? `You count ${m(p.today)} of the ${m(p.required)} needed. Once you add it, the money has to stay put for ${p.daysRequired} days, so you'd be ready on ${day(p.readyOn)}.`
          : `You count ${m(p.today)} of the ${m(p.required)} needed. Add the difference and you're ready the same day.`;

  const progress = hasClock ? Math.min(1, (p.status === "short" ? 0 : p.status === "ready" ? p.daysRequired : p.daysHeld) / p.daysRequired) : null;

  function calendar() {
    const ics = readyIcs({
      readyOn: p!.readyOn,
      title: "Make your Avowry statement",
      detail: `${r.title}: ${m(p!.required)}${hasClock ? ` held every day for ${p!.daysRequired} days` : ""}. Keep the money in the same wallets until then.`,
      url: `${window.location.origin}/app/new`,
    });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "avowry-ready-by.ics";
    a.click();
    URL.revokeObjectURL(url);
  }

  const tone = p.status === "ready" ? "border-seal/40 bg-seal-soft/50" : "border-gold/50 bg-gold-soft/60";
  return (
    <section className={`rounded-2xl border p-5 sm:p-6 ${tone}`} aria-label="Ready by plan">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted">Ready by · only you see this</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <h3 className="font-display text-2xl font-medium text-navy">{headline}</h3>
        {p.status !== "ready" && (
          <button onClick={calendar} className="rounded-full border border-navy px-4 py-1.5 text-sm font-medium text-navy">
            Add {day(p.readyOn)} to my calendar
          </button>
        )}
      </div>
      <p className="mt-1 text-sm text-ink">{sub}</p>

      {progress !== null && (
        <div className="mt-4">
          <div className="h-2 rounded-full bg-white">
            <div className="h-full rounded-full bg-navy transition-all" style={{ width: `${Math.max(progress * 100, 2)}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-muted">
            <span>{p.status === "short" ? "Starts when you add it" : `Day ${Math.min(p.daysHeld, p.daysRequired)} of ${p.daysRequired}`}</span>
            <span>{p.status === "ready" ? "Rule met" : `Ready ${day(p.readyOn)}`}</span>
          </div>
        </div>
      )}

      {p.stress && (
        <div className="mt-4 rounded-xl bg-white p-4">
          <p className="font-medium text-navy">{p.stress.safe ? "Safe in a bad month" : "A bad month could put you under"}</p>
          <p className="mt-1 text-sm text-muted">
            {p.stress.worst
              ? `If prices fell like the worst month of the past year (${p.stress.worst.symbol} ${p.stress.worst.fallPct}%), what you count would be ${m(p.stress.stressed)}.`
              : `In a month like the worst of the past year, what you count would be ${m(p.stress.stressed)}.`}{" "}
            {p.stress.safe
              ? `That's still above the ${m(p.required)} needed.`
              : `That's below the ${m(p.required)} needed. To stay above it, add ${m(p.stress.addStable)} in stablecoins${p.stress.moveToStable ? `, or move ${m(p.stress.moveToStable)} of your crypto into stablecoins` : ""}.`}
          </p>
          <p className="mt-2 text-[11px] text-muted">From CoinGecko daily prices over the past 365 days. A record of what happened, not a forecast.</p>
        </div>
      )}

      {p.status === "short" && p.uncounted >= 1 && (
        <p className="mt-3 text-sm text-ink">
          You also hold {m(p.uncounted)} that this rule doesn&apos;t count. If the reviewer accepts those tokens, tick them under &ldquo;Count towards the rule&rdquo;.
        </p>
      )}

      {help && (
        <details className="mt-4 group">
          <summary className="cursor-pointer text-sm font-medium text-navy">Why, and other things that help</summary>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {help.tips.map((t) => (
              <li key={t.title} className="rounded-xl bg-white p-4">
                <p className="font-medium text-navy">{t.title}</p>
                <p className="mt-1 text-sm text-muted">{t.body}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
