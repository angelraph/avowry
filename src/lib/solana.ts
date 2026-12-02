// Server-side Solana reads. CoinGecko's transfer feed covers SPL tokens but not
// native SOL yet, so native SOL history is rebuilt here from each transaction's
// pre/post balances.
import { Connection, PublicKey } from "@solana/web3.js";
import type { NativeDelta } from "./types";

export const MAINNET_RPC = process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
export type Network = "devnet" | "mainnet-beta";
export const NETWORKS: Network[] = ["mainnet-beta", "devnet"];
/** The network new statements use when the holder hasn't chosen one. */
export const CLUSTER = (process.env.NEXT_PUBLIC_SOLANA_CLUSTER === "mainnet-beta" ? "mainnet-beta" : "devnet") as Network;
export const ATTEST_RPC = process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com";

export function parseNetwork(x: unknown): Network {
  return x === "mainnet" || x === "mainnet-beta" ? "mainnet-beta" : x === "devnet" ? "devnet" : CLUSTER;
}

/** RPC used for Avowry's records on each network. Helius when configured, public otherwise. */
export function rpcFor(n: Network): string {
  const key = (process.env.SOLANA_RPC_URL ?? "").match(/helius-rpc\.com\/\?api-key=([0-9a-f-]+)/)?.[1];
  if (n === "mainnet-beta") return process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
  if (key) return `https://devnet.helius-rpc.com/?api-key=${key}`;
  return process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com";
}

const PUBLIC_RPC = !process.env.SOLANA_RPC_URL;
// the public endpoint rate-limits hard, so read less from it
const MAX_TX = Number(process.env.AVOWRY_MAX_NATIVE_TX ?? (PUBLIC_RPC ? 120 : 1000));
const HELIUS_MAX_TX = Number(process.env.AVOWRY_MAX_NATIVE_TX ?? 3000);
/** Stop reading history after this long, so a very busy wallet can't time the build out. */
const HISTORY_BUDGET_MS = 35_000;

export type NativeHistory = { deltas: NativeDelta[]; truncated: boolean; knownSince?: number };
const BATCH = PUBLIC_RPC ? 10 : 50;

async function withRetry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= tries - 1 || !/429|Too many|timeout|fetch failed/i.test((e as Error).message)) throw e;
      await new Promise((r) => setTimeout(r, 800 * 2 ** i));
    }
  }
}

const HELIUS_KEY = MAINNET_RPC.match(/helius-rpc\.com\/\?api-key=([0-9a-f-]+)/)?.[1] ?? null;

/**
 * Helius enhanced transactions: 100 parsed transactions per call, each with every
 * account's native balance change, so a month of history takes a handful of calls.
 */
async function heliusNativeHistory(wallet: string, sinceTs: number): Promise<NativeHistory> {
  type Tx = {
    signature: string;
    timestamp: number;
    transactionError: unknown;
    accountData?: { account: string; nativeBalanceChange: number }[];
  };
  const deltas: NativeDelta[] = [];
  let before: string | undefined;
  let seen = 0;
  let oldest = Infinity;
  const started = Date.now();
  for (let page = 0; page < Math.ceil(HELIUS_MAX_TX / 100); page++) {
    if (Date.now() - started > HISTORY_BUDGET_MS) return { deltas, truncated: true, knownSince: oldest };
    const url = `https://api.helius.xyz/v0/addresses/${wallet}/transactions?api-key=${HELIUS_KEY}&limit=100${before ? `&before=${before}` : ""}`;
    const txs = await withRetry(async () => {
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) throw new Error(`Helius ${r.status}`);
      return (await r.json()) as Tx[];
    });
    if (!txs.length) return { deltas, truncated: false };
    for (const tx of txs) {
      if (tx.timestamp < sinceTs) return { deltas, truncated: false };
      seen++;
      oldest = Math.min(oldest, tx.timestamp);
      if (tx.transactionError) continue;
      const mine = tx.accountData?.find((a) => a.account === wallet);
      if (!mine || !mine.nativeBalanceChange) continue;
      const deltaSol = mine.nativeBalanceChange / 1e9;
      let counterparty: string | null = null;
      if (deltaSol > 0) {
        let worst = 0;
        for (const a of tx.accountData ?? [])
          if (a.account !== wallet && a.nativeBalanceChange < worst) {
            worst = a.nativeBalanceChange;
            counterparty = a.account;
          }
      }
      deltas.push({ wallet, txHash: tx.signature, timestamp: tx.timestamp, deltaSol, counterparty });
    }
    before = txs[txs.length - 1].signature;
  }
  return seen >= HELIUS_MAX_TX ? { deltas, truncated: true, knownSince: oldest } : { deltas, truncated: false };
}

export async function nativeSolHistory(
  wallet: string,
  sinceTs: number,
): Promise<NativeHistory> {
  if (HELIUS_KEY) {
    try {
      return await heliusNativeHistory(wallet, sinceTs);
    } catch {
      /* fall back to plain RPC below */
    }
  }
  const conn = new Connection(MAINNET_RPC, { commitment: "confirmed", disableRetryOnRateLimit: true });
  const pk = new PublicKey(wallet);
  const sigs: { signature: string; blockTime: number }[] = [];
  let before: string | undefined;
  let truncated = false;

  outer: for (;;) {
    const page = await withRetry(() => conn.getSignaturesForAddress(pk, { before, limit: 1000 }));
    if (page.length === 0) break;
    for (const s of page) {
      if (!s.blockTime || s.blockTime < sinceTs) break outer;
      if (s.err) continue;
      sigs.push({ signature: s.signature, blockTime: s.blockTime });
      if (sigs.length >= MAX_TX) {
        truncated = true;
        break outer;
      }
    }
    before = page[page.length - 1].signature;
  }

  const deltas: NativeDelta[] = [];
  for (let i = 0; i < sigs.length; i += BATCH) {
    const batch = sigs.slice(i, i + BATCH);
    if (i > 0 && PUBLIC_RPC) await new Promise((r) => setTimeout(r, 400));
    const txs = await withRetry(() =>
      conn.getTransactions(
        batch.map((b) => b.signature),
        { maxSupportedTransactionVersion: 0, commitment: "confirmed" },
      ),
    );
    txs.forEach((tx, j) => {
      if (!tx?.meta) return;
      const keys = tx.transaction.message.getAccountKeys({
        accountKeysFromLookups: tx.meta.loadedAddresses,
      });
      const all = keys.keySegments().flat().map((k) => k.toBase58());
      const idx = all.indexOf(wallet);
      if (idx < 0) return;
      const delta = (tx.meta.postBalances[idx] - tx.meta.preBalances[idx]) / 1e9;
      if (Math.abs(delta) < 1e-9) return;
      let counterparty: string | null = null;
      if (delta > 0) {
        let worst = 0;
        all.forEach((k, n) => {
          const d = tx.meta!.postBalances[n] - tx.meta!.preBalances[n];
          if (n !== idx && d < worst) {
            worst = d;
            counterparty = k;
          }
        });
      }
      deltas.push({ wallet, txHash: batch[j].signature, timestamp: batch[j].blockTime, deltaSol: delta, counterparty });
    });
  }
  return truncated && sigs.length ? { deltas, truncated, knownSince: sigs[sigs.length - 1].blockTime } : { deltas, truncated };
}

export function explorerTx(sig: string, cluster: "devnet" | "mainnet-beta" = "mainnet-beta"): string {
  return `https://solscan.io/tx/${sig}${cluster === "devnet" ? "?cluster=devnet" : ""}`;
}

export function explorerAccount(addr: string, cluster: "devnet" | "mainnet-beta" = "mainnet-beta"): string {
  return `https://solscan.io/account/${addr}${cluster === "devnet" ? "?cluster=devnet" : ""}`;
}
