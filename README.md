# Avowry

**Proof of funds for people who hold crypto.** Turn your Solana wallets into a statement that an embassy, bank or landlord can check in seconds: what you hold, what it would fetch, how long you've held it, and where it came from.

Most crypto statements are a snapshot: a picture of your wallet on one day. Avowry checks your funds against the official rule, counts only what you held on every day of the period, keeps checking after it is issued, tells you the date you will be ready if you are not yet, and lets anyone verify it on Solana without trusting us.

Built for **Long Tail**, the CoinGecko API and Superteam hackathon on Solana. Track: **Consumer Apps**. Everything here was written from 1 December 2026.

| | |
|---|---|
| **Live app** | [avowry.vercel.app](https://avowry.vercel.app) (free, no sign-up; pick a sample wallet if you have none) |
| **Demo video** (2:27) | [youtu.be/2fR5az2Z_aU](https://youtu.be/2fR5az2Z_aU) |
| **A real statement on Solana mainnet** | [Check it](https://avowry.vercel.app/v/8kHtU4LYCxc7sKMDoRUdn8ijP33QViKX8N3yJcLuDtFW) · [the attestation on Solana Explorer](https://explorer.solana.com/address/8kHtU4LYCxc7sKMDoRUdn8ijP33QViKX8N3yJcLuDtFW) |
| **Ask for proof as a reviewer** | [avowry.vercel.app/request](https://avowry.vercel.app/request) |
| **Write-ups on how it was built** | [Medium: A wallet screenshot proves nothing](https://medium.com/@uzoechiraphael1/a-wallet-screenshot-proves-nothing-so-i-built-one-that-does-ac17edb1bf40) · [X: 5 things I learned](https://x.com/RaphElevator/status/2133722452412780673) · [LinkedIn: Your crypto is real money](https://www.linkedin.com/pulse/your-crypto-real-money-so-why-wont-anyone-accept-proof-raphael-ttmbe/) |

![Avowry home](docs/screenshot-home.jpg)

## The problem

Millions of people keep real savings in crypto and still get told it doesn't count. A student applying for a UK visa needs to show £14,130 held for 28 days in a row. A tenant needs to show they can cover the deposit. A bank wants to know where a deposit came from before it releases it.

A wallet screenshot proves nothing. A tax report answers a different question. So people sell at a bad moment, wait weeks to build a paper trail, or miss the visa altogether.

It is also dangerous. On 1 December 2026 the FBI warned that fake investors ask startups for crypto proof of funds, then get them to move crypto or share keys ([IC3 alert I-120126-PSA](https://www.ic3.gov/PSA/2026/PSA261201)). Avowry never asks for either. You only ever sign a plain message.

## What Avowry does

1. **Prove the wallets are yours.** Connect Phantom, Solflare, Backpack or any Solana wallet, and add Ethereum or Base wallets from MetaMask, Rabby or Coinbase Wallet. Sign one free message per wallet. Never a transaction.
2. **Pick what it's for.** A UK or Schengen visa, a rental, or any amount you were asked to show.
3. **Avowry reads the record**, in the reviewer's currency:
   * **Worth today**, priced by CoinGecko.
   * **If sold now**, using exchange order book depth and Solana pool liquidity, so a thin token isn't counted at its sticker price.
   * **Held every day**, the lowest end-of-day value over 28, 60 or 90 days, rebuilt from the wallet's transfer history.
   * **Where it came from**: every deposit traced to a purchase, a known exchange (Binance, Coinbase, OKX, Bybit, Kraken and others, by their public hot wallets), your own wallet, a source you name, or an unnamed address, each linked to its transaction.
   * **What it cost**: where CoinGecko knows the average buy price, the statement shows what was paid against what it's worth now.
   * **In a banker's words**: cash equivalents, tokenized stocks and funds, gold, major crypto and small, thinly traded tokens. Look-alike scam tokens count as zero.
   * **Plain warnings**: small tokens get flagged when the on-chain facts call for it, such as a mint or freeze authority still switched on, the 10 largest wallets holding half or more of the supply, or trading volume too thin to sell into.
   * **If prices fell like their worst month of the past year**: each asset's worst 4-week fall over the last 365 days of CoinGecko prices, applied to what it would fetch today, with a plain answer on whether the funds would still meet the rule. Cash counts as no fall, and anything with less than a year of prices counts as zero.
   * **Tokenized stocks next to their market**: a TSLAx holding shows its price beside the average across every tokenized Tesla token, so a reviewer can see it's priced in line.
   * **Visa check**: does it meet the official rule, and has it been held long enough? Every rule links to its government source.
   * **In the reviewer's language**: the summary can be added in French, German, Spanish, Italian, Dutch or Portuguese. English stays the version that counts.
4. **Avow it.** Type your name as it appears on your passport. Every wallet signs a declaration that quotes the statement's fingerprint.
5. **Sealed on Solana.** The document's fingerprint and headline figures are recorded with the Solana Attestation Service. Avowry pays the fee. Your name and wallet addresses are never written on chain.
6. **They check it.** The reviewer scans the QR code and drops the PDF on the check page. Change one character and it fails. They can also press **Ask the holder to confirm now**, and the holder signs from their phone. Their page turns green within seconds, verified in their own browser. A shared link shows a preview card with the headline figures, read straight from Solana.
7. **Still held, every day after.** The statement doesn't freeze on the day it's issued. Avowry re-reads the same wallets once a day from public data, for as long as the statement is valid, and the check page shows a day-by-day strip: *still held above £14,130 on all 12 days since issue*, or the exact day it fell below. This answers the question every officer has about a snapshot: was the money borrowed for the screenshot and moved out the next day? The holder signs nothing for it.
8. **Or the reviewer asks first.** A landlord, school or visa agent opens *Ask for proof of funds*, sets the rule, and sends one link. The applicant's builder opens with everything filled in. Once issued, one click sends the statement back, and the reviewer's private page turns green. Avowry only accepts it if its fingerprint matches the Solana record and it answers exactly what was asked (same rule, amount, currency, period and asset types).
9. **Tell us how it went.** Holders can say whether the statement was accepted, and reviewers whether it helped. Answers are stored as they come in, and only totals are ever shown. The landing page shows a total only once at least 5 real answers back it up.
10. **Works as Solana Blinks.** Avowry links unfurl as Blinks on X and in wallets. A statement link (`/v/...`) shows whether it's genuine and still held. A reviewer's request link (`/a/...`) has a *Make my statement* button. The live check link (`/c/...`) lets the holder sign the confirmation right inside the Blink. None of them ever asks for a transaction.
11. **Alerts when the money moves.** If a statement's funds fall below the rule after issue, the reviewer's private request page says so at the top, and the holder sees the same warning on *My statements*. Five days before a statement expires, *My statements* offers **Renew**, which reopens the builder with the same settings.
12. **Ready by: the date you qualify.** After building, the holder sees a plan for the rule they picked. Enough but too recent: *ready on 6 Jan if the money stays put*. Short: *add £6,130, then you are ready 28 days later*. It also checks the rule against a month like the worst of the past year from CoinGecko history and says how much to keep in stablecoins to stay above it. One tap adds the date to their calendar. Only the holder sees it.
13. **Cashing out to your bank.** Banks have to ask where money came from before they accept it, and HMRC lists crypto wallets as evidence of wealth. The *Cashing out to my bank (source of funds)* purpose checks the amount you plan to move and puts the full money trail in front of the bank.
14. **A note for the reviewer.** Every PDF opens with one plain page for someone who has never touched crypto: what the statement proves, how it was measured, how to check it in 30 seconds, and what it is not.
15. **Help when it's not enough yet.** If the wallets hold less than the rule asks for, the holder (and only the holder) sees how far short they are and why: money that arrived too recently, tokens the rule doesn't count, the stay length or accommodation option, or a wallet they haven't added.

## Try it

* **Live app:** [avowry.vercel.app](https://avowry.vercel.app)
* **No wallet?** Open *Make a statement* and pick a sample (Saver, Investor or Trader). It builds a real statement from a public wallet, clearly marked as a preview that can't be issued.

| First run: three plain steps | Worst month of the past year, against the rule |
|---|---|
| ![First-run guide](docs/screenshot-guide.jpg) | ![Worst-month check](docs/screenshot-stress.jpg) |

| Reviewer check |
|---|
| ![Check](docs/screenshot-verify.jpg) |

## What testers told us

On 13 December 2026 we asked people to try Avowry and answer one question at the bottom of the preview: "Did it help?" By the morning of 14 December, **12 of 12 said yes**. The live count is public at [/api/feedback](https://avowry.vercel.app/api/feedback) (anonymous totals only, never edited).

What some of them wrote back, quoted as sent, without names:

> "I've made use it and I must say this is really easy to use. User friendly, everything running smoothly. It gave me a detailed breakdown of my statement. Not only that but also gave me hints on what to do to up my chances of getting my visa approved"

> "This is great actually. It makes it easy and also let you monitor what you need exactly when you want to process your visa, or things needed for your travel package. It is really helpful"

The "hints" and "monitor what you need" they mention are the Ready by plan: how much to add, and the date the money has been held long enough.
## How Avowry compares

The closest live product is Statem (statem.finance), which proves there's real demand. From its public site on 2 December 2026, it does several things well: identity checks through a KYC provider, a fingerprint stamped on Solana, a public check page, a glossary for reviewers, and support for several chains. Avowry takes a different approach to the same problem.

| | A stamped transaction statement | Avowry |
|---|---|---|
| What the reviewer gets | A balance and a list of transactions | Worth today, **if sold now**, **held every day**, and **where it came from**, in the reviewer's currency |
| "Will this get me the visa?" | Left to the reviewer | Checked against the official rule, with the government source linked |
| On-chain record | A hash in a memo | A structured SAS attestation with expiry and withdrawal, under Avowry's own credential and schema |
| After it's issued | Frozen on the day it was made | **Still held**: re-checked daily until it expires, shown day by day on the check page |
| Market stress | Not covered | **Worst month of the past year** applied to the holdings, against the rule |
| Is it really them, right now? | Identity checked once, up front | **Ask the holder to confirm now**: a live signature, checked in the reviewer's browser |
| Who starts it | The holder | Either side. Reviewers can **ask first** with a link |
| Prices | A swap aggregator | CoinGecko, including the long tail and tokenized stocks and gold |
| ID data stored | Yes, by the KYC provider | None. The holder declares their name and signs it with every wallet |

On 11 December 2026, Owego, a Solana stablecoin spending app, announced verified statements for visa applications from a Solana wallet. Two products arriving at the same idea in the same month shows the need is real. What Avowry offers any reviewer, whoever made the statement in front of them:

* **Check it without trusting us.** The fingerprint, figures and expiry live in a Solana Attestation Service record. Anyone can read it on Solana Explorer, and the check page compares the PDF in the reviewer's own browser.
* **It keeps checking.** Still held re-reads the same wallets every day until the statement expires.
* **The official rule, not a guess.** Over 30 rules with their government source, including cashing out to a bank.
* **Live proof it's the holder,** signed from their phone while the reviewer watches.
* **The reviewer can ask first,** with one link, and gets back exactly what they asked for.
* **Open source,** so the method can be checked line by line.

Where Statem is ahead: a verified identity. Avowry's answer is the signed declaration plus live confirmation, which an officer can match to the passport in front of them, and no ID documents are ever collected.

## How CoinGecko API is used

CoinGecko data drives every figure. Without it there is no statement.

| What Avowry shows | Endpoint |
|---|---|
| Holdings, prices, value and pool liquidity (look-alikes come back with no value) | `GET /onchain/wallets/{address}/balances?networks=solana` |
| Every token transfer, for the daily balance rebuild and the money trail (90 days as three 30-day windows, paginated) | `GET /onchain/networks/solana/wallets/{address}/transfers` |
| Which deposits were purchases, and their USD value at the time | `GET /onchain/networks/solana/wallets/{address}/trades` |
| Order book depth within 2% on every exchange, for "if sold now" | `GET /coins/{id}/tickers?depth=true` |
| Categories and rank, for asset classes (stablecoins, tokenized stocks, gold) | `GET /coins/{id}` |
| What a tokenized stock tracks ("Tesla shares, tokenized by xStocks") | `GET /rwas/list` |
| Daily prices for listed coins | `GET /coins/{id}/market_chart/range` |
| Daily prices for long tail tokens, from their deepest pool | `GET /onchain/networks/solana/tokens/{address}?include=top_pools` then `GET /onchain/networks/solana/pools/{pool}/ohlcv/day` |
| What the holder paid (average buy price per token) | `GET /onchain/wallets/{address}/pnl` |
| Mint and freeze authority, for the plain warnings | `GET /onchain/networks/solana/tokens/{address}/info` |
| Share of supply held by the 10 largest wallets, for the plain warnings | `GET /onchain/networks/solana/tokens/{address}/top_holders` |
| Average price across every tokenized version of a stock or fund | `GET /rwas/markets?ids={id}` |
| A year of daily prices for the worst-month check | `GET /coins/{id}/market_chart/range` (365 days) and pool `ohlcv/day` |
| Still held: the same wallets' value every day after issue (daily scheduled job) | `GET /onchain/wallets/{address}/balances`, `GET /simple/price` |
| The same balances, transfers and trades for Ethereum, Base, Arbitrum, Optimism, Polygon, BNB Chain and Avalanche wallets | the same wallet endpoints with the EVM network |
| Conversion into the reviewer's currency | `GET /simple/price` |
| Live prices on the landing page (refreshed every 30 seconds through the server, so the key stays private) and the reviewer's live re-check | `GET /simple/price`, `GET /onchain/wallets/{address}/balances` |

The builder has a **Show the CoinGecko calls behind this** toggle that lists every call for a statement. "Data by CoinGecko API" appears wherever figures are shown. Our own calculations ("if sold now", "held every day", asset classes, the worst-month check, Still held, the visa check) are labelled as Avowry's, not CoinGecko fields.

## How Solana is used

* **Wallet ownership:** the server issues a nonce and checks each wallet's ed25519 signature (`src/lib/auth.ts`).
* **Native SOL history:** rebuilt from each transaction's pre and post balances over Solana RPC (`src/lib/solana.ts`).
* **Solana Attestation Service:** Avowry owns a SAS credential and the schema `AvowryFundsStatementV2` with `document_hash`, `fiat`, `market_fiat`, `realisable_fiat`, `floor_fiat`, `seasoning_days`, `wallets_commitment`, `wallet_count`, `purpose`, `requirement` and `issued_at`. Each statement is one attestation with SAS's native expiry (`src/lib/sas.ts`).
* **Sponsored issuing:** Avowry signs and pays, so holders and judges need no SOL. A holder-paid path with an optional USDC fee is also built in.
* **Holder declaration:** every wallet signs a plain-text declaration that includes the statement's fingerprint (`src/lib/declaration.ts`).
* **Verification:** the check page only accepts records issued under Avowry's credential, schema and signer, then compares fingerprints and checks the declaration and wallet commitment in the browser.
* **Live confirmation:** the holder signs a short challenge, and the reviewer's browser checks the signature itself (`src/lib/challenge.ts`).
* **Withdrawal:** closes the attestation, and the rent comes back.
* **Solana Actions and Blinks:** `/actions.json` maps the statement, request and live check links to Actions under `/api/actions/*` (spec 2.4, CORS headers included). The live check is a sign-message Action: the Blink client gets the exact challenge text, the holder signs it, and the callback checks the ed25519 signature before the reviewer's page turns green. Any Blink client can render them, and each link still opens as a normal page in any browser. Unfurling inside X also needs the domain in Dialect's registry, which was offline (dial.to paused by its owner) when we checked on 13 December 2026.
* **Mainnet and devnet:** a switch in the app chooses where new statements are recorded. Mainnet is for real statements, devnet is free for testing. The same credential and schema addresses exist on both, and the check page finds a statement on either network by itself.
* **Wallets:** Phantom, Solflare, Backpack, Coinbase Wallet, Trust, Ledger and any other Wallet Standard wallet. Installed wallets are marked as installed. On Android, Solana Mobile Wallet Adapter shows up as "Wallet on this phone" (Seeker included), and on other phones the picker opens Avowry inside the Phantom or Solflare app.
* **Ethereum and Base wallets:** proven with `personal_sign` and checked with viem. Solana stays the place where every statement is recorded and checked. Native ETH counts towards today's value only, because its daily history isn't rebuilt.
* **Native SOL history:** read through the Helius enhanced transactions API when a Helius RPC URL is set (100 transactions per call), with plain Solana RPC as the fallback.

## Safe and private by design

* Holders only ever sign messages. Scammers ask for crypto proof of funds and then drain wallets with a transaction approval. Avowry never asks for one.
* Names and wallet addresses stay in the PDF. Only a salted fingerprint of the wallet list goes on chain.
* Statements expire after 30 days and can be withdrawn any time.
* Free issuing has limits per wallet, per connection and per day, and pauses on mainnet before the issuer wallet runs low. Samples, sign-ins, live checks, requests and feedback are rate limited too. Connection addresses are hashed, never stored.
* Very busy wallets never time out: if a wallet's whole history can't be read in time, earlier days count as zero (never guessed) and the statement says how far back it got.
* A reviewer's private link keeps its key after the `#`, so browsers never send it to any server, and only a hash of it is stored.
* Still held keeps the statement's wallet list on the server only for as long as the statement is valid, never returns it to the check page, and deletes it when the statement expires or is withdrawn. The daily job is protected by a secret (`CRON_SECRET`).

## How we calculate

* **If sold now:** sell into exchange order books first, at 2% below market up to the reported 2% depth. Anything left is sold into Solana pool liquidity, treated as one constant product pool: proceeds = (R/2 × V) / (R/2 + V).
* **Held every day:** start from today's balance and undo every later transfer to get each day's closing balance, priced with that day's CoinGecko price. It errs low: missing prices and gaps count as zero, and each gap is listed.
* **Where it came from:** the newest deposits explain today's balance first. Whatever is left was held before the period.
* **Worst month of the past year:** for each asset, the largest fall from one daily close to the close 28 days later, over the last 365 days of CoinGecko prices, applied to its if-sold-now value. It's a record of what already happened, not a forecast.
* **Ready by:** the ready date is today plus the days the rule still needs (the full period after a top-up). The top-up is the rule amount minus what the rule counts today. The bad-month buffer applies the worst-month fall to the counted assets: the stablecoins to add are the gap, and the crypto to move into stablecoins is the gap divided by the share each moved unit saves.
* **Still held:** once a day, the statement's wallets are read again and valued at CoinGecko prices. Only the asset types the rule accepts count toward it. Look-alikes never count.

The full write-up is on the site at `/methodology`.

## Visa rules

UK Student (London and outside London), UK Skilled Worker, UK Visitor and UK partner visa on savings alone (£88,500 held for 6 months, from Appendix FM) from GOV.UK; student funds for Canada (canada.ca), Australia (Home Affairs) and New Zealand (Immigration New Zealand); the US F-1 student visa, where the US sets no fixed figure so the holder enters their I-20 amount; and the Schengen reference amounts for France, Germany, Spain, Italy, the Netherlands, Portugal, Belgium, Croatia, Czechia, Denmark, Estonia, Greece, Hungary, Latvia, Lithuania, Luxembourg, Malta, Poland, Romania, Slovakia, Slovenia, Sweden and Switzerland from the European Commission table dated 8 June 2026 (adult rates). Austria, Cyprus and Finland decide case by case, and the table's wording for Bulgaria, Liechtenstein and Norway is too loose to compute, so those are left out rather than guessed. Each rule carries its source link and the date it was checked (`src/lib/requirements.ts`).

## Run it yourself

You need Node 20 or later and a CoinGecko API key with Analyst access (free for Long Tail builders at https://tally.so/r/4arjxO).

```bash
git clone https://github.com/angelraph/avowry.git
cd avowry
npm install
cp .env.example .env.local      # add COINGECKO_API_KEY and AVOWRY_SECRET
npm run setup:issuer            # creates the issuer key, SAS credential and schema on devnet
npm run setup:issuer -- --network mainnet   # the same on mainnet, once the issuer holds about 0.01 SOL
npm run dev                     # http://localhost:3000
```

The first run of `setup:issuer` writes a new issuer key to `.env.local` and prints its address. Fund it with devnet SOL at https://faucet.solana.com, then run the command again.

Other commands:

```bash
npm test                         # unit tests: engine, visa rules, asset classes, SAS encoding
npm run typecheck
npm run build
npx tsx scripts/e2e.ts           # full flow against a running server, on devnet (set CRON_SECRET to also test the daily Still held run)
npx tsx scripts/e2e.ts http://localhost:3000 mainnet   # the same on mainnet (withdraws at the end, so the rent comes back)
npm run sweep -- --to <your wallet> --network mainnet  # send the issuer's spare SOL back to you
npx tsx scripts/live-check.ts <wallet> 28 gbp uk-student-london
```

### Environment

See `.env.example`. The CoinGecko key and the issuer key are only read on the server and never reach the browser. For live checks across several server instances (as on Vercel), connect an Upstash Redis database through the Vercel Marketplace; the app reads its KV_REST_API_URL and KV_REST_API_TOKEN. Without it, live checks use memory, which is fine for one server. Set SOLANA_RPC_URL to a Helius URL for fast, complete native SOL history. Set CRON_SECRET to any random string: Vercel runs the daily Still held job from `vercel.json` and sends it as a Bearer token.

The issuer key is a normal Solana private key. You can import it into Phantom or Solflare to see its balance, and `npm run sweep` sends spare SOL back to any address you choose. Keep only a small balance in it.

## Project layout

```
src/app/(site)       landing page, how it works, reviewers, security, pricing, FAQ, rules, methodology, legal
src/app/(app)        holder dashboard, statement builder, my statements
src/app/(verify)     reviewer check page and the holder's live confirm page
src/app/api          wallet proofs, statement stream, sample, attest, verify, live re-check, challenges, withdraw, market
src/lib/engine       if sold now, held every day, where it came from, statement and fingerprint (pure, tested)
src/lib              CoinGecko client, Solana reads, SAS, asset classes, visa rules, declaration, PDF
scripts              issuer setup, live data check, end to end test
```

## Honest limits

* CoinGecko's balance endpoint returns a wallet's 50 largest holdings. The statement says so when it applies.
* Very busy wallets: only the most recent native SOL transactions are read. The statement says so.
* The holder's name is declared, not checked against ID. Reviewers are told to compare it with the passport.
* Mainnet statements lock about 0.002 SOL of rent each, paid by Avowry and returned when a statement is withdrawn.
* A statement is evidence for a reviewer to weigh. It isn't a bank letter or financial advice.

Data by CoinGecko API.
