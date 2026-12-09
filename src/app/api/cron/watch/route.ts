import { NextResponse } from "next/server";
import { CoinGecko } from "@/lib/coingecko";
import { readAttestation } from "@/lib/sas";
import { parseNetwork } from "@/lib/solana";
import { dropWatch, loadWatch, recheck, watchedIds } from "@/lib/watch";

export const maxDuration = 60;

/**
 * Daily "Still held" run (Vercel cron). Re-reads every live statement's wallets once a
 * day; drops statements that expired or that the holder withdrew.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });

  const started = Date.now();
  const now = Math.floor(started / 1000);
  const cg = new CoinGecko();
  const result = { checked: 0, dropped: 0, skipped: 0, failed: 0, left: 0 };
  const ids = await watchedIds();
  for (const [i, id] of ids.entries()) {
    if (Date.now() - started > 50_000) {
      result.left = ids.length - i;
      break;
    }
    try {
      const e = await loadWatch(id);
      if (!e || now >= e.expiresAt) {
        await dropWatch(id);
        result.dropped++;
        continue;
      }
      const onChain = await readAttestation(id, parseNetwork(e.cluster));
      if (!onChain.exists) {
        await dropWatch(id); // withdrawn by the holder
        result.dropped++;
        continue;
      }
      if (now - e.lastChecked < 20 * 3600) {
        result.skipped++;
        continue;
      }
      await recheck(e, cg);
      result.checked++;
    } catch (err) {
      console.error("still-held cron", id, err);
      result.failed++;
    }
  }
  return NextResponse.json(result);
}
