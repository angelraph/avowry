import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";

/** Round arrow button, as used under each product band. */
export function ArrowLink({ href, label, light }: { href: string; label: string; light?: boolean }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={`group mt-8 inline-flex h-12 w-[4.5rem] items-center justify-center rounded-full border transition-colors ${
        light ? "border-white/60 text-white hover:bg-white hover:text-navy" : "border-navy/70 text-navy hover:bg-navy hover:text-white"
      }`}
    >
      <span className="transition-transform group-hover:translate-x-1" aria-hidden>
        →
      </span>
    </Link>
  );
}

/** "Avowry Statement" style eyebrow. */
export function Eyebrow({ product, light }: { product: string; light?: boolean }) {
  return (
    <p className={`flex items-center gap-2 font-display text-lg ${light ? "text-white/80" : "text-navy/70"}`}>
      <LogoMark size={20} mono={light ? "light" : undefined} />
      <span className="font-semibold tracking-wide">Avowry</span>
      <span className="font-normal">{product}</span>
    </p>
  );
}

export function PageHeader({ eyebrow, title, intro }: { eyebrow: string; title: string; intro?: string }) {
  return (
    <section className="hero-bg relative overflow-hidden pb-20 pt-36 text-white sm:pt-44">
      <div className="grid-lines pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-6xl px-5">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-gold">{eyebrow}</p>
        <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium leading-[1.05] tracking-tight sm:text-6xl">{title}</h1>
        {intro && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/75">{intro}</p>}
      </div>
    </section>
  );
}

export function Prose({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 text-[17px] leading-relaxed text-navy/85 [&_a]:text-navy [&_a]:underline [&_h2]:mb-3 [&_h2]:mt-12 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-medium [&_h2]:text-navy [&_li]:mt-2 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-6">
      {children}
    </div>
  );
}
