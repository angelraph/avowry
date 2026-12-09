import { PublicKey } from "@solana/web3.js";
import { challengeMessage, loadChallenge } from "@/lib/challenge";
import { loadWatch } from "@/lib/watch";
import { actionError, actionJson, actionOptions, iconUrl, originOf } from "@/lib/actions";

/**
 * Blink: the holder's live confirmation. The reviewer's "Ask the holder to confirm now"
 * link (/c/CODE) unfurls into this, so the holder can sign straight from X or their wallet.
 * It's a sign-message action: no transaction, nothing can move.
 */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const origin = originOf(req);
  const c = await loadChallenge(code.toUpperCase());
  if (!c)
    return actionJson({
      type: "action",
      icon: iconUrl(origin, { title: "Check expired", line: "Ask the reviewer for a new link.", tone: "warn" }),
      title: "Avowry live check: expired",
      description: "This check has expired or doesn't exist. Ask the reviewer for a new one.",
      label: "Expired",
      disabled: true,
    });
  const who = c.label || "A reviewer";
  const done = !!c.confirmation;
  return actionJson({
    type: "action",
    icon: iconUrl(origin, { title: done ? "Confirmed" : "Confirm it's you", line: `${who} asked`, tone: done ? "ok" : "brand" }),
    title: `${who} asks you to confirm`,
    description: done
      ? "This check was already answered."
      : `${who} is checking your Avowry statement and asked you to confirm, right now, that you control one of its wallets. Use a wallet from the statement. Signing is free, sends no transaction and can't move any funds.`,
    label: done ? "Already confirmed" : "Sign to confirm",
    disabled: done,
    links: done ? undefined : { actions: [{ type: "message", label: "Sign to confirm", href: `/api/actions/confirm/${c.code}` }] },
  });
}

/** Returns the exact message to sign. */
export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  try {
    const c = await loadChallenge(code.toUpperCase());
    if (!c) return actionError("This check has expired. Ask the reviewer for a new one.");
    if (c.confirmation) return actionError("This check was already answered.");
    const { account } = (await req.json()) as { account?: string };
    try {
      new PublicKey(account ?? "");
    } catch {
      return actionError("Connect a Solana wallet first.");
    }
    // when we know the statement's wallets, say so now instead of after signing
    const w = await loadWatch(c.attestation).catch(() => null);
    if (w && !w.wallets.includes(account!))
      return actionError("This wallet isn't one of the statement's wallets. Switch to the wallet you used for the statement.");
    return actionJson({
      type: "message",
      data: challengeMessage(c),
      links: { next: { type: "post", href: `/api/actions/confirm/${c.code}/signed` } },
    });
  } catch (e) {
    return actionError((e as Error).message);
  }
}

export const OPTIONS = actionOptions;
