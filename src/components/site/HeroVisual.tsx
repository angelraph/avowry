"use client";

import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { LiveDot, LivePrice } from "./LiveMarket";

function Spark({ className = "" }: { className?: string }) {
  const d = "M0 34 L12 30 L22 32 L34 22 L46 25 L58 16 L70 19 L82 10 L94 13 L106 6 L120 8";
  return (
    <svg viewBox="0 0 120 40" className={className} aria-hidden>
      <path d={`${d} L120 40 L0 40 Z`} fill="url(#g)" opacity="0.35" />
      <path d={d} fill="none" stroke="#34d399" strokeWidth="2" className="animate-draw" style={{ ["--len" as string]: 160 }} />
      <defs>
        <linearGradient id="g" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#34d399" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function Seconds() {
  const [s, setS] = useState(4);
  useEffect(() => {
    const t = setInterval(() => setS((x) => (x >= 59 ? 4 : x + 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return <span className="num">{s}</span>;
}

/** The hero mosaic: real product moments instead of stock photos. */
export function HeroVisual() {
  return (
    <div className="relative mx-auto h-[400px] w-full max-w-[560px] sm:h-[520px] lg:h-[600px]">
      {/* statement card */}
      <div className="animate-float absolute left-0 top-24 z-20 w-[290px] sm:top-28 rounded-2xl bg-white p-5 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.45)] sm:left-4 sm:w-[320px]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-navy/60">
            <LogoMark size={18} /> Statement of funds
          </span>
          <span className="rounded-full bg-seal-soft px-2 py-0.5 text-[11px] font-semibold text-seal">Sealed</span>
        </div>
        <p className="mt-4 text-xs text-muted">Declared by</p>
        <p className="font-serif text-xl text-navy">Ada Okafor</p>
        <p className="mt-3 text-xs text-muted">Held every day for 28 days</p>
        <p className="num font-display text-3xl font-medium text-navy">£15,940</p>
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-seal-soft px-3 py-2 text-[13px] text-seal">
          <span className="grid h-5 w-5 place-items-center rounded-full bg-seal text-[11px] font-bold text-white">✓</span>
          Meets the UK Student visa rule
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          <span className="h-1.5 rounded-full bg-seal" />
          <span className="h-1.5 rounded-full bg-[#4b6cb7]" />
          <span className="h-1.5 rounded-full bg-gold" />
        </div>
      </div>

      {/* live price tile */}
      <div className="animate-float-slow absolute right-0 top-0 z-30 w-[210px] rounded-2xl border border-white/15 bg-[#1a2f66]/80 p-4 text-white backdrop-blur-md sm:right-2" style={{ animationDelay: "-2s" }}>
        <div className="flex items-center justify-between text-xs text-white/70">
          <span>Solana</span>
          <LiveDot />
        </div>
        <LivePrice id="solana" className="mt-1 block font-display text-2xl font-medium" />
        <Spark className="mt-2 h-10 w-full" />
        <p className="mt-1 text-[10px] text-white/50">Data by CoinGecko API</p>
      </div>

      {/* phone: live check */}
      <div className="animate-float-slow absolute bottom-0 right-2 z-30 hidden w-[220px] sm:block rounded-[2rem] border-[6px] border-[#0a1430] bg-[#0f1d42] p-3 shadow-2xl sm:right-6" style={{ animationDelay: "-4s" }}>
        <div className="mx-auto mb-3 h-1.5 w-14 rounded-full bg-white/15" />
        <div className="rounded-2xl bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-navy/50">Live check</p>
          <p className="mt-1 text-sm font-medium leading-snug text-navy">Visa desk, Lagos asked you to confirm it&apos;s you</p>
          <div className="mt-3 rounded-lg bg-cream p-2 font-mono text-[9px] leading-relaxed text-navy/70">
            Sign message only.
            <br />
            No transaction, no fee.
          </div>
          <div className="mt-3 rounded-full bg-navy py-2 text-center text-xs font-medium text-white">Sign to confirm</div>
        </div>
      </div>

      {/* verified toast */}
      <div className="animate-float absolute bottom-6 left-2 z-40 flex w-[280px] items-center gap-3 rounded-2xl bg-white p-3.5 shadow-[0_20px_50px_-15px_rgb(0_0_0/0.5)] sm:left-10" style={{ animationDelay: "-1s" }}>
        <span className="animate-ring grid h-9 w-9 shrink-0 place-items-center rounded-full bg-seal text-white">✓</span>
        <div>
          <p className="text-sm font-semibold text-navy">Confirmed by the holder</p>
          <p className="text-xs text-muted">
            <Seconds /> seconds ago, from their own wallet
          </p>
        </div>
      </div>

      {/* allocation ring */}
      <div className="animate-float-slow absolute right-[44%] top-[44%] z-0 hidden h-28 w-28 sm:block" style={{ animationDelay: "-3s" }}>
        <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="21" cy="21" r="15.9" fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="5" />
          <circle cx="21" cy="21" r="15.9" fill="none" stroke="#34d399" strokeWidth="5" strokeDasharray="52 48" />
          <circle cx="21" cy="21" r="15.9" fill="none" stroke="#7b9be0" strokeWidth="5" strokeDasharray="22 78" strokeDashoffset="-52" />
          <circle cx="21" cy="21" r="15.9" fill="none" stroke="#d4a24c" strokeWidth="5" strokeDasharray="18 82" strokeDashoffset="-74" />
        </svg>
      </div>
    </div>
  );
}
