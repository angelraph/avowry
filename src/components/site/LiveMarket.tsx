"use client";

import { createContext, useContext, useEffect, useState } from "react";

export interface MarketAsset {
  id: string;
  symbol: string;
  name: string;
  kind: string;
  usd: number | null;
  change24h: number | null;
}
export interface Market {
  updatedAt: number;
  fx: Record<string, number | null>;
  assets: MarketAsset[];
}

const Ctx = createContext<{ market: Market | null; prev: Market | null }>({ market: null, prev: null });

/** Polls live CoinGecko prices every 30 seconds (through our server, so the key never reaches the browser). */
export function MarketProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{ market: Market | null; prev: Market | null }>({ market: null, prev: null });
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch("/api/market");
        if (!r.ok) return;
        const j = (await r.json()) as Market;
        if (!alive) return;
        setState((s) => ({ market: j, prev: s.market }));
      } catch {
        /* keep the last good prices */
      }
    };
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useMarket = () => useContext(Ctx);

const fmtUsd = (n: number) =>
  n >= 1000 ? `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}` : `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** A scrolling strip of live prices, Wealthsimple-calm rather than trading-floor loud. */
export function MarketTicker({ dark }: { dark?: boolean }) {
  const { market } = useMarket();
  const items = market?.assets ?? [];
  const row = (key: string) => (
    <div key={key} className="flex shrink-0 items-center gap-10 pr-10">
      {items.map((a) => (
        <span key={a.id} className="flex items-center gap-2 whitespace-nowrap text-sm">
          <span className={dark ? "text-white/60" : "text-muted"}>{a.name}</span>
          <span className={`num font-medium ${dark ? "text-white" : "text-ink"}`}>{a.usd !== null ? fmtUsd(a.usd) : "…"}</span>
          {a.change24h !== null && (
            <span className={`num text-xs ${a.change24h >= 0 ? (dark ? "text-emerald-300" : "text-seal") : dark ? "text-rose-300" : "text-bad"}`}>
              {a.change24h >= 0 ? "▲" : "▼"} {Math.abs(a.change24h).toFixed(2)}%
            </span>
          )}
        </span>
      ))}
    </div>
  );
  if (!items.length)
    return <div className={`h-6 w-full rounded ${dark ? "bg-white/5" : "bg-rule/50"} shimmer`} aria-label="Loading live prices" />;
  return (
    <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]" aria-label="Live prices from CoinGecko">
      <div className="animate-marquee flex w-max">
        {row("a")}
        {row("b")}
      </div>
    </div>
  );
}

/** One live number that flashes green or red when it changes. */
export function LivePrice({ id, className = "" }: { id: string; className?: string }) {
  const { market, prev } = useMarket();
  const a = market?.assets.find((x) => x.id === id);
  const p = prev?.assets.find((x) => x.id === id);
  const dir = a?.usd && p?.usd ? (a.usd > p.usd ? "flash-up" : a.usd < p.usd ? "flash-down" : "") : "";
  return (
    <span key={market?.updatedAt} className={`num ${dir} ${className}`}>
      {a?.usd != null ? fmtUsd(a.usd) : "…"}
    </span>
  );
}

export function LiveDot({ label = "Live" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      <span className="animate-ring h-2 w-2 rounded-full bg-emerald-400" />
      {label}
    </span>
  );
}
