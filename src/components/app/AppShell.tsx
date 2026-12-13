"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { NetworkSwitch, useNetwork } from "./network";

const NAV = [
  { href: "/app", label: "Home", icon: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/app/new", label: "New statement", icon: "M12 5v14M5 12h14" },
  { href: "/app/statements", label: "My statements", icon: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" },
  { href: "/v", label: "Verify one", icon: "M9 12l2 2 4-4M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" },
];
const MORE = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/faq", label: "Help and FAQ" },
  { href: "/security", label: "Security" },
];

function Icon({ d, className = "h-[18px] w-[18px]" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const BACK = "M15 18l-6-6 6-6";

/** Shown only while the holder is on devnet, so nobody mistakes a test statement for a real one. */
export function NetworkBanner() {
  const [n, setN] = useNetwork();
  if (n !== "devnet") return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 bg-navy px-4 py-1.5 text-center text-xs text-white/90">
      <span className="rounded bg-gold px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-navy">Devnet</span>
      You&apos;re making test statements on Solana devnet. Figures still use live CoinGecko data.
      <button onClick={() => setN("mainnet-beta")} className="font-medium text-gold underline underline-offset-2">
        Switch to mainnet
      </button>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const active = (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));
  const isHome = path === "/app";

  return (
    <div className="min-h-screen bg-paper">
      <NetworkBanner />
      <div className="flex">
        {/* sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-rule bg-white px-3 py-5 lg:flex">
          <Link href="/" className="px-3" aria-label="Back to the Avowry website">
            <Logo size={24} />
          </Link>
          <Link href="/" className="mt-4 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-navy/60 hover:bg-cream/60 hover:text-navy">
            <Icon d={BACK} className="h-4 w-4" />
            Back to the website
          </Link>

          <div className="mt-5 px-3">
            <p className="mb-2 text-xs font-medium text-muted">Statements</p>
            <NetworkSwitch compact />
          </div>

          <nav className="mt-6 space-y-0.5" aria-label="App">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] transition-colors ${
                  active(n.href) ? "bg-cream font-medium text-navy" : "text-navy/70 hover:bg-cream/60 hover:text-navy"
                }`}
              >
                <Icon d={n.icon} />
                {n.label}
              </Link>
            ))}
          </nav>
          <p className="mt-8 px-3 text-xs font-medium text-muted">More</p>
          <nav className="mt-2 space-y-0.5">
            {MORE.map((n) => (
              <Link key={n.href} href={n.href} className="block rounded-lg px-3 py-2 text-sm text-navy/65 hover:bg-cream/60 hover:text-navy">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto rounded-xl bg-cream p-4 text-xs leading-relaxed text-navy/70">
            <p className="font-semibold text-navy">You only sign messages</p>
            Avowry never asks you to approve a transaction. If anyone does, it&apos;s a scam.
          </div>
        </aside>

        <div className="min-w-0 flex-1 pb-24 lg:pb-0">
          {/* mobile top bar */}
          <header className="sticky top-0 z-30 border-b border-rule bg-white/95 backdrop-blur lg:hidden">
            <div className="flex items-center justify-between gap-2 px-3 py-2.5">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => (isHome ? router.push("/") : window.history.length > 1 ? router.back() : router.push("/app"))}
                  className="grid h-9 w-9 place-items-center rounded-full text-navy hover:bg-cream"
                  aria-label={isHome ? "Back to the Avowry website" : "Go back"}
                >
                  <Icon d={BACK} className="h-5 w-5" />
                </button>
                <Link href="/" aria-label="Avowry website">
                  <Logo size={20} />
                </Link>
              </div>
              <NetworkSwitch compact />
            </div>
          </header>

          {/* desktop breadcrumb back link on inner pages */}
          {!isHome && (
            <div className="mx-auto hidden max-w-6xl px-5 pt-6 lg:block">
              <button onClick={() => (window.history.length > 1 ? router.back() : router.push("/app"))} className="flex items-center gap-1 text-sm text-navy/60 hover:text-navy">
                <Icon d={BACK} className="h-4 w-4" />
                Back
              </button>
            </div>
          )}
          {children}
        </div>
      </div>

      {/* mobile tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-rule bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="App tabs">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`flex flex-col items-center gap-1 py-2.5 text-[11px] ${active(n.href) ? "text-navy" : "text-navy/50"}`}>
            <Icon d={n.icon} />
            {n.label.replace("New statement", "New").replace("My statements", "Statements").replace("Verify one", "Verify")}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** Light header for reviewer and holder-confirm pages. */
export function VerifyHeader() {
  return (
    <header className="border-b border-rule bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3.5">
        <Link href="/" aria-label="Avowry home">
          <Logo size={24} />
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/reviewers" className="hidden text-navy/70 hover:text-navy sm:inline">
            How checking works
          </Link>
          <Link href="/request" className="hidden text-navy/70 hover:text-navy sm:inline">
            Ask for one
          </Link>
          <Link href="/app/new" className="rounded-full border border-navy/70 px-4 py-1.5 font-medium text-navy hover:bg-cream">
            Make your own
          </Link>
        </div>
      </div>
    </header>
  );
}

export { LogoMark };
