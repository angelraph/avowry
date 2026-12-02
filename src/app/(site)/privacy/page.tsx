import { PageHeader, Prose } from "@/components/site/ui";

export const metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <>
      <PageHeader eyebrow="Privacy policy" title="What we keep, and what we don't" intro="Short version: we keep almost nothing. Last updated 2 December 2026." />
      <Prose>
        <h2>We don&apos;t have accounts</h2>
        <p>
          There&apos;s no sign up, no password and no profile. You prove a wallet by signing a message, and that proof expires after an
          hour.
        </p>

        <h2>What we read</h2>
        <p>
          To build a statement we read public data about the wallets you prove: balances, token transfers, trades and native SOL
          transactions, from CoinGecko and from Solana. This data is already public on the blockchain.
        </p>

        <h2>What we store</h2>
        <ul>
          <li>
            <b>On Solana:</b> the statement&apos;s fingerprint, the headline figures, the currency, the purpose, the visa rule result, the
            dates, and a salted fingerprint of your wallet list. Not your name. Not your wallet addresses.
          </li>
          <li>
            <b>In your browser:</b> a list of statements you issued from that device, so you can find them again. You can clear it any
            time.
          </li>
          <li>
            <b>On our server:</b> nothing about you after the statement is built. Live check requests are kept for 15 minutes and then
            deleted.
          </li>
        </ul>

        <h2>What&apos;s in the PDF</h2>
        <p>
          The PDF holds your full statement, including your declared name and wallet addresses. Only share it with people who need
          it. Anyone you give it to can see what it contains.
        </p>

        <h2>Who we share with</h2>
        <p>
          Nobody. We use CoinGecko to price assets and Solana to record statements. We don&apos;t sell data, run ads or use tracking
          cookies.
        </p>

        <h2>Your choices</h2>
        <p>
          You decide whether to list every asset or totals only, which wallets to include, and who gets the PDF. You can withdraw a
          statement at any time, which closes its record on Solana.
        </p>

        <h2>Questions</h2>
        <p>
          Reach us through the <a href="/contact">contact page</a>.
        </p>
      </Prose>
    </>
  );
}
