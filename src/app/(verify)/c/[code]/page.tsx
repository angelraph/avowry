"use client";

import { use, useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletButton } from "@/components/app/WalletPicker";
import bs58 from "bs58";
import { postJson } from "@/lib/client";
import { connectEvm, signEvm } from "@/lib/evm-client";

type Ch = { code: string; label: string; attestation: string; message: string; expiresAt: number; confirmation: unknown };

/** The holder's side of a live check: connect, read who's asking, sign. */
export default function ConfirmPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const { publicKey, signMessage } = useWallet();
  const [ch, setCh] = useState<Ch | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/challenge/${code}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setCh(j);
        if (j.confirmation) setDone(true);
      })
      .catch((e) => setErr(e.message));
  }, [code]);

  async function confirm() {
    if (!ch || !publicKey || !signMessage) return;
    setBusy(true);
    setErr(null);
    try {
      const sig = await signMessage(new TextEncoder().encode(ch.message));
      await postJson(`/api/challenge/${code}`, { wallet: publicKey.toBase58(), signature: bs58.encode(sig) });
      setDone(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmEvm() {
    if (!ch) return;
    setBusy(true);
    setErr(null);
    try {
      const addr = await connectEvm();
      const sig = await signEvm(addr, ch.message);
      await postJson(`/api/challenge/${code}`, { wallet: addr, signature: sig });
      setDone(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-5 py-12">
      <p className="text-sm font-medium uppercase tracking-[0.18em] text-seal">Live check</p>
      <h1 className="mt-2 font-display text-3xl font-medium text-navy">Confirm it&apos;s you</h1>
      {err && <p className="mt-6 rounded-lg bg-bad-soft p-4 text-sm text-bad">{err}</p>}
      {!ch && !err && <p className="mt-6 animate-pulse text-muted">Loading…</p>}
      {ch && done && (
        <div className="mt-6 rounded-xl bg-seal-soft p-5 text-seal">
          <div className="font-serif text-xl">Done. You can close this page.</div>
          <p className="mt-1 text-sm text-ink">{ch.label || "The reviewer"} can now see that you confirmed.</p>
        </div>
      )}
      {ch && !done && (
        <div className="mt-6 space-y-5">
          <p>
            <b>{ch.label || "A reviewer"}</b> is checking your Avowry statement and asked you to confirm, right now, that you
            control one of its wallets.
          </p>
          <div className="rounded-xl border border-rule bg-card p-4 text-sm">
            <b>Safe by design.</b> You will only sign a message. It doesn&apos;t send a transaction, cost anything or move funds.
            If any site asks you to <i>approve a transaction</i> to prove your funds, refuse.
          </div>
          <pre className="whitespace-pre-wrap rounded-lg border border-rule bg-paper p-4 font-mono text-xs leading-relaxed">{ch.message}</pre>
          <div className="flex flex-wrap items-center gap-3">
            <WalletButton />
            <button onClick={confirmEvm} disabled={busy} className="h-11 rounded-full border border-rule px-4 text-sm font-medium text-navy disabled:opacity-50">
              Use an Ethereum wallet
            </button>
            {publicKey && (
              <button onClick={confirm} disabled={busy} className="h-11 rounded-lg bg-seal px-5 font-medium text-white disabled:opacity-50">
                {busy ? "Waiting for your wallet…" : "Sign to confirm"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
