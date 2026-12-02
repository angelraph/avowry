// Dev tool: issue a real statement for a throwaway wallet through the running server
// and write its PDF, for testing the verifier by hand.
// Usage: npx tsx scripts/demo-issue.ts <out.pdf> [baseUrl]
//        npx tsx scripts/demo-issue.ts --answer <code> <keyfile> [baseUrl]   (answer a live check)
import { readFileSync, writeFileSync } from "node:fs";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { declarationMessage } from "../src/lib/declaration";
import { makeStatementPdf } from "../src/lib/pdf";
import { summarySentence } from "../src/lib/format";
import type { Statement } from "../src/lib/types";

async function post<T>(base: string, path: string, body: unknown): Promise<T> {
  const r = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const text = await r.text();
  if (!r.ok) throw new Error(`${path} ${r.status}: ${text.slice(0, 200)}`);
  return (path === "/api/statement" ? text : JSON.parse(text)) as T;
}

async function answer(code: string, keyfile: string, base: string) {
  const kp = nacl.sign.keyPair.fromSecretKey(bs58.decode(readFileSync(keyfile, "utf8").trim()));
  const ch = await (await fetch(`${base}/api/challenge/${code}`)).json();
  const sig = bs58.encode(nacl.sign.detached(new TextEncoder().encode(ch.message), kp.secretKey));
  await post(base, `/api/challenge/${code}`, { wallet: bs58.encode(kp.publicKey), signature: sig });
  console.log("answered", code);
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--answer") return answer(args[1], args[2], args[3] ?? "http://localhost:3000");
  const [out, base = "http://localhost:3000"] = args;
  const kp = nacl.sign.keyPair();
  const wallet = bs58.encode(kp.publicKey);
  const sign = (m: string) => bs58.encode(nacl.sign.detached(new TextEncoder().encode(m), kp.secretKey));
  writeFileSync(`${out}.key`, bs58.encode(kp.secretKey));

  const c = await post<{ message: string; token: string }>(base, "/api/auth/challenge", { address: wallet });
  const { proof } = await post<{ proof: string }>(base, "/api/auth/verify", { address: wallet, token: c.token, signature: sign(c.message) });
  const ndjson = await post<string>(base, "/api/statement", {
    proofs: [proof],
    fiat: "gbp",
    purpose: "visa",
    disclosure: "itemised",
    seasoningDays: 28,
    labels: {},
    requirement: { ruleId: "uk-skilled-worker" },
  });
  const done = ndjson.split("\n").filter(Boolean).map((l) => JSON.parse(l)).find((l) => l.type === "done");
  const s: Statement = done.statement;
  const message = declarationMessage("Ada Okafor", done.hash, s.wallets);
  const declaration = { name: "Ada Okafor", statementHash: done.hash, message, signatures: [{ wallet, signature: sign(message) }] };
  const issued = await post<{ attestation: string; documentHash: string; cluster: string }>(base, "/api/attest", { seal: done.seal, statement: s, declaration });
  const verifyUrl = `${base}/v/${issued.attestation}`;
  const pdf = await makeStatementPdf({
    doc: { statement: s, declaration },
    summary: summarySentence(s),
    documentHash: issued.documentHash,
    attestation: issued.attestation,
    verifyUrl,
    cluster: issued.cluster,
  });
  writeFileSync(out, pdf);
  console.log(JSON.stringify({ attestation: issued.attestation, verifyUrl, wallet, pdf: out }));
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
