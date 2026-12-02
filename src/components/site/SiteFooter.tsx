import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

const COLS: { title: string; links: [string, string][] }[] = [
  {
    title: "Product",
    links: [
      ["Make a statement", "/app/new"],
      ["See a sample", "/app/new?sample=saver"],
      ["Verify a statement", "/v"],
      ["Ask for proof of funds", "/request"],
      ["How it works", "/how-it-works"],
      ["Pricing", "/pricing"],
    ],
  },
  {
    title: "For reviewers",
    links: [
      ["Embassies and visa desks", "/reviewers#visa"],
      ["Banks and lenders", "/reviewers#banks"],
      ["Landlords and agents", "/reviewers#landlords"],
      ["Visa rules we check", "/rules"],
    ],
  },
  {
    title: "Trust",
    links: [
      ["Security", "/security"],
      ["Privacy policy", "/privacy"],
      ["Terms of use", "/terms"],
      ["How we calculate", "/methodology"],
    ],
  },
  {
    title: "Company",
    links: [
      ["About", "/about"],
      ["FAQ", "/faq"],
      ["Contact", "/contact"],
      ["Source code", "https://github.com/angelraph/avowry"],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-rule bg-cream">
      <div className="mx-auto max-w-6xl px-5 py-16">
        <div className="grid gap-10 md:grid-cols-[1.3fr_repeat(4,1fr)]">
          <div>
            <Logo size={28} />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
              Proof of funds for people who hold crypto. Built on Solana, priced with CoinGecko data.
            </p>
          </div>
          {COLS.map((c) => (
            <div key={c.title}>
              <h3 className="font-display text-[15px] font-semibold text-navy">{c.title}</h3>
              <ul className="mt-4 space-y-3 text-[15px]">
                {c.links.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href} className="text-navy/70 hover:text-navy">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 flex flex-col gap-3 border-t border-rule pt-6 text-xs leading-relaxed text-muted md:flex-row md:items-center md:justify-between">
          <p>
            Market data:{" "}
            <a className="underline hover:text-navy" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
              Data by CoinGecko API
            </a>
            . Statements are evidence for a reviewer to weigh. They are not a bank letter, a credit check or financial advice.
          </p>
          <p className="shrink-0">© {new Date().getFullYear()} Avowry. Built for the Long Tail hackathon.</p>
        </div>
      </div>
    </footer>
  );
}
