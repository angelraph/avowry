import { NextResponse } from "next/server";
import { makeChallenge } from "@/lib/auth";
import { clientId, limited, LIMITS } from "@/lib/limit";

export async function POST(req: Request) {
  const stop = await limited([[LIMITS.proof, clientId(req)]], "sign-in attempts");
  if (stop) return stop;
  try {
    const { address } = (await req.json()) as { address: string };
    return NextResponse.json(makeChallenge(address));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
