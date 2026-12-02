import { NextResponse } from "next/server";
import { verifySignature } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const { address, token, signature } = (await req.json()) as {
      address: string;
      token: string;
      signature: string;
    };
    return NextResponse.json({ proof: await verifySignature(address, token, signature), address });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 401 });
  }
}
