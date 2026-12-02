// One-time setup: creates Avowry's issuer key, its SAS credential and its schema.
// Usage: npm run setup:issuer                 (devnet)
//        npm run setup:issuer -- --network mainnet   (mainnet, needs about 0.05 SOL in the issuer)
import { existsSync, readFileSync, appendFileSync } from "node:fs";
import { Keypair, LAMPORTS_PER_SOL, PublicKey, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import bs58 from "bs58";

const ENV = ".env.local";

function loadEnv() {
  if (!existsSync(ENV)) return;
  for (const line of readFileSync(ENV, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

async function main() {
  loadEnv();
  if (!process.env.AVOWRY_ISSUER_SECRET) {
    const kp = Keypair.generate();
    process.env.AVOWRY_ISSUER_SECRET = bs58.encode(kp.secretKey);
    appendFileSync(ENV, `\nAVOWRY_ISSUER_SECRET=${process.env.AVOWRY_ISSUER_SECRET}\n`);
    console.log(`Created a new issuer key and saved it to ${ENV} (never commit this file).`);
  }
  // import after env is loaded
  const { issuerKeypair, connection, setupInstructions } = await import("../src/lib/sas");
  const { parseNetwork } = await import("../src/lib/solana");
  const arg = process.argv.indexOf("--network");
  const CLUSTER = parseNetwork(arg > -1 ? process.argv[arg + 1] : "devnet");
  const issuer = issuerKeypair();
  const conn = connection(CLUSTER);
  console.log(`Issuer: ${issuer.publicKey.toBase58()} on ${CLUSTER}`);

  const bal = await conn.getBalance(issuer.publicKey);
  if (bal < (CLUSTER === "devnet" ? 0.05 : 0.01) * LAMPORTS_PER_SOL) {
    if (CLUSTER !== "devnet") throw new Error(`Send at least 0.01 SOL to ${issuer.publicKey.toBase58()} on mainnet, then run this again.`);
    console.log("Requesting a devnet airdrop…");
    try {
      const sig = await conn.requestAirdrop(issuer.publicKey, LAMPORTS_PER_SOL);
      await conn.confirmTransaction(sig, "confirmed");
    } catch (e) {
      throw new Error(
        `Devnet airdrop failed (${(e as Error).message}). Fund ${issuer.publicKey.toBase58()} at https://faucet.solana.com and run again.`,
      );
    }
  }

  const s = await setupInstructions(issuer.publicKey.toBase58());
  if (!(await conn.getAccountInfo(new PublicKey(s.credential)))) {
    const sig = await sendAndConfirmTransaction(conn, new Transaction().add(s.createCredential), [issuer]);
    console.log(`Credential created: ${s.credential} (${sig})`);
  } else console.log(`Credential exists: ${s.credential}`);

  if (!(await conn.getAccountInfo(new PublicKey(s.schema)))) {
    const sig = await sendAndConfirmTransaction(conn, new Transaction().add(s.createSchema), [issuer]);
    console.log(`Schema created: ${s.schema} (${sig})`);
  } else console.log(`Schema exists: ${s.schema}`);

  console.log("Avowry issuer is ready.");
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
