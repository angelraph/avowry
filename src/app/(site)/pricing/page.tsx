import Link from "next/link";
import { PageHeader } from "@/components/site/ui";

export const metadata = { title: "Pricing" };

const PLANS = [
  {
    name: "Holders",
    price: "Free",
    sub: "for every statement",
    points: ["Unlimited statements", "Visa and rental checks", "We pay the Solana fee", "Withdraw any time", "PDF with QR code"],
    cta: ["Make a statement", "/app/new"],
    featured: true,
  },
  {
    name: "Reviewers",
    price: "Free",
    sub: "always, no account",
    points: ["Check any statement", "Tamper check on the PDF", "Live confirmation from the holder", "Live re-check of today's value"],
    cta: ["Check a statement", "/v"],
  },
  {
    name: "Teams",
    price: "Let's talk",
    sub: "embassies, banks, agents",
    points: ["Bulk checking", "Your own funds rules", "Audit log of checks", "Help with your process"],
    cta: ["Get in touch", "/contact"],
  },
];

export default function Pricing() {
  return (
    <>
      <PageHeader eyebrow="Pricing" title="Free for the people proving it, free for the people checking it" intro="Recording a statement on Solana costs a fraction of a cent. We cover it, so neither side ever pays to prove or check." />
      <section className="mx-auto grid max-w-6xl gap-5 px-5 py-20 lg:grid-cols-3">
        {PLANS.map((p) => (
          <div key={p.name} className={`flex flex-col rounded-3xl border p-8 ${p.featured ? "border-navy bg-navy text-white" : "border-rule bg-white text-navy"}`}>
            <p className={`font-display text-lg ${p.featured ? "text-gold" : "text-navy/70"}`}>{p.name}</p>
            <p className="mt-4 font-display text-5xl font-medium">{p.price}</p>
            <p className={`mt-1 text-sm ${p.featured ? "text-white/60" : "text-muted"}`}>{p.sub}</p>
            <ul className="mt-8 flex-1 space-y-3">
              {p.points.map((x) => (
                <li key={x} className="flex gap-2">
                  <span className={p.featured ? "text-gold" : "text-seal"}>✓</span>
                  {x}
                </li>
              ))}
            </ul>
            <Link href={p.cta[1]} className={`mt-8 rounded-full px-5 py-3 text-center font-medium ${p.featured ? "bg-white text-navy" : "border border-navy/70 text-navy hover:bg-cream"}`}>
              {p.cta[0]}
            </Link>
          </div>
        ))}
      </section>
      <p className="mx-auto max-w-3xl px-5 pb-20 text-center text-sm text-muted">
        Real statements are recorded on Solana mainnet, and you can switch to devnet for free test statements. Either way, holders pay nothing.
      </p>
    </>
  );
}
