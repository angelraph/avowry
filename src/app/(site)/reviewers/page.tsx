import Link from "next/link";
import { PageHeader } from "@/components/site/ui";
import { Reveal } from "@/components/site/motion";

export const metadata = { title: "For reviewers" };

const AUDIENCES = [
  {
    id: "visa",
    title: "Embassies and visa desks",
    body: "Applicants who save in crypto often can't show a bank statement. An Avowry statement shows the lowest amount they held every day for the period you require, already converted to your currency and checked against the published rule.",
    points: ["Held-every-day figure for 28 to 90 days", "Rule check with the official source linked", "Live confirmation from the applicant's own phone"],
  },
  {
    id: "banks",
    title: "Banks and lenders",
    body: "When a customer deposits money that came from crypto, you need the trail. Every inflow is classified as a purchase, a transfer from their own wallet, or a named source, with the Solana transaction behind it.",
    points: ["Source of funds by value and by transaction", "What the holdings would raise if sold now", "Look-alike and unpriced tokens counted as zero"],
  },
  {
    id: "landlords",
    title: "Landlords and letting agents",
    body: "A tenant can show they can cover the deposit and rent without selling their savings first. You get a clear yes or no against the amount you asked for, and the figures can't be edited.",
    points: ["Pass or fail against your own amount", "Tamper-evident PDF, checked in seconds", "No account or crypto knowledge needed"],
  },
];

export default function Reviewers() {
  return (
    <>
      <PageHeader
        eyebrow="For reviewers"
        title="Check a crypto statement in under a minute"
        intro="You don't need a wallet, an account or any knowledge of crypto. Here's what you can rely on, and what you should still check yourself."
      />

      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-6 lg:grid-cols-3">
          {AUDIENCES.map((a, i) => (
            <Reveal key={a.id} delay={i * 80} className="scroll-mt-28 rounded-3xl border border-rule bg-white p-8">
              <div id={a.id} />
              <h2 className="font-display text-2xl font-medium text-navy">{a.title}</h2>
              <p className="mt-3 leading-relaxed text-navy/80">{a.body}</p>
              <ul className="mt-5 space-y-2 text-sm">
                {a.points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <span className="text-seal">✓</span>
                    {p}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl font-medium text-navy sm:text-4xl">Checking takes three steps</h2>
            <ol className="mt-8 space-y-6">
              {[
                ["Open the check page", "Scan the QR code on the PDF, or go to avowry and paste the code printed under it."],
                ["Drop the PDF on the page", "We confirm it matches the fingerprint sealed on Solana, that every wallet signed the holder's declaration, and that the wallet list is the one recorded."],
                ["Ask the holder to confirm", "Press the button, and the holder signs a short message from their phone. Your page turns green within seconds. The signature is checked in your own browser."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy font-display text-white">{i + 1}</span>
                  <div>
                    <p className="font-display text-lg font-medium text-navy">{t}</p>
                    <p className="mt-1 leading-relaxed text-muted">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/v" className="inline-flex rounded-full bg-navy px-6 py-3.5 font-medium text-white">
                Check a statement now
              </Link>
              <Link href="/request" className="inline-flex rounded-full border border-navy/80 px-6 py-3.5 font-medium text-navy hover:bg-cream">
                Ask an applicant for one
              </Link>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
              Asking first is easiest: say what you need, send one link, and the sealed statement comes back to you, already
              checked against your rule.
            </p>
          </div>
          <div className="rounded-3xl bg-cream p-8">
            <h3 className="font-display text-2xl font-medium text-navy">What you can rely on</h3>
            <ul className="mt-4 space-y-2 leading-relaxed text-navy/80">
              <li>The figures haven&apos;t changed since the statement was issued.</li>
              <li>Whoever made it controlled every wallet listed at that time.</li>
              <li>Prices come from CoinGecko, and the methods are published.</li>
              <li>A live confirmation proves the person answering controls a listed wallet right now.</li>
            </ul>
            <h3 className="mt-8 font-display text-2xl font-medium text-navy">What you should still check</h3>
            <ul className="mt-4 space-y-2 leading-relaxed text-navy/80">
              <li>The name is declared by the holder, not verified against ID. Compare it with their passport.</li>
              <li>Crypto prices move. Use the live re-check on the check page to see today&apos;s value.</li>
              <li>A statement is evidence for you to weigh, like any other document. It isn&apos;t a bank letter.</li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
