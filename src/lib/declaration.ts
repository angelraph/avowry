// The holder "avows" the statement: each wallet signs a plain-language declaration
// naming the holder and quoting the statement's fingerprint. Pure functions, used on
// both the client (to show and sign the text) and the server (to check it).
import nacl from "tweetnacl";
import bs58 from "bs58";
import { PublicKey } from "@solana/web3.js";
import { verifyMessage } from "viem";
import { isEvmAddress } from "./chains";
import { statementHash, walletCommitment } from "./engine/statement";
import type { Declaration, SealedDocument, Statement } from "./types";

export const MAX_NAME = 80;

export function cleanName(name: string): string {
  return name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
}

export function declarationMessage(name: string, statementHashHex: string, wallets: string[]): string {
  return [
    "Avowry declaration",
    "",
    `I, ${cleanName(name)}, declare that I control ${wallets.length === 1 ? "this wallet" : `these ${wallets.length} wallets`} and that the statement with the fingerprint below is true.`,
    "",
    ...[...wallets].sort().map((w) => `Wallet: ${w}`),
    `Fingerprint: ${statementHashHex}`,
    "",
    "Signing is free. It does not send a transaction or move any funds.",
  ].join("\n");
}

/** Checks a Solana (ed25519, base58) or Ethereum (personal_sign, hex) signature over a message. */
export async function verifyWalletSignature(message: string, wallet: string, signature: string): Promise<boolean> {
  try {
    if (isEvmAddress(wallet))
      return await verifyMessage({ address: wallet as `0x${string}`, message, signature: signature as `0x${string}` });
    return nacl.sign.detached.verify(new TextEncoder().encode(message), bs58.decode(signature), new PublicKey(wallet).toBytes());
  } catch {
    return false;
  }
}

export interface DeclarationCheck {
  ok: boolean;
  problems: string[];
  signedBy: string[];
}

/** Checks that a declaration matches its statement and that every wallet signed it. */
export async function checkDeclaration(statement: Statement, d: Declaration): Promise<DeclarationCheck> {
  const problems: string[] = [];
  const h = await statementHash(statement);
  if (d.statementHash !== h) problems.push("The declaration was signed for a different statement.");
  if (!cleanName(d.name)) problems.push("No name was declared.");
  if (d.message !== declarationMessage(d.name, h, statement.wallets)) problems.push("The declaration text was changed.");
  const signedBy: string[] = [];
  for (const s of d.signatures) {
    if (!statement.wallets.includes(s.wallet)) problems.push(`A signature came from a wallet not in the statement.`);
    else if (!(await verifyWalletSignature(d.message, s.wallet, s.signature))) problems.push(`The signature for ${s.wallet.slice(0, 4)}… is not valid.`);
    else signedBy.push(s.wallet);
  }
  const missing = statement.wallets.filter((w) => !signedBy.includes(w));
  if (missing.length) problems.push(`${missing.length} wallet(s) in the statement did not sign the declaration.`);
  if ((await walletCommitment(statement.wallets, statement.walletCommitment.salt)) !== statement.walletCommitment.hash)
    problems.push("The wallet list does not match its commitment.");
  return { ok: problems.length === 0, problems, signedBy };
}

/** The fingerprint recorded on Solana: statement and declaration together. */
export function documentHash(doc: SealedDocument): Promise<string> {
  return statementHash(doc);
}
