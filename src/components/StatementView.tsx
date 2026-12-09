"use client";

import type { AssetClassId, Declaration, Statement } from "@/lib/types";
import { CgCredit } from "./CgCredit";
import { day, money, ORIGIN_LABEL, requirementSentence, short, stressSentence } from "@/lib/format";
import { translatedSummary, type Lang } from "@/lib/i18n";
import { networkName, txUrl } from "@/lib/chains";

const ORIGIN_COLOR: Record<string, string> = {
  bought: "var(--seal)",
  exchange: "#2f7d6b",
  before_window: "#4b6cb7",
  own_wallet: "#7a8aa0",
  declared: "var(--warn)",
  received: "var(--bad)",
};

export const CLASS_LABEL: Record<AssetClassId, string> = {
  cash: "Cash equivalents",
  stocks: "Tokenized stocks and funds",
  commodities: "Tokenized gold and commodities",
  crypto: "Major crypto",
  speculative: "Small, thinly traded tokens",
  lookalike: "Look-alike tokens",
};

const CLASS_NOTE: Record<AssetClassId, string> = {
  cash: "Dollar stablecoins, tokenized treasuries and money-market funds",
  stocks: "Tokens that track a listed share or fund",
  commodities: "Tokens backed by gold, silver or other commodities",
  crypto: "Widely traded coins",
  speculative: "Thinly traded tokens, valued at what they'd fetch if sold now",
  lookalike: "Famous names copied by scam tokens. Counted as 0",
};

const CLASS_COLOR: Record<AssetClassId, string> = {
  cash: "var(--seal)",
  stocks: "#4b6cb7",
  commodities: "#b8892b",
  crypto: "#7a5cc7",
  speculative: "#9aa1ad",
  lookalike: "var(--bad)",
};

export function Sparkline({ series, fiat, rate }: { series: { day: number; valueUsd: number }[]; fiat: string; rate: number }) {
  if (series.length < 2) return null;
  const w = 640;
  const h = 120;
  const max = Math.max(...series.map((s) => s.valueUsd), 1);
  const min = Math.min(...series.map((s) => s.valueUsd));
  const pts = series.map((s, i) => [(i / (series.length - 1)) * w, h - 8 - (s.valueUsd / max) * (h - 16)]);
  const floorIdx = series.findIndex((s) => s.valueUsd === min);
  const [fx, fy] = pts[floorIdx];
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-28 w-full" role="img" aria-label="Value held at the end of each day">
        <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--seal)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <line x1="0" x2={w} y1={fy} y2={fy} stroke="var(--muted)" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <circle cx={fx} cy={fy} r="3" fill="var(--seal)" />
      </svg>
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>{day(series[0].day)}</span>
        <span>
          Lowest: <b className="text-ink">{money(min * rate, fiat)}</b> on {day(series[floorIdx].day)}
        </span>
        <span>{day(series.at(-1)!.day)}</span>
      </div>
    </div>
  );
}

export function RequirementBanner({ s }: { s: Statement }) {
  const r = s.requirement;
  if (!r) return null;
  const tone =
    r.verdict === "meets"
      ? "bg-seal-soft text-seal"
      : r.verdict === "short"
        ? "bg-bad-soft text-bad"
        : "bg-warn-soft text-warn";
  const icon = r.verdict === "meets" ? "✓" : r.verdict === "short" ? "✕" : "!";
  const heading =
    r.verdict === "meets"
      ? "Meets the funds rule"
      : r.verdict === "short"
        ? "Does not meet the funds rule yet"
        : r.verdict === "too_recent"
          ? "Enough money, not held long enough yet"
          : "No fixed amount for this visa";
  return (
    <div className={`flex gap-4 rounded-xl p-5 ${tone}`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-current text-lg font-bold">{icon}</span>
      <div className="min-w-0">
        <div className="text-xs font-semibold uppercase tracking-wide">{r.title}</div>
        <div className="font-serif text-xl">{heading}</div>
        <p className="mt-1 text-sm text-ink">{requirementSentence(s)}</p>
        <p className="mt-2 text-xs text-muted">
          {r.note}
          {r.source && (
            <>
              {" "}
              Source:{" "}
              <a className="underline" href={r.source} target="_blank" rel="noreferrer">
                official rule
              </a>
              , checked {r.checkedOn}. Counted: {r.accepted.map((c) => CLASS_LABEL[c].toLowerCase()).join(", ")}.
            </>
          )}
        </p>
      </div>
    </div>
  );
}

export function StatementView({
  s,
  summary,
  declaration,
  preview,
  viewLang,
}: {
  s: Statement;
  summary: string;
  declaration?: Declaration | null;
  preview?: boolean;
  /** Override the statement's own reviewer language (the check page lets reviewers switch). */
  viewLang?: Lang;
}) {
  const translated = translatedSummary(s, viewLang ?? s.reviewerLanguage ?? "en");
  const f = s.fiat;
  const series = s.seasoning.series;
  const total = s.provenance.shares.reduce((a, b) => a + b.valueUsd, 0) || 1;
  const classTotal = s.classes.reduce((a, c) => a + c.valueUsd, 0) || 1;

  return (
    <div className="relative space-y-6">
      {preview && (
        <div className="rounded-xl border-2 border-dashed border-warn bg-warn-soft p-4 text-sm text-warn">
          <b>Preview, not signed.</b> This is a public sample wallet. Nobody has proven they own it, so this statement can&apos;t
          be issued or verified.
        </div>
      )}

      {declaration && (
        <div className="rounded-xl border border-rule bg-card p-5">
          <div className="text-xs uppercase tracking-wide text-muted">Declared by the holder</div>
          <div className="mt-1 font-serif text-2xl">{declaration.name}</div>
          <p className="mt-1 text-sm text-muted">
            Signed with {declaration.signatures.length} wallet{declaration.signatures.length > 1 ? "s" : ""}. The name is the
            holder&apos;s own declaration, not an ID check: compare it with their passport.
          </p>
        </div>
      )}

      <RequirementBanner s={s} />

      <blockquote className="border-l-4 border-seal pl-5 font-serif text-xl leading-relaxed">{summary}</blockquote>
      {translated && (
        <div className="rounded-xl border border-rule bg-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{translated.title}</p>
          <p className="mt-2 font-serif text-lg leading-relaxed text-navy">{translated.text}</p>
          <p className="mt-2 text-xs text-muted">{translated.note}</p>
        </div>
      )}

      <div className="grid gap-px overflow-hidden rounded-xl border border-rule bg-rule sm:grid-cols-3">
        <Figure label="Worth today" value={money(s.totals.marketFiat, f)} sub="At CoinGecko prices" />
        <Figure label="If sold now" value={money(s.totals.realisableFiat, f)} sub="After the price impact of selling on exchanges and Solana" />
        <Figure
          label={`Held every day, ${s.seasoning.days} days`}
          value={money(s.seasoning.floorFiat, f)}
          sub={`Lowest point: ${day(s.seasoning.floorDay)}`}
        />
      </div>

      {s.stress && stressSentence(s) && (
        <div
          className={`rounded-xl border p-5 ${s.stress.rule && !s.stress.rule.stillMeets ? "border-warn bg-warn-soft" : "border-rule bg-card"}`}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold">If prices fell like their worst month of the past year</h3>
            <span className="num font-serif text-2xl">{money(s.stress.stressedFiat, f)}</span>
          </div>
          <p className="mt-1 text-sm text-ink">{stressSentence(s)}</p>
          {s.stress.falls.length > 1 && (
            <ul className="mt-3 flex flex-wrap gap-2 text-xs">
              {s.stress.falls.map((x) => (
                <li key={x.symbol} className="rounded-full border border-rule bg-white px-2.5 py-1 text-muted">
                  {x.symbol} <span className={x.fallPct < 0 ? "text-bad" : "text-seal"}>{x.fallPct}%</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-muted">From CoinGecko daily prices over the last 365 days. A record of past moves, not a forecast.</p>
        </div>
      )}

      {s.classes.length > 0 && (
        <div className="rounded-xl border border-rule bg-card p-5">
          <h3 className="text-sm font-semibold">What the money is held in</h3>
          {s.costBasis && s.costBasis.costUsd > 0 && (
            <p className="mt-1 text-xs text-muted">
              Where the purchase price is known ({Math.round(s.costBasis.coveredShare * 100)}% of today&apos;s value), the holder paid{" "}
              {money(s.costBasis.costUsd * s.usdToFiat, f)} for what is now worth {money(s.costBasis.valueUsd * s.usdToFiat, f)}.
            </p>
          )}
          <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-rule">
            {s.classes
              .filter((c) => c.valueUsd > 0)
              .map((c) => (
                <div key={c.cls} title={CLASS_LABEL[c.cls]} style={{ width: `${(c.valueUsd / classTotal) * 100}%`, background: CLASS_COLOR[c.cls] }} />
              ))}
          </div>
          <ul className="mt-4 divide-y divide-rule text-sm">
            {s.classes.filter((c) => c.valueUsd * s.usdToFiat >= 1).map((c) => (
              <li key={c.cls} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <span className="flex items-start gap-2">
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CLASS_COLOR[c.cls] }} />
                  <span>
                    <span className="font-medium">{CLASS_LABEL[c.cls]}</span>
                    <span className="block text-xs text-muted">{CLASS_NOTE[c.cls]}</span>
                  </span>
                </span>
                <span className="num text-right">
                  {c.cls === "lookalike" ? (
                    <span className="text-bad">{s.lookalikes.length} found · counted as 0</span>
                  ) : (
                    <>
                      {money(c.valueUsd * s.usdToFiat, f)}
                      <span className="block text-xs text-muted">sell now: {money(c.realisableUsd * s.usdToFiat, f)}</span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {series.length > 1 && (
        <div className="rounded-xl border border-rule bg-card p-5">
          <h3 className="mb-2 text-sm font-semibold">Value held at the end of each day</h3>
          <Sparkline series={series} fiat={f} rate={s.usdToFiat} />
        </div>
      )}

      <div className="rounded-xl border border-rule bg-card p-5">
        <h3 className="text-sm font-semibold">Where today&apos;s value came from</h3>
        <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-rule">
          {s.provenance.shares.map((x) => (
            <div key={x.origin} style={{ width: `${(x.valueUsd / total) * 100}%`, background: ORIGIN_COLOR[x.origin] }} />
          ))}
        </div>
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          {s.provenance.shares.map((x) => (
            <li key={x.origin} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: ORIGIN_COLOR[x.origin] }} />
                {ORIGIN_LABEL[x.origin]}
              </span>
              <span className="num text-muted">
                {money(x.valueUsd * s.usdToFiat, f)} · {Math.round((x.valueUsd / total) * 100)}%
              </span>
            </li>
          ))}
        </ul>
      </div>

      {s.holdings.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-rule bg-card">
          <table className="w-full text-sm">
            <thead className="border-b border-rule text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Asset</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Worth</th>
                <th className="px-4 py-3 text-right">If sold now</th>
                <th className="px-4 py-3">Came from</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {s.holdings.map((h) => (
                <tr key={h.address}>
                  <td className="px-4 py-3">
                    <div className="font-medium">{h.label}</div>
                    {h.risk && h.risk.flags.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {h.risk.flags.map((fl) => (
                          <span key={fl} className="rounded-full bg-warn-soft px-2 py-0.5 text-[11px] text-warn">
                            ⚠ {fl}
                          </span>
                        ))}
                      </div>
                    )}
                    {h.tokenizedMarket && (
                      <div className="mt-0.5 text-xs text-muted">
                        {h.symbol} ${h.tokenizedMarket.priceUsd.toFixed(2)}, average across all tokenized {h.tokenizedMarket.name} tokens $
                        {h.tokenizedMarket.avgUsd.toFixed(2)} (
                        <span className={Math.abs(h.tokenizedMarket.diffPct) >= 2 ? "text-warn" : "text-seal"}>
                          {h.tokenizedMarket.diffPct > 0 ? "+" : ""}
                          {h.tokenizedMarket.diffPct}%
                        </span>
                        )
                      </div>
                    )}
                    <div className="text-xs text-muted">
                      {h.symbol} · {CLASS_LABEL[h.cls]} · {networkName(h.network)} · <span className="font-mono">{short(h.address)}</span>
                    </div>
                  </td>
                  <td className="num px-4 py-3 text-right">{h.amount.toLocaleString(undefined, { maximumFractionDigits: 4 })}</td>
                  <td className="num px-4 py-3 text-right">
                    {money(h.valueUsd * s.usdToFiat, f)}
                    {h.costBasisUsd ? (
                      <span className={`block text-xs ${h.valueUsd >= h.costBasisUsd ? "text-seal" : "text-muted"}`}>
                        bought for {money(h.costBasisUsd * s.usdToFiat, f)} ({h.valueUsd >= h.costBasisUsd ? "+" : ""}
                        {Math.round(((h.valueUsd - h.costBasisUsd) / h.costBasisUsd) * 100)}%)
                      </span>
                    ) : null}
                  </td>
                  <td className="num px-4 py-3 text-right">{money(h.realisableUsd * s.usdToFiat, f)}</td>
                  <td className="px-4 py-3 text-xs text-muted">{h.origins.map((o) => ORIGIN_LABEL[o.origin]).join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {s.dust.count > 0 && (
            <p className="border-t border-rule px-4 py-2 text-xs text-muted">
              Plus {s.dust.count} tiny balance{s.dust.count > 1 ? "s" : ""} worth {money(s.dust.valueUsd * s.usdToFiat, f)} in total.
            </p>
          )}
        </div>
      )}

      {s.provenance.events.length > 0 && (
        <details className="rounded-xl border border-rule bg-card p-5">
          <summary className="cursor-pointer text-sm font-semibold">
            Money trail: {s.provenance.events.length} inflows, each with its Solana transaction
          </summary>
          <ul className="mt-3 divide-y divide-rule text-sm">
            {s.provenance.events.slice(0, 200).map((e) => (
              <li key={`${e.txHash}-${e.token}-${e.amount}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {day(e.timestamp)} · <b>{e.symbol}</b> {e.amount.toLocaleString(undefined, { maximumFractionDigits: 4 })} ·{" "}
                  {ORIGIN_LABEL[e.origin]}
                  {e.origin === "exchange" ? ` · ${e.label} (public exchange label)` : e.label ? ` (“${e.label}”, the holder's own label)` : e.counterparty ? ` · ${short(e.counterparty)}` : ""}
                </span>
                <a className="font-mono text-xs text-seal underline" href={txUrl(e.network, e.txHash)} target="_blank" rel="noreferrer">
                  {short(e.txHash)}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}

      {(s.notValued.length > 0 || s.lookalikes.length > 0 || s.notes.length > 0) && (
        <div className="rounded-xl border border-rule bg-warn-soft p-5 text-sm">
          <h3 className="font-semibold text-warn">Left out, and why</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {s.lookalikes.length > 0 && (
              <li>
                {s.lookalikes.length} look-alike token{s.lookalikes.length > 1 ? "s" : ""} using a famous name (
                {[...new Set(s.lookalikes.map((l) => l.symbol))].join(", ")}) are counted as 0. They are not the real asset.
              </li>
            )}
            {s.notValued.length > 0 && (
              <li>
                {s.notValued.length} token{s.notValued.length > 1 ? "s" : ""} CoinGecko can&apos;t value (often spam airdrops) count as 0.
              </li>
            )}
            {s.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xs leading-relaxed text-muted">
        {s.attribution}. “If sold now”, “held every day”, “came from”, asset classes, the price-fall check and the funds-rule check are Avowry&apos;s
        own calculations from CoinGecko and Solana data, not CoinGecko fields. Rate used: 1 USD = {s.usdToFiat.toLocaleString()}{" "}
        {f.toUpperCase()}.
      </p>
      <CgCredit />
    </div>
  );
}

function Figure({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="bg-card p-5">
      <div className="text-xs uppercase tracking-wide text-muted">{label}</div>
      <div className="num mt-2 font-serif text-3xl">{value}</div>
      <div className="mt-1 text-xs text-muted">{sub}</div>
    </div>
  );
}
