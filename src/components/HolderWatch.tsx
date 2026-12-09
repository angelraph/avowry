"use client";

import { useEffect, useState } from "react";
import { day, money } from "@/lib/format";
import type { PublicWatch } from "@/lib/watchDays";

/**
 * The holder's view of "Still held": warns them if their own wallets fell below the
 * rule after issue, since the reviewer's check page shows the same thing.
 */
export function HolderWatch({ id }: { id: string }) {
  const [w, setW] = useState<PublicWatch | null>(null);
  useEffect(() => {
    fetch(`/api/attestation/${id}/watch`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setW(j?.watching ? j : null))
      .catch(() => setW(null));
  }, [id]);
  if (!w || !w.rule || w.days.length === 0) return null;
  const s = w.summary;
  const last = w.days[w.days.length - 1];
  if (s.status === "held")
    return (
      <p className="mt-3 rounded-lg bg-seal-soft px-3 py-2 text-xs text-seal">
        ✓ Still held: above {money(w.rule.requiredAmount, w.rule.currency)} on all {s.checkedDays} day{s.checkedDays > 1 ? "s" : ""} checked since issue.
      </p>
    );
  if (s.status === "dropped")
    return (
      <div className="mt-3 rounded-lg border border-warn/50 bg-warn-soft px-3 py-2 text-xs text-warn" role="alert">
        <p className="font-semibold">Your funds fell below the rule on {day(s.firstDropDay!)}</p>
        <p className="mt-0.5 text-ink">
          Latest check: {money(last.ruleAmount ?? 0, w.rule.currency)} of {money(w.rule.requiredAmount, w.rule.currency)}. The reviewer&apos;s
          check page shows this too. If you moved the money on purpose, tell them, or make a fresh statement once it&apos;s back.
        </p>
      </div>
    );
  return null;
}
