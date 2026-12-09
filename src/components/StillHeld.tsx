"use client";

import { useEffect, useState } from "react";
import { day, money } from "@/lib/format";
import type { PublicWatch } from "@/lib/watchDays";

type State = { watching: false } | ({ watching: true; fresh: boolean } & PublicWatch) | { error: string };

function ago(sec: number): string {
  if (sec < 90) return "just now";
  if (sec < 5400) return `${Math.round(sec / 60)} minutes ago`;
  if (sec < 129600) return `${Math.round(sec / 3600)} hours ago`;
  return `${Math.round(sec / 86400)} days ago`;
}

/** "Still held": whether the wallets kept the funds on each day since the statement was issued. */
export function StillHeld({ id }: { id: string }) {
  const [w, setW] = useState<State | null>(null);
  const [now] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    fetch(`/api/attestation/${id}/watch`)
      .then(async (r) => {
        const j = await r.json();
        setW(r.ok ? j : { error: j.error ?? "unavailable" });
      })
      .catch(() => setW({ error: "unavailable" }));
  }, [id]);

  if (!w) return <div className="h-24 animate-pulse rounded-xl border border-rule bg-card" />;
  if ("error" in w || !w.watching) return null;

  const s = w.summary;
  const f = w.fiat;
  const rule = w.rule;
  const max = Math.max(...w.days.map((d) => d.valueFiat), w.baselineFiat, rule && rule.currency === f ? rule.requiredAmount : 0, 1);
  const dropped = s.status === "dropped";
  const sinceDays = Math.max(1, Math.floor((now - w.issuedAt) / 86400) + 1);

  let line: string;
  if (rule && s.status === "held")
    line = `The wallets held at least ${money(rule.requiredAmount, rule.currency)} in accepted assets on every one of the ${s.checkedDays} day${s.checkedDays > 1 ? "s" : ""} checked since issue.`;
  else if (rule && s.status === "below_at_issue")
    line = `The statement did not meet the ${money(rule.requiredAmount, rule.currency)} rule when it was issued. Latest check: ${money(w.days[w.days.length - 1].ruleAmount ?? 0, rule.currency)} in accepted assets, ${w.days[w.days.length - 1].meets ? "now above" : "still below"} the amount required.`;
  else if (rule && dropped)
    line = `The accepted assets fell below the ${money(rule.requiredAmount, rule.currency)} required on ${day(s.firstDropDay!)}. The funds may have been moved or lost value after the statement was issued.`;
  else
    line = `Checked on ${s.checkedDays} day${s.checkedDays > 1 ? "s" : ""} since issue. Lowest value seen: ${money(s.lowestFiat ?? 0, f)}; latest: ${money(s.latestFiat ?? 0, f)}.`;

  return (
    <section className={`rounded-xl border-2 p-5 ${dropped ? "border-warn bg-warn-soft" : "border-seal/40 bg-card"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-xl">{dropped ? "Not held since issue" : s.status === "below_at_issue" ? "Checked daily since issue" : "Still held since it was issued"}</h2>
        <span className="text-xs text-muted">
          Last checked {ago(now - w.lastChecked)} · day {sinceDays} of the statement
        </span>
      </div>
      <p className="mt-1 text-sm text-ink">{line}</p>
      <div className="mt-4 flex h-16 items-end gap-1" aria-label="Value on each day checked">
        {w.days.map((d) => (
          <div
            key={d.day}
            title={`${day(d.day)}: ${money(d.valueFiat, f)}${d.meets === false ? " (below the rule)" : ""}`}
            className={`min-w-[6px] flex-1 rounded-t ${d.meets === false ? "bg-warn" : "bg-seal"}`}
            style={{ height: `${Math.max(6, (d.valueFiat / max) * 100)}%` }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{day(w.days[0].day)}</span>
        <span>{day(w.days[w.days.length - 1].day)}</span>
      </div>
      <p className="mt-3 text-xs text-muted">
        Avowry re-reads the same wallets once a day from public data (CoinGecko prices), for as long as the statement is valid. The
        holder doesn&apos;t sign anything for this, and nothing can be moved by it.
      </p>
    </section>
  );
}
