"use client";

import Link from "next/link";
import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletButton } from "@/components/app/WalletPicker";
import bs58 from "bs58";
import { forget, markWithdrawn, useNowSeconds, useSaved, type SavedStatement } from "@/lib/saved";
import { makeStatementPdf } from "@/lib/pdf";
import { postJson } from "@/lib/client";
import { summarySentence, day, short } from "@/lib/format";
import { Feedback } from "@/components/Feedback";
import { HolderWatch } from "@/components/HolderWatch";

const RENEW_DAYS = 5;

export default function StatementsPage() {
  const { publicKey, signMessage } = useWallet();
  const saved = useSaved();
  const now = useNowSeconds();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);


  async function download(s: SavedStatement) {
    const bytes = await makeStatementPdf({
      doc: s.doc,
      summary: summarySentence(s.doc.statement),
      documentHash: s.documentHash,
      attestation: s.attestation,
      verifyUrl: s.verifyUrl,
      cluster: s.cluster,
    });
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `avowry-statement-${s.attestation.slice(0, 8)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function withdraw(s: SavedStatement) {
    setMsg(null);
    const wallet = publicKey?.toBase58();
    if (!wallet || !signMessage) return setMsg({ ok: false, text: "Connect one of the statement's wallets first." });
    if (!s.doc.statement.wallets.includes(wallet)) return setMsg({ ok: false, text: "That wallet isn't part of this statement. Switch wallets in your extension." });
    setBusy(s.attestation);
    try {
      const c = await postJson<{ message: string; token: string }>("/api/auth/challenge", { address: wallet });
      const sig = await signMessage(new TextEncoder().encode(c.message));
      const { proof } = await postJson<{ proof: string }>("/api/auth/verify", { address: wallet, token: c.token, signature: bs58.encode(sig) });
      await postJson("/api/revoke", { proof, attestation: s.attestation, wallets: s.doc.statement.wallets, salt: s.doc.statement.walletCommitment.salt });
      markWithdrawn(s.attestation);
      setMsg({ ok: true, text: "Withdrawn. Its link now shows it as no longer valid." });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium text-navy sm:text-4xl">My statements</h1>
          <p className="mt-1 text-sm text-muted">Kept in this browser only. We don&apos;t store your statements anywhere else.</p>
        </div>
        <WalletButton />
      </div>

      {msg && <p className={`mt-6 rounded-xl p-4 text-sm ${msg.ok ? "bg-seal-soft text-seal" : "bg-bad-soft text-bad"}`}>{msg.text}</p>}

      {saved.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-rule bg-white p-10 text-center">
          <p className="font-display text-xl text-navy">Nothing here yet</p>
          <Link href="/app/new" className="mt-4 inline-flex rounded-full bg-navy px-5 py-2.5 text-sm font-medium text-white">
            Make a statement
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {saved.map((s) => {
            const total = s.expiresAt - s.issuedAt;
            const left = Math.max(0, s.expiresAt - now);
            const status = s.withdrawn ? "Withdrawn" : left === 0 ? "Expired" : "Active";
            const daysLeft = Math.ceil(left / 86400);
            const renewSoon = status === "Expired" || (status === "Active" && daysLeft <= RENEW_DAYS);
            const renewHref = s.settings ? `/app/new?renew=${s.attestation}` : "/app/new";
            return (
              <article key={s.attestation} className="rounded-2xl border border-rule bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-lg font-medium text-navy">{s.title}</p>
                    <p className="text-sm text-muted">Declared by {s.doc.declaration.name}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${status === "Active" ? "bg-seal-soft text-seal" : status === "Expired" ? "bg-warn-soft text-warn" : "bg-cream text-muted"}`}
                  >
                    {status}
                  </span>
                </div>
                <p className="num mt-4 font-display text-2xl font-medium text-navy">{s.headline}</p>
                {status === "Active" && (
                  <>
                    <div className="mt-4 h-1.5 rounded-full bg-cream">
                      <div className="h-full rounded-full bg-navy" style={{ width: `${(left / total) * 100}%` }} />
                    </div>
                    <p className="mt-1.5 text-xs text-muted">
                      {Math.ceil(left / 86400)} days left · expires {day(s.expiresAt)}
                    </p>
                  </>
                )}
                {status === "Active" && <HolderWatch id={s.attestation} />}
                {renewSoon && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-cream px-3 py-2 text-xs">
                    <span className="text-ink">
                      {status === "Expired" ? "This statement has expired." : `Expires in ${daysLeft} day${daysLeft > 1 ? "s" : ""}.`} Still waiting on a decision? Renew it with today&apos;s figures.
                    </span>
                    <Link href={renewHref} className="rounded-full bg-gold px-3 py-1 font-medium text-navy">
                      Renew
                    </Link>
                  </div>
                )}
                <p className="mt-3 text-xs text-muted">
                  Issued {day(s.issuedAt)} · <span className="font-mono">{short(s.attestation)}</span>
                </p>
                <div className="mt-4 flex flex-wrap gap-2 text-sm">
                  <button onClick={() => download(s)} className="rounded-full bg-navy px-4 py-2 font-medium text-white">
                    Download PDF
                  </button>
                  <Link href={`/v/${s.attestation}`} className="rounded-full border border-rule px-4 py-2 font-medium text-navy">
                    Open check page
                  </Link>
                  {status === "Active" && (
                    <button onClick={() => withdraw(s)} disabled={busy === s.attestation} className="px-2 py-2 text-bad underline disabled:opacity-50">
                      {busy === s.attestation ? "Withdrawing…" : "Withdraw"}
                    </button>
                  )}
                  {status !== "Active" && (
                    <button
                      onClick={() => {
                        forget(s.attestation);
                      }}
                      className="px-2 py-2 text-muted underline"
                    >
                      Remove from list
                    </button>
                  )}
                </div>
                <div className="mt-4 border-t border-rule pt-4">
                  <Feedback
                    compact
                    role="holder"
                    attestation={s.attestation}
                    purpose={s.doc.statement.requirement?.ruleId ?? s.doc.statement.purpose}
                    question="Did the person you sent it to accept it?"
                    options={[
                      { value: "accepted", label: "Yes, accepted" },
                      { value: "waiting", label: "Still waiting" },
                      { value: "rejected", label: "Turned down" },
                    ]}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
