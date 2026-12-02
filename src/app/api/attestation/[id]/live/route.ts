import { NextResponse } from "next/server";
import { readAttestation } from "@/lib/sas";
import { walletCommitment } from "@/lib/engine/statement";
import { CoinGecko } from "@/lib/coingecko";
import { isLookalike } from "@/lib/assetClass";
import { clientId, limited, LIMITS } from "@/lib/limit";

/**
 * Re-checks today's value of the statement's wallets. The verifier supplies the
 * wallet list and salt from the PDF; they must match the on-chain commitment.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const stop = await limited([[LIMITS.live, clientId(req)]], "re-checks");
  if (stop) return stop;
  try {
    const { wallets, salt } = (await req.json()) as { wallets: string[]; salt: string };
    const r = await readAttestation(id);
    if (!r.data) throw new Error("No Avowry statement at that address.");
    if ((await walletCommitment(wallets, salt)) !== r.data.wallets_commitment)
      throw new Error("These wallets don't belong to this statement.");
    const cg = new CoinGecko();
    const rate = await cg.usdTo(r.data.fiat);
    let usd = 0;
    for (const w of wallets) for (const h of await cg.balances(w)) if (!isLookalike(h)) usd += h.valueUsd ?? 0;
    return NextResponse.json({ marketUsd: usd, marketFiat: usd * rate, checkedAt: Math.floor(Date.now() / 1000) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
