import { PageHeader } from "@/components/site/ui";
import { Reveal } from "@/components/site/motion";

export const metadata = { title: "Security" };

const ITEMS = [
  ["Messages, never transactions", "The only thing Avowry ever asks your wallet to do is sign a plain text message. Messages can't move tokens, approve spending or change anything. Every message tells you so in plain words before you sign."],
  ["Nothing to drain", "On 1 Dec 2026 the FBI warned that fake investors ask startups for crypto proof of funds, then get them to move crypto or hand over keys. Avowry never asks for either. If anyone asks you to approve a transaction, move crypto or share a key to prove your funds, refuse. And be wary of an investor who asks you for proof of funds at all: the FBI calls that the biggest red flag."],
  ["Tamper evident", "Each statement's SHA-256 fingerprint is recorded with the Solana Attestation Service. Change a single character in the PDF and the check page will say it doesn't match."],
  ["Only real statements get sealed", "The server signs every statement it builds and only records statements it built itself, after every listed wallet has signed the holder's declaration."],
  ["Forgeries are rejected", "The check page only accepts records issued under Avowry's own credential, schema and signing key. A look-alike record made by anyone else is refused."],
  ["Live checks are verified twice", "When a holder confirms live, our server checks the signature, and then the reviewer's browser checks it again against the wallets in the PDF. Our server is never the only thing you have to trust."],
  ["Keys stay where they belong", "Your wallet keys never leave your wallet. Our CoinGecko key and issuer key live only on the server, never in the page your browser loads."],
  ["Private by default", "Your name and wallet addresses aren't written on chain. Only a salted fingerprint of the wallet list is, so nobody can link your wallets to a visa application by reading the blockchain."],
];

export default function Security() {
  return (
    <>
      <PageHeader eyebrow="Security" title="Built so nothing can be taken from you" intro="Proof of funds is a favourite trick of scammers. We designed Avowry so that proving your money never puts it at risk." />
      <section className="mx-auto grid max-w-6xl gap-5 px-5 py-20 md:grid-cols-2">
        {ITEMS.map(([t, d], i) => (
          <Reveal key={t} delay={(i % 2) * 80} className="rounded-3xl border border-rule bg-white p-8">
            <h2 className="font-display text-xl font-medium text-navy">{t}</h2>
            <p className="mt-3 leading-relaxed text-navy/80">{d}</p>
          </Reveal>
        ))}
      </section>
      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="rounded-3xl bg-navy p-8 text-white sm:p-10">
          <h2 className="font-display text-2xl font-medium">Found a problem?</h2>
          <p className="mt-3 max-w-2xl text-white/75">
            If you think you&apos;ve found a security issue, please tell us privately by opening a security advisory on our GitHub
            repository before sharing it anywhere else. We&apos;ll reply quickly and credit you if you&apos;d like.
          </p>
          <a href="https://github.com/angelraph/avowry/security" className="mt-6 inline-flex rounded-full bg-white px-5 py-3 font-medium text-navy" target="_blank" rel="noreferrer">
            Report privately
          </a>
        </div>
      </section>
    </>
  );
}
