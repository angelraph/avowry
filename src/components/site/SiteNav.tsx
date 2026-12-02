"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";

const LINKS = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/reviewers", label: "For reviewers" },
  { href: "/security", label: "Security" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
];

export function SiteNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
      <nav
        className={`mx-auto flex max-w-6xl items-center justify-between rounded-2xl border px-4 py-2.5 transition-all duration-300 sm:px-5 ${
          scrolled || open ? "border-rule bg-white/95 shadow-[0_8px_30px_rgb(11_28_69/0.08)] backdrop-blur" : "border-white/70 bg-white/90 backdrop-blur"
        }`}
        aria-label="Main"
      >
        <Link href="/" aria-label="Avowry home" className="shrink-0">
          <Logo size={26} />
        </Link>
        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className={`rounded-full px-3.5 py-2 text-[15px] font-medium transition-colors hover:bg-cream ${path === l.href ? "text-navy" : "text-navy/75"}`}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <Link href="/v" className="hidden rounded-full border border-navy/80 px-4 py-2 text-[15px] font-medium text-navy hover:bg-cream sm:inline-flex">
            Verify a statement
          </Link>
          <Link href="/app" className="rounded-full bg-navy px-4 py-2 text-[15px] font-medium text-white hover:bg-navy-2">
            Get started
          </Link>
          <button
            className="grid h-10 w-10 place-items-center rounded-full hover:bg-cream lg:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="relative block h-3.5 w-5">
              <span className={`absolute left-0 h-0.5 w-5 rounded bg-navy transition-all ${open ? "top-1.5 rotate-45" : "top-0"}`} />
              <span className={`absolute left-0 top-1.5 h-0.5 w-5 rounded bg-navy transition-opacity ${open ? "opacity-0" : ""}`} />
              <span className={`absolute left-0 h-0.5 w-5 rounded bg-navy transition-all ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
            </span>
          </button>
        </div>
      </nav>
      {open && (
        <div className="mx-auto mt-2 max-w-6xl rounded-2xl border border-rule bg-white p-3 shadow-xl lg:hidden">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-xl px-4 py-3 text-lg font-medium text-navy hover:bg-cream">
              {l.label}
            </Link>
          ))}
          <Link href="/v" onClick={() => setOpen(false)} className="mt-2 block rounded-xl border border-rule px-4 py-3 text-lg font-medium text-navy">
            Verify a statement
          </Link>
        </div>
      )}
    </header>
  );
}
