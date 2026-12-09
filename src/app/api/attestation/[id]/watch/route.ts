import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { loadWatch, recheck, STALE_SEC } from "@/lib/watch";
import { toPublic } from "@/lib/watchDays";
import { clientId, hit, LIMITS } from "@/lib/limit";

export const maxDuration = 60;

/**
 * "Still held": the daily record for an issued statement. When the last check is
 * more than 6 hours old, it checks again first (rate limited), so the page is never stale.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    new PublicKey(id);
  } catch {
    return NextResponse.json({ error: "That isn't a Solana address." }, { status: 400 });
  }
  try {
    let e = await loadWatch(id);
    if (!e) return NextResponse.json({ watching: false });
    const now = Math.floor(Date.now() / 1000);
    let fresh = false;
    if (now < e.expiresAt && now - e.lastChecked > STALE_SEC && !(await hit(LIMITS.live, clientId(req)))) {
      try {
        e = await recheck(e);
        fresh = true;
      } catch (err) {
        console.error("still-held recheck", err);
      }
    }
    return NextResponse.json({ watching: true, fresh, ...toPublic(e) });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
