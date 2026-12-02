import Link from "next/link";
import { PageHeader } from "@/components/site/ui";
import { Reveal } from "@/components/site/motion";

export const metadata = { title: "How it works" };

const STEPS = [
  {
    n: "01",
    title: "Prove the wallets are yours",
    body: "Connect any Solana wallet, plus Ethereum or Base wallets if you hold there too, and sign one short message per wallet. A signed message proves you hold the keys. It can't send tokens or approve anything, and it costs nothing.",
    detail: "Ownership is checked with the wallet's own ed25519 signature, the same way Solana checks every transaction.",
  },
  {
    n: "02",
    title: "Tell us what it's for",
    body: "Pick a UK or Schengen visa, a rental, a bank, or type the amount you were asked to show. Choose the currency your reviewer uses and how far back to look: 28, 60 or 90 days.",
    detail: "Each visa rule links to the government page it came from, with the date we last checked it.",
  },
  {
    n: "03",
    title: "We read the record",
    body: "Avowry pulls your holdings, every token transfer, your trades and daily prices from CoinGecko, and your native SOL history straight from Solana. Then it works out four things.",
    detail: "Worth today. What it would fetch if sold now. The lowest you held on any day. Where every deposit came from.",
  },
  {
    n: "04",
    title: "Name anything we can't explain",
    body: "If money arrived from an address we don't recognise, you can say what it is, like your exchange account or your employer. It shows on the statement as your own claim, clearly marked.",
    detail: "We never hide a deposit or guess a label for you.",
  },
  {
    n: "05",
    title: "Avow it",
    body: "Type your name as it appears on your passport. Every wallet signs a short declaration that includes the statement's fingerprint, so it can't be reused for a different statement.",
    detail: "Your name stays inside the PDF. It's never written on the blockchain.",
  },
  {
    n: "06",
    title: "Sealed on Solana",
    body: "We record the statement's fingerprint and headline figures with the Solana Attestation Service, signed by Avowry as issuer. We pay the fee. It expires on its own after 30 days, and you can withdraw it any time.",
    detail: "Your wallet addresses aren't written on chain either, only a sealed fingerprint of the list.",
  },
  {
    n: "07",
    title: "They check it",
    body: "Send the PDF. Your reviewer scans the QR code, drops the PDF on the check page and sees in seconds whether a single figure has changed. They can also ask you to confirm live from your phone.",
    detail: "No account, no wallet and no crypto knowledge needed on their side.",
  },
];

export default function HowItWorks() {
  return (
    <>
      <PageHeader
        eyebrow="How it works"
        title="From wallet to verified statement in about two minutes"
        intro="Seven steps, most of them automatic. You sign messages. We do the reading, the maths and the sealing."
      />
      <section className="mx-auto max-w-5xl px-5 py-20">
        <ol className="space-y-6">
          {STEPS.map((s, i) => (
            <Reveal key={s.n} as="li" delay={i * 40} className="grid gap-6 rounded-3xl border border-rule bg-white p-8 md:grid-cols-[120px_1fr]">
              <span className="font-serif text-5xl text-gold">{s.n}</span>
              <div>
                <h2 className="font-display text-2xl font-medium text-navy">{s.title}</h2>
                <p className="mt-3 text-lg leading-relaxed text-navy/80">{s.body}</p>
                <p className="mt-3 border-l-2 border-gold pl-3 text-sm text-muted">{s.detail}</p>
              </div>
            </Reveal>
          ))}
        </ol>
        <div className="mt-14 flex flex-wrap gap-3">
          <Link href="/app/new" className="rounded-full bg-navy px-6 py-3.5 font-medium text-white">
            Make my statement
          </Link>
          <Link href="/methodology" className="rounded-full border border-navy/70 px-6 py-3.5 font-medium text-navy">
            Read how we calculate
          </Link>
        </div>
      </section>
    </>
  );
}
