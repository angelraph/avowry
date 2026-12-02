import { NextResponse } from "next/server";
import { makeChallenge } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const { address } = (await req.json()) as { address: string };
    return NextResponse.json(makeChallenge(address));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
