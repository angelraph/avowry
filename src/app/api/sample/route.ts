import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { BuildBody, SAMPLE_WALLETS } from "@/lib/schemas";
import { streamBuild } from "@/lib/stream";
import { clientId, limited, LIMITS } from "@/lib/limit";

export const maxDuration = 120;

/**
 * Judge mode: a read-only preview built from a public sample wallet, with no
 * signature. Previews carry no seal, so they can never be issued on Solana.
 */
export async function POST(req: Request) {
  const stop = await limited([[LIMITS.sample, clientId(req)]], "sample statements");
  if (stop) return stop;
  try {
    const raw = await req.json();
    const body = BuildBody.parse(raw);
    const sample = SAMPLE_WALLETS[String(raw.sample ?? "saver")];
    if (!sample) throw new Error("Unknown sample");
    const cacheKey = `avowry:sample:${String(raw.sample)}:${createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 16)}`;
    return streamBuild({ ...body, wallets: [sample.address] }, { preview: true, cacheKey });
  } catch (e) {
    return NextResponse.json({ error: `Bad request: ${(e as Error).message}` }, { status: 400 });
  }
}
