import {
  NATIVE_SOL,
  WRAPPED_SOL,
  type Holding,
  type NativeDelta,
  type PriceHistory,
  type SeasoningResult,
  type Transfer,
} from "../types";

export const DAY = 86_400;

export function dayStart(ts: number): number {
  return Math.floor(ts / DAY) * DAY;
}

/** Price for a token on a UTC day, looking back up to 3 days for a gap. */
export function priceOn(prices: PriceHistory, token: string, day: number): number | null {
  const key = token === NATIVE_SOL ? WRAPPED_SOL : token;
  const series = prices.get(key);
  if (!series) return null;
  for (let back = 0; back <= 3; back++) {
    const p = series.get(day - back * DAY);
    if (p !== undefined) return p;
  }
  return null;
}

/**
 * Avowry method (not a CoinGecko field): the lowest end-of-day value the holder
 * kept across the window. Visa and bank rules ask for exactly this
 * (e.g. funds held for 28 consecutive days).
 *
 * Balances are rebuilt backwards from today's balance by undoing every later
 * transfer. Conservative by design: tokens sold during the window and tokens
 * CoinGecko can't value today count as 0, and a day with no price counts as 0.
 */
export function computeSeasoning(input: {
  holdings: Holding[];
  transfers: Transfer[];
  nativeDeltas: NativeDelta[];
  prices: PriceHistory;
  days: number;
  now: number;
  /** Optional grouping (e.g. asset class) to also return a daily series per group. */
  groupOf?: (h: Holding) => string;
  /** Holdings below this value today are ignored in gap notes (dust). */
  dustUsd?: number;
}): SeasoningResult & { byGroup: Record<string, number[]> } {
  const { holdings, transfers, nativeDeltas, prices, days, now, groupOf } = input;
  const dust = input.dustUsd ?? 1;
  const byGroup: Record<string, number[]> = {};
  const gaps = new Set<string>();
  const today = dayStart(now);
  const firstDay = today - (days - 1) * DAY;

  const tracked = holdings.filter((h) => h.valueUsd !== null && h.valueUsd > 0);

  // signed deltas per wallet+token
  const deltas = new Map<string, { ts: number; d: number }[]>();
  const key = (w: string, t: string) => `${w}:${t}`;
  for (const t of transfers) {
    const k = key(t.wallet, t.token);
    if (!deltas.has(k)) deltas.set(k, []);
    deltas.get(k)!.push({ ts: t.timestamp, d: t.direction === "in" ? t.amount : -t.amount });
  }
  for (const n of nativeDeltas) {
    const k = key(n.wallet, NATIVE_SOL);
    if (!deltas.has(k)) deltas.set(k, []);
    deltas.get(k)!.push({ ts: n.timestamp, d: n.deltaSol });
  }

  const series: { day: number; valueUsd: number }[] = [];
  for (let day = firstDay; day <= today; day += DAY) {
    const dayEnd = day + DAY;
    const idx = series.length;
    let total = 0;
    for (const h of tracked) {
      // without daily history we only know today's amount, so past days count it as 0
      if (h.historyUnknown && day !== today) continue;
      if (h.knownSince && dayEnd < h.knownSince) continue;
      let amount = h.amount;
      if (dayEnd <= now) {
        for (const e of deltas.get(key(h.wallet, h.address)) ?? []) {
          if (e.ts >= dayEnd) amount -= e.d;
        }
      }
      if (amount < -1e-9) {
        if ((h.valueUsd ?? 0) >= dust) gaps.add(`${h.symbol}: transfer history is incomplete, so some days count as 0.`);
        amount = 0;
      }
      if (amount <= 0) continue;
      const price = day === today ? h.priceUsd : priceOn(prices, h.address, day);
      if (price === null) {
        if ((h.valueUsd ?? 0) >= dust) gaps.add(`${h.symbol}: no CoinGecko price for some days, so those days count as 0.`);
        continue;
      }
      total += amount * price;
      if (groupOf) {
        const g = groupOf(h);
        (byGroup[g] ??= new Array(days).fill(0))[idx] += amount * price;
      }
    }
    series.push({ day, valueUsd: total });
  }

  let floor = series[0];
  for (const s of series) if (s.valueUsd < floor.valueUsd) floor = s;

  return {
    days,
    floorUsd: floor.valueUsd,
    floorDay: floor.day,
    series,
    gaps: [...gaps],
    byGroup,
  };
}
