export interface FaqItem {
  q: string;
  a: string;
}

export const FAQ_GROUPS: { title: string; items: FaqItem[] }[] = [
  {
    title: "The basics",
    items: [
      {
        q: "What is Avowry?",
        a: "Avowry turns your Solana wallets into a statement of funds that a visa officer, bank or landlord can check for themselves. It shows what you hold today, what it would fetch if you sold it, the lowest amount you held on any day in the period, and where the money came from.",
      },
      {
        q: "Who is it for?",
        a: "Anyone who keeps real savings in crypto and gets asked to prove it. Students applying for a UK visa, travellers applying for a Schengen visa, people renting a flat, freelancers paid in stablecoins, and anyone cashing out who needs to show their bank where the money came from.",
      },
      {
        q: "How much does it cost?",
        a: "Making and sharing a statement is free for holders. We pay the small Solana network fee to record it. Checking a statement is always free and never needs an account.",
      },
      {
        q: "What is the difference between mainnet and devnet?",
        a: "Mainnet is the real Solana network, so statements recorded there are the ones to send to an embassy or a bank. Devnet is Solana's free test network, handy for trying Avowry out. Both use the same live prices. You pick one with the switch in the app, and the check page finds a statement on either.",
      },
      {
        q: "Can the reviewer see if the money moves after the statement?",
        a: "Yes. That's Still held. Once a statement is issued, Avowry reads the same wallets again every day from public data, for as long as the statement is valid. The check page shows a strip with one bar per day and says plainly whether the funds stayed above the required amount, or the exact day they fell below it. You don't sign anything for this, and nothing can be moved by it. Withdraw the statement and the daily checks stop.",
      },
      {
        q: "What is the worst-month check?",
        a: "For each thing you hold, Avowry looks at the last 365 days of CoinGecko prices and finds its biggest fall over any 4 weeks. It applies that fall to what your holdings would fetch today and tells the reviewer whether you'd still meet the rule. Stablecoins count as no fall, and anything with less than a year of prices counts as zero. It's a record of what already happened, not a forecast.",
      },
      {
        q: "What is Ready by?",
        a: "When you build a statement for a rule, Avowry tells you when you meet it. If you have enough but it arrived recently, you get the date you qualify, as long as the money stays put. If you are short, you see exactly how much to add and the date you would be ready after that. It also checks whether a month like the worst of the past year would push you under, and how much to keep in stablecoins to be safe. You can add the date to your calendar. Only you see this, never the reviewer.",
      },
      {
        q: "Who accepts an Avowry statement?",
        a: "It is independent evidence, not a bank statement, and the person reviewing it decides how much weight to give it. It suits reviewers who ask about crypto holdings directly: landlords, schools, OTC desks, lenders and border checks that want to see you can support your stay. Some visas, like UK student visas, ask for a bank statement. There, use Ready by to plan when to move the money into your account so it is held for the full 28 days, and send the Avowry statement alongside to show where the money came from.",
      },
      {
        q: "Do I need to be technical?",
        a: "No. If you can connect a wallet like Phantom or Solflare and tap Sign, you can make a statement in about two minutes. The person checking it doesn't need to know anything about crypto at all.",
      },
      {
        q: "Which wallets can I use?",
        a: "Any Solana wallet: Phantom, Solflare, Backpack, Coinbase Wallet, Trust, Ledger and more. On an Android phone, including the Solana Seeker, your phone's own wallet works too. You can also add Ethereum and Base wallets from MetaMask, Rabby or Coinbase Wallet to the same statement. The statement itself is always recorded on Solana.",
      },
    ],
  },
  {
    title: "Safety and privacy",
    items: [
      {
        q: "Can Avowry move or touch my funds?",
        a: "No. You only ever sign plain text messages, never a transaction. A signed message can't send tokens, approve spending or change anything in your wallet. If any site asks you to approve a transaction to prove your funds, that's a scam. Close it.",
      },
      {
        q: "What ends up on the blockchain?",
        a: "Only a fingerprint of your statement, the headline figures, the expiry date and a sealed fingerprint of your wallet list. Your wallet addresses and your name are never written on chain. They live only inside the PDF you choose to share.",
      },
      {
        q: "Who can see my statement?",
        a: "Only people you give the PDF to. The verification link on its own shows that a genuine statement exists and its headline figures. To see the wallets and the full breakdown, the reviewer needs the PDF itself.",
      },
      {
        q: "Can I take a statement back?",
        a: "Yes. You can withdraw a statement at any time from your dashboard. Its link will immediately show it as no longer valid. Statements also expire on their own after 30 days.",
      },
    ],
  },
  {
    title: "The numbers",
    items: [
      {
        q: "Where do the prices come from?",
        a: "Every price comes from CoinGecko, which covers more than 21,000 coins and millions of on-chain tokens, including tokenized stocks and gold. Historical prices for each day come from CoinGecko too.",
      },
      {
        q: "What does “if sold now” mean?",
        a: "It's an honest estimate of what you'd actually get if you sold everything today. Big coins can be sold on exchanges with little price impact. Small tokens can't, so we work out the price drop a sale of your size would cause using real order book depth and pool liquidity.",
      },
      {
        q: "What does “held every day” mean?",
        a: "It's the lowest value your wallets held at the end of any day in the period you choose. Visa rules care about this, not just today's balance. The UK, for example, asks to see the money held for 28 days in a row.",
      },
      {
        q: "Why is one of my tokens counted as zero?",
        a: "Usually because it's a look-alike: a token using a famous name like BTC or USDC that isn't the real thing. Scammers airdrop these to make wallets look richer. We also count tokens with no market price as zero rather than guessing.",
      },
      {
        q: "Where does “bought for” come from?",
        a: "From CoinGecko's record of the average price this wallet paid for each token. It only appears where that price is known, and the statement says what share of the total it covers. Tokens that arrived as transfers have no purchase price, so we leave them out rather than guess.",
      },
      {
        q: "Can the reviewer read it in their own language?",
        a: "Yes. You can add the summary in French, German, Spanish, Italian, Dutch or Portuguese, and the reviewer can switch languages on the check page. The English text stays the version that counts.",
      },
      {
        q: "Do you check every visa in the world?",
        a: "Not yet. Today we check the UK Student, Skilled Worker, Visitor and partner (savings) rules, the published Schengen amounts for France, Germany, Spain, Italy, the Netherlands, Portugal and Belgium, and student funds for Canada, Australia and New Zealand. For a US student visa you enter the amount on your I-20, because the US sets no fixed figure. Each rule links to the official page it came from. For anything else you can enter the amount you were asked for.",
      },
    ],
  },
  {
    title: "For reviewers",
    items: [
      {
        q: "How do I check a statement I was given?",
        a: "Scan the QR code on the PDF or open the link printed under it, then drop the PDF onto the page. We confirm it hasn't been changed by a single character, who declared it, and which wallets it covers. No account and no wallet needed.",
      },
      {
        q: "Can I ask an applicant for a statement?",
        a: "Yes, and it's the easiest way. Open Ask for proof of funds, choose the rule and the details you need, and send the applicant the link. Their statement comes back to your private page, already checked against what you asked for. No account needed on either side.",
      },
      {
        q: "How do I know the person in front of me is the holder?",
        a: "Press “Ask the holder to confirm now” on the check page. The holder scans a code with their phone wallet and signs a short message. Your page turns green within seconds, and the signature is checked in your own browser.",
      },
      {
        q: "Will I know if the money moves after I accept the statement?",
        a: "Yes. Avowry checks the same wallets once a day while the statement is valid. If the funds fall below your rule, your private request page shows a warning at the top, and the check page shows the exact day.",
      },
      {
        q: "Can I share an Avowry link on X?",
        a: "Yes. Avowry links work as Solana Blinks: a statement link shows whether it is genuine and still held, a request link has a Make my statement button, and a live check lets the holder sign right there. None of them can ask for a transaction.",
      },
      {
        q: "Is this a bank statement?",
        a: "No. It's independent evidence built from public blockchain records and market data, sealed so it can't be edited. Like any document, you decide how much weight to give it. The name on it is declared by the holder, so compare it with their ID.",
      },
    ],
  },
];

export const TOP_FAQ: FaqItem[] = [
  FAQ_GROUPS[1].items[0],
  FAQ_GROUPS[0].items[2],
  FAQ_GROUPS[1].items[1],
  FAQ_GROUPS[2].items[1],
  FAQ_GROUPS[3].items[1],
  FAQ_GROUPS[2].items[4],
];
