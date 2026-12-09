// Orchestrates all data fetching for a statement (server only).
import { randomBytes } from "node:crypto";
import { CoinGecko } from "./coingecko";
import { nativeSolHistory, type NativeHistory } from "./solana";
import { buildStatement, walletCommitment, type ClassInfo } from "./engine/statement";
import { DAY } from "./engine/seasoning";
import { STRESS_LOOKBACK_DAYS } from "./engine/stress";
import { classify, type CoinMeta, type RwaRef } from "./assetClass";
import { ruleById, type RequirementInput } from "./requirements";
import { exchangeFor } from "./exchanges";
import { isEvmAddress, networkName } from "./chains";
import type { TokenPnl, TokenRisk } from "./types";
import type { Disclosure, Holding, NativeDelta, Purpose, Trade, Transfer } from "./types";

export interface BuildRequest {
  wallets: string[];
  fiat: string;
  purpose: Purpose;
  disclosure: Disclosure;
  seasoningDays: number;
  labels: Record<string, string>;
  requirement?: RequirementInput | null;
  reviewerLanguage?: "en" | "fr" | "de" | "es" | "it" | "nl" | "pt";
}

/** Short, human wording for a data-source failure (never a raw JSON dump). */
export function friendly(e: Error): string {
  const m = e.message ?? "";
  if (/429|too many/i.test(m)) return "the data service was busy";
  if (/timeout|timed out|ETIMEDOUT|fetch failed/i.test(m)) return "the data service didn't answer in time";
  if (/40[13]/.test(m)) return "access was refused";
  return m.replace(/s+/g, " ").slice(0, 80);
}

export type Progress = (step: string, done: number, total: number) => void;

async function settle<T>(p: Promise<T>, fallback: T, onError: (e: Error) => void): Promise<T> {
  try {
    return await p;
  } catch (e) {
    onError(e as Error);
    return fallback;
  }
}

const shortDate = (ts: number) =>
  new Date(ts * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export async function buildForWallets(req: BuildRequest, progress: Progress = () => {}) {
  const cg = new CoinGecko();
  const now = Math.floor(Date.now() / 1000);
  const notes: string[] = [];
  const holdings: Holding[] = [];
  const transfers: Transfer[] = [];
  const trades: Trade[] = [];
  const nativeDeltas: NativeDelta[] = [];
  const total = req.wallets.length + 3;
  let step = 0;

  progress("Getting today's exchange rate", step, total);
  const usdToFiat = await cg.usdTo(req.fiat);

  for (const w of req.wallets) {
    if (isEvmAddress(w)) {
      progress(`Reading Ethereum-style wallet ${w.slice(0, 6)}…${w.slice(-4)} across EVM networks`, ++step, total);
      const short = `${w.slice(0, 6)}…`;
      const bal = await cg.balances(w);
      holdings.push(...bal);
      const nets = [...new Set(bal.filter((b) => (b.valueUsd ?? 0) >= 1).map((b) => b.network ?? "eth"))];
      const per = await Promise.all(
        nets.map((n) =>
          Promise.all([
            settle(cg.transfers(w, req.seasoningDays, now, n), [] as Transfer[], (e) =>
              notes.push(`Token transfers on ${networkName(n)} for ${short} could not be read (${friendly(e)}).`),
            ),
            settle(cg.trades(w, req.seasoningDays, now, n), [] as Trade[], (e) =>
              notes.push(`Trades on ${networkName(n)} for ${short} could not be read (${friendly(e)}).`),
            ),
          ]),
        ),
      );
      for (const [tr, td] of per) {
        transfers.push(...tr);
        trades.push(...td);
      }
      if (bal.some((b) => b.isNative && (b.valueUsd ?? 0) >= 1))
        notes.push(`Native coins (like ETH) in ${short} have no daily history in CoinGecko's data yet, so they count toward today's value but not toward the held-every-day figure.`);
      continue;
    }
    progress(`Reading wallet ${w.slice(0, 4)}…${w.slice(-4)}: holdings, transfers and trades`, ++step, total);
    const short = `${w.slice(0, 4)}…`;
    const [bal, tr, td, native] = await Promise.all([
      cg.balances(w),
      settle(cg.transfers(w, req.seasoningDays, now), [] as Transfer[], (e) =>
        notes.push(`Token transfers for ${short} could not be read (${friendly(e)}); daily balances may count low.`),
      ),
      settle(cg.trades(w, req.seasoningDays, now), [] as Trade[], (e) =>
        notes.push(`Trades for ${short} could not be read (${friendly(e)}); some purchases may show as received.`),
      ),
      settle(nativeSolHistory(w, now - req.seasoningDays * DAY), { deltas: [] as NativeDelta[], truncated: false } as NativeHistory, (e) =>
        notes.push(`Native SOL history for ${short} could not be read (${friendly(e)}); SOL counts from swaps only.`),
      ),
    ]);
    holdings.push(...bal);
    transfers.push(...tr);
    trades.push(...td);
    nativeDeltas.push(...native.deltas);
    if (native.truncated) {
      const since = native.knownSince;
      for (const h of bal) if (h.isNative && since) h.knownSince = since;
      notes.push(
        since
          ? `Wallet ${short} has very many SOL transactions. Its SOL history was read back to ${shortDate(since)}; earlier days count its SOL as zero.`
          : `Wallet ${short} has very many SOL transactions; only the most recent were read.`,
      );
    }
  }

  // very busy wallets: anything older than the history we could read counts as zero, never guessed
  for (const [k, since] of cg.knownSince) {
    const [w, net] = k.split(":");
    const hit = holdings.filter((h) => h.wallet === w && !h.isNative && (h.network ?? "solana") === net);
    for (const h of hit) h.knownSince = Math.max(h.knownSince ?? 0, since);
    if (hit.length)
      notes.push(
        `Wallet ${w.slice(0, 6)}… has more token transfers on ${networkName(net)} than can be read in one go. History was read back to ${shortDate(since)}; earlier days count those tokens as zero.`,
      );
  }

  progress("Checking what each asset is and how much of it could be sold", ++step, total);
  const listedIds = [
    ...new Set(holdings.filter((h) => h.coingeckoId && (h.valueUsd ?? 0) >= 1).map((h) => h.coingeckoId!)),
  ];
  const [metas, depths, rwas] = await Promise.all([
    Promise.all(listedIds.map((id) => settle(cg.coinMeta(id), { categories: [], rank: null } as CoinMeta, () => {}))),
    Promise.all(listedIds.map((id) => settle(cg.exchangeDepth(id), 0, () => {}))),
    settle(cg.rwaList(), [] as RwaRef[], () => {}),
  ]);
  const metaById = new Map(listedIds.map((id, i) => [id, metas[i]]));
  const depthById = new Map(listedIds.map((id, i) => [id, depths[i]]));
  for (const h of holdings) if (h.coingeckoId) h.exchangeDepthUsd = depthById.get(h.coingeckoId) ?? null;

  // daily prices load in parallel with cost and safety lookups
  // a full year, so the price-fall check can find each asset's worst month (one call per asset either way)
  const pricesPromise = cg.priceHistory(holdings, Math.max(req.seasoningDays, STRESS_LOOKBACK_DAYS), now);
  progress("Looking up what each holding cost and how safe small tokens are", step, total);
  const WSOL = "So11111111111111111111111111111111111111112";
  const speculative = holdings.filter(
    (h) => !h.isNative && (h.valueUsd ?? 0) >= 1 && classify(h, h.coingeckoId ? metaById.get(h.coingeckoId) : undefined, rwas).cls === "speculative",
  );
  const trackedIds = holdings
    .filter((h) => (h.valueUsd ?? 0) >= 1)
    .map((h) => classify(h, h.coingeckoId ? metaById.get(h.coingeckoId) : undefined, rwas).tracks?.id)
    .filter((x): x is string => !!x);
  const [pnls, risks, holderShares, rwaAvg] = await Promise.all([
    Promise.all(req.wallets.map((w) => settle(cg.pnl(w), [] as TokenPnl[], () => {}))),
    Promise.all(speculative.map(async (h) => [h, await settle(cg.tokenInfo(h.address, h.network ?? "solana"), null, () => {})] as const)),
    Promise.all(speculative.map((h) => settle(cg.top10Share(h.address, h.network ?? "solana"), null, () => {}))),
    settle(cg.rwaPrices(trackedIds), new Map<string, number>(), () => {}),
  ]);
  const top10By = new Map(speculative.map((h, i) => [h, holderShares[i]]));
  for (const h of holdings) {
    const id = classify(h, h.coingeckoId ? metaById.get(h.coingeckoId) : undefined, rwas).tracks?.id;
    if (id && rwaAvg.has(id)) h.tokenizedAvgUsd = rwaAvg.get(id)!;
  }
  const pnlBy = new Map(pnls.flat().map((p) => [`${p.wallet}:${p.address}`, p]));
  for (const h of holdings) {
    const p = pnlBy.get(`${h.wallet}:${h.isNative ? WSOL : h.address}`) ?? pnlBy.get(`${h.wallet}:${h.address}`);
    if (p && p.totalBuyCount > 0 && p.averageBuyPriceUsd > 0) h.avgBuyUsd = p.averageBuyPriceUsd;
  }
  for (const [h, info] of risks) {
    if (!info) continue;
    const flags: string[] = [];
    // CoinGecko answers "yes", "no" or an authority address
    const live = (v: unknown) => typeof v === "string" && v !== "" && v.toLowerCase() !== "no" && v.toLowerCase() !== "null";
    if (live(info.mint_authority)) flags.push("Its issuer can still create more of it");
    if (live(info.freeze_authority)) flags.push("Its issuer can freeze holders' balances");
    if (typeof info.gt_score === "number" && info.gt_score < 30) flags.push("Low trust score on GeckoTerminal");
    const top10 = top10By.get(h) ?? null;
    if (top10 !== null && top10 >= 50) flags.push(`The 10 largest wallets hold ${Math.round(top10)}% of its supply`);
    h.risk = { gtScore: typeof info.gt_score === "number" ? Math.round(info.gt_score) : null, flags, top10Pct: top10 } as TokenRisk;
  }

  progress("Pricing every day of the period", ++step, total);
  const prices = await pricesPromise;

  // requirement currency: the rule's own, or (for rental/custom) the statement currency
  let usdToRequirement = usdToFiat;
  let requirement = req.requirement ?? null;
  if (requirement) {
    const rule = ruleById(requirement.ruleId);
    if (!rule) requirement = null;
    else {
      const cur = rule.needs.includes("amount") ? (requirement.currency ?? req.fiat) : rule.currency;
      requirement = { ...requirement, currency: cur };
      usdToRequirement = cur === req.fiat ? usdToFiat : await cg.usdTo(cur);
    }
  }

  const salt = randomBytes(16).toString("hex");
  const commitment = { salt, hash: await walletCommitment(req.wallets, salt) };

  progress("Writing the statement", ++step, total);
  const statement = buildStatement({
    wallets: req.wallets,
    holdings,
    transfers,
    trades,
    nativeDeltas,
    prices,
    usdToFiat,
    fiat: req.fiat,
    purpose: req.purpose,
    disclosure: req.disclosure,
    seasoningDays: req.seasoningDays,
    labels: req.labels,
    notes,
    now,
    walletCommitment: commitment,
    classify: (h): ClassInfo => {
      const c = classify(h, h.coingeckoId ? metaById.get(h.coingeckoId) : undefined, rwas);
      return {
        cls: c.cls,
        label: c.label,
        tracks: c.tracks ? { name: c.tracks.name, symbol: c.tracks.symbol, assetType: c.tracks.assetType } : null,
      };
    },
    requirement,
    usdToRequirement,
    reviewerLanguage: req.reviewerLanguage ?? "en",
  });

  // senders the holder may want to name (e.g. their exchange account), largest first
  const own = new Set(req.wallets);
  const senders = new Map<string, number>();
  for (const t of transfers)
    if (t.direction === "in" && !own.has(t.from) && !req.labels[t.from] && !exchangeFor(t.from))
      senders.set(t.from, (senders.get(t.from) ?? 0) + 1);

  return {
    statement,
    calls: cg.calls,
    unnamedSenders: [...senders.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([address, count]) => ({ address, count })),
  };
}
