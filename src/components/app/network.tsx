"use client";

import { useSyncExternalStore } from "react";

export type Network = "devnet" | "mainnet-beta";
const KEY = "avowry.network";
const EVT = "avowry:network";
const DEFAULT: Network = process.env.NEXT_PUBLIC_SOLANA_CLUSTER === "devnet" ? "devnet" : "mainnet-beta";

function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVT, cb);
    window.removeEventListener("storage", cb);
  };
}

function read(): Network {
  const v = localStorage.getItem(KEY);
  return v === "devnet" || v === "mainnet-beta" ? v : DEFAULT;
}

/** The network the holder chose for new statements, remembered in this browser. */
export function useNetwork(): [Network, (n: Network) => void] {
  const n = useSyncExternalStore(subscribe, read, () => DEFAULT);
  const set = (next: Network) => {
    localStorage.setItem(KEY, next);
    window.dispatchEvent(new Event(EVT));
  };
  return [n, set];
}

export const NETWORK_LABEL: Record<Network, string> = { "mainnet-beta": "Mainnet", devnet: "Devnet" };

/** A two-way switch between Solana mainnet and devnet. */
export function NetworkSwitch({ compact }: { compact?: boolean }) {
  const [n, setN] = useNetwork();
  return (
    <div className={`inline-flex rounded-full border border-rule bg-cream p-0.5 ${compact ? "text-xs" : "text-sm"}`} role="radiogroup" aria-label="Solana network">
      {(["mainnet-beta", "devnet"] as Network[]).map((x) => {
        const on = n === x;
        return (
          <button
            key={x}
            role="radio"
            aria-checked={on}
            onClick={() => setN(x)}
            title={x === "mainnet-beta" ? "Real statements, recorded on Solana mainnet" : "Free practice statements on Solana devnet. Nothing real is recorded."}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition-colors ${on ? "bg-white text-navy shadow-sm" : "text-navy/60 hover:text-navy"}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${x === "mainnet-beta" ? "bg-seal" : "bg-gold"}`} />
            {x === "mainnet-beta" ? "Real" : "Test"}
          </button>
        );
      })}
    </div>
  );
}
