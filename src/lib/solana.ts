// Server-side Solana reads. CoinGecko's transfer feed covers SPL tokens but not
// native SOL yet, so native SOL history is rebuilt here from each transaction's
// pre/post balances.
import { Connection, PublicKey } from "@solana/web3.js";
import type { NativeDelta } from "./types";

export const MAINNET_RPC = process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
export const ATTEST_RPC = process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com";
export const CLUSTER = (process.env.NEXT_PUBLIC_SOLANA_CLUSTER ?? "devnet") as "devnet" | "mainnet-beta";

const PUBLIC_RPC = !process.env.SOLANA_RPC_URL;
// the public endpoint rate-limits hard, so read less from it
const MAX_TX = Number(process.env.AVOWRY_MAX_NATIVE_TX ?? (PUBLIC_RPC ? 120 : 600));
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

export async function nativeSolHistory(
  wallet: string,
  sinceTs: number,
): Promise<{ deltas: NativeDelta[]; truncated: boolean }> {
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
  return { deltas, truncated };
}

export function explorerTx(sig: string, cluster: "devnet" | "mainnet-beta" = "mainnet-beta"): string {
  return `https://solscan.io/tx/${sig}${cluster === "devnet" ? "?cluster=devnet" : ""}`;
}

export function explorerAccount(addr: string, cluster: "devnet" | "mainnet-beta" = "mainnet-beta"): string {
  return `https://solscan.io/account/${addr}${cluster === "devnet" ? "?cluster=devnet" : ""}`;
}
