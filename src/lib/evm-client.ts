// Browser helpers for Ethereum-style wallets (MetaMask, Coinbase Wallet, Rabby, Phantom's EVM mode).
// Only message signing is used: never a transaction.
"use client";

type Eip1193 = { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };

export function evmProvider(): Eip1193 | null {
  if (typeof window === "undefined") return null;
  return ((window as unknown as { ethereum?: Eip1193 }).ethereum ?? null) as Eip1193 | null;
}

export async function connectEvm(): Promise<string> {
  const eth = evmProvider();
  if (!eth) throw new Error("No Ethereum wallet found in this browser. Install MetaMask, Coinbase Wallet or Rabby, then try again.");
  const accounts = (await eth.request({ method: "eth_requestAccounts" })) as string[];
  if (!accounts?.length) throw new Error("No account was shared.");
  return accounts[0].toLowerCase();
}

function toHex(text: string): string {
  return "0x" + [...new TextEncoder().encode(text)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** personal_sign with the given account; the wallet shows the plain text to the user. */
export async function signEvm(address: string, message: string): Promise<string> {
  const eth = evmProvider();
  if (!eth) throw new Error("No Ethereum wallet found in this browser.");
  const accounts = ((await eth.request({ method: "eth_requestAccounts" })) as string[]).map((a) => a.toLowerCase());
  if (!accounts.includes(address.toLowerCase())) throw new Error(`Switch your Ethereum wallet to ${address.slice(0, 6)}…${address.slice(-4)} and try again.`);
  return (await eth.request({ method: "personal_sign", params: [toHex(message), address] })) as string;
}
