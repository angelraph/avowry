// Reviewer requests: a landlord, school or visa agent says what they need to see,
// sends one link, and gets the sealed statement back. No accounts. The reviewer's
// private key is only ever stored as a hash.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { RequirementSchema } from "./schemas";
import type { SealedDocument } from "./types";
import { getJson, setJson } from "./store";
import { DEFAULT_ACCEPTED, ruleById } from "./requirements";

export const REQUEST_TTL = 45 * 86400;

export const NewRequest = z.object({
  label: z.string().trim().min(2).max(80),
  note: z.string().trim().max(300).optional(),
  requirement: RequirementSchema,
  fiat: z.string().min(3).max(5).toLowerCase(),
  seasoningDays: z.union([z.literal(28), z.literal(60), z.literal(90), z.literal(184)]),
  disclosure: z.enum(["totals", "itemised"]),
  reviewerLanguage: z.enum(["en", "fr", "de", "es", "it", "nl", "pt"]).default("en"),
});
export type NewRequest = z.infer<typeof NewRequest>;

export interface Fulfilment {
  attestation: string;
  cluster: string;
  at: number;
  /** Present only when the holder chose to share the full statement with this reviewer. */
  doc?: SealedDocument;
  summary?: string;
}

export interface StoredRequest extends NewRequest {
  code: string;
  keyHash: string;
  createdAt: number;
  expiresAt: number;
  fulfilment: Fulfilment | null;
}

/** What the applicant (or anyone with the link) can see. */
export type PublicRequest = Omit<StoredRequest, "keyHash" | "fulfilment"> & { fulfilled: boolean };

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const k = (code: string) => `avowry:req:${code}`;
const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export function newCode(): string {
  const b = randomBytes(8);
  return Array.from(b, (x) => ALPHABET[x % ALPHABET.length]).join("");
}

export function validCode(code: string): boolean {
  return /^[A-Z2-9]{8}$/.test(code);
}

export async function createRequest(input: NewRequest): Promise<{ code: string; key: string; request: StoredRequest }> {
  const code = newCode();
  const key = randomBytes(18).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const request: StoredRequest = { ...input, code, keyHash: hashKey(key), createdAt: now, expiresAt: now + REQUEST_TTL, fulfilment: null };
  await setJson(k(code), request, REQUEST_TTL);
  return { code, key, request };
}

export async function loadRequest(code: string): Promise<StoredRequest | null> {
  if (!validCode(code)) return null;
  return getJson<StoredRequest>(k(code));
}

export async function saveRequest(r: StoredRequest): Promise<void> {
  await setJson(k(r.code), r, r.expiresAt - Math.floor(Date.now() / 1000));
}

export function ownsRequest(r: StoredRequest, key: string | null): boolean {
  if (!key) return false;
  const a = Buffer.from(hashKey(key), "hex");
  const b = Buffer.from(r.keyHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function publicView(r: StoredRequest): PublicRequest {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { keyHash, fulfilment, ...rest } = r;
  return { ...rest, fulfilled: !!fulfilment };
}

/**
 * Does this sealed statement answer this request? Returns the reasons it doesn't,
 * or an empty list. The caller has already checked the document against Solana.
 */
export function mismatches(r: NewRequest, doc: SealedDocument): string[] {
  const s = doc.statement;
  const out: string[] = [];
  if (s.fiat !== r.fiat) out.push(`The request asks for amounts in ${r.fiat.toUpperCase()}, the statement uses ${s.fiat.toUpperCase()}.`);
  if (s.seasoning.days !== r.seasoningDays) out.push(`The request asks for ${r.seasoningDays} days of history, the statement covers ${s.seasoning.days}.`);
  if (r.disclosure === "itemised" && s.holdings.length === 0 && s.totals.marketFiat > 0)
    out.push("The request asks for every asset to be listed, and this statement shows totals only.");
  const want = r.requirement;
  if (want) {
    const got = s.requirement;
    if (!got || got.ruleId !== want.ruleId) out.push("The statement was made for a different rule than the one requested.");
    else {
      const rule = ruleById(want.ruleId);
      const needed = rule?.amount(want) ?? null;
      if (needed !== null && Math.abs(got.requiredAmount - needed) > Math.max(1, needed * 0.001))
        out.push("The statement checks a different amount than the one requested.");
      const allowed = new Set(want.accepted?.length ? want.accepted : DEFAULT_ACCEPTED);
      if (got.accepted.some((c) => !allowed.has(c))) out.push("The statement counts asset types the reviewer said they won't accept.");
    }
  }
  return out;
}
