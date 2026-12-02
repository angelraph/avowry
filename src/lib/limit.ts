// Rate limits for the routes that cost us money or SOL. Fixed windows in Redis
// (memory when Redis isn't set). IPs are hashed with the server secret, never stored raw.
import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { hasRedis, redis } from "./store";

const mem = ((globalThis as { __avowryLimits?: Map<string, { n: number; until: number }> }).__avowryLimits ??= new Map());

export type Rule = { name: string; limit: number; windowSec: number };

export const LIMITS = {
  sample: { name: "sample", limit: 30, windowSec: 3600 },
  build: { name: "build", limit: 20, windowSec: 3600 },
  proof: { name: "proof", limit: 60, windowSec: 3600 },
  issueIp: { name: "issue-ip", limit: 10, windowSec: 86400 },
  issueWallet: { name: "issue-wallet", limit: 5, windowSec: 86400 },
  issueDay: { name: "issue-day", limit: 300, windowSec: 86400 },
  challenge: { name: "challenge", limit: 30, windowSec: 3600 },
  feedback: { name: "feedback", limit: 20, windowSec: 3600 },
  request: { name: "request", limit: 30, windowSec: 3600 },
  live: { name: "live", limit: 30, windowSec: 3600 },
} satisfies Record<string, Rule>;

export function clientId(req: Request): string {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
  return createHmac("sha256", process.env.AVOWRY_SECRET ?? "avowry-dev").update(ip).digest("hex").slice(0, 24);
}

/** Counts one use. Returns seconds to wait when over the limit, or 0 when fine. */
export async function hit(rule: Rule, who: string): Promise<number> {
  const bucket = Math.floor(Date.now() / 1000 / rule.windowSec);
  const key = `avowry:rl:${rule.name}:${who}:${bucket}`;
  const resetIn = (bucket + 1) * rule.windowSec - Math.floor(Date.now() / 1000);
  let n: number;
  if (hasRedis()) {
    try {
      n = Number(await redis(["INCR", key]));
      if (n === 1) await redis(["EXPIRE", key, rule.windowSec + 60]);
    } catch {
      return 0; // a store hiccup should never lock real people out
    }
  } else {
    const now = Date.now();
    const cur = mem.get(key);
    n = cur && cur.until > now ? cur.n + 1 : 1;
    mem.set(key, { n, until: now + rule.windowSec * 1000 });
  }
  return n > rule.limit ? resetIn : 0;
}

function wait(sec: number) {
  if (sec >= 7200) return `${Math.ceil(sec / 3600)} hours`;
  if (sec >= 120) return `${Math.ceil(sec / 60)} minutes`;
  return `${sec} seconds`;
}

/** Checks every rule; returns a 429 response for the first one that's over, or null. */
export async function limited(checks: [Rule, string][], what = "requests"): Promise<NextResponse | null> {
  for (const [rule, who] of checks) {
    const sec = await hit(rule, who);
    if (sec)
      return NextResponse.json(
        { error: `Too many ${what} for now. Please try again in ${wait(sec)}.` },
        { status: 429, headers: { "retry-after": String(sec) } },
      );
  }
  return null;
}
