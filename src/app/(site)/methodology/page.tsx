import { PageHeader, Prose } from "@/components/site/ui";

export const metadata = { title: "How we calculate" };

export default function Methodology() {
  return (
    <>
      <PageHeader eyebrow="Methodology" title="How we calculate every figure" intro="No black boxes. These are Avowry's own calculations, built from CoinGecko market data and the wallet's public Solana history." />
      <Prose>
        <h2>Worth today</h2>
        <p>
          We read every holding in each wallet from CoinGecko&apos;s wallet balances, already priced in US dollars. We convert to your
          reviewer&apos;s currency using CoinGecko&apos;s live rate for USD Coin in that currency. Tokens CoinGecko can&apos;t value are counted
          as zero and listed separately, never estimated.
        </p>

        <h2>If sold now</h2>
        <p>Sticker price isn&apos;t what you&apos;d get for a large or thinly traded holding, so we estimate the real proceeds in two stages.</p>
        <ul>
          <li>
            <b>Exchanges first.</b> CoinGecko&apos;s tickers report, for each market, how many dollars can be sold before the price drops
            2%. Up to that depth, we assume the holding sells at 2% below market. Stale or unusual markets are left out.
          </li>
          <li>
            <b>Then Solana pools.</b> Anything left is sold into the token&apos;s on-chain liquidity, treated as one pool with half its
            reserve on each side. Selling value V into a side of size R/2 returns (R/2 × V) / (R/2 + V).
          </li>
        </ul>

        <h2>Held every day</h2>
        <p>
          We start from today&apos;s balance and step backwards through every token transfer to rebuild each day&apos;s closing balance.
          Native SOL comes from the wallet&apos;s own Solana transactions. Each day is priced with that day&apos;s CoinGecko price. The figure
          we show is the lowest of those daily values.
        </p>
        <p>
          It errs on the low side on purpose. Tokens sold during the period, days without a price, and any gap in the history all
          count as zero, and the statement lists each gap.
        </p>

        <h2>Where it came from</h2>
        <p>Every deposit in the period is sorted into one of five groups:</p>
        <ul>
          <li>Bought on a Solana exchange (matched to a trade in the wallet&apos;s history)</li>
          <li>Moved from another wallet the holder proved they control</li>
          <li>Received from a source the holder named, marked as their own claim</li>
          <li>Received from an address nobody named</li>
          <li>Already held before the period started</li>
        </ul>
        <p>Today&apos;s balance is explained by the most recent deposits first. Whatever is left was already held before the period.</p>

        <h2>Asset classes</h2>
        <p>
          We group holdings the way a bank officer would, using CoinGecko categories, market cap rank and tokenized asset data.
          Stablecoins, tokenized treasuries and money market funds count as cash equivalents. Tokenized shares and funds are named
          after what they track, like &ldquo;Tesla shares, tokenized by xStocks&rdquo;. Tokens that copy a famous ticker without being the real
          asset are flagged as look-alikes and counted as zero.
        </p>

        <h2>Visa rule checks</h2>
        <p>
          We compare the rule&apos;s amount with the held-every-day figure, counting only the asset classes the reviewer accepts. If the
          money arrived too recently, we tell you how many of the required days you&apos;ve reached. Every rule links to its official
          source.
        </p>

        <h2>Worst month of the past year</h2>
        <p>
          For each holding we take the last 365 days of CoinGecko daily closes and find the largest fall from one day&apos;s close to the
          close 28 days later. We apply that fall to the holding&apos;s if-sold-now value and add everything up. Stablecoins and other cash
          equivalents count as no fall. Anything with fewer than 180 daily prices in the year counts as zero, and is named. When a
          funds rule applies, we say whether the result would still meet it. This describes past moves, not a forecast.
        </p>

        <h2>Still held</h2>
        <p>
          When a statement is issued, we start a daily record. Once a day, and whenever a reviewer opens the check page more than six
          hours after the last check, we read the same wallets&apos; balances from CoinGecko and value them at that day&apos;s prices,
          leaving out look-alike tokens. If a rule applies, only the asset classes it accepts count toward it. The check page shows one
          bar per day and the first day, if any, the funds fell below the required amount. The record stops when the statement
          expires or is withdrawn.
        </p>

        <h2>Data sources</h2>
        <p>
          Market and wallet data: CoinGecko API. Native SOL history: Solana RPC. Records: Solana Attestation Service. Data by
          CoinGecko API.
        </p>
      </Prose>
    </>
  );
}
