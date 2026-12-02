"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PDFDocument } from "pdf-lib";

export default function VerifyIndex() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function fromPdf(file: File) {
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
      const kw = doc.getKeywords() ?? "";
      const m = kw.match(/attestation:([1-9A-HJ-NP-Za-km-z]{32,44})/);
      if (!m) throw new Error("This PDF wasn't made by Avowry.");
      router.push(`/v/${m[1]}`);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-16">
      <h1 className="font-display text-3xl font-medium text-navy sm:text-4xl">Check a statement</h1>
      <p className="mt-3 text-muted">
        Someone gave you an Avowry statement? Scan its QR code, paste the code printed under it, or open the PDF here.
        You don&apos;t need a crypto wallet.
      </p>
      <form
        className="mt-8 flex gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (id.trim()) router.push(`/v/${id.trim()}`);
        }}
      >
        <input className="input" placeholder="Solana attestation address" value={id} onChange={(e) => setId(e.target.value)} />
        <button className="rounded-lg bg-ink px-5 font-medium text-paper">Check</button>
      </form>
      <label className="mt-6 block cursor-pointer rounded-xl border-2 border-dashed border-rule bg-card p-8 text-center">
        <input type="file" accept="application/pdf" className="hidden" onChange={(e) => e.target.files?.[0] && fromPdf(e.target.files[0])} />
        <div className="font-medium">Or open the PDF</div>
        <div className="mt-1 text-sm text-muted">It stays on your computer.</div>
      </label>
      {err && <p className="mt-4 rounded-lg bg-bad-soft p-4 text-sm text-bad">{err}</p>}
    </div>
  );
}
