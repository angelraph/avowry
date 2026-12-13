import { NextResponse } from "next/server";
import { z } from "zod";
import { getNumbers, incr, pushJson } from "@/lib/store";
import { clientId, limited, LIMITS } from "@/lib/limit";

const OUTCOMES = ["accepted", "waiting", "rejected", "useful", "not_useful", "helped", "not_helped"] as const;

const Body = z.object({
  role: z.enum(["holder", "reviewer", "tester"]),
  outcome: z.enum(OUTCOMES),
  purpose: z.string().max(40).optional(),
  comment: z.string().max(500).optional(),
  attestation: z.string().max(60).optional(),
});

/** Real feedback from holders ("was it accepted?") and reviewers ("was this useful?") and people trying it ("did it help?"). */
export async function POST(req: Request) {
  const stop = await limited([[LIMITS.feedback, clientId(req)]], "answers");
  if (stop) return stop;
  try {
    const b = Body.parse(await req.json());
    await pushJson("avowry:feedback", { ...b, comment: b.comment?.trim() || undefined, at: Math.floor(Date.now() / 1000) });
    await incr(`avowry:fb:${b.outcome}`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

/** Anonymous totals only. Comments are never returned. */
export async function GET() {
  const n = await getNumbers(OUTCOMES.map((o) => `avowry:fb:${o}`));
  return NextResponse.json(Object.fromEntries(OUTCOMES.map((o) => [o, n[`avowry:fb:${o}`] ?? 0])), {
    headers: { "cache-control": "public, s-maxage=120" },
  });
}
