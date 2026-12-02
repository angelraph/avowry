"use client";

import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { useNowSeconds, useSaved } from "@/lib/saved";
import { MarketTicker } from "@/components/site/LiveMarket";
import { day, short } from "@/lib/format";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function AppHome() {
  const { publicKey } = useWallet();
  const saved = useSaved();
  const now = useNowSeconds();

  const active = saved.filter((s) => !s.withdrawn && s.expiresAt > now);
  const soon = active.filter((s) => s.expiresAt - now < 7 * 86400);
  const steps = [
    { label: "Connect a wallet", done: !!publicKey || saved.length > 0 },
    { label: "Build your first statement", done: saved.length > 0 },
    { label: "Avow it and issue it on Solana", done: saved.length > 0 },
    { label: "Share the PDF with whoever asked", done: saved.length > 0 },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:py-10">
      <h1 className="font-display text-3xl font-medium text-navy sm:text-4xl">{greeting()}</h1>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/app/new" className="rounded-full bg-navy px-4 py-2 text-sm font-medium text-white hover:bg-navy-2">
          + New statement
        </Link>
        <Link href="/app/new?sample=saver" className="rounded-full border border-rule bg-white px-4 py-2 text-sm font-medium text-navy hover:border-navy/40">
          See a sample
        </Link>
        <Link href="/v" className="rounded-full border border-rule bg-white px-4 py-2 text-sm font-medium text-navy hover:border-navy/40">
          Verify a statement
        </Link>
        <Link href="/rules" className="rounded-full border border-rule bg-white px-4 py-2 text-sm font-medium text-navy hover:border-navy/40">
          Visa rules we check
        </Link>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {[
            ["Active statements", active.length, "Valid and visible to reviewers"],
            ["Expiring this week", soon.length, "Make a fresh one before you apply"],
            ["Issued from this device", saved.length, "Kept only in this browser"],
          ].map(([label, n, sub]) => (
            <div key={label as string} className="rounded-2xl border border-rule bg-white p-3 sm:p-5">
              <p className="text-xs text-muted sm:text-sm">{label}</p>
              <p className="num mt-1 font-display text-3xl font-medium text-navy sm:mt-2 sm:text-4xl">{n}</p>
              <p className="mt-1 hidden text-xs text-muted sm:block">{sub}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-rule bg-white p-5">
          <p className="font-display text-lg font-medium text-navy">Setup guide</p>
          <div className="mt-3 h-1.5 rounded-full bg-cream">
            <div className="h-full rounded-full bg-navy transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
          </div>
          <ul className="mt-4 space-y-2.5 text-sm">
            {steps.map((s) => (
              <li key={s.label} className="flex items-center gap-2.5">
                <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${s.done ? "bg-navy text-white" : "border border-rule text-transparent"}`}>✓</span>
                <span className={s.done ? "text-muted line-through" : "text-navy"}>{s.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-rule bg-white px-5 py-3">
        <MarketTicker />
      </div>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-medium text-navy">Recent statements</h2>
          {saved.length > 0 && (
            <Link href="/app/statements" className="text-sm text-navy underline">
              See all
            </Link>
          )}
        </div>
        {saved.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-rule bg-white p-10 text-center">
            <p className="font-display text-xl text-navy">No statements yet</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              It takes about two minutes. Connect a wallet, pick what the statement is for, and sign. Avowry pays the network fee.
            </p>
            <Link href="/app/new" className="mt-5 inline-flex rounded-full bg-navy px-5 py-2.5 text-sm font-medium text-white">
              Make my first statement
            </Link>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-rule overflow-hidden rounded-2xl border border-rule bg-white">
            {saved.slice(0, 5).map((s) => {
              const status = s.withdrawn ? "Withdrawn" : s.expiresAt <= now ? "Expired" : "Active";
              return (
                <li key={s.attestation} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <p className="font-medium text-navy">{s.title}</p>
                    <p className="text-sm text-muted">
                      {s.headline} · issued {day(s.issuedAt)} · <span className="font-mono">{short(s.attestation)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${status === "Active" ? "bg-seal-soft text-seal" : status === "Expired" ? "bg-warn-soft text-warn" : "bg-cream text-muted"}`}
                    >
                      {status}
                    </span>
                    <Link href={`/v/${s.attestation}`} className="text-sm text-navy underline">
                      Open
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
