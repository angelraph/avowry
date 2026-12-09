import { NextResponse } from "next/server";
import { openStatementSeal, assertAddress } from "@/lib/auth";
import { statementHash } from "@/lib/engine/statement";
import { checkDeclaration, documentHash } from "@/lib/declaration";
import { buildAttestTransaction, issueSponsored, issuerBalanceSol, type AttestationData } from "@/lib/sas";
import { clientId, limited, LIMITS } from "@/lib/limit";
import { startWatch } from "@/lib/watch";

/** Below this, free issuing pauses on mainnet so the issuer wallet is never drained. */
const SPONSOR_FLOOR_SOL = 0.01;
import { parseNetwork } from "@/lib/solana";
import type { Declaration, Statement } from "@/lib/types";

export const maxDuration = 60;

/**
 * Issues a statement on Solana. Accepts only statements this server built (seal)
 * that every listed wallet has avowed (declaration). Sponsored by default; pass
 * `payer` for a holder-paid transaction the wallet signs instead.
 */
export async function POST(req: Request) {
  try {
    const { seal, statement, declaration, payer, network } = (await req.json()) as {
      seal: string;
      statement: Statement;
      declaration: Declaration;
      payer?: string;
      network?: string;
    };
    const n = parseNetwork(network);
    const sealed = openStatementSeal(seal);
    const h = await statementHash(statement);
    if (sealed.h !== h) throw new Error("This statement was changed after Avowry built it.");
    if ([...sealed.w].sort().join() !== [...statement.wallets].sort().join())
      throw new Error("The wallets don't match the ones that were proven.");
    const check = await checkDeclaration(statement, declaration);
    if (!check.ok) throw new Error(check.problems.join(" "));

    const docHash = await documentHash({ statement, declaration });
    const data: AttestationData = {
      document_hash: docHash,
      fiat: statement.fiat,
      market_fiat: statement.totals.marketFiat.toFixed(2),
      realisable_fiat: statement.totals.realisableFiat.toFixed(2),
      floor_fiat: statement.seasoning.floorFiat.toFixed(2),
      seasoning_days: statement.seasoning.days,
      wallets_commitment: statement.walletCommitment.hash,
      wallet_count: statement.wallets.length,
      purpose: statement.purpose,
      requirement: statement.requirement ? `${statement.requirement.ruleId}:${statement.requirement.verdict}` : "",
      issued_at: statement.issuedAt,
    };

    if (payer) {
      const addr = assertAddress(payer);
      if (!statement.wallets.includes(addr)) throw new Error("The paying wallet must be one of the statement's wallets.");
      const r = await buildAttestTransaction(addr, data, statement.expiresAt, n);
      await watchQuietly(statement, r.attestation, n);
      return NextResponse.json({ ...r, documentHash: docHash, cluster: n, sponsored: false });
    }
    const who = [...statement.wallets].sort().join(",");
    const stop = await limited(
      [
        [LIMITS.issueWallet, who],
        [LIMITS.issueIp, clientId(req)],
        [LIMITS.issueDay, n],
      ],
      "free statements",
    );
    if (stop) return stop;
    if (n === "mainnet-beta" && (await issuerBalanceSol(n)) < SPONSOR_FLOOR_SOL)
      throw new Error("Free issuing is paused for a moment. You can still issue by paying the small network fee from your wallet.");
    const r = await issueSponsored(data, statement.expiresAt, n);
    await watchQuietly(statement, r.attestation, n);
    return NextResponse.json({ ...r, documentHash: docHash, cluster: n, sponsored: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

/** Starts the daily Still held record. A store hiccup must never fail an issued statement. */
async function watchQuietly(statement: Statement, attestation: string, cluster: string) {
  try {
    await startWatch(statement, attestation, cluster);
  } catch (e) {
    console.error("still-held start", e);
  }
}
