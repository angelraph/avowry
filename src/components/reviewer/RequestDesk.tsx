"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { RequirementPicker } from "@/components/RequirementPicker";
import { FIATS, postJson } from "@/lib/client";
import { ruleById, type RequirementInput } from "@/lib/requirements";
import { LANGS, type Lang } from "@/lib/i18n";
import { applicantUrl, forgetRequest, rememberRequest, trackingUrl, useMyRequests } from "@/lib/myRequests";
import { requestAmount, requestTitle } from "@/lib/requestText";
import { day } from "@/lib/format";

type Created = { code: string; key: string; applicant: string; tracking: string; qr: string; title: string; amount: string | null };

export function RequestDesk() {
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");
  const [fiat, setFiat] = useState("gbp");
  const [requirement, setRequirement] = useState<RequirementInput | null>({ ruleId: "uk-student-london", months: 9, currency: "gbp" });
  const [days, setDays] = useState<28 | 60 | 90 | 184>(28);
  const [lang, setLang] = useState<Lang>("en");
  const [disclosure, setDisclosure] = useState<"itemised" | "totals">("itemised");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const mine = useMyRequests();

  async function create() {
    setBusy(true);
    setErr(null);
    try {
      const body = {
        label,
        note: note.trim() || undefined,
        requirement: requirement ? { ...requirement, currency: requirement.currency ?? fiat } : null,
        fiat,
        seasoningDays: days,
        disclosure,
        reviewerLanguage: lang,
      };
      const r = await postJson<{ code: string; key: string }>("/api/requests", body);
      const origin = window.location.origin;
      const applicant = applicantUrl(origin, r.code);
      const tracking = trackingUrl(origin, r.code, r.key);
      const title = requestTitle(body);
      rememberRequest({ code: r.code, key: r.key, label, title, createdAt: Math.floor(Date.now() / 1000) });
      setCreated({ ...r, applicant, tracking, title, amount: requestAmount(body), qr: await QRCode.toDataURL(applicant, { margin: 1, width: 200 }) });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string, what: string) {
    await navigator.clipboard.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(null), 1800);
  }

  return (
    <div className="space-y-8">
      {!created ? (
        <section className="rounded-2xl border border-rule bg-white p-6 sm:p-8">
          <h2 className="font-display text-xl font-medium text-navy">What do you need to see?</h2>
          <p className="mt-1 text-sm text-muted">
            The applicant gets a link with all of this filled in. They can&apos;t change what you asked for without the
            statement failing your request.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field label="Your name or organisation (the applicant sees this)">
              <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} placeholder="e.g. Harbour Lettings, Leeds" />
            </Field>
            <Field label="A note for the applicant (optional)">
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. For the flat at 12 Park Row" />
            </Field>
          </div>
          <div className="mt-6">
            <RequirementPicker
              value={requirement}
              onChange={(r) => {
                setRequirement(r);
                const need = r ? (ruleById(r.ruleId)?.daysRequired ?? 0) : 0;
                if (need > days) setDays(need > 90 ? 184 : need > 60 ? 90 : need > 28 ? 60 : 28);
              }}
              fiat={fiat}
            />
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Amounts in">
              <select
                className="input"
                value={fiat}
                onChange={(e) => {
                  setFiat(e.target.value);
                  if (requirement && ruleById(requirement.ruleId)?.needs.includes("amount")) setRequirement({ ...requirement, currency: e.target.value });
                }}
              >
                {FIATS.map(([c, n]) => (
                  <option key={c} value={c}>
                    {c.toUpperCase()} · {n}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Look back over">
              <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value) as 28 | 60 | 90 | 184)}>
                <option value={28}>28 days (most visas)</option>
                <option value={60}>60 days</option>
                <option value={90}>90 days (banks, loans)</option>
                <option value={184}>6 months (UK partner visa)</option>
              </select>
            </Field>
            <Field label="Your language">
              <select className="input" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
                {LANGS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.code === "en" ? "English" : `English and ${l.name}`}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Detail">
              <select className="input" value={disclosure} onChange={(e) => setDisclosure(e.target.value as typeof disclosure)}>
                <option value="itemised">Every asset and transaction</option>
                <option value="totals">Totals are enough</option>
              </select>
            </Field>
          </div>
          {err && <p className="mt-5 rounded-lg bg-bad-soft p-3 text-sm text-bad">{err}</p>}
          <button onClick={create} disabled={busy || label.trim().length < 2} className="mt-6 rounded-full bg-navy px-6 py-3 font-medium text-white disabled:opacity-40">
            {busy ? "Creating…" : "Create the request"}
          </button>
        </section>
      ) : (
        <section className="rounded-2xl border border-rule bg-white p-6 sm:p-8">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-seal">Request ready</p>
          <h2 className="mt-2 font-display text-2xl font-medium text-navy">{created.title}</h2>
          {created.amount && <p className="mt-1 text-muted">{created.amount}</p>}
          <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_auto]">
            <div className="min-w-0 space-y-5">
              <div>
                <p className="text-sm font-medium text-navy">1. Send this link to the applicant</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-lg border border-rule bg-paper px-3 py-2.5 text-sm">{created.applicant}</code>
                  <button onClick={() => copy(created.applicant, "applicant")} className="rounded-full bg-navy px-4 text-sm font-medium text-white">
                    {copied === "applicant" ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-muted">
                  Posted on X, it shows as a Solana Blink with a &ldquo;Make my statement&rdquo; button.{" "}
                  <a
                    className="underline"
                    target="_blank"
                    rel="noreferrer"
                    href={`https://x.com/intent/tweet?text=${encodeURIComponent(`Proof of funds request: ${created.title}`)}&url=${encodeURIComponent(created.applicant)}`}
                  >
                    Post it on X
                  </a>
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-navy">2. Keep this private link to see the answer</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-lg border border-rule bg-paper px-3 py-2.5 text-sm">{created.tracking}</code>
                  <button onClick={() => copy(created.tracking, "tracking")} className="rounded-full border border-navy px-4 text-sm font-medium text-navy">
                    {copied === "tracking" ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-muted">It&apos;s also saved in this browser below. Anyone with this link can see the statement, so don&apos;t forward it.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href={`/r/${created.code}#k=${created.key}`} className="rounded-full bg-seal px-5 py-2.5 text-sm font-medium text-white">
                  Open the tracking page
                </Link>
                <button onClick={() => setCreated(null)} className="rounded-full border border-rule px-5 py-2.5 text-sm font-medium text-navy">
                  Make another request
                </button>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={created.qr} alt="QR code of the applicant link" className="h-[200px] w-[200px] rounded-lg border border-rule" />
          </div>
        </section>
      )}

      <MyRequests mine={mine} />
    </div>
  );
}

function MyRequests({ mine }: { mine: ReturnType<typeof useMyRequests> }) {
  const [status, setStatus] = useState<Record<string, "waiting" | "answered" | "gone">>({});
  useEffect(() => {
    let live = true;
    Promise.all(
      mine.map(async (m) => {
        const r = await fetch(`/api/requests/${m.code}`, { headers: { "x-avowry-key": m.key } });
        if (!r.ok) return [m.code, "gone"] as const;
        const j = (await r.json()) as { fulfilment: unknown };
        return [m.code, j.fulfilment ? "answered" : "waiting"] as const;
      }),
    ).then((pairs) => live && setStatus(Object.fromEntries(pairs)));
    return () => {
      live = false;
    };
  }, [mine]);

  if (!mine.length) return null;
  return (
    <section className="rounded-2xl border border-rule bg-white p-6">
      <h2 className="font-display text-lg font-medium text-navy">Your requests</h2>
      <p className="mt-1 text-sm text-muted">Saved in this browser only.</p>
      <ul className="mt-4 divide-y divide-rule">
        {mine.map((m) => (
          <li key={m.code} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div>
              <Link href={`/r/${m.code}#k=${m.key}`} className="font-medium text-navy hover:underline">
                {m.title}
              </Link>
              <p className="text-xs text-muted">
                {m.label} · {day(m.createdAt)} · code {m.code}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <StatusChip s={status[m.code]} />
              <button onClick={() => forgetRequest(m.code)} className="text-xs text-muted underline">
                remove
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StatusChip({ s }: { s?: "waiting" | "answered" | "gone" }) {
  if (!s) return <span className="text-xs text-muted">…</span>;
  const map = {
    waiting: ["Waiting for the applicant", "bg-rule text-muted"],
    answered: ["Statement received", "bg-seal-soft text-seal"],
    gone: ["Expired", "bg-warn-soft text-warn"],
  } as const;
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${map[s][1]}`}>{map[s][0]}</span>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      {children}
    </label>
  );
}

