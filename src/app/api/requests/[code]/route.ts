import { NextResponse } from "next/server";
import { loadRequest, ownsRequest, publicView } from "@/lib/requests";

/**
 * Anyone with the code sees what was asked for. The reviewer, who holds the
 * private key (sent in a header, never in the URL), also sees the answer.
 */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = await loadRequest(code.toUpperCase());
  if (!r) return NextResponse.json({ error: "This request doesn't exist or has expired." }, { status: 404 });
  const owner = ownsRequest(r, req.headers.get("x-avowry-key"));
  return NextResponse.json(
    { request: publicView(r), owner, fulfilment: owner ? r.fulfilment : null },
    { headers: { "cache-control": "no-store" } },
  );
}
