import type { Holding } from "../types";

/** Price move we accept when selling into exchange order books. */
export const EXCHANGE_SLIPPAGE = 0.02;

/**
 * Avowry method (not a CoinGecko field): what a holding would fetch if sold now.
 *
 * 1. Exchange order books first. CoinGecko's tickers report, for each market,
 *    how many dollars can be sold before the price drops 2% (cost_to_move_down_usd).
 *    Up to that depth the holding is assumed sold at 2% below market.
 * 2. Anything left is sold into Solana pools. Total pool liquidity
 *    (total_reserve_in_usd) is treated as one constant-product pool with half
 *    the reserve on each side: selling value V into side R/2 returns
 *    (R/2)·V / (R/2 + V).
 *
 * Listed coins with neither figure (e.g. native SOL before depth loads) count in
 * full. Unlisted tokens with no liquidity count as 0, never as an estimate.
 */
export function realisableUsd(h: Holding): number {
  if (h.valueUsd === null || h.valueUsd <= 0) return 0;
  const v = h.valueUsd;
  const cex = h.exchangeDepthUsd ?? 0;
  const pool = h.reserveUsd ?? 0;

  if (cex <= 0 && pool <= 0) return h.coingeckoId ? v : 0;

  const viaExchanges = Math.min(v, cex);
  const rest = v - viaExchanges;
  let proceeds = viaExchanges * (1 - EXCHANGE_SLIPPAGE);
  if (rest > 0 && pool > 0) {
    const side = pool / 2;
    proceeds += (side * rest) / (side + rest);
  }
  return proceeds;
}

/** Price impact (0..1) of selling the whole holding, for plain-English copy. */
export function sellImpact(h: Holding): number | null {
  if (h.valueUsd === null || h.valueUsd <= 0) return null;
  return 1 - realisableUsd(h) / h.valueUsd;
}
