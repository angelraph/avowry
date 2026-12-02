// Sends the issuer wallet's spare SOL to an address you choose. Run it yourself:
//   npm run sweep -- --to <your wallet address> [--network mainnet] [--keep 0.01]
// It keeps a small amount (default 0.01 SOL) so live statements can still be withdrawn.
import { existsSync, readFileSync } from "node:fs";
import { LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";

for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const arg = (k: string) => {
  const i = process.argv.indexOf(k);
  return i > -1 ? process.argv[i + 1] : undefined;
};

async function main() {
  const to = arg("--to");
  if (!to) throw new Error("Tell me where to send it: npm run sweep -- --to <your wallet address>");
  const dest = new PublicKey(to);
  const keep = Number(arg("--keep") ?? 0.01);
  const { issuerKeypair, connection } = await import("../src/lib/sas");
  const { parseNetwork } = await import("../src/lib/solana");
  const n = parseNetwork(arg("--network") ?? "devnet");
  const issuer = issuerKeypair();
  const conn = connection(n);
  const balance = await conn.getBalance(issuer.publicKey);
  const send = balance - Math.round(keep * LAMPORTS_PER_SOL) - 5000;
  console.log(`Issuer ${issuer.publicKey.toBase58()} on ${n} holds ${(balance / LAMPORTS_PER_SOL).toFixed(4)} SOL.`);
  if (send <= 0) return console.log("Nothing to send after keeping the reserve.");
  const sig = await sendAndConfirmTransaction(
    conn,
    new Transaction().add(SystemProgram.transfer({ fromPubkey: issuer.publicKey, toPubkey: dest, lamports: send })),
    [issuer],
  );
  console.log(`Sent ${(send / LAMPORTS_PER_SOL).toFixed(4)} SOL to ${dest.toBase58()}. Transaction: ${sig}`);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
