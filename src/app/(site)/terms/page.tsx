import { PageHeader, Prose } from "@/components/site/ui";

export const metadata = { title: "Terms of use" };

export default function Terms() {
  return (
    <>
      <PageHeader eyebrow="Terms of use" title="The ground rules" intro="Written to be read. Last updated 2 December 2026." />
      <Prose>
        <h2>What Avowry is</h2>
        <p>
          Avowry produces statements built from public blockchain records and market data. A statement is evidence for a reviewer to
          weigh. It isn&apos;t a bank letter, a credit check, a guarantee of funds, legal advice or financial advice.
        </p>

        <h2>Your part</h2>
        <ul>
          <li>Only prove wallets that are yours.</li>
          <li>Declare your real name, as it appears on your ID.</li>
          <li>Only name a source of funds if it&apos;s true.</li>
          <li>Don&apos;t use Avowry to mislead anyone, or to hide where money came from.</li>
        </ul>
        <p>Making a false declaration may be a crime where you live, and it can get a visa refused for years.</p>

        <h2>Our part</h2>
        <p>
          We build statements honestly from the data available, publish our methods, and count anything we can&apos;t price or explain as
          zero rather than guessing. Market data can be delayed or incomplete, and blockchains occasionally have gaps. Every statement
          lists what was left out.
        </p>

        <h2>Reviewers</h2>
        <p>
          You decide what weight to give a statement. The holder&apos;s name is declared, not verified against ID. Prices move, so use the
          live re-check for today&apos;s value.
        </p>

        <h2>Availability</h2>
        <p>
          Avowry is an early product built for a hackathon. It records real statements on Solana mainnet and test statements on devnet. We may change or pause
          features. We&apos;ll keep the check page working for every statement that hasn&apos;t expired.
        </p>

        <h2>Liability</h2>
        <p>
          Avowry is provided as is. To the extent the law allows, we aren&apos;t liable for decisions others make based on a statement,
          or for losses from market movements, third-party data or the blockchain.
        </p>
      </Prose>
    </>
  );
}
