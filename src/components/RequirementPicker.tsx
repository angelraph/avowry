"use client";

import { RULES, type RequirementInput } from "@/lib/requirements";
import type { AssetClassId } from "@/lib/types";
import { CLASS_LABEL } from "./StatementView";

const ACCEPTABLE: AssetClassId[] = ["cash", "stocks", "commodities", "crypto", "speculative"];

export function RequirementPicker({
  value,
  onChange,
  fiat,
}: {
  value: RequirementInput | null;
  onChange: (v: RequirementInput | null) => void;
  fiat: string;
}) {
  const rule = value ? RULES.find((r) => r.id === value.ruleId) : undefined;
  const set = (patch: Partial<RequirementInput>) => value && onChange({ ...value, ...patch });
  const groups = ["UK", "Schengen", "Study", "Other"] as const;
  const GROUP_LABEL = { UK: "United Kingdom", Schengen: "Schengen visitor visa", Study: "Studying abroad", Other: "Other" } as const;
  const accepted = value?.accepted ?? ["cash", "stocks", "commodities", "crypto"];

  return (
    <div className="space-y-4">
      <label className="block text-sm">
        <span className="mb-1 block text-muted">What is the statement for?</span>
        <select
          className="input"
          value={value?.ruleId ?? ""}
          onChange={(e) => onChange(e.target.value ? { ruleId: e.target.value, months: 9, days: 14, entries: 1, accommodation: "hotel", currency: fiat } : null)}
        >
          <option value="">Just the figures (no specific rule)</option>
          {groups.map((g) => (
            <optgroup key={g} label={GROUP_LABEL[g]}>
              {RULES.filter((r) => r.group === g).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      {rule && (
        <div className="grid gap-4 sm:grid-cols-3">
          {rule.needs.includes("months") && (
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Months of living costs</span>
              <select className="input" value={value?.months ?? 9} onChange={(e) => set({ months: Number(e.target.value) })}>
                {Array.from({ length: rule.monthsMax ?? 9 }, (_, k) => k + 1).map((m) => (
                  <option key={m} value={m}>
                    {m} month{m > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          {rule.needs.includes("days") && (
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Length of stay (days)</span>
              <input
                className="input"
                type="number"
                min={1}
                max={90}
                value={value?.days ?? 14}
                onChange={(e) => set({ days: Math.max(1, Math.min(90, Number(e.target.value) || 1)) })}
              />
            </label>
          )}
          {rule.needs.includes("entries") && (
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Number of entries</span>
              <input
                className="input"
                type="number"
                min={1}
                max={10}
                value={value?.entries ?? 1}
                onChange={(e) => set({ entries: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })}
              />
            </label>
          )}
          {rule.needs.includes("accommodation") && (
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Where you&apos;ll stay</span>
              <select className="input" value={value?.accommodation ?? "hotel"} onChange={(e) => set({ accommodation: e.target.value as RequirementInput["accommodation"] })}>
                <option value="hotel">Hotel booking</option>
                <option value="hosted">With a host (proof of accommodation)</option>
                <option value="none">No accommodation proof yet</option>
              </select>
            </label>
          )}
          {rule.needs.includes("amount") && (
            <>
              <label className="block text-sm">
                <span className="mb-1 block text-muted">Amount you were asked to show</span>
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={value?.amount ?? ""}
                  placeholder="e.g. 12000"
                  onChange={(e) => set({ amount: Number(e.target.value) || undefined })}
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-muted">In currency</span>
                <input className="input uppercase" maxLength={5} value={(value?.currency ?? fiat).toUpperCase()} onChange={(e) => set({ currency: e.target.value.toLowerCase() })} />
              </label>
            </>
          )}
        </div>
      )}

      {rule && (
        <fieldset className="text-sm">
          <legend className="mb-2 text-muted">Count towards the rule</legend>
          <div className="flex flex-wrap gap-2">
            {ACCEPTABLE.map((c) => {
              const on = accepted.includes(c);
              return (
                <button
                  type="button"
                  key={c}
                  onClick={() => set({ accepted: on ? accepted.filter((x) => x !== c) : [...accepted, c] })}
                  className={`rounded-full border px-3 py-1 text-xs ${on ? "border-seal bg-seal-soft text-seal" : "border-rule text-muted"}`}
                  aria-pressed={on}
                >
                  {on ? "✓ " : ""}
                  {CLASS_LABEL[c]}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted">
            Some reviewers only accept cash. Untick what they won&apos;t count. Small, thinly traded tokens are off by default.
          </p>
        </fieldset>
      )}

      {rule?.source && (
        <p className="text-xs text-muted">
          Figures from{" "}
          <a className="underline" href={rule.source} target="_blank" rel="noreferrer">
            {rule.sourceName}
          </a>
          , checked {rule.checkedOn}.
        </p>
      )}
    </div>
  );
}
