// Sign-In-With-Solana style ownership proofs, stateless (HMAC tokens, no database).
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { PublicKey } from "@solana/web3.js";
import { verifyMessage } from "viem";
import { isEvmAddress } from "./chains";

const SECRET = process.env.AVOWRY_SECRET || (globalThis as { __avowrySecret?: string }).__avowrySecret || randomBytes(32).toString("hex");
(globalThis as { __avowrySecret?: string }).__avowrySecret = SECRET;

const CHALLENGE_TTL = 10 * 60; // seconds
const PROOF_TTL = 60 * 60;

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString();
const mac = (s: string) => createHmac("sha256", SECRET).update(s).digest("base64url");

function seal(payload: object): string {
  const body = b64(JSON.stringify(payload));
  return `${body}.${mac(body)}`;
}

function open<T>(token: string): T {
  const [body, sig] = token.split(".");
  if (!body || !sig) throw new Error("Malformed token");
  const want = Buffer.from(mac(body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) throw new Error("Bad token signature");
  return JSON.parse(unb64(body)) as T;
}

const now = () => Math.floor(Date.now() / 1000);

export function assertAddress(address: string): string {
  if (isEvmAddress(address)) return address.toLowerCase();
  try {
    return new PublicKey(address).toBase58();
  } catch {
    throw new Error("Not a Solana or Ethereum address");
  }
}

export function challengeMessage(address: string, nonce: string, issuedAt: number): string {
  return [
    `Avowry wants you to prove you control this ${isEvmAddress(address) ? "Ethereum" : "Solana"} wallet:`,
    address,
    "",
    "Signing is free. It does not send a transaction or move any funds.",
    "",
    `Nonce: ${nonce}`,
    `Issued At: ${new Date(issuedAt * 1000).toISOString()}`,
  ].join("\n");
}

export function makeChallenge(address: string) {
  const addr = assertAddress(address);
  const nonce = randomBytes(12).toString("hex");
  const issuedAt = now();
  return {
    message: challengeMessage(addr, nonce, issuedAt),
    token: seal({ a: addr, n: nonce, t: issuedAt }),
  };
}

/** Verifies the wallet's ed25519 signature over our challenge; returns a short-lived proof token. */
export async function verifySignature(address: string, token: string, signatureB58: string) {
  const addr = assertAddress(address);
  const c = open<{ a: string; n: string; t: number }>(token);
  if (c.a !== addr) throw new Error("Challenge was issued for a different wallet");
  if (now() - c.t > CHALLENGE_TTL) throw new Error("Challenge expired, try again");
  const text = challengeMessage(addr, c.n, c.t);
  const ok = isEvmAddress(addr)
    ? await verifyMessage({ address: addr as `0x${string}`, message: text, signature: signatureB58 as `0x${string}` }).catch(() => false)
    : nacl.sign.detached.verify(new TextEncoder().encode(text), bs58.decode(signatureB58), new PublicKey(addr).toBytes());
  if (!ok) throw new Error("Signature does not match this wallet");
  return seal({ a: addr, e: now() + PROOF_TTL, s: signatureB58 });
}

export function readProof(proof: string): string {
  const p = open<{ a: string; e: number }>(proof);
  if (p.e < now()) throw new Error("Wallet proof expired, sign again");
  return p.a;
}

/** Marks a statement as built by this server, so only real statements get attested. */
export function sealStatement(hash: string, payer: string[]): string {
  return seal({ h: hash, w: payer, e: now() + PROOF_TTL });
}

export function openStatementSeal(seal: string): { h: string; w: string[] } {
  const p = open<{ h: string; w: string[]; e: number }>(seal);
  if (p.e < now()) throw new Error("Statement expired before issuing, build it again");
  return p;
}
