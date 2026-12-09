// Avowry method (not a CoinGecko field): what today's funds would be worth if each
// asset fell as much as it did in its worst four weeks of the past year, using
// CoinGecko daily closes. A record of past moves, not a forecast.
import { DAY } from "./seasoning";
import type { AssetClassId, PriceHistory, StressResult } from "../types";

export const STRESS_WINDOW_DAYS = 28;
export const STRESS_LOOKBACK_DAYS = 365;
/** Fewer daily closes than this and the year can't be judged fairly. */
const MIN_DAYS = 180;

export interface StressItem {
  symbol: string;
  cls: AssetClassId;
  realisableUsd: number;
  /** key into the price history (token address, wrapped SOL for native SOL) */
  key: string;
}

/**
 * The largest fall from one daily close to the close 28 days later, over the year.
 * Returns a fraction (-0.31 = fell 31%) and the day it started, 0 if it never fell,
 * or null when there isn't enough history.
 */
export function worstFall(
  series: Map<number, number> | undefined,
  now: number,
  windowDays = STRESS_WINDOW_DAYS,
  lookbackDays = STRESS_LOOKBACK_DAYS,
): { fall: number; from: number } | null {
  if (!series) return null;
  const start = now - lookbackDays * DAY;
  const days = [...series.keys()].filter((d) => d >= start && d <= now && series.get(d)! > 0).sort((a, b) => a - b);
  if (days.length < MIN_DAYS) return null;
  let worst = 0;
  let from = days[0];
  for (const d of days) {
    const later = series.get(d + windowDays * DAY);
    if (later === undefined) continue;
    const change = later / series.get(d)! - 1;
    if (change < worst) {
      worst = change;
      from = d;
    }
  }
  return { fall: worst, from };
}

/**
 * Stress result for a set of holdings. Cash equivalents count as no fall; look-alikes
 * are never counted; anything without a year of history counts as zero, never guessed.
 */
export function computeStress(input: {
  items: StressItem[];
  prices: PriceHistory;
  now: number;
  usdToFiat: number;
  /** when a funds rule applies: its amount, accepted classes and units per USD */
  rule?: { requiredAmount: number; accepted: AssetClassId[]; usdToRule: number; currency: string } | null;
}): StressResult | null {
  const items = input.items.filter((i) => i.cls !== "lookalike" && i.realisableUsd >= 1);
  if (!items.length) return null;
  const falls: StressResult["falls"] = [];
  const noHistory: string[] = [];
  let todayUsd = 0;
  let stressedUsd = 0;
  let acceptedStressedUsd = 0;
  for (const i of items) {
    todayUsd += i.realisableUsd;
    let after: number;
    if (i.cls === "cash") after = i.realisableUsd;
    else {
      const w = worstFall(input.prices.get(i.key), input.now);
      if (!w) {
        noHistory.push(i.symbol);
        after = 0;
      } else {
        after = i.realisableUsd * (1 + w.fall);
        falls.push({ symbol: i.symbol, fallPct: round1(w.fall * 100), from: w.from, valueUsd: round2(i.realisableUsd) });
      }
    }
    stressedUsd += after;
    if (input.rule?.accepted.includes(i.cls)) acceptedStressedUsd += after;
  }
  falls.sort((a, b) => b.valueUsd - a.valueUsd);
  const r = input.rule;
  return {
    windowDays: STRESS_WINDOW_DAYS,
    lookbackDays: STRESS_LOOKBACK_DAYS,
    todayUsd: round2(todayUsd),
    stressedUsd: round2(stressedUsd),
    stressedFiat: round2(stressedUsd * input.usdToFiat),
    falls: falls.slice(0, 5),
    noHistory: [...new Set(noHistory)],
    rule:
      r && r.requiredAmount > 0
        ? {
            currency: r.currency,
            requiredAmount: r.requiredAmount,
            stressedAmount: round2(acceptedStressedUsd * r.usdToRule),
            stillMeets: acceptedStressedUsd * r.usdToRule >= r.requiredAmount,
          }
        : null,
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;
