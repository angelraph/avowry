// Client-side helpers (browser). No API keys here.
import type { Statement } from "./types";

export const FIATS: [string, string][] = [
  ["usd", "US dollar"],
  ["eur", "Euro"],
  ["gbp", "British pound"],
  ["ngn", "Nigerian naira"],
  ["php", "Philippine peso"],
  ["inr", "Indian rupee"],
  ["try", "Turkish lira"],
  ["ars", "Argentine peso"],
  ["brl", "Brazilian real"],
  ["mxn", "Mexican peso"],
  ["zar", "South African rand"],
  ["aed", "UAE dirham"],
  ["cad", "Canadian dollar"],
  ["aud", "Australian dollar"],
  ["sgd", "Singapore dollar"],
  ["myr", "Malaysian ringgit"],
  ["idr", "Indonesian rupiah"],
  ["vnd", "Vietnamese dong"],
  ["jpy", "Japanese yen"],
  ["krw", "South Korean won"],
  ["chf", "Swiss franc"],
  ["pkr", "Pakistani rupee"],
  ["uah", "Ukrainian hryvnia"],
];

export const PURPOSES = [
  ["visa", "Visa application"],
  ["bank", "Bank or exchange compliance"],
  ["rental", "Renting a home"],
  ["loan", "Loan or mortgage"],
  ["other", "Something else"],
] as const;

export interface BuiltStatement {
  statement: Statement;
  hash: string;
  summary: string;
  seal: string | null; // null for previews, which can't be issued
  preview: boolean;
  calls: { path: string; ms: number; status: number }[];
  unnamedSenders: { address: string; count: number }[];
}

/** Reads a newline-delimited JSON build stream, reporting progress until the result arrives. */
export async function streamBuild(
  url: string,
  body: unknown,
  onProgress: (step: string, done: number, total: number) => void,
): Promise<BuiltStatement> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok || !res.body) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.error ?? `Request failed (${res.status})`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.type === "progress") onProgress(msg.step, msg.done, msg.total);
      else if (msg.type === "error") throw new Error(msg.error);
      else if (msg.type === "done") return msg as BuiltStatement;
    }
    if (done) throw new Error("The connection closed before the statement was ready.");
  }
}

export const SAMPLES = [
  { key: "saver", label: "Saver", blurb: "Dollars, an S&P 500 fund and SOL" },
  { key: "investor", label: "Investor", blurb: "Tesla, Alphabet and Nvidia shares on Solana" },
  { key: "trader", label: "Trader", blurb: "SOL and a long tail of memecoins" },
] as const;

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
  return json as T;
}
