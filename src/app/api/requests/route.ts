import { NextResponse } from "next/server";
import { createRequest, NewRequest, publicView } from "@/lib/requests";
import { ruleById } from "@/lib/requirements";
import { clientId, limited, LIMITS } from "@/lib/limit";

/** A reviewer asks for a statement. Returns the code to share and a private key for tracking. */
export async function POST(req: Request) {
  const stop = await limited([[LIMITS.request, clientId(req)]], "requests");
  if (stop) return stop;
  try {
    const body = NewRequest.parse(await req.json());
    if (body.requirement && !ruleById(body.requirement.ruleId)) throw new Error("Unknown rule.");
    const { code, key, request } = await createRequest(body);
    return NextResponse.json({ code, key, request: publicView(request) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
