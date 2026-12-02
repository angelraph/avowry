import { NextResponse } from "next/server";
import { challengeMessage, loadChallenge, saveChallenge } from "@/lib/challenge";
import { verifyWalletSignature } from "@/lib/declaration";

/** Status for the verifier (polling) and the text the holder will sign. */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const c = await loadChallenge(code.toUpperCase());
  if (!c) return NextResponse.json({ error: "This check has expired or doesn't exist." }, { status: 404 });
  return NextResponse.json({ ...c, message: challengeMessage(c) });
}

/** The holder answers with a wallet signature. */
export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  try {
    const c = await loadChallenge(code.toUpperCase());
    if (!c) throw new Error("This check has expired. Ask the reviewer for a new one.");
    if (c.confirmation) throw new Error("This check was already answered.");
    const { wallet, signature } = (await req.json()) as { wallet: string; signature: string };
    if (!(await verifyWalletSignature(challengeMessage(c), wallet, signature)))
      throw new Error("That signature doesn't match the wallet.");
    c.confirmation = { wallet, signature, at: Math.floor(Date.now() / 1000) };
    await saveChallenge(c);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
