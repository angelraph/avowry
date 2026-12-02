// Live confirmation: a verifier asks the holder to prove, right now, that they still
// control a wallet in the statement. The holder signs a short message; nothing is
// sent on-chain and no funds can move. The verifier's browser re-checks the
// signature itself, so this store only relays it.
import { randomBytes } from "node:crypto";

export const CHALLENGE_TTL = 15 * 60; // seconds

export interface Challenge {
  code: string;
  attestation: string;
  label: string; // who is asking, e.g. "UK Visas and Immigration, Lagos"
  createdAt: number;
  expiresAt: number;
  confirmation: { wallet: string; signature: string; at: number } | null;
}

export function challengeMessage(c: Pick<Challenge, "code" | "attestation" | "label" | "createdAt">): string {
  return [
    "Avowry live check",
    "",
    `${c.label || "A reviewer"} asked you to confirm, right now, that you control this wallet.`,
    "",
    `Statement: ${c.attestation}`,
    `Code: ${c.code}`,
    `Asked at: ${new Date(c.createdAt * 1000).toISOString()}`,
    "",
    "Signing is free. It does not send a transaction or move any funds.",
    "Never approve a transaction for anyone who asks for proof of funds.",
  ].join("\n");
}

// ---------- storage: Upstash Redis REST when configured, memory otherwise ----------

const mem = ((globalThis as { __avowryChallenges?: Map<string, Challenge> }).__avowryChallenges ??= new Map());
const URL_ = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

async function redis(cmd: (string | number)[]): Promise<unknown> {
  const res = await fetch(URL_!, {
    method: "POST",
    headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Challenge store error ${res.status}`);
  return ((await res.json()) as { result: unknown }).result;
}

export async function saveChallenge(c: Challenge): Promise<void> {
  const ttl = Math.max(1, c.expiresAt - Math.floor(Date.now() / 1000));
  if (URL_ && TOKEN) await redis(["SET", `avowry:c:${c.code}`, JSON.stringify(c), "EX", ttl]);
  else mem.set(c.code, c);
}

export async function loadChallenge(code: string): Promise<Challenge | null> {
  let c: Challenge | null = null;
  if (URL_ && TOKEN) {
    const raw = (await redis(["GET", `avowry:c:${code}`])) as string | null;
    c = raw ? (JSON.parse(raw) as Challenge) : null;
  } else c = mem.get(code) ?? null;
  if (c && c.expiresAt < Math.floor(Date.now() / 1000)) return null;
  return c;
}

export function newCode(): string {
  // 8 characters, no look-alike letters, easy to read out over the phone
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return [...randomBytes(8)].map((b) => alphabet[b % alphabet.length]).join("");
}
