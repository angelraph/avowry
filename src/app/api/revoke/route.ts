import { NextResponse } from "next/server";
import { readProof } from "@/lib/auth";
import { walletCommitment } from "@/lib/engine/statement";
import { readAttestation, revokeSponsored } from "@/lib/sas";

/**
 * The holder withdraws a statement early (e.g. after moving funds). They prove a
 * wallet and reveal the wallet list + salt, which must match the on-chain commitment.
 */
export async function POST(req: Request) {
  try {
    const { proof, attestation, wallets, salt } = (await req.json()) as {
      proof: string;
      attestation: string;
      wallets: string[];
      salt: string;
    };
    const wallet = readProof(proof);
    const r = await readAttestation(attestation);
    if (!r.exists || !r.data) throw new Error("No Avowry statement at that address.");
    if ((await walletCommitment(wallets, salt)) !== r.data.wallets_commitment)
      throw new Error("That wallet list doesn't belong to this statement.");
    if (!wallets.includes(wallet)) throw new Error("Only a wallet named in the statement can withdraw it.");
    const signature = await revokeSponsored(attestation, r.network);
    return NextResponse.json({ signature });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
