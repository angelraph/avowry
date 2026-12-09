// Solana Actions (Blinks): shared helpers. Spec: @solana/actions-spec 2.4
// (https://solana.com/docs/advanced/actions). Avowry's Blinks never ask for a
// transaction: they show a statement's status, open a page, or ask for a message
// signature, so nothing can be moved through them.
import bs58 from "bs58";
import { NextResponse } from "next/server";

export const ACTION_VERSION = "2.4";
/** CAIP-2 ids for Solana mainnet and devnet. */
export const BLOCKCHAIN_IDS = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp,solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1";

export const ACTIONS_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": ACTION_VERSION,
  "X-Blockchain-Ids": BLOCKCHAIN_IDS,
  "Content-Type": "application/json",
};

export function actionJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: ACTIONS_CORS });
}

/** Spec errors are `{ message }` with a 4xx status. */
export function actionError(message: string, status = 400): NextResponse {
  return actionJson({ message }, status);
}

export function actionOptions(): NextResponse {
  return new NextResponse(null, { status: 204, headers: ACTIONS_CORS });
}

export function originOf(req: Request): string {
  return new URL(req.url).origin;
}

/** A square Avowry card for a Blink, rendered by /api/actions/icon. */
export function iconUrl(origin: string, p: { title: string; line?: string; tone?: "ok" | "warn" | "brand" }): string {
  const q = new URLSearchParams({ t: p.title.slice(0, 60), l: (p.line ?? "").slice(0, 90), tone: p.tone ?? "brand" });
  return `${origin}/api/actions/icon?${q}`;
}

/** Blink clients send message signatures as base58; accept base64 too. */
export function base58Signature(sig: string): string {
  try {
    if (bs58.decode(sig).length === 64) return sig;
  } catch {
    /* not base58 */
  }
  const b = Buffer.from(sig, "base64");
  return b.length === 64 ? bs58.encode(b) : sig;
}
