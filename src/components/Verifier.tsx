"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { StatementView } from "./StatementView";
import { readStatementPdf } from "@/lib/pdf";
import { checkDeclaration, documentHash, verifyWalletSignature } from "@/lib/declaration";
import { day, money, short, summarySentence } from "@/lib/format";
import { ruleById } from "@/lib/requirements";
import { postJson } from "@/lib/client";
import type { SealedDocument } from "@/lib/types";
import { LANGS, type Lang } from "@/lib/i18n";
import { Feedback } from "./Feedback";
import { StillHeld } from "./StillHeld";
import { CgCredit } from "./CgCredit";

export interface OnChain {
  attestation: string;
  exists: boolean;
  cluster: string;
  hash: string;
  fiat: string;
  marketFiat: string;
  realisableFiat: string;
  floorFiat: string;
  days: number;
  walletCount: number;
  walletsCommitment: string;
  purpose: string;
  requirement: { ruleId: string; verdict: string } | null;
  issuedAt: number;
  expiry: number;
  expired: boolean;
  issuer: string;
  credential: string;
  schema: string;
}

type PdfState = { ok: true; doc: SealedDocument } | { ok: false; reason: string };
type Live = { marketFiat: number; checkedAt: number } | { error: string };
type Challenge = { code: string; message: string; url: string; qr: string; expiresAt: number };
type Confirmation = { wallet: string; at: number; valid: boolean };

const VERDICT: Record<string, string> = {
  meets: "Meets the funds rule",
  short: "Did not meet the funds rule when issued",
  too_recent: "Had enough, but not for long enough when issued",
  no_fixed_amount: "No fixed amount for this rule",
};

/** `doc` lets a page hand over a statement it already has (a fulfilled request), checked exactly like a dropped PDF. */
export function Verifier({ id, doc: given, hideDrop }: { id: string; doc?: SealedDocument; hideDrop?: boolean }) {
  const [chain, setChain] = useState<OnChain | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pdf, setPdf] = useState<PdfState | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [drag, setDrag] = useState(false);
  const [viewLang, setViewLang] = useState<Lang | null>(null);
  const [askLabel, setAskLabel] = useState("");
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => () => void (poll.current && clearInterval(poll.current)), []);

  async function checkPdf(file: File) {
    try {
      if (!chain) return;
      await checkDoc(await readStatementPdf(await file.arrayBuffer()), chain);
    } catch (e) {
      setPdf({ ok: false, reason: (e as Error).message });
    }
  }

  async function checkDoc(doc: SealedDocument, chain: OnChain) {
    setLive(null);
    try {
      if ((await documentHash(doc)) !== chain.hash)
        return setPdf({ ok: false, reason: "This PDF has been changed since it was issued. Its contents don't match the fingerprint recorded on Solana." });
      const dc = await checkDeclaration(doc.statement, doc.declaration);
      if (!dc.ok) return setPdf({ ok: false, reason: dc.problems.join(" ") });
      if (doc.statement.walletCommitment.hash !== chain.walletsCommitment)
        return setPdf({ ok: false, reason: "The wallets in this PDF don't match the ones recorded on Solana." });
      setPdf({ ok: true, doc });
      postJson<{ marketFiat: number; checkedAt: number }>(`/api/attestation/${id}/live`, {
        wallets: doc.statement.wallets,
        salt: doc.statement.walletCommitment.salt,
      })
        .then(setLive)
        .catch((e) => setLive({ error: e.message }));
    } catch (e) {
      setPdf({ ok: false, reason: (e as Error).message });
    }
  }

  useEffect(() => {
    fetch(`/api/attestation/${id}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "Lookup failed");
        setChain(j);
        if (given) await checkDoc(given, j);
      })
      .catch((e) => setErr(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function ask() {
    if (!pdf?.ok) return;
    setConfirmation(null);
    const c = await postJson<{ code: string; message: string; expiresAt: number }>("/api/challenge", { attestation: id, label: askLabel });
    const url = `${window.location.origin}/c/${c.code}`;
    setChallenge({ ...c, url, qr: await QRCode.toDataURL(url, { margin: 1, width: 220 }) });
    const wallets = pdf.doc.statement.wallets;
    if (poll.current) clearInterval(poll.current);
    poll.current = setInterval(async () => {
      const r = await fetch(`/api/challenge/${c.code}`);
      if (!r.ok) return;
      const j = (await r.json()) as { confirmation: { wallet: string; signature: string; at: number } | null; message: string };
      if (!j.confirmation) return;
      clearInterval(poll.current!);
      // trust nothing from the server: re-check the signature and the wallet here
      const valid = wallets.includes(j.confirmation.wallet) && (await verifyWalletSignature(j.message, j.confirmation.wallet, j.confirmation.signature));
      setConfirmation({ wallet: j.confirmation.wallet, at: j.confirmation.at, valid });
    }, 2000);
  }

  if (err)
    return (
      <Banner tone="bad" title="Not valid">
        {err.includes("withdrawn") || err.includes("Not found")
          ? "No Avowry statement exists at this address. It may have been withdrawn by the holder."
          : err}
      </Banner>
    );
  if (!chain) return <p className="animate-pulse text-muted">Reading the record on Solana…</p>;

  const f = chain.fiat;
  const rule = chain.requirement ? ruleById(chain.requirement.ruleId) : undefined;
  const doc = pdf?.ok ? pdf.doc : null;
  const liveDrop = live && "marketFiat" in live && Number(chain.marketFiat) > 0 ? live.marketFiat / Number(chain.marketFiat) : null;

  return (
    <div className="space-y-6">
      {chain.expired ? (
        <Banner tone="warn" title="Expired">
          This statement expired on {day(chain.expiry)}. Ask the holder for a new one.
        </Banner>
      ) : (
        <Banner tone="ok" title="Genuine Avowry statement">
          Recorded on {chain.cluster === "devnet" ? "Solana devnet (test network)" : "Solana"} on {day(chain.issuedAt)}, valid until{" "}
          {day(chain.expiry)}. The holder proved control of {chain.walletCount} wallet{chain.walletCount > 1 ? "s" : ""} by
          signing with each one.
        </Banner>
      )}

      {!chain.expired && (
        <>
          {rule && chain.requirement && (
            <div className={`rounded-xl p-4 text-sm ${chain.requirement.verdict === "meets" ? "bg-seal-soft text-seal" : "bg-warn-soft text-warn"}`}>
              <b>{rule.title}:</b> {VERDICT[chain.requirement.verdict] ?? chain.requirement.verdict}.
            </div>
          )}
          <div className="grid gap-px overflow-hidden rounded-xl border border-rule bg-rule sm:grid-cols-3">
            <Fig label="Worth when issued" v={money(Number(chain.marketFiat), f)} />
            <Fig label="If sold, when issued" v={money(Number(chain.realisableFiat), f)} />
            <Fig label={`Held every day, ${chain.days} days`} v={money(Number(chain.floorFiat), f)} />
          </div>
          <CgCredit className="-mt-4" />
          <StillHeld id={id} />
        </>
      )}

      {!doc && !hideDrop && (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            const file = e.dataTransfer.files[0];
            if (file) checkPdf(file);
          }}
          className={`block cursor-pointer rounded-xl border-2 border-dashed p-8 text-center ${drag ? "border-seal bg-seal-soft" : "border-rule bg-card"}`}
        >
          <input type="file" accept="application/pdf" className="hidden" onChange={(e) => e.target.files?.[0] && checkPdf(e.target.files[0])} />
          <div className="font-medium">Next: drop the PDF you were given here</div>
          <div className="mt-1 text-sm text-muted">
            We check that not one figure has changed, who declared it, and which wallets it covers. The file stays on your computer.
          </div>
        </label>
      )}

      {pdf && !pdf.ok && (
        <Banner tone="bad" title="Does not match">
          {pdf.reason}
        </Banner>
      )}

      {doc && (
        <>
          <Banner tone="ok" title="The PDF is genuine and unchanged">
            Every figure matches the fingerprint on Solana. Declared by <b>{doc.declaration.name}</b> and signed by all{" "}
            {doc.statement.wallets.length} wallet{doc.statement.wallets.length > 1 ? "s" : ""}.
          </Banner>

          {live && "marketFiat" in live && (
            <div className={`rounded-xl border border-rule p-4 text-sm ${liveDrop !== null && liveDrop < 0.8 ? "bg-warn-soft" : "bg-card"}`}>
              <b>Checked again just now:</b> the same wallets hold {money(live.marketFiat, f)} at today&apos;s CoinGecko prices
              {liveDrop !== null && liveDrop < 0.8
                ? `, ${Math.round((1 - liveDrop) * 100)}% less than when the statement was issued. The funds may have moved since.`
                : "."}
            </div>
          )}
          {live && "error" in live && <p className="text-xs text-muted">Live re-check unavailable: {live.error}</p>}

          {!chain.expired && (
            <section className="rounded-xl border-2 border-seal bg-card p-6">
              <h2 className="font-serif text-2xl">Is the person in front of you the holder?</h2>
              <p className="mt-1 text-sm text-muted">
                Ask them to confirm right now from their own wallet. They sign a short message. No transaction, no fee, and
                nothing can be taken from them.
              </p>
              {!confirmation && (
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <label className="block flex-1 text-sm">
                    <span className="mb-1 block text-muted">Who is asking (shown to the holder)</span>
                    <input className="input" maxLength={80} placeholder="e.g. Visa desk, Lagos" value={askLabel} onChange={(e) => setAskLabel(e.target.value)} />
                  </label>
                  <button onClick={ask} className="h-11 rounded-lg bg-seal px-5 font-medium text-white">
                    {challenge ? "Make a new request" : "Ask the holder to confirm now"}
                  </button>
                </div>
              )}
              {challenge && !confirmation && (
                <div className="mt-5 flex flex-wrap items-center gap-6">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={challenge.qr} alt="QR code for the holder" className="h-40 w-40 rounded-lg border border-rule bg-white p-1" />
                  <div className="space-y-2 text-sm">
                    <p>Ask the holder to scan this with their phone wallet, or send them:</p>
                    <p className="font-mono text-xs break-all">{challenge.url}</p>
                    <p className="text-xs text-muted">Posted on X or opened in a wallet, this link becomes a Solana Blink the holder can sign right there.</p>
                    <p>
                      Code: <span className="font-mono text-lg tracking-widest">{challenge.code}</span>
                    </p>
                    <p className="animate-pulse text-muted">Waiting for the holder… (expires in {Math.max(0, Math.ceil((challenge.expiresAt - now) / 60))} min)</p>
                  </div>
                </div>
              )}
              {confirmation && (
                <div className={`mt-4 ${confirmation.valid ? "" : ""}`}>
                  {confirmation.valid ? (
                    <Banner tone="ok" title={`Confirmed by the holder ${Math.max(0, now - confirmation.at)} seconds ago`}>
                      Wallet {short(confirmation.wallet)}, one of the wallets in this statement, signed your request just now.
                      Checked in your browser, not just by our server.
                    </Banner>
                  ) : (
                    <Banner tone="bad" title="Confirmation failed">
                      The reply did not come from a wallet in this statement, or its signature is invalid.
                    </Banner>
                  )}
                </div>
              )}
            </section>
          )}

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">Read the summary in:</span>
            {LANGS.map((l) => (
              <button
                key={l.code}
                onClick={() => setViewLang(l.code)}
                className={`rounded-full border px-3 py-1 ${(viewLang ?? doc.statement.reviewerLanguage ?? "en") === l.code ? "border-navy bg-navy text-white" : "border-rule bg-white text-navy"}`}
              >
                {l.name}
              </button>
            ))}
          </div>
          <StatementView s={doc.statement} summary={summarySentence(doc.statement)} declaration={doc.declaration} viewLang={viewLang ?? undefined} />
        </>
      )}

      {doc && (
        <Feedback
          role="reviewer"
          attestation={id}
          purpose={chain.requirement?.ruleId ?? chain.purpose}
          question="Was this check useful for your decision?"
          options={[
            { value: "useful", label: "Yes, it helped" },
            { value: "not_useful", label: "Not really" },
          ]}
        />
      )}

      <details className="rounded-xl border border-rule bg-card p-5 text-sm">
        <summary className="cursor-pointer font-semibold">Technical record</summary>
        <dl className="mt-3 grid gap-2 font-mono text-xs sm:grid-cols-[200px_1fr]">
          <dt className="text-muted">Attestation</dt>
          <dd className="break-all">
            <a className="text-seal underline" target="_blank" rel="noreferrer" href={`https://solscan.io/account/${chain.attestation}${chain.cluster === "devnet" ? "?cluster=devnet" : ""}`}>
              {chain.attestation}
            </a>
          </dd>
          <dt className="text-muted">Document fingerprint</dt>
          <dd className="break-all">{chain.hash}</dd>
          <dt className="text-muted">Wallet commitment</dt>
          <dd className="break-all">{chain.walletsCommitment}</dd>
          <dt className="text-muted">Issuer signer</dt>
          <dd className="break-all">{chain.issuer}</dd>
          <dt className="text-muted">Credential / schema</dt>
          <dd className="break-all">
            {chain.credential} / {chain.schema}
          </dd>
        </dl>
      </details>
    </div>
  );
}

function Banner({ tone, title, children }: { tone: "ok" | "warn" | "bad"; title: string; children: React.ReactNode }) {
  const c = tone === "ok" ? "bg-seal-soft text-seal" : tone === "warn" ? "bg-warn-soft text-warn" : "bg-bad-soft text-bad";
  const icon = tone === "ok" ? "✓" : tone === "warn" ? "!" : "✕";
  return (
    <div className={`flex gap-4 rounded-xl p-5 ${c}`}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-current font-bold">{icon}</span>
      <div>
        <div className="font-serif text-xl">{title}</div>
        <div className="mt-1 text-sm text-ink">{children}</div>
      </div>
    </div>
  );
}

function Fig({ label, v }: { label: string; v: string }) {
  return (
    <div className="bg-card p-5">
      <div className="text-xs uppercase tracking-wide text-muted">{label}</div>
      <div className="num mt-2 font-serif text-3xl">{v}</div>
    </div>
  );
}
