import { priceOn, dayStart } from "./seasoning";
import { exchangeFor } from "../exchanges";
import {
  NATIVE_SOL,
  WRAPPED_SOL,
  type Holding,
  type NativeDelta,
  type Origin,
  type PriceHistory,
  type ProvenanceEvent,
  type ProvenanceShare,
  type Trade,
  type Transfer,
} from "../types";

export interface HoldingProvenance {
  wallet: string;
  token: string;
  shares: ProvenanceShare[];
  events: ProvenanceEvent[];
}

const sameToken = (a: string, b: string) =>
  a === b || (a === NATIVE_SOL && b === WRAPPED_SOL) || (a === WRAPPED_SOL && b === NATIVE_SOL);

/**
 * Avowry method (not a CoinGecko field): where today's balance came from.
 *
 * Every inflow in the window is classified: bought (a swap into the token),
 * own_wallet (sent from another wallet the holder proved they control),
 * declared (sender labelled by the holder; shown as their own claim), or
 * received (anyone else). Today's balance is explained by the most recent
 * inflows first; whatever is left was already held before the window began.
 */
export function traceHolding(input: {
  holding: Holding;
  transfers: Transfer[];
  trades: Trade[];
  nativeDeltas: NativeDelta[];
  ownWallets: string[];
  labels: Record<string, string>;
  prices: PriceHistory;
}): HoldingProvenance {
  const { holding: h, transfers, trades, nativeDeltas, ownWallets, labels, prices } = input;
  const own = new Set(ownWallets);
  const buys = trades.filter((t) => t.wallet === h.wallet && sameToken(t.toToken, h.address));
  const buyByTx = new Map(buys.map((t) => [t.txHash, t]));
  const events: ProvenanceEvent[] = [];
  const usedTrades = new Set<string>();

  const classify = (
    txHash: string,
    timestamp: number,
    amount: number,
    sender: string | null,
  ): ProvenanceEvent => {
    const trade = buyByTx.get(txHash);
    if (trade) {
      usedTrades.add(txHash);
      return {
        network: h.network ?? "solana",
        token: h.address,
        symbol: h.symbol,
        timestamp,
        txHash,
        origin: "bought",
        amount,
        valueUsd: trade.volumeUsd,
        counterparty: trade.poolDex,
        label: null,
      };
    }
    const p = priceOn(prices, h.address, dayStart(timestamp));
    const ex = exchangeFor(sender);
    // a verified exchange label beats anything the holder typed
    const label = ex ? ex.exchange : sender ? (labels[sender] ?? null) : null;
    const origin: ProvenanceEvent["origin"] =
      sender && own.has(sender) ? "own_wallet" : ex ? "exchange" : label ? "declared" : "received";
    return {
      network: h.network ?? "solana",
      token: h.address,
      symbol: h.symbol,
      timestamp,
      txHash,
      origin,
      amount,
      valueUsd: p === null ? null : p * amount,
      counterparty: sender,
      label,
    };
  };

  if (h.isNative) {
    for (const n of nativeDeltas) {
      if (n.wallet !== h.wallet || n.deltaSol <= 0) continue;
      events.push(classify(n.txHash, n.timestamp, n.deltaSol, n.counterparty));
    }
  } else {
    for (const t of transfers) {
      if (t.wallet !== h.wallet || t.direction !== "in" || t.token !== h.address) continue;
      events.push(classify(t.txHash, t.timestamp, t.amount, t.from));
    }
  }
  // swaps whose token leg wasn't in the transfer feed still count as purchases
  for (const t of buys) {
    if (usedTrades.has(t.txHash)) continue;
    events.push({
      network: h.network ?? "solana",
      token: h.address,
      symbol: h.symbol,
      timestamp: t.timestamp,
      txHash: t.txHash,
      origin: "bought",
      amount: t.toAmount,
      valueUsd: t.volumeUsd,
      counterparty: t.poolDex,
      label: null,
    });
  }

  events.sort((a, b) => b.timestamp - a.timestamp);

  // explain today's balance newest-inflow-first
  const byOrigin = new Map<Origin, number>();
  let remaining = h.amount;
  for (const e of events) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, e.amount);
    byOrigin.set(e.origin, (byOrigin.get(e.origin) ?? 0) + take);
    remaining -= take;
  }
  if (remaining > 0) byOrigin.set("before_window", (byOrigin.get("before_window") ?? 0) + remaining);

  const price = h.priceUsd ?? 0;
  const shares: ProvenanceShare[] = [...byOrigin.entries()].map(([origin, amt]) => ({
    origin,
    valueUsd: amt * price,
  }));

  return { wallet: h.wallet, token: h.address, shares, events };
}

export function mergeShares(all: ProvenanceShare[]): ProvenanceShare[] {
  const m = new Map<Origin, number>();
  for (const s of all) m.set(s.origin, (m.get(s.origin) ?? 0) + s.valueUsd);
  const order: Origin[] = ["bought", "exchange", "before_window", "own_wallet", "declared", "received"];
  return order.filter((o) => m.has(o)).map((o) => ({ origin: o, valueUsd: m.get(o)! }));
}
