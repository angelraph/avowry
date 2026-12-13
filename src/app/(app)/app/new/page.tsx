"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletButton } from "@/components/app/WalletPicker";
import { FirstRun } from "@/components/FirstRun";
import { ReadyPlan } from "@/components/ReadyPlan";
import { Feedback } from "@/components/Feedback";
import bs58 from "bs58";
import { StatementView } from "@/components/StatementView";
import { RequirementPicker } from "@/components/RequirementPicker";
import { FIATS, SAMPLES, postJson, streamBuild, type BuiltStatement } from "@/lib/client";
import { short } from "@/lib/format";
import { declarationMessage, cleanName } from "@/lib/declaration";
import { makeStatementPdf } from "@/lib/pdf";
import { ruleById, type RequirementInput } from "@/lib/requirements";
import type { Declaration, Purpose } from "@/lib/types";
import { saveStatement, markWithdrawn, loadSaved } from "@/lib/saved";
import { useNetwork, NETWORK_LABEL } from "@/components/app/network";
import { money } from "@/lib/format";
import { LANGS, type Lang } from "@/lib/i18n";
import { connectEvm, signEvm } from "@/lib/evm-client";
import { isEvmAddress } from "@/lib/chains";
import { requestAmount, requestLines, requestTitle, type RequestLike } from "@/lib/requestText";

type OpenRequest = RequestLike & { code: string; note?: string; reviewerLanguage: Lang; fulfilled: boolean };

type Proven = { address: string; proof: string };
type Issued = { attestation: string; signature: string; verifyUrl: string; cluster: string; documentHash: string };

function purposeOf(r: RequirementInput | null): Purpose {
  if (!r) return "other";
  const rule = ruleById(r.ruleId);
  if (rule?.group === "UK" || rule?.group === "Schengen" || rule?.group === "Study") return "visa";
  if (r.ruleId === "rental") return "rental";
  if (r.ruleId === "bank-source") return "bank";
  return "other";
}

export default function BuildPage() {
  const { publicKey, signMessage } = useWallet();
  const [network] = useNetwork();
  const [proven, setProven] = useState<Proven[]>([]);
  const [fiat, setFiat] = useState("gbp");
  const [requirement, setRequirement] = useState<RequirementInput | null>({ ruleId: "uk-student-london", months: 9, currency: "gbp" });
  const [disclosure, setDisclosure] = useState<"totals" | "itemised">("itemised");
  const [days, setDays] = useState<28 | 60 | 90 | 184>(28);
  const [lang, setLang] = useState<Lang>("en");
  // suggest the reviewer's language from the visa they picked
  const pickRequirement = (r: RequirementInput | null) => {
    setRequirement(r);
    // a rule that needs a longer history raises the look-back to match
    const need = r ? (ruleById(r.ruleId)?.daysRequired ?? 0) : 0;
    if (need > days) setDays(need > 90 ? 184 : need > 60 ? 90 : need > 28 ? 60 : 28);
    const hint: Record<string, Lang> = { "schengen-fr": "fr", "schengen-de": "de", "schengen-es": "es", "schengen-it": "it", "schengen-nl": "nl", "schengen-pt": "pt", "schengen-be": "fr" };
    if (r && hint[r.ruleId]) setLang(hint[r.ruleId]);
  };
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [built, setBuilt] = useState<BuiltStatement | null>(null);
  const [name, setName] = useState("");
  const [sigs, setSigs] = useState<Record<string, string>>({});
  const [issued, setIssued] = useState<Issued | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ step: string; pct: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showApi, setShowApi] = useState(false);
  const [request, setRequest] = useState<OpenRequest | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const current = publicKey?.toBase58();
  const alreadyProven = proven.some((p) => p.address === current);

  const run = useCallback(async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setError(null);
    setNotice(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, []);

  const resetAfterBuild = () => {
    setSigs({});
    setIssued(null);
  };

  const prove = () =>
    run("Waiting for your wallet signature…", async () => {
      if (!current || !signMessage) throw new Error("This wallet can't sign messages.");
      const c = await postJson<{ message: string; token: string }>("/api/auth/challenge", { address: current });
      const sig = await signMessage(new TextEncoder().encode(c.message));
      const v = await postJson<{ proof: string }>("/api/auth/verify", { address: current, token: c.token, signature: bs58.encode(sig) });
      setProven((p) => [...p.filter((x) => x.address !== current), { address: current, proof: v.proof }]);
      setBuilt(null);
      resetAfterBuild();
    });

  const proveEvm = () =>
    run("Waiting for your Ethereum wallet…", async () => {
      const addr = await connectEvm();
      const c = await postJson<{ message: string; token: string }>("/api/auth/challenge", { address: addr });
      const sig = await signEvm(addr, c.message);
      const v = await postJson<{ proof: string }>("/api/auth/verify", { address: addr, token: c.token, signature: sig });
      setProven((p) => [...p.filter((x) => x.address !== addr), { address: addr, proof: v.proof }]);
      setBuilt(null);
      resetAfterBuild();
    });

  const avowEvm = (addr: string) =>
    run("Waiting for your Ethereum wallet to sign the declaration…", async () => {
      if (!message) return;
      const sig = await signEvm(addr, message);
      setSigs((s) => ({ ...s, [addr]: sig }));
    });

  const body = () => ({
    fiat,
    purpose: purposeOf(requirement),
    disclosure,
    seasoningDays: days,
    labels: Object.fromEntries(Object.entries(labels).filter(([, v]) => v.trim())),
    requirement: requirement ? { ...requirement, currency: requirement.currency ?? fiat } : null,
    reviewerLanguage: lang,
  });

  const onProgress = (step: string, done: number, total: number) => setProgress({ step, pct: Math.round((done / total) * 100) });

  const build = () =>
    run("Reading wallet history from CoinGecko and Solana…", async () => {
      const r = await streamBuild("/api/statement", { ...body(), proofs: proven.map((p) => p.proof) }, onProgress);
      setBuilt(r);
      resetAfterBuild();
    });

  const sample = (key: string) =>
    run("Building a sample statement from a public wallet…", async () => {
      const r = await streamBuild("/api/sample", { ...body(), sample: key }, onProgress);
      setBuilt(r);
      resetAfterBuild();
    });

  // /app/new?sample=saver starts a sample right away (used by the landing page)
  const autoRan = useRef(false);
  useEffect(() => {
    if (autoRan.current) return;
    autoRan.current = true;
    const q = new URLSearchParams(window.location.search);
    const key = q.get("sample");
    // starting a fetch on mount is the intent here
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (key && SAMPLES.some((x) => x.key === key)) sample(key);
    // /app/new?renew=ATTESTATION: same settings as a statement made in this browser
    const renew = q.get("renew");
    const prev = renew ? loadSaved().find((x) => x.attestation === renew)?.settings : undefined;
    if (prev) {
      setRequirement(prev.requirement);
      setFiat(prev.fiat);
      setDays(prev.seasoningDays);
      setDisclosure(prev.disclosure);
      setLang(prev.reviewerLanguage as Lang);
      setNotice("Same settings as your earlier statement. Prove your wallets and build to renew it with today's figures.");
    }
    // /app/new?request=CODE: a reviewer asked for this statement, so fill in what they need
    const code = q.get("request");
    if (code)
      fetch(`/api/requests/${encodeURIComponent(code)}`)
        .then(async (r) => {
          const j = await r.json();
          if (!r.ok) throw new Error(j.error ?? "Couldn't load the request.");
          const req = j.request as OpenRequest;
          setRequest(req);
          setRequirement(req.requirement ?? null);
          setFiat(req.fiat);
          setDays(req.seasoningDays as 28 | 60 | 90 | 184);
          setDisclosure(req.disclosure);
          setLang(req.reviewerLanguage ?? "en");
        })
        .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const message = built && !built.preview && cleanName(name) ? declarationMessage(name, built.hash, built.statement.wallets) : null;

  const avow = () =>
    run("Waiting for your wallet to sign the declaration…", async () => {
      if (!message || !current || !signMessage) throw new Error("Connect one of the statement's wallets.");
      if (!built!.statement.wallets.includes(current)) throw new Error("This wallet isn't part of the statement. Switch wallets in your extension.");
      const sig = await signMessage(new TextEncoder().encode(message));
      setSigs((s) => ({ ...s, [current]: bs58.encode(sig) }));
    });

  const declaration: Declaration | null =
    built && message
      ? {
          name: cleanName(name),
          statementHash: built.hash,
          message,
          signatures: built.statement.wallets.filter((w) => sigs[w]).map((w) => ({ wallet: w, signature: sigs[w] })),
        }
      : null;
  const allSigned = !!built && !!declaration && declaration.signatures.length === built.statement.wallets.length;

  const issue = () =>
    run("Recording the statement on Solana…", async () => {
      if (!built?.seal || !declaration) return;
      const r = await postJson<{ attestation: string; signature: string; cluster: string; documentHash: string }>("/api/attest", {
        seal: built.seal,
        statement: built.statement,
        declaration,
        network,
      });
      const verifyUrl = `${window.location.origin}/v/${r.attestation}`;
      setIssued({ ...r, verifyUrl });
      const st = built.statement;
      saveStatement({
        ...r,
        verifyUrl,
        issuedAt: st.issuedAt,
        expiresAt: st.expiresAt,
        title: st.requirement?.title ?? "Statement of funds",
        headline: `${money(st.seasoning.floorFiat, st.fiat)} held every day`,
        verdict: st.requirement?.verdict ?? null,
        settings: { requirement, fiat, seasoningDays: days, disclosure, reviewerLanguage: lang, network },
        doc: { statement: st, declaration },
      });
    });

  const download = () =>
    run("Preparing the PDF…", async () => {
      if (!built || !issued || !declaration) return;
      const bytes = await makeStatementPdf({
        doc: { statement: built.statement, declaration },
        summary: built.summary,
        documentHash: issued.documentHash,
        attestation: issued.attestation,
        verifyUrl: issued.verifyUrl,
        cluster: issued.cluster,
      });
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `avowry-statement-${issued.attestation.slice(0, 8)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    });

  const sendToReviewer = () =>
    run(`Sending the statement to ${request?.label}…`, async () => {
      if (!request || !issued || !built || !declaration) return;
      await postJson(`/api/requests/${request.code}/fulfil`, { attestation: issued.attestation, doc: { statement: built.statement, declaration } });
      setSentTo(request.label);
    });

  // does what's on screen still match what the reviewer asked for?
  const drift: string[] = [];
  if (request) {
    if (fiat !== request.fiat) drift.push(`amounts in ${request.fiat.toUpperCase()}`);
    if (days !== request.seasoningDays) drift.push(`${request.seasoningDays} days of history`);
    if ((requirement?.ruleId ?? null) !== (request.requirement?.ruleId ?? null)) drift.push(`the rule "${requestTitle(request)}"`);
    if (disclosure !== request.disclosure) drift.push(request.disclosure === "itemised" ? "every asset listed" : "totals only");
  }

  const withdraw = () =>
    run("Withdrawing the statement on Solana…", async () => {
      if (!issued || !built) return;
      const proof = proven.find((p) => p.address === current)?.proof ?? proven[0]?.proof;
      if (!proof) throw new Error("Prove one of the statement's wallets again first.");
      await postJson("/api/revoke", {
        proof,
        attestation: issued.attestation,
        wallets: built.statement.wallets,
        salt: built.statement.walletCommitment.salt,
      });
      markWithdrawn(issued.attestation);
      setIssued(null);
      setNotice("Statement withdrawn. Its link now shows it as no longer valid.");
    });

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:py-10">
      <h1 className="font-display text-3xl font-medium text-navy sm:text-4xl">Make a statement</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Four steps, about two minutes. You only ever sign messages: Avowry never asks you to approve a transaction or move
        funds.
      </p>

      {!request && <FirstRun />}

      {request && (
        <section className="mt-6 rounded-2xl border border-seal/30 bg-seal-soft/60 p-5">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-seal">Requested by {request.label}</p>
          <h2 className="mt-1 font-display text-xl font-medium text-navy">{requestTitle(request)}</h2>
          {requestAmount(request) && <p className="text-navy/80">{requestAmount(request)}</p>}
          <ul className="mt-2 space-y-0.5 text-sm text-muted">
            {requestLines(request).map((l) => (
              <li key={l}>{l}</li>
            ))}
            {request.note && <li>Their note: {request.note}</li>}
          </ul>
          <p className="mt-3 text-sm text-navy/80">
            We&apos;ve filled this in for you. Prove your wallets, build, sign and issue as usual, then send it to {request.label} in one click.
            {request.fulfilled && " You've already answered this request; sending again replaces the earlier statement."}
          </p>
          {drift.length > 0 && (
            <p className="mt-3 rounded-lg bg-warn-soft p-3 text-sm text-navy">
              Your settings no longer match the request. {request.label} asked for {drift.join(", ")}. A statement that doesn&apos;t match can&apos;t be sent to them.
            </p>
          )}
        </section>
      )}

      <Step n={1} title="Prove the wallets are yours" done={proven.length > 0}>
        <div className="flex flex-wrap items-center gap-3">
          <WalletButton />
          {current && !alreadyProven && (
            <button onClick={prove} disabled={!!busy} className="h-11 rounded-lg border border-ink px-4 font-medium disabled:opacity-50">
              Prove {short(current)} (free signature)
            </button>
          )}
          <button onClick={proveEvm} disabled={!!busy} className="h-11 rounded-full border border-rule bg-white px-4 text-sm font-medium text-navy hover:border-navy/40 disabled:opacity-50">
            + Add an Ethereum or Base wallet
          </button>
        </div>
        {proven.length > 0 ? (
          <ul className="mt-4 space-y-2 text-sm">
            {proven.map((p) => (
              <li key={p.address} className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-seal-soft px-2 py-0.5 text-xs font-medium text-seal">Proven</span>
                <span className="font-mono">{p.address}</span>
                <button
                  className="text-xs text-muted underline"
                  onClick={() => {
                    setProven((x) => x.filter((y) => y.address !== p.address));
                    setBuilt(null);
                  }}
                >
                  remove
                </button>
              </li>
            ))}
            <li className="text-xs text-muted">Have another wallet? Switch to it in your extension and prove it too.</li>
          </ul>
        ) : (
          <div className="mt-5 rounded-lg border border-dashed border-rule p-4 text-sm">
            <span className="font-medium">No wallet to hand?</span> <span className="text-muted">See a sample statement from a real public wallet:</span>
            <div className="mt-3 flex flex-wrap gap-2">
              {SAMPLES.map((s) => (
                <button key={s.key} onClick={() => sample(s.key)} disabled={!!busy} className="rounded-lg border border-rule bg-card px-3 py-2 text-left hover:border-ink disabled:opacity-50">
                  <span className="block font-medium">{s.label}</span>
                  <span className="block text-xs text-muted">{s.blurb}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </Step>

      <Step n={2} title="What is the statement for?" done={!!built && !built.preview}>
        <RequirementPicker value={requirement} onChange={pickRequirement} fiat={fiat} />
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Show amounts in">
            <select
              value={fiat}
              onChange={(e) => {
                setFiat(e.target.value);
                if (requirement && ruleById(requirement.ruleId)?.needs.includes("amount")) setRequirement({ ...requirement, currency: e.target.value });
              }}
              className="input"
            >
              {FIATS.map(([c, n]) => (
                <option key={c} value={c}>
                  {c.toUpperCase()} · {n}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Look back over">
            <select value={days} onChange={(e) => setDays(Number(e.target.value) as 28 | 60 | 90 | 184)} className="input">
              <option value={28}>28 days (most visas)</option>
              <option value={60}>60 days</option>
              <option value={90}>90 days (banks, loans)</option>
              <option value={184}>6 months (UK partner visa)</option>
            </select>
          </Field>
          <Field label="Reviewer's language">
            <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="input">
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.code === "en" ? "English only" : `English and ${l.name}`}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Detail shown">
            <select value={disclosure} onChange={(e) => setDisclosure(e.target.value as typeof disclosure)} className="input">
              <option value="itemised">Every asset and transaction</option>
              <option value="totals">Totals only (more private)</option>
            </select>
          </Field>
        </div>
        <button onClick={build} disabled={!proven.length || !!busy} className="mt-5 rounded-lg bg-ink px-5 py-3 font-medium text-paper disabled:opacity-40">
          {built && !built.preview ? "Rebuild statement" : "Build my statement"}
        </button>
      </Step>

      {busy && (
        <div className="mt-6 rounded-xl border border-rule bg-card p-4" role="status" aria-live="polite">
          <p className="text-sm">{progress?.step ?? busy}</p>
          {progress && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-rule">
              <div className="h-full bg-seal transition-all" style={{ width: `${progress.pct}%` }} />
            </div>
          )}
        </div>
      )}
      {error && <p className="mt-6 rounded-lg bg-bad-soft p-4 text-sm text-bad">{error}</p>}
      {notice && <p className="mt-6 rounded-lg bg-seal-soft p-4 text-sm text-seal">{notice}</p>}

      {built && (
        <section className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-2xl">{built.preview ? "Sample statement" : "Preview"}</h2>
            <button onClick={() => setShowApi((v) => !v)} className="text-sm text-muted underline">
              {showApi ? "Hide" : "Show"} the CoinGecko calls behind this ({built.calls.length})
            </button>
          </div>
          {showApi && (
            <div className="max-h-64 overflow-auto rounded-xl border border-rule bg-card p-4 font-mono text-xs">
              {built.calls.map((c, i) => (
                <div key={i} className="flex justify-between gap-4">
                  <span>GET {c.path}</span>
                  <span className="text-muted">{c.status === 304 ? "cached" : `${c.status} · ${c.ms}ms`}</span>
                </div>
              ))}
            </div>
          )}

          {!issued && <ReadyPlan s={built.statement} input={requirement} />}

          <StatementView s={built.statement} summary={built.summary} preview={built.preview} declaration={issued ? declaration : null} />

          <Feedback
            role="tester"
            purpose={built.statement.requirement?.ruleId ?? built.statement.purpose}
            question="Did it help? Tell us honestly."
            options={[
              { value: "helped", label: "Yes, it helped" },
              { value: "not_helped", label: "Not really" },
            ]}
          />

          {!built.preview && built.unnamedSenders.length > 0 && (
            <div className="rounded-xl border border-rule bg-card p-5">
              <h3 className="font-semibold">Name the addresses that sent you tokens</h3>
              <p className="mt-1 text-sm text-muted">
                If one of these is your exchange account or employer, say so. It appears on the statement marked as your own
                claim, not as verified.
              </p>
              <div className="mt-3 space-y-2">
                {built.unnamedSenders.map((s) => (
                  <label key={s.address} className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="w-44 font-mono">{short(s.address)}</span>
                    <span className="w-14 text-muted">{s.count}×</span>
                    <input
                      className="input max-w-xs flex-1"
                      placeholder="e.g. My Binance account"
                      value={labels[s.address] ?? ""}
                      onChange={(e) => setLabels((l) => ({ ...l, [s.address]: e.target.value }))}
                    />
                  </label>
                ))}
              </div>
              <button onClick={build} disabled={!!busy} className="mt-3 text-sm font-medium text-seal underline">
                Apply names and rebuild
              </button>
            </div>
          )}

          {built.preview ? (
            <div className="rounded-xl border border-rule bg-card p-6 text-sm">
              <h3 className="font-semibold">Make one for your own wallets</h3>
              <p className="mt-1 text-muted">Connect a wallet in step 1 and sign once. It&apos;s free and nothing leaves your wallet.</p>
            </div>
          ) : (
            <>
              <Step n={3} title="Avow it: declare it's yours and true" done={allSigned}>
                <p className="text-sm text-muted">
                  Type your name as it appears on your passport. Each wallet signs a short declaration that includes this
                  statement&apos;s fingerprint, so nobody can reuse it for a different statement.
                </p>
                <Field label="Your full name">
                  <input className="input max-w-md" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ada Okafor" maxLength={80} />
                </Field>
                {message && (
                  <>
                    <pre className="mt-4 whitespace-pre-wrap rounded-lg border border-rule bg-paper p-4 font-mono text-xs leading-relaxed">{message}</pre>
                    <ul className="mt-4 space-y-2 text-sm">
                      {built.statement.wallets.map((w) => (
                        <li key={w} className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${sigs[w] ? "bg-seal-soft text-seal" : "bg-rule text-muted"}`}>
                            {sigs[w] ? "Signed" : "Waiting"}
                          </span>
                          <span className="font-mono">{w}</span>
                        </li>
                      ))}
                    </ul>
                    {built.statement.wallets
                      .filter((w) => isEvmAddress(w) && !sigs[w])
                      .map((w) => (
                        <button
                          key={w}
                          onClick={() => avowEvm(w)}
                          disabled={!!busy}
                          className="mr-2 mt-4 rounded-lg border border-ink px-5 py-3 font-medium disabled:opacity-40"
                        >
                          Sign with Ethereum wallet {short(w)}
                        </button>
                      ))}
                    {!allSigned && built.statement.wallets.some((w) => !isEvmAddress(w) && !sigs[w]) && (
                      <button
                        onClick={avow}
                        disabled={!!busy || !current || !built.statement.wallets.includes(current) || !!sigs[current ?? ""]}
                        className="mt-4 rounded-lg border border-ink px-5 py-3 font-medium disabled:opacity-40"
                      >
                        Sign with {current ? short(current) : "your wallet"}
                      </button>
                    )}
                  </>
                )}
              </Step>

              <Step n={4} title="Issue the sealed statement" done={!!issued}>
                {!issued ? (
                  <>
                    <p className="text-sm text-muted">
                      Avowry records the statement&apos;s fingerprint and headline figures on Solana and signs as the issuer.
                      Avowry pays the network fee. Your wallet addresses are not written on-chain, only a sealed fingerprint of
                      them. Valid for 30 days.{" "}
                      <b className="text-navy">This statement will be recorded on Solana {NETWORK_LABEL[network].toLowerCase()}.</b>
                    </p>
                    <button onClick={issue} disabled={!!busy || !allSigned} className="mt-4 rounded-lg bg-seal px-5 py-3 font-medium text-white disabled:opacity-40">
                      Issue and record on Solana
                    </button>
                  </>
                ) : (
                  <div className="space-y-3 text-sm">
                    <p className="rounded-lg bg-seal-soft p-4 text-seal">
                      Issued. Send the PDF to whoever asked. They can check it with the QR code, and any edit to the file will
                      fail the check.
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <button onClick={download} className="rounded-lg bg-ink px-5 py-3 font-medium text-paper">
                        Download PDF
                      </button>
                      <a href={issued.verifyUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-rule bg-card px-5 py-3 font-medium">
                        Open the verifier page
                      </a>
                      <button onClick={withdraw} disabled={!!busy} className="px-2 text-sm text-bad underline">
                        Withdraw this statement
                      </button>
                    </div>
                    {request && (
                      <div className="rounded-xl border border-seal/30 bg-white p-4">
                        {sentTo ? (
                          <p className="text-seal">Sent to {sentTo}. Their page has already turned green. You don&apos;t need to email them anything.</p>
                        ) : (
                          <>
                            <p className="font-medium text-navy">Send it to {request.label}</p>
                            <p className="mt-1 text-muted">
                              They&apos;ll see the full statement, the same as the PDF: your name, your wallets and the breakdown. Only {request.label} can open it, using their private link.
                            </p>
                            <button onClick={sendToReviewer} disabled={!!busy} className="mt-3 rounded-full bg-seal px-5 py-2.5 font-medium text-white disabled:opacity-40">
                              Send to {request.label}
                            </button>
                          </>
                        )}
                      </div>
                    )}
                    <p className="text-muted">
                      Solana record:{" "}
                      <a
                        className="font-mono text-seal underline"
                        target="_blank"
                        rel="noreferrer"
                        href={`https://solscan.io/tx/${issued.signature}${issued.cluster === "devnet" ? "?cluster=devnet" : ""}`}
                      >
                        {short(issued.signature)}
                      </a>{" "}
                      on {issued.cluster === "devnet" ? "Solana devnet" : "Solana"}
                    </p>
                  </div>
                )}
              </Step>
            </>
          )}
        </section>
      )}
    </div>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className="mt-8 rounded-xl border border-rule bg-card p-6">
      <h2 className="mb-4 flex items-center gap-3 text-lg font-semibold">
        <span className={`grid h-7 w-7 place-items-center rounded-full text-sm ${done ? "bg-seal text-white" : "border border-rule text-muted"}`}>
          {done ? "✓" : n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mt-3 block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      {children}
    </label>
  );
}
