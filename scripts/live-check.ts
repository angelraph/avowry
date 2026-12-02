// Dev tool: build a real statement for public wallets (no signature) and print a summary.
// Usage: npx tsx scripts/live-check.ts <wallet> [days] [fiat]
import { existsSync, readFileSync, writeFileSync } from "node:fs";

for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

async function main() {
  const [wallet, days = "28", fiat = "usd", rule] = process.argv.slice(2);
  if (!wallet) throw new Error("usage: live-check <wallet> [days] [fiat]");
  const { buildForWallets } = await import("../src/lib/build");
  const { summarySentence } = await import("../src/lib/format");
  const t0 = Date.now();
  const r = await buildForWallets({
    wallets: [wallet],
    fiat,
    purpose: "visa",
    disclosure: "itemised",
    seasoningDays: Number(days) as 28,
    labels: {},
    requirement: rule ? { ruleId: rule, months: 9, days: 14 } : null,
  });
  const s = r.statement;
  console.log(`\n${wallet} · ${days}d · ${((Date.now() - t0) / 1000).toFixed(1)}s · ${r.calls.length} CoinGecko calls`);
  console.log(summarySentence(s));
  console.log("totals", s.totals, "floor", s.seasoning.floorUsd, "on", new Date(s.seasoning.floorDay * 1000).toISOString().slice(0, 10));
  console.log("shares", s.provenance.shares);
  console.log("holdings", s.holdings.slice(0, 8).map((h) => `${h.symbol} ${h.amount.toFixed(3)} $${h.valueUsd} sell $${h.realisableUsd}`));
  console.log("classes", s.classes, "lookalikes", s.lookalikes, "dust", s.dust);
  console.log("requirement", s.requirement);
  console.log("events", s.provenance.events.length, "notValued", s.notValued.length);
  console.log("notes", s.notes);
  const errs = r.calls.filter((c) => c.status >= 400);
  console.log("call statuses", [...new Set(r.calls.map((c) => c.status))], errs.slice(0, 5));
  console.log("slowest", [...r.calls].sort((a, b) => b.ms - a.ms).slice(0, 4));
  console.log("first/last series", s.seasoning.series[0], s.seasoning.series.at(-1));
  writeFileSync(`${process.env.TEMP ?? "."}/avowry-live-${wallet.slice(0, 6)}.json`, JSON.stringify(r, null, 1));
}

main().catch((e) => {
  console.error("FAILED:", e.message);
  process.exit(1);
});
