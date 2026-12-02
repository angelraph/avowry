import { NextResponse } from "next/server";
import { CoinGecko } from "@/lib/coingecko";

/** Live prices for the landing page: a few coins, tokenized stocks and gold, plus FX. */
const ASSETS = [
  { id: "solana", symbol: "SOL", name: "Solana", kind: "Crypto" },
  { id: "bitcoin", symbol: "BTC", name: "Bitcoin", kind: "Crypto" },
  { id: "ethereum", symbol: "ETH", name: "Ethereum", kind: "Crypto" },
  { id: "usd-coin", symbol: "USDC", name: "USD Coin", kind: "Cash equivalent" },
  { id: "tesla-xstock", symbol: "TSLAx", name: "Tesla shares", kind: "Tokenized stock" },
  { id: "nvidia-xstock", symbol: "NVDAx", name: "Nvidia shares", kind: "Tokenized stock" },
  { id: "sp500-xstock", symbol: "SPYx", name: "S&P 500 fund", kind: "Tokenized fund" },
  { id: "pax-gold", symbol: "PAXG", name: "Gold", kind: "Tokenized gold" },
];
const FIAT = ["usd", "gbp", "eur", "ngn", "inr", "php"];

export async function GET() {
  try {
    const cg = new CoinGecko();
    const r = await cg.get<Record<string, Record<string, number>>>(
      "/simple/price",
      { ids: ASSETS.map((a) => a.id).join(","), vs_currencies: FIAT.join(","), include_24hr_change: true },
      60,
    );
    const usdc = r["usd-coin"];
    const fx = Object.fromEntries(FIAT.map((f) => [f, usdc && usdc.usd ? usdc[f] / usdc.usd : f === "usd" ? 1 : null]));
    return NextResponse.json(
      {
        updatedAt: Date.now(),
        fx,
        assets: ASSETS.map((a) => ({ ...a, usd: r[a.id]?.usd ?? null, change24h: r[a.id]?.usd_24h_change ?? null })),
        source: "Data by CoinGecko API",
      },
      { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=120" } },
    );
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}

