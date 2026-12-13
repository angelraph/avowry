"use client";

import { useState, useSyncExternalStore } from "react";
import { postJson } from "@/lib/client";

type Opt = { value: string; label: string };

/** A small, honest feedback prompt. Stores the answer; nothing is shown back publicly except totals. */
export function Feedback({
  role,
  question,
  options,
  attestation,
  purpose,
  compact,
}: {
  role: "holder" | "reviewer" | "tester";
  question: string;
  options: Opt[];
  attestation?: string;
  purpose?: string;
  compact?: boolean;
}) {
  const key = `avowry.fb.${role}.${attestation ?? "general"}`;
  const stored = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem(key),
    () => null,
  );
  const [chosen, setPicked] = useState<string | null>(null);
  const picked = chosen ?? stored;
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function send(outcome: string, withComment = false) {
    setErr(null);
    try {
      await postJson("/api/feedback", { role, outcome, attestation, purpose, comment: withComment ? comment : undefined });
      localStorage.setItem(key, outcome);
      setPicked(outcome);
      if (withComment) setSent(true);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className={compact ? "" : "rounded-2xl border border-rule bg-white p-5"}>
      <p className="text-sm font-medium text-navy">{question}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            onClick={() => send(o.value)}
            className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${picked === o.value ? "border-navy bg-navy text-white" : "border-rule text-navy hover:border-navy/40"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {picked && !sent && (
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            className="input max-w-md flex-1"
            maxLength={500}
            placeholder="Anything we should know? (optional)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <button onClick={() => send(picked, true)} disabled={!comment.trim()} className="rounded-full bg-navy px-4 text-sm font-medium text-white disabled:opacity-40">
            Send
          </button>
        </div>
      )}
      {sent && <p className="mt-2 text-xs text-seal">Thank you. This helps us make Avowry work for more people.</p>}
      {err && <p className="mt-2 text-xs text-bad">{err}</p>}
    </div>
  );
}
