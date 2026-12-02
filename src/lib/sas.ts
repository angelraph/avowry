// Solana Attestation Service (SAS) integration. Server only.
//
// Avowry is the issuer: it owns a SAS credential and the schema
// "AvowryFundsStatementV2". Each statement becomes one attestation holding the
// document fingerprint (statement + the holder's signed declaration), the headline
// figures and a salted commitment to the wallets (never the addresses themselves),
// with SAS's native expiry.
//
// Issuing is sponsored by default: Avowry pays the network fee and the account rent,
// so the holder only ever signs messages, never a transaction. The rent comes back
// to Avowry when a statement is withdrawn.
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountIdempotentInstruction,
} from "@solana/spl-token";
import bs58 from "bs58";
import {
  SOLANA_ATTESTATION_SERVICE_PROGRAM_ADDRESS,
  deriveAttestationPda,
  deriveCredentialPda,
  deriveSchemaPda,
  deserializeAttestationData,
  getAttestationDecoder,
  getCloseAttestationInstruction,
  getCreateAttestationInstruction,
  getCreateCredentialInstruction,
  getCreateSchemaInstruction,
  getSchemaDecoder,
  serializeAttestationData,
  type Schema,
} from "sas-lib";
import { CLUSTER, NETWORKS, rpcFor, type Network } from "./solana";

export const CREDENTIAL_NAME = "Avowry";
export const SCHEMA_NAME = "AvowryFundsStatementV2";
export const SCHEMA_VERSION = 1;
export const SCHEMA_DESCRIPTION =
  "Avowry proof-of-funds statement v2: SHA-256 of statement + holder declaration, headline figures, salted wallet commitment. Data by CoinGecko API.";

// SAS layout type codes (sas-lib utils.js compactLayoutMapping): 0 U8, 2 U32, 12 String, 24 Vec<String>
export const SCHEMA_FIELDS: [string, number][] = [
  ["document_hash", 12],
  ["fiat", 12],
  ["market_fiat", 12],
  ["realisable_fiat", 12],
  ["floor_fiat", 12],
  ["seasoning_days", 0],
  ["wallets_commitment", 12],
  ["wallet_count", 0],
  ["purpose", 12],
  ["requirement", 12],
  ["issued_at", 2],
];

export interface AttestationData {
  document_hash: string;
  fiat: string;
  market_fiat: string;
  realisable_fiat: string;
  floor_fiat: string;
  seasoning_days: number;
  wallets_commitment: string;
  wallet_count: number;
  purpose: string;
  requirement: string; // "<ruleId>:<verdict>" or ""
  issued_at: number;
}

type Addr = Parameters<typeof deriveCredentialPda>[0]["authority"];
const A = (s: string) => s as Addr;

/** A signer placeholder: sas-lib only reads `.address`; real signing happens with web3.js. */
const placeholder = (s: string) =>
  ({ address: A(s), signTransactions: async () => [] }) as unknown as Parameters<
    typeof getCreateAttestationInstruction
  >[0]["payer"];

export function issuerKeypair(): Keypair {
  const raw = process.env.AVOWRY_ISSUER_SECRET;
  if (!raw) throw new Error("AVOWRY_ISSUER_SECRET is not set. Run `npm run setup:issuer` first.");
  const bytes = raw.trim().startsWith("[") ? Uint8Array.from(JSON.parse(raw)) : bs58.decode(raw.trim());
  return Keypair.fromSecretKey(bytes);
}

export function connection(n: Network = CLUSTER) {
  return new Connection(rpcFor(n), "confirmed");
}

export async function addresses(issuer = issuerKeypair().publicKey.toBase58()) {
  const [credential] = await deriveCredentialPda({ authority: A(issuer), name: CREDENTIAL_NAME });
  const [schema] = await deriveSchemaPda({ credential, name: SCHEMA_NAME, version: SCHEMA_VERSION });
  return { issuer, credential: credential as string, schema: schema as string };
}

/** Converts a sas-lib (kit) instruction into a web3.js instruction. */
export function toWeb3(ix: {
  programAddress: string;
  accounts?: readonly { address: string; role: number }[];
  data?: ArrayLike<number>;
}): TransactionInstruction {
  return new TransactionInstruction({
    programId: new PublicKey(ix.programAddress),
    keys: (ix.accounts ?? []).map((a) => ({
      pubkey: new PublicKey(a.address),
      isSigner: a.role >= 2, // READONLY_SIGNER = 2, WRITABLE_SIGNER = 3
      isWritable: (a.role & 1) === 1,
    })),
    data: Buffer.from(Uint8Array.from(ix.data ?? [])),
  });
}

const schemaCache = new Map<string, Schema>();
export async function fetchSchemaAccount(n: Network = CLUSTER): Promise<Schema> {
  const { schema } = await addresses();
  const key = `${n}:${schema}`;
  const hit = schemaCache.get(key);
  if (hit) return hit;
  const info = await connection(n).getAccountInfo(new PublicKey(schema));
  if (!info)
    throw new Error(
      n === "mainnet-beta"
        ? "Mainnet isn't switched on yet. Use devnet for now."
        : "Avowry schema not found on devnet. Run `npm run setup:issuer`.",
    );
  const decoded = getSchemaDecoder().decode(info.data);
  schemaCache.set(key, decoded);
  return decoded;
}

/** Whether Avowry's credential and schema exist on a network, and the issuer's balance there. */
export async function networkStatus(n: Network) {
  const issuer = issuerKeypair().publicKey;
  const { schema } = await addresses();
  const conn = connection(n);
  const [info, lamports] = await Promise.all([conn.getAccountInfo(new PublicKey(schema)), conn.getBalance(issuer)]);
  return { network: n, ready: !!info, issuerSol: lamports / 1e9 };
}

/** One-time setup: credential + schema, signed and paid by the issuer. */
export async function setupInstructions(issuer: string) {
  const { credential, schema } = await addresses(issuer);
  const signer = placeholder(issuer);
  return {
    credential,
    schema,
    createCredential: toWeb3(
      getCreateCredentialInstruction({
        payer: signer,
        authority: signer,
        credential: A(credential),
        name: CREDENTIAL_NAME,
        signers: [A(issuer)],
      }) as never,
    ),
    createSchema: toWeb3(
      getCreateSchemaInstruction({
        payer: signer,
        authority: signer,
        credential: A(credential),
        schema: A(schema),
        name: SCHEMA_NAME,
        description: SCHEMA_DESCRIPTION,
        layout: Uint8Array.from(SCHEMA_FIELDS.map(([, t]) => t)),
        fieldNames: SCHEMA_FIELDS.map(([n]) => n),
      }) as never,
    ),
  };
}

const USDC_MINT: Record<string, string> = {
  "mainnet-beta": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  devnet: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
};

async function attestationInstruction(payer: string, data: AttestationData, expiry: number, n: Network) {
  const issuer = issuerKeypair();
  const { credential, schema } = await addresses(issuer.publicKey.toBase58());
  const schemaAccount = await fetchSchemaAccount(n);
  const nonce = Keypair.generate().publicKey.toBase58();
  const [attestation] = await deriveAttestationPda({ credential: A(credential), schema: A(schema), nonce: A(nonce) });
  const ix = toWeb3(
    getCreateAttestationInstruction({
      payer: placeholder(payer),
      authority: placeholder(issuer.publicKey.toBase58()),
      credential: A(credential),
      schema: A(schema),
      attestation,
      nonce: A(nonce),
      expiry,
      data: serializeAttestationData(schemaAccount, data as unknown as Record<string, unknown>),
    }) as never,
  );
  return { ix, attestation: attestation as string, issuer };
}

/** Sponsored issue: Avowry signs, pays and sends. Returns once confirmed. */
export async function issueSponsored(data: AttestationData, expiry: number, n: Network = CLUSTER) {
  const issuer = issuerKeypair();
  const { ix, attestation } = await attestationInstruction(issuer.publicKey.toBase58(), data, expiry, n);
  const signature = await sendAndConfirmTransaction(connection(n), new Transaction().add(ix), [issuer], {
    commitment: "confirmed",
  });
  return { attestation, signature };
}

/**
 * Holder-paid issue: [optional USDC fee] + createAttestation. The issuer partially
 * signs as the credential authority; the holder signs as payer in their wallet.
 */
export async function buildAttestTransaction(payer: string, data: AttestationData, expiry: number, n: Network = CLUSTER) {
  const { ix, attestation, issuer } = await attestationInstruction(payer, data, expiry, n);
  const tx = new Transaction();
  const payerPk = new PublicKey(payer);

  const fee = Number(process.env.AVOWRY_FEE_USDC ?? 0);
  const treasury = process.env.AVOWRY_TREASURY;
  if (fee > 0 && treasury) {
    const mint = new PublicKey(USDC_MINT[n]);
    const from = getAssociatedTokenAddressSync(mint, payerPk);
    const to = getAssociatedTokenAddressSync(mint, new PublicKey(treasury));
    tx.add(createAssociatedTokenAccountIdempotentInstruction(payerPk, to, new PublicKey(treasury), mint));
    tx.add(createTransferCheckedInstruction(from, mint, to, payerPk, BigInt(Math.round(fee * 1e6)), 6));
  }
  tx.add(ix);

  const { blockhash, lastValidBlockHeight } = await connection(n).getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.lastValidBlockHeight = lastValidBlockHeight;
  tx.feePayer = payerPk;
  tx.partialSign(issuer);

  return {
    transaction: tx.serialize({ requireAllSignatures: false }).toString("base64"),
    attestation,
    feeUsdc: fee > 0 && treasury ? fee : 0,
  };
}

function closeInstruction(payer: string, credential: string, attestation: string, issuer: string) {
  return toWeb3(
    getCloseAttestationInstruction({
      payer: placeholder(payer),
      authority: placeholder(issuer),
      credential: A(credential),
      attestation: A(attestation),
    }) as never,
  );
}

/** Sponsored withdrawal: Avowry closes the attestation and gets its rent back. */
export async function revokeSponsored(attestation: string, n: Network = CLUSTER) {
  const issuer = issuerKeypair();
  const issuerAddr = issuer.publicKey.toBase58();
  const { credential } = await addresses(issuerAddr);
  const tx = new Transaction().add(closeInstruction(issuerAddr, credential, attestation, issuerAddr));
  return sendAndConfirmTransaction(connection(n), tx, [issuer], { commitment: "confirmed" });
}

/** Holder-paid withdrawal (for statements the holder paid for). */
export async function buildRevokeTransaction(payer: string, attestation: string, n: Network = CLUSTER) {
  const issuer = issuerKeypair();
  const issuerAddr = issuer.publicKey.toBase58();
  const { credential } = await addresses(issuerAddr);
  const tx = new Transaction().add(closeInstruction(payer, credential, attestation, issuerAddr));
  const { blockhash, lastValidBlockHeight } = await connection(n).getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.lastValidBlockHeight = lastValidBlockHeight;
  tx.feePayer = new PublicKey(payer);
  tx.partialSign(issuer);
  return tx.serialize({ requireAllSignatures: false }).toString("base64");
}

export interface ReadResult {
  network: Network;
  exists: boolean;
  genuineIssuer: boolean;
  data: AttestationData | null;
  expiry: number;
  signer: string | null;
  credential: string;
  schema: string;
}

/**
 * Reads and decodes an attestation, and checks it was issued under Avowry's credential,
 * schema and signer. Without a network, it looks on mainnet first, then devnet.
 */
export async function readAttestation(id: string, network?: Network): Promise<ReadResult> {
  const pk = new PublicKey(id);
  const ours = await addresses();
  const order = network ? [network] : NETWORKS;
  for (const n of order) {
    const info = await connection(n).getAccountInfo(pk);
    if (!info) continue;
    if (info.owner.toBase58() !== SOLANA_ATTESTATION_SERVICE_PROGRAM_ADDRESS)
      return { network: n, exists: true, genuineIssuer: false, data: null, expiry: 0, signer: null, ...ours };
    const att = getAttestationDecoder().decode(info.data);
    const genuineIssuer = att.credential === ours.credential && att.schema === ours.schema && att.signer === ours.issuer;
    const data = genuineIssuer
      ? deserializeAttestationData<AttestationData>(await fetchSchemaAccount(n), Uint8Array.from(att.data))
      : null;
    return { network: n, exists: true, genuineIssuer, data, expiry: Number(att.expiry), signer: att.signer, credential: ours.credential, schema: ours.schema };
  }
  return { network: network ?? CLUSTER, exists: false, genuineIssuer: false, data: null, expiry: 0, signer: null, ...ours };
}

/** Lamports the issuer holds, for the health check and the low-balance warning. */
export async function issuerBalanceSol(n: Network = CLUSTER): Promise<number> {
  return (await connection(n).getBalance(issuerKeypair().publicKey)) / 1e9;
}
