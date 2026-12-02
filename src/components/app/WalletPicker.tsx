"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletReadyState, type WalletName } from "@solana/wallet-adapter-base";

/** Wallets we always list, with where to get them, even without an adapter installed. */
const KNOWN: { name: string; url: string }[] = [
  { name: "Phantom", url: "https://phantom.com/download" },
  { name: "Solflare", url: "https://solflare.com/download" },
  { name: "Backpack", url: "https://backpack.app/downloads" },
  { name: "Coinbase Wallet", url: "https://www.coinbase.com/wallet/downloads" },
  { name: "Trust", url: "https://trustwallet.com/download" },
  { name: "OKX Wallet", url: "https://web3.okx.com/download" },
  { name: "Magic Eden", url: "https://wallet.magiceden.io/download" },
  { name: "Bitget Wallet", url: "https://web3.bitget.com/wallet-download" },
  { name: "Ledger", url: "https://www.ledger.com/ledger-live" },
];

const Ctx = createContext<{ open: () => void }>({ open: () => {} });
export const useWalletPicker = () => useContext(Ctx);

function isMobile() {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export function WalletPickerProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  return (
    <Ctx.Provider value={{ open: () => setVisible(true) }}>
      {children}
      {visible && <WalletPicker onClose={() => setVisible(false)} />}
    </Ctx.Provider>
  );
}

function Avatar({ name, icon }: { name: string; icon?: string }) {
  if (icon)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={icon} alt="" className={`h-9 w-9 rounded-xl ${/ledger/i.test(name) ? "bg-ink p-1.5" : ""}`} />;
  return <span className="grid h-9 w-9 place-items-center rounded-xl bg-cream font-display font-semibold text-navy">{name[0]}</span>;
}

function WalletPicker({ onClose }: { onClose: () => void }) {
  const { wallets, select, wallet, connected, connecting } = useWallet();
  const [chosen, setChosen] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);

  // close once the chosen wallet connects
  useEffect(() => {
    if (chosen && connected && wallet?.adapter.name === chosen) onClose();
  }, [chosen, connected, wallet, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const { installed, others } = useMemo(() => {
    const ready = wallets.filter((w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable);
    const readyNames = new Set(ready.map((w) => w.adapter.name.toLowerCase()));
    const notInstalled = KNOWN.filter((k) => !readyNames.has(k.name.toLowerCase())).map((k) => ({
      ...k,
      icon: wallets.find((w) => w.adapter.name.toLowerCase() === k.name.toLowerCase())?.adapter.icon,
    }));
    return { installed: ready, others: notInstalled };
  }, [wallets]);

  const here = typeof window !== "undefined" ? window.location.href : "";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const mobile = isMobile();

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-navy/40 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Connect a wallet"
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-up max-h-[88vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl outline-none sm:max-w-md sm:rounded-3xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-2xl font-medium text-navy">Connect a wallet</h2>
            <p className="mt-1 text-sm text-muted">You&apos;ll only sign messages. Nothing can be sent from your wallet.</p>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full text-navy hover:bg-cream" aria-label="Close">
            ✕
          </button>
        </div>

        {installed.length > 0 && (
          <>
            <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-muted">On this device</p>
            <ul className="mt-2 space-y-1.5">
              {installed.map((w) => {
                const busy = connecting && chosen === w.adapter.name;
                return (
                  <li key={w.adapter.name}>
                    <button
                      onClick={() => {
                        setChosen(w.adapter.name);
                        select(w.adapter.name as WalletName);
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl border border-rule px-3 py-2.5 text-left transition-colors hover:border-navy/40 hover:bg-cream/50"
                    >
                      <Avatar name={w.adapter.name} icon={w.adapter.icon} />
                      <span className="flex-1 font-medium text-navy">{w.adapter.name === "Mobile Wallet Adapter" ? "Wallet on this phone" : w.adapter.name}</span>
                      <span className="rounded-full bg-seal-soft px-2.5 py-0.5 text-xs font-medium text-seal">{busy ? "Connecting…" : w.readyState !== WalletReadyState.Loadable ? "Installed" : /ledger/i.test(w.adapter.name) ? "Plug in" : "Open"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {installed.length === 0 && (
          <div className="mt-6 rounded-2xl bg-cream p-4 text-sm text-navy/80">
            {mobile
              ? "Phones don't have wallet extensions. Open Avowry inside your wallet app instead:"
              : "No Solana wallet found in this browser. Install one below, then come back to this page."}
          </div>
        )}

        {mobile && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a
              href={`https://phantom.app/ul/browse/${encodeURIComponent(here)}?ref=${encodeURIComponent(origin)}`}
              className="rounded-2xl bg-navy px-3 py-3 text-center text-sm font-medium text-white"
            >
              Open in Phantom
            </a>
            <a
              href={`https://solflare.com/ul/v1/browse/${encodeURIComponent(here)}?ref=${encodeURIComponent(origin)}`}
              className="rounded-2xl border border-navy/70 px-3 py-3 text-center text-sm font-medium text-navy"
            >
              Open in Solflare
            </a>
          </div>
        )}

        {others.length > 0 && (
          <>
            <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-muted">{installed.length ? "More Solana wallets" : "Popular Solana wallets"}</p>
            <ul className="mt-2 space-y-1.5">
              {others.map((k) => (
                <li key={k.name}>
                  <a
                    href={k.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-cream/60"
                  >
                    <Avatar name={k.name} icon={k.icon} />
                    <span className="flex-1 text-navy/80">{k.name}</span>
                    <span className="text-xs font-medium text-navy/60">Get ↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-6 text-center text-xs text-muted">Any wallet that supports Solana and message signing works.</p>
      </div>
    </div>
  );
}

/** The connect button used across the app. */
export function WalletButton({ className = "" }: { className?: string }) {
  const { publicKey, wallet, disconnect } = useWallet();
  const { open } = useWalletPicker();
  const [menu, setMenu] = useState(false);
  const addr = publicKey?.toBase58();

  if (!addr)
    return (
      <button onClick={open} className={`inline-flex h-11 items-center gap-2 rounded-full bg-navy px-5 text-[15px] font-medium text-white hover:bg-navy-2 ${className}`}>
        Connect wallet
      </button>
    );

  return (
    <div className={`relative ${className}`}>
      <button
        onClick={() => setMenu((m) => !m)}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-rule bg-white px-3 pr-4 text-[15px] font-medium text-navy hover:border-navy/40"
        aria-expanded={menu}
      >
        {wallet?.adapter.icon && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={wallet.adapter.icon} alt="" className="h-6 w-6 rounded-md" />
        )}
        <span className="font-mono text-sm">
          {addr.slice(0, 4)}…{addr.slice(-4)}
        </span>
      </button>
      {menu && (
        <div className="absolute right-0 z-50 mt-2 w-52 rounded-2xl border border-rule bg-white p-1.5 shadow-xl" onMouseLeave={() => setMenu(false)}>
          <button
            onClick={() => {
              navigator.clipboard.writeText(addr);
              setMenu(false);
            }}
            className="block w-full rounded-xl px-3 py-2 text-left text-sm text-navy hover:bg-cream"
          >
            Copy address
          </button>
          <button
            onClick={() => {
              setMenu(false);
              open();
            }}
            className="block w-full rounded-xl px-3 py-2 text-left text-sm text-navy hover:bg-cream"
          >
            Change wallet
          </button>
          <button
            onClick={() => {
              setMenu(false);
              disconnect();
            }}
            className="block w-full rounded-xl px-3 py-2 text-left text-sm text-bad hover:bg-bad-soft"
          >
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}
