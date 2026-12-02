import { NextResponse } from "next/server";
import { z } from "zod";
import { readProof } from "@/lib/auth";
import { streamBuild } from "@/lib/stream";
import { BuildBody } from "@/lib/schemas";
import { clientId, limited, LIMITS } from "@/lib/limit";

export const maxDuration = 120;

const Body = BuildBody.extend({ proofs: z.array(z.string()).min(1).max(10) });

export async function POST(req: Request) {
  const stop = await limited([[LIMITS.build, clientId(req)]], "statements");
  if (stop) return stop;
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch (e) {
    return NextResponse.json({ error: `Bad request: ${(e as Error).message}` }, { status: 400 });
  }
  let wallets: string[];
  try {
    wallets = [...new Set(body.proofs.map(readProof))];
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 401 });
  }
  return streamBuild({ ...body, wallets }, { preview: false });
}
