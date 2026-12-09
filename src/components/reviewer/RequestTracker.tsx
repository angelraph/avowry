"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Verifier } from "@/components/Verifier";
import { requestAmount, requestLines, requestTitle } from "@/lib/requestText";
import { applicantUrl } from "@/lib/myRequests";
import { makeStatementPdf } from "@/lib/pdf";
import { documentHash } from "@/lib/declaration";
import { day, money } from "@/lib/format";
import type { PublicWatch } from "@/lib/watchDays";
import type { SealedDocument } from "@/lib/types";
import type { RequirementInput } from "@/lib/requirements";

type Req = {
  code: string;
  label: string;
  note?: string;
  requirement?: RequirementInput | null;
  fiat: string;
  seasoningDays: number;
  disclosure: "totals" | "itemised";
  createdAt: number;
  expiresAt: number;
};
type Fulfilment = { attestation: string; cluster: string; at: number; doc?: SealedDocument; summary?: string };
type State = { request: Req; owner: boolean; fulfilment: Fulfilment | null };

const keyFromHash = () => new URLSearchParams(window.location.hash.slice(1)).get("k");

export function RequestTracker({ code }: { code: string }) {
  const [state, setState] = useState<State | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [watch, setWatch] = useState<PublicWatch | null>(null);
  const attestation = state?.owner ? state.fulfilment?.attestation : undefined;

  // funds-moved alert: the same daily check the public page shows, surfaced here first
  useEffect(() => {
    if (!attestation) return;
    fetch(`/api/attestation/${attestation}/watch`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setWatch(j?.watching ? j : null))
      .catch(() => setWatch(null));
  }, [attestation]);
  const moved = watch?.summary.status === "dropped" && watch.rule ? watch : null;

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const key = keyFromHash();
    const load = async () => {
      try {
        const r = await fetch(`/api/requests/${code}`, { headers: key ? { "x-avowry-key": key } : {} });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "Couldn't load the request.");
        if (stop) return;
        setState(j);
        // keep watching until the statement arrives
        if (j.owner && !j.fulfilment) timer = setTimeout(load, 5000);
      } catch (e) {
        if (!stop) setErr((e as Error).message);
      }
    };
    load();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [code]);

  if (err) return <p className="rounded-xl bg-bad-soft p-5 text-bad">{err}</p>;
  if (!state) return <p className="animate-pulse text-muted">Loading the request…</p>;

  const { request: r, owner, fulfilment: f } = state;
  const amount = requestAmount(r);

  async function download() {
    if (!f?.doc) return;
    const bytes = await makeStatementPdf({
      doc: f.doc,
      summary: f.summary ?? "",
      documentHash: await documentHash(f.doc),
      attestation: f.attestation,
      verifyUrl: `${window.location.origin}/v/${f.attestation}`,
      cluster: f.cluster,
    });
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `avowry-statement-${f.attestation.slice(0, 8)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-rule bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted">Request {r.code} · from {r.label}</p>
            <h2 className="mt-1 font-display text-2xl font-medium text-navy">{requestTitle(r)}</h2>
            {amount && <p className="mt-1 text-navy/80">{amount}</p>}
            <ul className="mt-3 space-y-1 text-sm text-muted">
              {requestLines(r).map((l) => (
                <li key={l}>{l}</li>
              ))}
              {r.note && <li>Note: {r.note}</li>}
              <li>Open until {day(r.expiresAt)}</li>
            </ul>
          </div>
          {owner && (
            <span className={`rounded-full px-3 py-1.5 text-sm font-medium ${moved ? "bg-warn-soft text-warn" : f ? "bg-seal-soft text-seal" : "bg-rule text-muted"}`}>
              {moved ? "Funds fell after issue" : f ? `Statement received ${day(f.at)}` : "Waiting for the applicant"}
            </span>
          )}
        </div>
        {owner && !f && (
          <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl bg-paper p-4 text-sm">
            <span className="text-muted">Applicant link:</span>
            <code className="min-w-0 flex-1 truncate">{applicantUrl(window.location.origin, r.code)}</code>
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(applicantUrl(window.location.origin, r.code));
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="rounded-full bg-navy px-4 py-1.5 font-medium text-white"
            >
              {copied ? "Copied" : "Copy"}
            </button>
            <span className="w-full text-xs text-muted">This page updates by itself when the statement arrives.</span>
          </div>
        )}
        {!owner && (
          <div className="mt-5 rounded-xl bg-paper p-4 text-sm">
            <p className="text-navy">Are you the applicant?</p>
            <Link href={`/app/new?request=${r.code}`} className="mt-2 inline-block rounded-full bg-navy px-5 py-2 font-medium text-white">
              Make the statement for this request
            </Link>
            <p className="mt-2 text-xs text-muted">If you made this request, open the private link you were given to see the answer.</p>
          </div>
        )}
      </section>

      {owner && f && moved && (
        <div className="rounded-2xl border-2 border-warn bg-warn-soft p-5" role="alert">
          <p className="font-display text-xl font-medium text-navy">The funds fell below your rule after the statement was issued</p>
          <p className="mt-1 text-sm text-ink">
            On {day(moved.summary.firstDropDay!)} the accepted assets in the statement&apos;s wallets dropped below{" "}
            {money(moved.rule!.requiredAmount, moved.rule!.currency)}. Latest check:{" "}
            {money(moved.days[moved.days.length - 1].ruleAmount ?? 0, moved.rule!.currency)}. The money may have been moved or lost value. You may want to
            ask the applicant before you decide.
          </p>
        </div>
      )}

      {owner && f && (
        <>
          {f.doc && (
            <div className="flex flex-wrap gap-3">
              <button onClick={download} className="rounded-full bg-navy px-5 py-2.5 text-sm font-medium text-white">
                Download the PDF
              </button>
              <Link href={`/v/${f.attestation}`} className="rounded-full border border-rule bg-white px-5 py-2.5 text-sm font-medium text-navy">
                Open the public check page
              </Link>
            </div>
          )}
          <Verifier id={f.attestation} doc={f.doc} hideDrop={!!f.doc} />
        </>
      )}
    </div>
  );
}
