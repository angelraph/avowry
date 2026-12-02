import { NextResponse } from "next/server";
import { networkStatus } from "@/lib/sas";
import { CLUSTER, NETWORKS } from "@/lib/solana";

/** Which networks can issue statements right now (credential and schema set up). */
export async function GET() {
  const results = await Promise.all(
    NETWORKS.map((n) => networkStatus(n).catch(() => ({ network: n, ready: false, issuerSol: 0 }))),
  );
  return NextResponse.json(
    { default: CLUSTER, networks: results.map((r) => ({ network: r.network, ready: r.ready && r.issuerSol > 0.003 })) },
    { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
