// Orchestrates all data fetching for a statement (server only).
import { randomBytes } from "node:crypto";
import { CoinGecko } from "./coingecko";
import { nativeSolHistory } from "./solana";
import { buildStatement, walletCommitment, type ClassInfo } from "./engine/statement";
import { DAY } from "./engine/seasoning";
import { classify, type CoinMeta, type RwaRef } from "./assetClass";
import { ruleById, type RequirementInput } from "./requirements";
import type { Disclosure, Holding, NativeDelta, Purpose, Trade, Transfer } from "./types";

export interface BuildRequest {
  wallets: string[];
  fiat: string;
  purpose: Purpose;
  disclosure: Disclosure;
  seasoningDays: number;
  labels: Record<string, string>;
  requirement?: RequirementInput | null;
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
      settle(nativeSolHistory(w, now - req.seasoningDays * DAY), { deltas: [] as NativeDelta[], truncated: false }, (e) =>
        notes.push(`Native SOL history for ${short} could not be read (${friendly(e)}); SOL counts from swaps only.`),
      ),
    ]);
    holdings.push(...bal);
    transfers.push(...tr);
    trades.push(...td);
    nativeDeltas.push(...native.deltas);
    if (native.truncated)
      notes.push(`Wallet ${short} has very many SOL transactions; only the most recent were read.`);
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

  progress("Pricing every day of the period", ++step, total);
  const prices = await cg.priceHistory(holdings, req.seasoningDays, now);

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
  });

  // senders the holder may want to name (e.g. their exchange account), largest first
  const own = new Set(req.wallets);
  const senders = new Map<string, number>();
  for (const t of transfers)
    if (t.direction === "in" && !own.has(t.from) && !req.labels[t.from]) senders.set(t.from, (senders.get(t.from) ?? 0) + 1);

  return {
    statement,
    calls: cg.calls,
    unnamedSenders: [...senders.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([address, count]) => ({ address, count })),
  };
}
