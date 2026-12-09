// End-to-end test against a running Avowry server (npm run dev), acting as the holder
// with a generated wallet. Usage: npx tsx scripts/e2e.ts [baseUrl]
import nacl from "tweetnacl";
import bs58 from "bs58";
import { declarationMessage } from "../src/lib/declaration";
import { statementHash } from "../src/lib/engine/statement";
import type { Statement } from "../src/lib/types";

const BASE = process.argv[2] ?? "http://localhost:3000";
const NETWORK = process.argv[3] ?? "devnet";
const kp = nacl.sign.keyPair();
const wallet = bs58.encode(kp.publicKey);
const sign = (msg: string) => bs58.encode(nacl.sign.detached(new TextEncoder().encode(msg), kp.secretKey));

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(`${path} ${r.status}: ${j.error}`);
  return j as T;
}
async function get<T>(path: string): Promise<{ status: number; body: T }> {
  const r = await fetch(BASE + path);
  return { status: r.status, body: (await r.json()) as T };
}
const ok = (label: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}${extra ? `  ${extra}` : ""}`);
  if (!cond) process.exitCode = 1;
};

async function main() {
  const t0 = Date.now();
  // 0. a reviewer asks first
  const ask = { label: "E2E Lettings", requirement: { ruleId: "uk-skilled-worker" }, fiat: "gbp", seasoningDays: 28, disclosure: "itemised", reviewerLanguage: "en" };
  const rq = await post<{ code: string; key: string }>("/api/requests", ask);
  const wrong = await post<{ code: string; key: string }>("/api/requests", { ...ask, fiat: "usd" });
  const asApplicant = await get<{ request: { label: string }; fulfilment: unknown }>(`/api/requests/${rq.code}`);
  ok("reviewer request created", asApplicant.status === 200 && asApplicant.body.request.label === ask.label && asApplicant.body.fulfilment === null, rq.code);
  // 1. prove the wallet
  const c = await post<{ message: string; token: string }>("/api/auth/challenge", { address: wallet });
  const { proof } = await post<{ proof: string }>("/api/auth/verify", { address: wallet, token: c.token, signature: sign(c.message) });
  ok("wallet proof issued", !!proof);

  // 2. build (streamed)
  const res = await fetch(BASE + "/api/statement", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      proofs: [proof],
      fiat: "gbp",
      purpose: "visa",
      disclosure: "itemised",
      seasoningDays: 28,
      labels: {},
      requirement: { ruleId: "uk-skilled-worker" },
    }),
  });
  let built: { statement: Statement; hash: string; seal: string; summary: string } | null = null;
  let progress = 0;
  for (const line of (await res.text()).split("\n").filter(Boolean)) {
    const l = JSON.parse(line);
    if (l.type === "progress") progress++;
    if (l.type === "error") throw new Error(l.error);
    if (l.type === "done") built = l;
  }
  ok("statement streamed with progress", !!built && progress >= 3, `${progress} progress lines`);
  const s = built!.statement;
  ok("statement v2 with commitment and requirement", s.schema === "avowry.statement/2" && !!s.walletCommitment.hash && s.requirement?.ruleId === "uk-skilled-worker", s.requirement?.verdict);
  ok("hash matches client-side recompute", (await statementHash(s)) === built!.hash);

  // 3. avow
  const message = declarationMessage("Ada Okafor", built!.hash, s.wallets);
  const declaration = { name: "Ada Okafor", statementHash: built!.hash, message, signatures: [{ wallet, signature: sign(message) }] };

  // tampered declaration must be refused
  let refused = false;
  try {
    await post("/api/attest", { seal: built!.seal, statement: s, declaration: { ...declaration, name: "Someone Else" } });
  } catch {
    refused = true;
  }
  ok("issue refused when the declaration is altered", refused);

  // 4. sponsored issue
  const issued = await post<{ attestation: string; signature: string; documentHash: string; sponsored: boolean }>("/api/attest", {
    seal: built!.seal,
    statement: s,
    declaration,
    network: NETWORK,
  });
  ok(`issued on Solana ${NETWORK}, sponsored`, issued.sponsored && !!issued.signature, issued.attestation);
  ok("document hash covers statement + declaration", issued.documentHash === (await statementHash({ statement: s, declaration })));

  // 4b. send it to the reviewer who asked
  let mismatch = "";
  try {
    await post(`/api/requests/${wrong.code}/fulfil`, { attestation: issued.attestation, doc: { statement: s, declaration } });
  } catch (e) {
    mismatch = (e as Error).message;
  }
  ok("request refuses a statement that doesn't match it", /USD/.test(mismatch));
  let tampered = false;
  try {
    await post(`/api/requests/${rq.code}/fulfil`, { attestation: issued.attestation, doc: { statement: s, declaration: { ...declaration, name: "Someone Else" } } });
  } catch {
    tampered = true;
  }
  ok("request refuses a statement that differs from its Solana record", tampered);
  await post(`/api/requests/${rq.code}/fulfil`, { attestation: issued.attestation, doc: { statement: s, declaration } });
  const owner = await fetch(BASE + `/api/requests/${rq.code}`, { headers: { "x-avowry-key": rq.key } }).then((r) => r.json());
  ok("reviewer sees the statement", owner.owner === true && owner.fulfilment?.attestation === issued.attestation && !!owner.fulfilment?.doc);
  const stranger = await fetch(BASE + `/api/requests/${rq.code}`, { headers: { "x-avowry-key": "not-the-key" } }).then((r) => r.json());
  ok("nobody else sees it", stranger.owner === false && stranger.fulfilment === null && stranger.request.fulfilled === true);

  // 5. verify
  const v = await get<{ hash: string; walletCount: number; requirement: { verdict: string } | null; expired: boolean }>(`/api/attestation/${issued.attestation}`);
  ok("verifier reads the record", v.status === 200 && v.body.hash === issued.documentHash && v.body.walletCount === 1 && !v.body.expired);
  ok("no wallet address on-chain", !JSON.stringify(v.body).includes(wallet));

  // 6. live re-check with the PDF's wallets + salt; wrong salt refused
  const live = await post<{ marketUsd: number }>(`/api/attestation/${issued.attestation}/live`, { wallets: s.wallets, salt: s.walletCommitment.salt });
  ok("live re-check runs", typeof live.marketUsd === "number");
  let badSalt = false;
  try {
    await post(`/api/attestation/${issued.attestation}/live`, { wallets: s.wallets, salt: "wrong" });
  } catch {
    badSalt = true;
  }
  ok("live re-check refuses a wrong wallet list", badSalt);

  // 6b. price-fall check is part of the signed statement; Still held starts at issue
  ok("price-fall check is in the statement", "stress" in s);
  const watch = await get<{ watching: boolean; days: unknown[]; summary: { checkedDays: number } }>(`/api/attestation/${issued.attestation}/watch`);
  ok("Still held record started at issue", watch.body.watching === true && watch.body.days.length >= 1, `${watch.body.summary?.checkedDays} day(s)`);
  ok("Still held never exposes the wallets", !JSON.stringify(watch.body).includes(wallet));
  const cronOpen = await fetch(BASE + "/api/cron/watch");
  ok("daily run refuses callers without the secret", cronOpen.status === 401);
  const CRON = process.env.CRON_SECRET;
  if (CRON) {
    const run = await fetch(BASE + "/api/cron/watch", { headers: { authorization: `Bearer ${CRON}` } }).then((r) => r.json());
    ok("daily run accepts the scheduler", typeof run.checked === "number", JSON.stringify(run));
  }

  // 7. live confirmation
  const ch = await post<{ code: string; message: string }>("/api/challenge", { attestation: issued.attestation, label: "UKVI test desk" });
  const pending = await get<{ confirmation: unknown }>(`/api/challenge/${ch.code}`);
  ok("challenge pending", pending.status === 200 && pending.body.confirmation === null, ch.code);
  let forged = false;
  try {
    await post(`/api/challenge/${ch.code}`, { wallet, signature: sign("something else") });
  } catch {
    forged = true;
  }
  ok("forged confirmation refused", forged);
  await post(`/api/challenge/${ch.code}`, { wallet, signature: sign(ch.message) });
  const done = await get<{ confirmation: { wallet: string } | null }>(`/api/challenge/${ch.code}`);
  ok("holder confirmed live", done.body.confirmation?.wallet === wallet);

  // 8. Solana Blinks: the same live check, signed from a Blink client (base64 signature)
  const rules = await get<{ rules: { pathPattern: string }[] }>("/actions.json");
  ok("actions.json lists the Blinks", rules.body.rules.some((r) => r.pathPattern === "/c/*"));
  const sb = await get<{ title: string; disabled?: boolean }>(`/api/actions/statement/${issued.attestation}`);
  ok("statement Blink", sb.status === 200 && sb.body.title.includes("genuine"), sb.body.title);
  const rb = await get<{ title: string }>(`/api/actions/request/${rq.code}`);
  ok("request Blink", rb.status === 200 && rb.body.title.includes("E2E Lettings"));
  const ch2 = await post<{ code: string }>("/api/challenge", { attestation: issued.attestation, label: "Blink desk" });
  const blink = await get<{ label: string; links?: { actions: { href: string }[] } }>(`/api/actions/confirm/${ch2.code}`);
  ok("confirm Blink offers signing", blink.body.label === "Sign to confirm" && !!blink.body.links?.actions[0]);
  let outsider = false;
  try {
    await post(`/api/actions/confirm/${ch2.code}`, { account: bs58.encode(nacl.sign.keyPair().publicKey) });
  } catch {
    outsider = true;
  }
  ok("confirm Blink refuses a wallet outside the statement", outsider);
  const toSign = await post<{ type: string; data: string; links: { next: { href: string } } }>(`/api/actions/confirm/${ch2.code}`, { account: wallet });
  const b64 = Buffer.from(nacl.sign.detached(new TextEncoder().encode(toSign.data), kp.secretKey)).toString("base64");
  const fin = await post<{ type: string }>(toSign.links.next.href, { account: wallet, signature: b64, data: toSign.data });
  const done2 = await get<{ confirmation: { wallet: string } | null }>(`/api/challenge/${ch2.code}`);
  ok("holder confirmed through the Blink", toSign.type === "message" && fin.type === "completed" && done2.body.confirmation?.wallet === wallet);

  // KEEP=1 leaves the statement issued, to look at its check page
  if (process.env.KEEP) {
    console.log(`\nKept: ${BASE}/v/${issued.attestation}`);
    return;
  }

  // 8. withdraw
  const proof2 = await (async () => {
    const c2 = await post<{ message: string; token: string }>("/api/auth/challenge", { address: wallet });
    return (await post<{ proof: string }>("/api/auth/verify", { address: wallet, token: c2.token, signature: sign(c2.message) })).proof;
  })();
  const rv = await post<{ signature: string }>("/api/revoke", { proof: proof2, attestation: issued.attestation, wallets: s.wallets, salt: s.walletCommitment.salt });
  ok("withdrawn", !!rv.signature);
  const gone = await get(`/api/attestation/${issued.attestation}`);
  ok("verifier shows it gone", gone.status === 404);
  if (CRON) {
    await fetch(BASE + "/api/cron/watch", { headers: { authorization: `Bearer ${CRON}` } });
    const after = await get<{ watching: boolean }>(`/api/attestation/${issued.attestation}/watch`);
    ok("daily run stops watching a withdrawn statement", after.body.watching === false);
  }

  console.log(`\nDone in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

main().catch((e) => {
  console.error("FAIL ", e.message);
  process.exit(1);
});
