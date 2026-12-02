import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { readAttestation } from "@/lib/sas";
import { CLUSTER } from "@/lib/solana";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    new PublicKey(id);
  } catch {
    return NextResponse.json({ error: "That isn't a Solana address." }, { status: 400 });
  }
  try {
    const r = await readAttestation(id);
    if (!r.exists) return NextResponse.json({ error: "Not found, or withdrawn by the holder." }, { status: 404 });
    if (!r.genuineIssuer || !r.data)
      return NextResponse.json({ error: "This account exists but was not issued by Avowry." }, { status: 404 });

    const now = Math.floor(Date.now() / 1000);
    const d = r.data;
    const [ruleId, verdict] = d.requirement ? d.requirement.split(":") : [null, null];
    return NextResponse.json({
      attestation: id,
      exists: true,
      cluster: CLUSTER,
      hash: d.document_hash,
      fiat: d.fiat,
      marketFiat: d.market_fiat,
      realisableFiat: d.realisable_fiat,
      floorFiat: d.floor_fiat,
      days: d.seasoning_days,
      walletCount: d.wallet_count,
      walletsCommitment: d.wallets_commitment,
      purpose: d.purpose,
      requirement: ruleId ? { ruleId, verdict } : null,
      issuedAt: d.issued_at,
      expiry: r.expiry,
      expired: r.expiry !== 0 && now >= r.expiry,
      issuer: r.signer,
      credential: r.credential,
      schema: r.schema,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
