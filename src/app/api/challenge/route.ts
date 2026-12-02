import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { CHALLENGE_TTL, newCode, saveChallenge, challengeMessage } from "@/lib/challenge";
import { readAttestation } from "@/lib/sas";
import { clientId, limited, LIMITS } from "@/lib/limit";

/** The verifier opens a live check for a statement. */
export async function POST(req: Request) {
  const stop = await limited([[LIMITS.challenge, clientId(req)]], "live checks");
  if (stop) return stop;
  try {
    const { attestation, label } = (await req.json()) as { attestation: string; label?: string };
    new PublicKey(attestation);
    const r = await readAttestation(attestation);
    if (!r.data) throw new Error("No valid Avowry statement at that address.");
    const now = Math.floor(Date.now() / 1000);
    const c = {
      code: newCode(),
      attestation,
      label: (label ?? "").replace(/\s+/g, " ").trim().slice(0, 80),
      createdAt: now,
      expiresAt: now + CHALLENGE_TTL,
      confirmation: null,
    };
    await saveChallenge(c);
    return NextResponse.json({ ...c, message: challengeMessage(c) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
