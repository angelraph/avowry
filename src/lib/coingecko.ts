// Server-only CoinGecko Pro API client. Never import this from a client component:
// the API key must stay on the server (a leaked key disqualifies the entry).
import { dayStart, DAY } from "./engine/seasoning";
import { EVM_NETWORKS, isEvmAddress } from "./chains";
import { NATIVE_SOL, WRAPPED_SOL, type Holding, type PriceHistory, type TokenPnl, type Trade, type Transfer } from "./types";

const BASE = process.env.COINGECKO_BASE_URL ?? "https://pro-api.coingecko.com/api/v3";

export class CoinGeckoError extends Error {
  constructor(public status: number, public path: string, body: string) {
    super(`CoinGecko ${status} on ${path}: ${body.slice(0, 200)}`);
  }
}

/** Every call is recorded so the UI can show which endpoint produced each figure. */
export interface CallLog {
  path: string;
  ms: number;
  status: number;
}

/** Process-wide cache shared by all requests: url -> { expires, json }. */
const SHARED = ((globalThis as { __cgCache?: Map<string, { exp: number; json: unknown }> }).__cgCache ??= new Map());

/** Cache lifetimes (seconds) by kind of data. */
export const TTL = { wallet: 300, price: 3600, meta: 6 * 3600, depth: 600, static: 24 * 3600 } as const;

export class CoinGecko {
  /** wallet:network -> timestamp before which transfer history wasn't fully read */
  readonly knownSince = new Map<string, number>();
  readonly calls: CallLog[] = [];

  constructor(private key = process.env.COINGECKO_API_KEY) {
    if (!key) throw new Error("COINGECKO_API_KEY is not set. Copy .env.example to .env.local and add your key.");
  }

  async get<T>(
    path: string,
    params: Record<string, string | number | boolean | undefined> = {},
    ttl: number = TTL.wallet,
  ): Promise<T> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined) qs.set(k, String(v));
    const url = `${BASE}${path}${qs.size ? `?${qs}` : ""}`;
    const hit = SHARED.get(url);
    if (hit && hit.exp > Date.now()) {
      this.calls.push({ path: tidy(path), ms: 0, status: 304 });
      return hit.json as T;
    }

    for (let attempt = 0; ; attempt++) {
      const t0 = Date.now();
      const res = await fetch(url, {
        headers: { "x-cg-pro-api-key": this.key!, accept: "application/json" },
        cache: "no-store",
      });
      this.calls.push({ path: tidy(path), ms: Date.now() - t0, status: res.status });
      if ((res.status === 429 || res.status >= 500) && attempt < 3) {
        await new Promise((r) => setTimeout(r, 600 * 2 ** attempt));
        continue;
      }
      if (!res.ok) throw new CoinGeckoError(res.status, path, await res.text());
      const json = (await res.json()) as T;
      SHARED.set(url, { exp: Date.now() + ttl * 1000, json });
      if (SHARED.size > 2000) SHARED.delete(SHARED.keys().next().value!);
      return json;
    }
  }

  // ---------- wallets ----------

  async balances(wallet: string): Promise<Holding[]> {
    type R = {
      data: {
        attributes: {
          balances: {
            network: string;
            address: string;
            token_type: string;
            name: string;
            symbol: string;
            decimals: number;
            coingecko_coin_id: string | null;
            balance_raw: string;
            balance: string | null;
            price_usd: string | null;
            value_usd: string | null;
            total_reserve_in_usd: string | null;
          }[];
        };
      };
    };
    const evm = isEvmAddress(wallet);
    const networks = evm ? EVM_NETWORKS.map((n) => n.id).join(",") : "solana";
    const r = await this.get<R>(`/onchain/wallets/${wallet}/balances`, { networks, per_page: 50 });
    return r.data.attributes.balances.map((b) => {
      const amount = b.balance !== null ? Number(b.balance) : Number(b.balance_raw) / 10 ** b.decimals;
      return {
        wallet,
        network: b.network ?? (evm ? "eth" : "solana"),
        address: evm ? b.address.toLowerCase() : b.address,
        symbol: b.symbol ?? "?",
        name: b.name ?? b.symbol ?? "Unknown token",
        decimals: b.decimals,
        amount,
        priceUsd: num(b.price_usd),
        valueUsd: num(b.value_usd),
        reserveUsd: num(b.total_reserve_in_usd),
        coingeckoId: b.coingecko_coin_id,
        isNative: b.token_type === "native" || b.address === NATIVE_SOL,
        historyUnknown: evm && b.token_type === "native",
      };
    });
  }

  /** SPL transfers over the last `days`, in 30-day windows (the endpoint maximum). */
  async transfers(wallet: string, days: number, now: number, network = "solana"): Promise<Transfer[]> {
    const lc = (a: string) => (network === "solana" ? a : (a ?? "").toLowerCase());
    type R = {
      data: {
        attributes: {
          tx_hash: string;
          direction: "in" | "out";
          token_address: string;
          amount_raw: string;
          amount: string | null;
          decimals: number;
          block_timestamp: string;
          from_address: string;
          to_address: string;
          symbol: string;
        };
      }[];
      meta: { next_cursor: string | null };
    };
    const out: Transfer[] = [];
    const started = Date.now();
    const cut = (oldest: number) => {
      this.knownSince.set(`${wallet}:${network}`, oldest);
    };
    windows: for (const [from, to] of windows(days, now)) {
      let cursor: string | undefined;
      for (let page = 0; ; page++) {
        // a very busy wallet: stop here and treat anything older as unknown, never guessed
        if (page >= 20 || Date.now() - started > 35_000) {
          cut(out.length ? Math.min(...out.map((t) => t.timestamp)) : to);
          break windows;
        }
        const r = await this.get<R>(`/onchain/networks/${network}/wallets/${wallet}/transfers`, {
          from,
          to,
          per_page: 300,
          cursor,
        });
        for (const { attributes: a } of r.data) {
          out.push({
            wallet,
            network,
            txHash: a.tx_hash,
            timestamp: Date.parse(a.block_timestamp) / 1000,
            direction: a.direction,
            token: lc(a.token_address),
            amount: a.amount !== null ? Number(a.amount) : Number(a.amount_raw) / 10 ** a.decimals,
            from: lc(a.from_address),
            to: lc(a.to_address),
            symbol: a.symbol ?? "?",
          });
        }
        if (!r.meta?.next_cursor) break;
        cursor = r.meta.next_cursor;
      }
    }
    return dedupe(out, (t) => `${t.txHash}:${t.token}:${t.direction}:${t.amount}`);
  }

  async trades(wallet: string, days: number, now: number, network = "solana"): Promise<Trade[]> {
    const lc = (a: string) => (network === "solana" ? a : (a ?? "").toLowerCase());
    type R = {
      data: {
        attributes: {
          tx_hash: string;
          block_timestamp: string;
          kind: "buy" | "sell";
          from_token_address: string;
          to_token_address: string;
          from_token_amount: string;
          to_token_amount: string;
          volume_in_usd: string;
          pool_dex: string;
        };
      }[];
      meta: { next_cursor: string | null };
    };
    const out: Trade[] = [];
    for (const [from, to] of windows(days, now)) {
      let cursor: string | undefined;
      for (let page = 0; page < 20; page++) {
        const r = await this.get<R>(`/onchain/networks/${network}/wallets/${wallet}/trades`, {
          from,
          to,
          per_page: 300,
          cursor,
        });
        for (const { attributes: a } of r.data) {
          out.push({
            wallet,
            network,
            txHash: a.tx_hash,
            timestamp: Date.parse(a.block_timestamp) / 1000,
            kind: a.kind,
            fromToken: lc(a.from_token_address),
            toToken: lc(a.to_token_address),
            fromAmount: Number(a.from_token_amount),
            toAmount: Number(a.to_token_amount),
            volumeUsd: Number(a.volume_in_usd),
            poolDex: a.pool_dex,
          });
        }
        if (!r.meta?.next_cursor) break;
        cursor = r.meta.next_cursor;
      }
    }
    return dedupe(out, (t) => `${t.txHash}:${t.toToken}`);
  }

  async pnl(wallet: string): Promise<TokenPnl[]> {
    type R = {
      data: {
        attributes: {
          token_stats: {
            address: string;
            symbol: string;
            total_buy_usd: string;
            total_buy_count: number;
            total_sell_usd: string;
            average_buy_price_usd: string;
          }[];
        };
      };
    };
    const networks = isEvmAddress(wallet) ? EVM_NETWORKS.map((n) => n.id).join(",") : "solana";
    const r = await this.get<R>(`/onchain/wallets/${wallet}/pnl`, { networks, per_page: 300 });
    return r.data.attributes.token_stats.map((t) => ({
      wallet,
      address: isEvmAddress(t.address) ? t.address.toLowerCase() : t.address,
      symbol: t.symbol,
      totalBuyUsd: Number(t.total_buy_usd),
      totalBuyCount: t.total_buy_count,
      totalSellUsd: Number(t.total_sell_usd),
      averageBuyPriceUsd: Number(t.average_buy_price_usd),
    }));
  }

  // ---------- prices ----------

  /** How many units of `fiat` one US dollar buys, via USDC's quote in both. */
  async usdTo(fiat: string): Promise<number> {
    if (fiat === "usd") return 1;
    const r = await this.get<Record<string, Record<string, number>>>("/simple/price", {
      ids: "usd-coin",
      vs_currencies: `usd,${fiat}`,
    }, TTL.depth);
    const q = r["usd-coin"];
    if (!q?.[fiat] || !q.usd) throw new Error(`CoinGecko has no ${fiat.toUpperCase()} rate`);
    return q[fiat] / q.usd;
  }

  async supportedFiats(): Promise<string[]> {
    return this.get<string[]>("/simple/supported_vs_currencies", {}, TTL.static);
  }

  /**
   * Daily USD closes for each held token across the window.
   * Listed coins use /coins/{id}/market_chart/range; long-tail tokens use their
   * deepest pool's daily OHLCV (/onchain/.../pools/{pool}/ohlcv/day).
   */
  async priceHistory(holdings: Holding[], days: number, now: number): Promise<PriceHistory> {
    const out: PriceHistory = new Map();
    const from = dayStart(now) - (days + 3) * DAY;
    const seen = new Set<string>();
    await Promise.all(
      holdings
        // dust under $1 cannot move any figure, so skip its history
        .filter((h) => h.valueUsd !== null && h.valueUsd >= 1)
        .map(async (h) => {
          const net = h.network ?? "solana";
          const key = h.isNative && net === "solana" ? WRAPPED_SOL : h.address;
          if (seen.has(key)) return;
          seen.add(key);
          const series = new Map<number, number>();
          try {
            if (h.coingeckoId) {
              const r = await this.get<{ prices: [number, number][] }>(`/coins/${h.coingeckoId}/market_chart/range`, {
                vs_currency: "usd",
                from,
                to: now,
                interval: "daily",
              }, TTL.price);
              for (const [ms, p] of r.prices) series.set(dayStart(ms / 1000), p);
            } else {
              const pool = await this.topPool(key, net);
              if (pool) {
                const r = await this.get<{ data: { attributes: { ohlcv_list: number[][] } } }>(
                  `/onchain/networks/${net}/pools/${pool}/ohlcv/day`,
                  { limit: days + 5, currency: "usd", token: key },
                  TTL.price,
                );
                for (const [ts, , , , close] of r.data.attributes.ohlcv_list) series.set(dayStart(ts), close);
              }
            }
          } catch {
            // leave the series empty; seasoning reports the gap instead of guessing
          }
          out.set(key, series);
        }),
    );
    return out;
  }

  async topPool(token: string, network = "solana"): Promise<string | null> {
    type R = {
      included?: { type: string; attributes: { address: string; reserve_in_usd: string } }[];
    };
    const r = await this.get<R>(`/onchain/networks/${network}/tokens/${token}`, { include: "top_pools" }, TTL.meta);
    const pools = (r.included ?? []).filter((i) => i.type === "pool");
    pools.sort((a, b) => Number(b.attributes.reserve_in_usd) - Number(a.attributes.reserve_in_usd));
    return pools[0]?.attributes.address ?? null;
  }

  /** Categories and market-cap rank of a listed coin, for asset classes. */
  async coinMeta(id: string): Promise<{ categories: string[]; rank: number | null }> {
    type R = { categories?: (string | null)[]; market_cap_rank?: number | null };
    const r = await this.get<R>(
      `/coins/${id}`,
      { localization: false, tickers: false, market_data: false, community_data: false, developer_data: false, sparkline: false },
      TTL.meta,
    );
    return { categories: (r.categories ?? []).filter((c): c is string => !!c), rank: r.market_cap_rank ?? null };
  }

  /**
   * Dollars that can be sold within 2% of the price across exchanges, from
   * CoinGecko tickers (cost_to_move_down_usd). Stale and anomalous markets are skipped.
   */
  async exchangeDepth(id: string): Promise<number> {
    type T = { cost_to_move_down_usd?: number | null; is_anomaly?: boolean; is_stale?: boolean };
    const r = await this.get<{ tickers: T[] }>(`/coins/${id}/tickers`, { depth: true, order: "volume_desc" }, TTL.depth);
    let sum = 0;
    for (const t of r.tickers ?? []) {
      if (t.is_anomaly || t.is_stale || !t.cost_to_move_down_usd) continue;
      sum += t.cost_to_move_down_usd;
    }
    return sum;
  }

  /** Every tokenized stock, ETF and commodity CoinGecko tracks. */
  async rwaList(): Promise<{ id: string; symbol: string; name: string; assetType: string }[]> {
    const r = await this.get<{ id: string; symbol: string; name: string; asset_type: string }[]>("/rwas/list", {}, TTL.static);
    return r.map((x) => ({ id: x.id, symbol: x.symbol, name: x.name, assetType: x.asset_type }));
  }

  /** Percent of supply held by the 10 largest wallets (CoinGecko onchain top holders). */
  async top10Share(token: string, network = "solana"): Promise<number | null> {
    type R = { data: { attributes: { holders: { rank: number; percentage: string | null }[] } } };
    const r = await this.get<R>(`/onchain/networks/${network}/tokens/${token}/top_holders`, {}, TTL.meta);
    const top = (r.data?.attributes?.holders ?? []).filter((x) => x.rank <= 10);
    if (!top.length) return null;
    const sum = top.reduce((a, x) => a + (Number(x.percentage) || 0), 0);
    return Math.round(sum * 10) / 10;
  }

  /** Average USD price across every tokenized version of each asset (CoinGecko RWA markets). */
  async rwaPrices(ids: string[]): Promise<Map<string, number>> {
    const out = new Map<string, number>();
    if (!ids.length) return out;
    type R = { id: string; tokenized_market_data?: { current_price?: number | null } }[];
    const r = await this.get<R>("/rwas/markets", { ids: [...new Set(ids)].join(",") }, TTL.depth);
    for (const x of r ?? []) if (x.tokenized_market_data?.current_price) out.set(x.id, x.tokenized_market_data.current_price);
    return out;
  }

  async tokenInfo(token: string, network = "solana") {
    type R = {
      data: {
        attributes: {
          name: string;
          symbol: string;
          image_url: string | null;
          gt_score: number;
          gt_verified: boolean;
          mint_authority: string | null;
          freeze_authority: string | null;
        };
      };
    };
    return (await this.get<R>(`/onchain/networks/${network}/tokens/${token}/info`, {}, TTL.meta)).data.attributes;
  }
}

const tidy = (path: string) => path.replace(/[1-9A-HJ-NP-Za-km-z]{32,44}/g, "{address}");

function num(v: string | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** [from, to] unix-second pairs covering `days`, each at most 30 days. */
export function windows(days: number, now: number): [number, number][] {
  const out: [number, number][] = [];
  let end = Math.floor(now);
  const start = end - days * DAY;
  while (end > start) {
    const s = Math.max(start, end - 30 * DAY);
    out.push([s, end]);
    end = s;
  }
  return out;
}

function dedupe<T>(xs: T[], k: (x: T) => string): T[] {
  const m = new Map<string, T>();
  for (const x of xs) m.set(k(x), x);
  return [...m.values()];
}
