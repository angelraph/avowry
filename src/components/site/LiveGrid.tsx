"use client";

import { useEffect, useState } from "react";
import { useMarket } from "./LiveMarket";

const FIATS = [
  ["gbp", "£", "British pounds"],
  ["eur", "€", "Euros"],
  ["ngn", "₦", "Naira"],
  ["inr", "₹", "Rupees"],
  ["php", "₱", "Pesos"],
  ["usd", "$", "US dollars"],
] as const;

const KIND_COLOR: Record<string, string> = {
  Crypto: "bg-[#efeafb] text-[#5b3fb8]",
  "Cash equivalent": "bg-seal-soft text-seal",
  "Tokenized stock": "bg-[#e8eefb] text-[#2f4fa0]",
  "Tokenized fund": "bg-[#e8eefb] text-[#2f4fa0]",
  "Tokenized gold": "bg-gold-soft text-[#8a6420]",
};

/** Live CoinGecko prices for the kinds of assets people actually hold, in the reader's currency. */
export function LiveGrid() {
  const { market } = useMarket();
  const [fiat, setFiat] = useState<(typeof FIATS)[number]>(FIATS[0]);
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const age = market ? Math.max(0, Math.round((tick - market.updatedAt) / 1000)) : null;
  const rate = market?.fx[fiat[0]] ?? null;
  const fmt = (usd: number) => {
    const v = usd * (rate ?? 1);
    return `${fiat[1]}${v >= 1000 ? v.toLocaleString("en-GB", { maximumFractionDigits: 0 }) : v.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Currency">
        {FIATS.map((f) => (
          <button
            key={f[0]}
            role="tab"
            aria-selected={fiat[0] === f[0]}
            onClick={() => setFiat(f)}
            className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${fiat[0] === f[0] ? "border-navy bg-navy text-white" : "border-rule bg-white text-navy/80 hover:border-navy/40"}`}
          >
            {f[2]}
          </button>
        ))}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(market?.assets ?? Array.from({ length: 8 }, () => null)).map((a, i) =>
          a ? (
            <div key={a.id} className="rounded-2xl border border-rule bg-white p-4 transition-shadow hover:shadow-md">
              <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${KIND_COLOR[a.kind] ?? "bg-cream text-navy"}`}>{a.kind}</span>
              <p className="mt-3 text-sm text-muted">{a.name}</p>
              <p key={`${a.id}-${market?.updatedAt}-${fiat[0]}`} className="num animate-fade-up font-display text-2xl font-medium text-navy">
                {a.usd !== null ? fmt(a.usd) : "…"}
              </p>
              {a.change24h !== null && (
                <p className={`num text-xs ${a.change24h >= 0 ? "text-seal" : "text-bad"}`}>
                  {a.change24h >= 0 ? "▲" : "▼"} {Math.abs(a.change24h).toFixed(2)}% today
                </p>
              )}
            </div>
          ) : (
            <div key={i} className="shimmer h-32 rounded-2xl border border-rule bg-white" />
          ),
        )}
      </div>
      <p className="mt-4 text-xs text-muted">
        Refreshed every 30 seconds.{age !== null ? ` Updated ${age < 2 ? "just now" : `${age}s ago`}.` : ""} Data by{" "}
        <a className="underline" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
          CoinGecko API
        </a>
        .
      </p>
    </div>
  );
}
