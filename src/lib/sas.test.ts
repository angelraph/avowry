import { describe, expect, it } from "vitest";
import { Keypair } from "@solana/web3.js";
import { deserializeAttestationData, serializeAttestationData, type Schema } from "sas-lib";
import { SCHEMA_FIELDS, setupInstructions, type AttestationData } from "./sas";

// The on-chain schema stores field names as u32-length-prefixed UTF-8, joined.
function schemaLike(): Schema {
  const enc = new TextEncoder();
  const parts: number[] = [];
  for (const [name] of SCHEMA_FIELDS) {
    const b = enc.encode(name);
    parts.push(b.length & 255, (b.length >> 8) & 255, 0, 0, ...b);
  }
  return {
    discriminator: 1,
    credential: "11111111111111111111111111111111" as Schema["credential"],
    name: enc.encode("AvowryFundsStatementV2"),
    description: enc.encode(""),
    layout: Uint8Array.from(SCHEMA_FIELDS.map(([, t]) => t)),
    fieldNames: Uint8Array.from(parts),
    isPaused: false,
    version: 1,
  };
}

describe("SAS attestation data", () => {
  it("round-trips through sas-lib's own serializer", () => {
    const data: AttestationData = {
      document_hash: "a".repeat(64),
      fiat: "ngn",
      market_fiat: "18400000.00",
      realisable_fiat: "15100000.00",
      floor_fiat: "14000000.00",
      seasoning_days: 28,
      wallets_commitment: "b".repeat(64),
      wallet_count: 2,
      purpose: "visa",
      requirement: "uk-student-london:meets",
      issued_at: 1796126400,
    };
    const bytes = serializeAttestationData(schemaLike(), data as unknown as Record<string, unknown>);
    expect(deserializeAttestationData<AttestationData>(schemaLike(), bytes)).toEqual(data);
  });

  it("builds setup instructions with the issuer as signer", async () => {
    const issuer = Keypair.generate().publicKey.toBase58();
    const s = await setupInstructions(issuer);
    expect(s.createCredential.programId.toBase58()).toBe("22zoJMtdu4tQc2PzL74ZUT7FrwgB1Udec8DdW4yw4BdG");
    const signers = s.createSchema.keys.filter((k) => k.isSigner).map((k) => k.pubkey.toBase58());
    expect(signers).toContain(issuer);
    expect(s.createSchema.keys.find((k) => k.pubkey.toBase58() === s.schema)?.isWritable).toBe(true);
  });
});
