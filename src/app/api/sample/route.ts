import { NextResponse } from "next/server";
import { BuildBody, SAMPLE_WALLETS } from "@/lib/schemas";
import { streamBuild } from "@/lib/stream";

export const maxDuration = 120;

/**
 * Judge mode: a read-only preview built from a public sample wallet, with no
 * signature. Previews carry no seal, so they can never be issued on Solana.
 */
export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const body = BuildBody.parse(raw);
    const sample = SAMPLE_WALLETS[String(raw.sample ?? "saver")];
    if (!sample) throw new Error("Unknown sample");
    return streamBuild({ ...body, wallets: [sample.address] }, { preview: true });
  } catch (e) {
    return NextResponse.json({ error: `Bad request: ${(e as Error).message}` }, { status: 400 });
  }
}
