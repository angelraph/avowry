"use client";

import { shortfallTips } from "@/lib/shortfall";
import type { RequirementInput } from "@/lib/requirements";
import type { Statement } from "@/lib/types";

/** Shown to the holder only, when the statement doesn't meet the rule they picked. */
export function ShortfallHelp({ s, input }: { s: Statement; input: RequirementInput | null }) {
  const help = shortfallTips(s, input);
  if (!help) return null;
  return (
    <section className="rounded-2xl border border-warn/40 bg-warn-soft/60 p-5" aria-label="Why this rule isn't met yet">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-warn">Only you see this</p>
      <h3 className="mt-1 font-display text-xl font-medium text-navy">Not enough for this rule yet: {help.gap}</h3>
      <p className="mt-1 text-sm text-muted">Nothing went wrong: the statement was built, and the money found is less than this rule asks for. Here is why, and what you can do.</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {help.tips.map((t) => (
          <li key={t.title} className="rounded-xl bg-white p-4">
            <p className="font-medium text-navy">{t.title}</p>
            <p className="mt-1 text-sm text-muted">{t.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
