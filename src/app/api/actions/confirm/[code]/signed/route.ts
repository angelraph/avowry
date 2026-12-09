import { challengeMessage, loadChallenge, saveChallenge } from "@/lib/challenge";
import { verifyWalletSignature } from "@/lib/declaration";
import { actionError, actionJson, actionOptions, base58Signature, iconUrl, originOf } from "@/lib/actions";

/** Blink callback after the holder signs: checks the signature and tells the reviewer's page. */
export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const origin = originOf(req);
  try {
    const c = await loadChallenge(code.toUpperCase());
    if (!c) return actionError("This check has expired. Ask the reviewer for a new one.");
    if (c.confirmation) return actionError("This check was already answered.");
    const { account, signature } = (await req.json()) as { account?: string; signature?: string };
    if (!account || !signature) return actionError("The signature is missing.");
    const sig = base58Signature(signature);
    if (!(await verifyWalletSignature(challengeMessage(c), account, sig))) return actionError("That signature doesn't match the wallet.");
    c.confirmation = { wallet: account, signature: sig, at: Math.floor(Date.now() / 1000) };
    await saveChallenge(c);
    return actionJson({
      type: "completed",
      icon: iconUrl(origin, { title: "Confirmed", line: `${c.label || "The reviewer"} can see it now`, tone: "ok" }),
      title: "Confirmed",
      description: `${c.label || "The reviewer"} can see your confirmation now. Their page checks the signature itself. Nothing was sent from your wallet.`,
      label: "Confirmed",
    });
  } catch (e) {
    return actionError((e as Error).message);
  }
}

export const OPTIONS = actionOptions;
