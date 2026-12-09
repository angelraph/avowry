import Link from "next/link";
import { HeroVisual } from "@/components/site/HeroVisual";
import { MarketTicker } from "@/components/site/LiveMarket";
import { LiveGrid } from "@/components/site/LiveGrid";
import { FeedbackTotals } from "@/components/site/FeedbackTotals";
import { Reveal, TextReveal } from "@/components/site/motion";
import { Faq } from "@/components/site/Faq";
import { ArrowLink, Eyebrow } from "@/components/site/ui";
import { LogoMark } from "@/components/brand/Logo";
import { TOP_FAQ } from "@/lib/faq";

const WORDS = ["Visas", "Rentals", "Banks", "Loans", "Cashing out"];

const PILLARS = [
  {
    icon: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    title: "Held long enough",
    body: "We rebuild your balance day by day from your wallet history. Visa rules want the lowest point, not just today.",
  },
  {
    icon: "M4 6h16M7 12h10M10 18h4",
    title: "What it would really fetch",
    body: "Exchange order books and Solana pool depth from CoinGecko, so a thin token isn't counted at its sticker price.",
  },
  {
    icon: "M5 12h4l2-6 2 12 2-6h4",
    title: "Where it came from",
    body: "Every deposit traced to a purchase, your own wallet or a source you name, each one linked to its transaction.",
  },
  {
    icon: "M4 20V9M10 20V4M16 20v-8M22 20H2",
    title: "In a banker's words",
    body: "Cash, tokenized stocks, gold and major crypto, grouped the way reviewers think. Scam look-alikes count as zero.",
  },
];

export default function Home() {
  return (
    <>
      {/* hero */}
      <section className="hero-bg relative overflow-hidden text-white">
        <div className="grid-lines pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pb-10 pt-32 sm:pt-40 lg:grid-cols-[1.05fr_1fr] lg:pb-16">
          <div className="animate-fade-up">
            <p className="font-display text-lg text-white/75">Proof of funds for crypto holders</p>
            <h1 className="mt-5 font-display text-[2.75rem] font-medium leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.4rem]">
              Your crypto is real money. Now you can prove it.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75">
              Embassies, banks and landlords want to know two things: do you really have this money, and where did it come
              from? Avowry answers both from your Solana wallets, in a statement anyone can check in seconds.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/app/new" className="rounded-full bg-white px-6 py-3.5 font-medium text-navy transition-transform hover:-translate-y-0.5">
                Make my statement
              </Link>
              <Link href="/app/new?sample=saver" className="rounded-full border border-white/50 px-6 py-3.5 font-medium text-white hover:bg-white/10">
                See a sample first
              </Link>
            </div>
            <p className="mt-6 text-sm text-white/55">Free for holders · You only sign messages · Sealed on Solana</p>
          </div>
          <HeroVisual />
        </div>
        <div className="relative border-t border-white/10 py-4">
          <div className="mx-auto max-w-6xl px-5">
            <MarketTicker dark />
          </div>
        </div>
      </section>

      {/* giant word list */}
      <section className="py-24 text-center sm:py-32">
        <Reveal>
          <p className="font-display text-lg text-navy/60">One statement for</p>
        </Reveal>
        <div className="mt-6 space-y-1 sm:space-y-2">
          {WORDS.map((w, i) => (
            <Reveal key={w} delay={i * 90}>
              <p className="font-serif text-6xl leading-[1.08] text-navy sm:text-8xl lg:text-[8.5rem]">{w}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* product band: statement */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0b1c45] via-[#14295f] to-[#2a3f7c] text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:py-28 lg:grid-cols-2">
          <Reveal>
            <Eyebrow product="Statement" light />
            <h2 className="mt-5 font-display text-4xl font-medium leading-tight sm:text-5xl">Everything a reviewer asks for, on one page</h2>
            <p className="mt-5 max-w-md text-lg text-white/70">
              Worth today, what it would fetch, the lowest you held and where it came from. In their currency, in plain English.
            </p>
            <ArrowLink href="/how-it-works" label="How a statement is made" light />
          </Reveal>
          <Reveal delay={150}>
            <div className="mx-auto max-w-md rounded-3xl bg-white p-6 text-navy shadow-[0_40px_80px_-30px_rgb(0_0_0/0.6)]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-navy/55">
                  <LogoMark size={18} /> Statement of funds
                </span>
                <span className="text-xs text-muted">Valid 30 days</span>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-3">
                {[
                  ["Worth today", "£18,420"],
                  ["If sold now", "£18,060"],
                  ["Held every day", "£15,940"],
                ].map(([l, v]) => (
                  <div key={l}>
                    <p className="text-[11px] uppercase tracking-wide text-muted">{l}</p>
                    <p className="num font-display text-xl font-medium sm:text-2xl">{v}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 space-y-3">
                {[
                  ["Cash equivalents", "USDC, tokenized treasuries", "£9,880", "bg-seal", 54],
                  ["Tokenized stocks", "S&P 500 fund, Tesla shares", "£4,120", "bg-[#4b6cb7]", 22],
                  ["Major crypto", "Solana", "£3,690", "bg-[#7a5cc7]", 20],
                  ["Gold", "Tokenized gold", "£730", "bg-gold", 4],
                ].map(([t, s, v, c, pct]) => (
                  <div key={t as string}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span>
                        <span className="font-medium">{t}</span> <span className="text-xs text-muted">{s}</span>
                      </span>
                      <span className="num">{v}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-cream">
                      <div className={`h-full rounded-full ${c}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-5 border-t border-rule pt-4 text-xs text-muted">93% bought on Solana exchanges or held before the period.</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* product band: visa check */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#f6ecd6] via-[#f3e6c9] to-[#ead6ac]">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:py-28 lg:grid-cols-2">
          <Reveal className="lg:order-2">
            <Eyebrow product="Visa check" />
            <h2 className="mt-5 font-display text-4xl font-medium leading-tight text-navy sm:text-5xl">Know you&apos;ll pass before you apply</h2>
            <p className="mt-5 max-w-md text-lg text-navy/70">
              Pick your visa. We check your money against the official rule, including how long it has to sit in your account,
              and link to the government page we used.
            </p>
            <ArrowLink href="/rules" label="See the rules we check" />
          </Reveal>
          <Reveal delay={150} className="lg:order-1">
            <div className="mx-auto max-w-md space-y-3">
              {[
                ["UK Student visa, London", "£14,130 needed · held 28 of 28 days", "meets"],
                ["Schengen, France · 14 days", "€910 needed with a hotel booking", "meets"],
                ["UK Skilled Worker", "£1,270 needed · held 19 of 28 days", "wait"],
              ].map(([t, s, v], i) => (
                <div key={t} className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm" style={{ transform: `translateX(${i * 18}px)` }}>
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-white ${v === "meets" ? "bg-seal" : "bg-warn"}`}>
                    {v === "meets" ? "✓" : "!"}
                  </span>
                  <div>
                    <p className="font-medium text-navy">{t}</p>
                    <p className="text-sm text-muted">{s}</p>
                  </div>
                </div>
              ))}
              <p className="pt-2 text-center text-xs text-navy/60">Sources: GOV.UK and the European Commission reference amounts.</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* product band: live check */}
      <section className="relative overflow-hidden bg-[#0a1430] text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:py-28 lg:grid-cols-2">
          <Reveal>
            <Eyebrow product="Live check" light />
            <h2 className="mt-5 font-display text-4xl font-medium leading-tight sm:text-5xl">The officer asks. You tap. Done.</h2>
            <p className="mt-5 max-w-md text-lg text-white/70">
              Anyone checking your statement can ask you to confirm, right then, from your own phone. They see a green tick in
              seconds. No transaction, nothing to approve, nothing that can be taken.
            </p>
            <ArrowLink href="/reviewers" label="What reviewers see" light />
          </Reveal>
          <Reveal delay={150}>
            <div className="relative mx-auto flex max-w-md items-end justify-center gap-5">
              <div className="w-[230px] rounded-[2.2rem] border-[7px] border-[#1a2650] bg-[#111c40] p-3 shadow-2xl">
                <div className="mx-auto mb-3 h-1.5 w-14 rounded-full bg-white/15" />
                <div className="rounded-2xl bg-white p-4 text-navy">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-navy/50">Live check</p>
                  <p className="mt-1 text-sm font-medium">Visa desk, Lagos is checking your statement</p>
                  <div className="mt-3 rounded-lg bg-cream p-2.5 text-[11px] leading-relaxed text-navy/70">
                    You will only sign a message. It can&apos;t send or move anything.
                  </div>
                  <div className="mt-4 rounded-full bg-navy py-2.5 text-center text-sm font-medium text-white">Sign to confirm</div>
                </div>
              </div>
              <div className="mb-10 hidden w-[200px] rounded-2xl bg-white p-4 text-navy shadow-2xl sm:block">
                <span className="animate-ring grid h-10 w-10 place-items-center rounded-full bg-seal text-white">✓</span>
                <p className="mt-3 font-display text-lg font-medium leading-tight">Confirmed by the holder</p>
                <p className="mt-1 text-xs text-muted">9 seconds ago. Checked in the officer&apos;s browser.</p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* text reveal */}
      <section className="mx-auto max-w-5xl px-5 py-28 sm:py-36">
        <h2 className="font-serif text-5xl leading-[1.05] text-navy sm:text-7xl">Proof that travels</h2>
        <TextReveal
          className="mt-8 font-display text-2xl leading-snug text-navy sm:text-[2rem]"
          text="Why build this? Because millions of people keep real savings in crypto, and still get told it doesn't count. They sell at a bad moment, wait weeks for a paper trail, or miss the visa altogether. Avowry lets your money speak for itself, in a language every reviewer already understands."
        />
      </section>

      {/* pillars */}
      <section className="border-y border-rule bg-white">
        <div className="mx-auto grid max-w-6xl gap-px bg-rule sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((p, i) => (
            <Reveal key={p.title} delay={i * 80} className="bg-white p-8">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-navy text-gold">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={p.icon} />
                </svg>
              </span>
              <h3 className="mt-6 border-l-2 border-gold pl-3 font-display text-lg font-semibold text-navy">{p.title}</h3>
              <p className="mt-3 leading-relaxed text-muted">{p.body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* live data */}
      <section className="mx-auto max-w-6xl px-5 py-24">
        <Reveal>
          <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-gold">Live from CoinGecko</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl font-medium leading-tight text-navy sm:text-5xl">Priced across the long tail</h2>
          <p className="mt-4 max-w-2xl text-lg text-muted">
            Coins, stablecoins, tokenized shares and gold, all priced live in the currency your reviewer uses. The same data
            powers every statement.
          </p>
        </Reveal>
        <div className="mt-10">
          <LiveGrid />
        </div>
      </section>

      {/* safe + private */}
      <section className="mx-auto grid max-w-6xl gap-5 px-5 pb-24 md:grid-cols-3">
        {[
          ["Safe by design", "Scammers ask for crypto proof of funds and then drain the wallet. With Avowry you only ever sign plain messages, never a transaction."],
          ["Private by default", "Your wallet addresses and your name are never written on chain. Only the person you hand the PDF to can see them."],
          ["Tamper evident", "The statement's fingerprint is sealed on Solana. Change one character in the PDF and the check fails."],
        ].map(([t, d], i) => (
          <Reveal key={t} delay={i * 100} className="rounded-3xl border border-rule bg-white p-8">
            <h3 className="font-display text-2xl font-medium text-navy">{t}</h3>
            <p className="mt-3 leading-relaxed text-muted">{d}</p>
          </Reveal>
        ))}
      </section>

      <FeedbackTotals />

      {/* faq */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-24 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <h2 className="font-display text-4xl font-medium leading-tight text-navy">Questions people ask first</h2>
            <p className="mt-4 text-muted">
              Still unsure?{" "}
              <Link href="/faq" className="text-navy underline">
                Read the full FAQ
              </Link>
              .
            </p>
          </div>
          <Faq items={TOP_FAQ} />
        </div>
      </section>

      {/* closing */}
      <section className="relative overflow-hidden py-28 text-center sm:py-36">
        <Reveal>
          <h2 className="mx-auto max-w-4xl font-serif text-5xl leading-[1.05] text-navy sm:text-7xl">Your savings, finally taken seriously</h2>
          <Link href="/app/new" className="mt-10 inline-flex rounded-full border border-navy px-7 py-3.5 font-medium text-navy transition-colors hover:bg-navy hover:text-white">
            Get started
          </Link>
        </Reveal>
        <div className="animate-float mx-auto mt-16 grid h-44 w-44 place-items-center rounded-full bg-gradient-to-br from-white to-[#efe7d4] shadow-[0_40px_80px_-30px_rgb(11_28_69/0.45),inset_0_-8px_20px_rgb(212_162_76/0.25)]">
          <LogoMark size={96} />
        </div>
      </section>
    </>
  );
}
