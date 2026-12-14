"use client";

import { useEffect, useState } from "react";

/** A figure appears only once this many real answers back it up. */
export const MIN_ANSWERS = 5;

type Totals = { accepted: number; waiting: number; rejected: number; useful: number; not_useful: number; helped?: number; not_helped?: number };

/** Real answers from holders and reviewers, counted by /api/feedback. Hidden until there are enough. */
export function FeedbackTotals() {
  const [t, setT] = useState<Totals | null>(null);
  useEffect(() => {
    fetch("/api/feedback")
      .then((r) => (r.ok ? r.json() : null))
      .then(setT)
      .catch(() => setT(null));
  }, []);
  if (!t) return null;
  const heard = t.accepted + t.rejected;
  const rated = t.useful + t.not_useful;
  const tried = (t.helped ?? 0) + (t.not_helped ?? 0);
  const cards: [string, string][] = [];
  if (tried >= MIN_ANSWERS) cards.push([`${t.helped ?? 0} of ${tried}`, "people who tried it say it helped them"]);
  if (heard >= MIN_ANSWERS) cards.push([`${t.accepted} of ${heard}`, "holders who heard back say their statement was accepted"]);
  if (rated >= MIN_ANSWERS) cards.push([`${t.useful} of ${rated}`, "reviewers say the check page told them what they needed"]);
  if (cards.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-5 pb-24" aria-label="What people told us">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted">What people told us</p>
      <div className={`mt-4 grid gap-5 ${["", "md:grid-cols-2", "md:grid-cols-2", "md:grid-cols-3"][cards.length]}`}>
        {cards.map(([n, d]) => (
          <div key={d} className="rounded-3xl border border-rule bg-white p-8">
            <p className="num font-display text-4xl font-medium text-navy">{n}</p>
            <p className="mt-2 text-muted">{d}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">Counted from the one-tap questions in the app. Anonymous, never edited.</p>
    </section>
  );
}
