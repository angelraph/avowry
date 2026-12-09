// "Still held" (server only): after a statement is issued, Avowry re-reads the same
// wallets once a day from public data and records whether the funds are still there.
// Nothing for the holder to sign; the record lives until the statement expires.
import { CoinGecko } from "./coingecko";
import { classify, type CoinMeta } from "./assetClass";
import { DEFAULT_ACCEPTED } from "./requirements";
import { delKey, getJson, setAdd, setMembers, setJson, setRemove } from "./store";
import { dayOf, recordDay, type WatchEntry } from "./watchDays";
import type { Statement } from "./types";

export const WATCH_LIST = "avowry:watchlist";
export const watchKey = (attestation: string) => `avowry:watch:${attestation}`;
/** Re-check on page view when the last check is older than this. */
export const STALE_SEC = 6 * 3600;

const ttlFor = (e: Pick<WatchEntry, "expiresAt">) => Math.max(3600, e.expiresAt - Math.floor(Date.now() / 1000) + 7 * 86_400);

export async function loadWatch(attestation: string): Promise<WatchEntry | null> {
  return getJson<WatchEntry>(watchKey(attestation));
}

export async function saveWatch(e: WatchEntry): Promise<void> {
  await setJson(watchKey(e.attestation), e, ttlFor(e));
}

export async function dropWatch(attestation: string): Promise<void> {
  await Promise.all([delKey(watchKey(attestation)), setRemove(WATCH_LIST, attestation)]);
}

export async function watchedIds(): Promise<string[]> {
  return setMembers(WATCH_LIST);
}

/** Starts the daily record for a freshly issued statement; day one is the statement itself. */
export async function startWatch(statement: Statement, attestation: string, cluster: string): Promise<WatchEntry> {
  const r = statement.requirement;
  const rule =
    r && r.requiredAmount > 0
      ? { title: r.title, currency: r.currency, requiredAmount: r.requiredAmount, accepted: r.accepted?.length ? r.accepted : DEFAULT_ACCEPTED }
      : null;
  const now = statement.issuedAt;
  const e: WatchEntry = {
    attestation,
    cluster,
    wallets: [...statement.wallets],
    fiat: statement.fiat,
    issuedAt: statement.issuedAt,
    expiresAt: statement.expiresAt,
    baselineFiat: statement.totals.marketFiat,
    rule,
    days: [
      {
        day: dayOf(now),
        at: now,
        valueFiat: statement.totals.marketFiat,
        ruleAmount: r && rule ? r.heldAmount : null,
        meets: r && rule ? r.heldAmount >= rule.requiredAmount : null,
      },
    ],
    lastChecked: now,
  };
  await saveWatch(e);
  await setAdd(WATCH_LIST, attestation);
  return e;
}

/** Reads today's balances for the statement's wallets and adds today's record. */
export async function recheck(e: WatchEntry, cg = new CoinGecko()): Promise<WatchEntry> {
  const now = Math.floor(Date.now() / 1000);
  const [rate, rwas, ...balances] = await Promise.all([
    cg.usdTo(e.fiat),
    cg.rwaList().catch(() => []),
    ...e.wallets.map((w) => cg.balances(w)),
  ]);
  const holdings = balances.flat();
  const ids = [...new Set(holdings.filter((h) => h.coingeckoId && (h.valueUsd ?? 0) >= 1).map((h) => h.coingeckoId!))];
  const metas = await Promise.all(ids.map((id) => cg.coinMeta(id).catch(() => ({ categories: [], rank: null }) as CoinMeta)));
  const metaById = new Map(ids.map((id, i) => [id, metas[i]]));

  let totalUsd = 0;
  let acceptedUsd = 0;
  for (const h of holdings) {
    const v = h.valueUsd ?? 0;
    if (v <= 0) continue;
    const c = classify(h, h.coingeckoId ? metaById.get(h.coingeckoId) : undefined, rwas).cls;
    if (c === "lookalike") continue;
    totalUsd += v;
    if (e.rule?.accepted.includes(c)) acceptedUsd += v;
  }
  let ruleAmount: number | null = null;
  let meets: boolean | null = null;
  if (e.rule) {
    const toRule = e.rule.currency === e.fiat ? rate : await cg.usdTo(e.rule.currency);
    ruleAmount = Math.round(acceptedUsd * toRule * 100) / 100;
    meets = ruleAmount >= e.rule.requiredAmount;
  }
  const next: WatchEntry = {
    ...e,
    days: recordDay(e.days, { day: dayOf(now), at: now, valueFiat: Math.round(totalUsd * rate * 100) / 100, ruleAmount, meets }),
    lastChecked: now,
  };
  await saveWatch(next);
  return next;
}
