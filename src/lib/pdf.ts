// Builds the statement PDF in the browser. The full canonical statement is
// embedded in the PDF metadata so the verifier can re-hash it and compare with
// the fingerprint recorded on Solana: any edit to the figures fails the check.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { canonicalJson } from "./engine/statement";
import { day, money, ORIGIN_LABEL, requirementSentence, stressSentence, summarySentence } from "./format";
import { translatedSummary } from "./i18n";
import type { AssetClassId, SealedDocument } from "./types";

const CLASS_NAME: Record<AssetClassId, string> = {
  cash: "Cash equivalents",
  stocks: "Tokenized stocks and funds",
  commodities: "Tokenized gold and commodities",
  crypto: "Major crypto",
  speculative: "Small, thinly traded tokens",
  lookalike: "Look-alike tokens (counted as 0)",
};

export const PDF_PREFIX = "avowry:";

const INK = rgb(0.08, 0.09, 0.12);
const MUTED = rgb(0.36, 0.39, 0.44);
const SEAL = rgb(0.06, 0.36, 0.29);
const RULE = rgb(0.89, 0.87, 0.83);

// Standard PDF fonts only cover WinAnsi; anything else becomes "?".
const clean = (t: string) => t.replace(/[^\x20-\x7E -ÿ€…’‘“”•–—·]/g, "?");

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = clean(text).split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) > width && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export async function makeStatementPdf(input: {
  doc: SealedDocument;
  summary: string;
  documentHash: string;
  attestation: string;
  verifyUrl: string;
  cluster: string;
}): Promise<Uint8Array> {
  const { doc: sealed, documentHash: hash, attestation, verifyUrl } = input;
  const s = sealed.statement;
  const d = sealed.declaration;
  const doc = await PDFDocument.create();
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const mono = await doc.embedFont(StandardFonts.Courier);
  const f = s.fiat;
  const M = (n: number) => money(n, f, { code: true });

  doc.setTitle("Avowry statement of funds");
  doc.setAuthor("Avowry");
  doc.setCreator("Avowry (avowry)");
  doc.setKeywords([`sha256:${hash}`, `attestation:${attestation}`]);
  doc.setSubject(PDF_PREFIX + btoa(unescape(encodeURIComponent(canonicalJson(sealed)))));

  const W = 595.28;
  const H = 841.89;
  const X = 48;
  const CW = W - X * 2;
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - 56;

  const ensure = (need: number) => {
    if (y - need < 70) {
      page = doc.addPage([W, H]);
      y = H - 56;
    }
  };
  const text = (t: string, o: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; x?: number } = {}) => {
    const size = o.size ?? 10;
    for (const line of wrap(t, o.font ?? reg, size, CW - ((o.x ?? X) - X))) {
      ensure(size + 4);
      page.drawText(line, { x: o.x ?? X, y, size, font: o.font ?? reg, color: o.color ?? INK });
      y -= size + 4;
    }
  };
  const rule = () => {
    page.drawLine({ start: { x: X, y }, end: { x: W - X, y }, thickness: 0.6, color: RULE });
    y -= 14;
  };

  // header
  page.drawCircle({ x: X + 10, y: y + 4, size: 10, borderColor: SEAL, borderWidth: 1.6 });
  page.drawText("A", { x: X + 6.4, y: y, size: 10, font: bold, color: SEAL });
  page.drawText("Avowry", { x: X + 28, y: y - 1, size: 18, font: serif, color: INK });
  page.drawText("STATEMENT OF FUNDS", { x: W - X - bold.widthOfTextAtSize("STATEMENT OF FUNDS", 9), y: y + 2, size: 9, font: bold, color: SEAL });
  y -= 30;
  text(`Issued ${day(s.issuedAt)} · valid until ${day(s.expiresAt)} · purpose: ${s.purpose} · currency: ${f.toUpperCase()}`, {
    size: 9,
    color: MUTED,
  });
  y -= 6;
  rule();

  // declaration
  text("DECLARED BY THE HOLDER", { size: 8, font: bold, color: MUTED });
  text(d.name, { size: 16, font: serif });
  text(
    `Signed with ${d.signatures.length} wallet${d.signatures.length > 1 ? "s" : ""}. The name is the holder's own declaration, not an ID check: compare it with their passport.`,
    { size: 8.5, color: MUTED },
  );
  y -= 6;
  rule();

  // summary
  text(summarySentence(s, { code: true }), { size: 13, font: serif });
  const tr = translatedSummary(s, s.reviewerLanguage ?? "en", { code: true });
  if (tr) {
    y -= 6;
    text(tr.title.toUpperCase(), { size: 8, font: bold, color: MUTED });
    text(tr.text, { size: 11, font: serif });
    text(tr.note, { size: 7.5, color: MUTED });
  }
  y -= 10;

  // key figures
  ensure(60);
  const cols = [
    ["WORTH TODAY", M(s.totals.marketFiat)],
    ["IF SOLD NOW", M(s.totals.realisableFiat)],
    [`HELD EVERY DAY, ${s.seasoning.days} DAYS`, M(s.seasoning.floorFiat)],
  ];
  cols.forEach(([label, value], i) => {
    const cx = X + (CW / 3) * i;
    page.drawText(label, { x: cx, y, size: 7.5, font: bold, color: MUTED });
    page.drawText(clean(value), { x: cx, y: y - 20, size: 16, font: serif, color: INK });
  });
  y -= 44;
  text(`Lowest daily value on ${day(s.seasoning.floorDay)}. 1 USD = ${s.usdToFiat.toLocaleString("en-GB")} ${f.toUpperCase()} (CoinGecko).`, {
    size: 8.5,
    color: MUTED,
  });
  y -= 6;

  // price-fall check
  const st = stressSentence(s, { code: true });
  if (st) {
    ensure(40);
    text("IF PRICES FELL LIKE THEIR WORST MONTH OF THE PAST YEAR", { size: 8, font: bold, color: MUTED });
    text(st, { size: 10 });
    text("From CoinGecko daily prices over the last 365 days. A record of past moves, not a forecast.", { size: 7.5, color: MUTED });
    y -= 6;
  }
  text("Still held: the check page shows whether these wallets kept the funds on each day since issue.", { size: 8.5, color: MUTED });
  y -= 6;

  // asset classes
  if (s.classes.length) {
    ensure(30);
    text("WHAT THE MONEY IS HELD IN", { size: 8, font: bold, color: MUTED });
    for (const c of s.classes.filter((x) => x.valueUsd * s.usdToFiat >= 1)) {
      ensure(14);
      page.drawText(clean(CLASS_NAME[c.cls]), { x: X, y, size: 10, font: reg, color: INK });
      const v = clean(
        c.cls === "lookalike" ? `${s.lookalikes.length} found` : `${M(c.valueUsd * s.usdToFiat)}   sell now: ${M(c.realisableUsd * s.usdToFiat)}`,
      );
      page.drawText(v, { x: W - X - reg.widthOfTextAtSize(v, 10), y, size: 10, font: reg, color: INK });
      y -= 15;
    }
    y -= 6;
  }

  // seasoning chart
  if (s.seasoning.series.length > 1) {
    ensure(80);
    const ch = 60;
    const max = Math.max(...s.seasoning.series.map((p) => p.valueUsd), 1);
    const pts = s.seasoning.series.map((p, i) => ({
      x: X + (i / (s.seasoning.series.length - 1)) * CW,
      y: y - ch + (p.valueUsd / max) * ch,
    }));
    for (let i = 1; i < pts.length; i++)
      page.drawLine({ start: pts[i - 1], end: pts[i], thickness: 1.4, color: SEAL });
    page.drawLine({ start: { x: X, y: y - ch }, end: { x: W - X, y: y - ch }, thickness: 0.5, color: RULE });
    y -= ch + 18;
  }
  rule();

  // provenance
  text("WHERE TODAY'S VALUE CAME FROM", { size: 8, font: bold, color: MUTED });
  const tot = s.provenance.shares.reduce((a, b) => a + b.valueUsd, 0) || 1;
  for (const sh of s.provenance.shares) {
    ensure(14);
    page.drawText(clean(ORIGIN_LABEL[sh.origin]), { x: X, y, size: 10, font: reg, color: INK });
    const v = clean(`${M(sh.valueUsd * s.usdToFiat)}  ·  ${Math.round((sh.valueUsd / tot) * 100)}%`);
    page.drawText(v, { x: W - X - reg.widthOfTextAtSize(v, 10), y, size: 10, font: reg, color: INK });
    y -= 15;
  }
  y -= 6;
  rule();

  // holdings
  if (s.holdings.length) {
    text("ASSETS", { size: 8, font: bold, color: MUTED });
    for (const h of s.holdings) {
      ensure(14);
      page.drawText(clean(`${h.label.slice(0, 52)} (${h.symbol}) ${h.amount.toLocaleString("en-GB", { maximumFractionDigits: 4 })}`), {
        x: X,
        y,
        size: 9.5,
        font: reg,
      });
      const v = clean(`${M(h.valueUsd * s.usdToFiat)}   sell: ${M(h.realisableUsd * s.usdToFiat)}${h.costBasisUsd ? `   cost: ${M(h.costBasisUsd * s.usdToFiat)}` : ""}`);
      page.drawText(v, { x: W - X - reg.widthOfTextAtSize(v, 9.5), y, size: 9.5, font: reg });
      y -= 13;
      if (h.risk?.flags.length) text(`  Warning: ${h.risk.flags.join("; ")}.`, { size: 8, color: MUTED });
    }
    y -= 6;
    rule();
  }

  // money trail
  if (s.provenance.events.length) {
    text(`MONEY TRAIL (${s.provenance.events.length} INFLOWS)`, { size: 8, font: bold, color: MUTED });
    for (const e of s.provenance.events.slice(0, 60)) {
      text(
        `${day(e.timestamp)}  ${e.symbol} ${e.amount.toLocaleString("en-GB", { maximumFractionDigits: 4 })}  ${ORIGIN_LABEL[e.origin]}${
          e.origin === "exchange" ? ` (${e.label}, public exchange label)` : e.label ? ` ("${e.label}", holder's claim)` : ""
        }  tx ${e.txHash.slice(0, 20)}...`,
        { size: 8, font: mono },
      );
    }
    if (s.provenance.events.length > 60) text(`…and ${s.provenance.events.length - 60} more, listed on the verifier page.`, { size: 8, color: MUTED });
    y -= 6;
    rule();
  }

  if (s.notValued.length || s.notes.length || s.lookalikes.length) {
    text("LEFT OUT, AND WHY", { size: 8, font: bold, color: MUTED });
    if (s.lookalikes.length)
      text(`${s.lookalikes.length} look-alike token(s) using a famous name count as 0. They are not the real asset.`, { size: 9 });
    if (s.notValued.length)
      text(`${s.notValued.length} token(s) CoinGecko can't value count as 0 (often look-alikes or spam).`, { size: 9 });
    for (const n of s.notes) text(`• ${n}`, { size: 9 });
    y -= 6;
    rule();
  }

  // glossary for reviewers without a crypto background
  ensure(120);
  text("HOW TO READ THIS", { size: 8, font: bold, color: MUTED });
  const glossary: [string, string][] = [
    ["Wallet", "An account on the Solana network. Only the holder of its private key can sign for it."],
    ["Worth today", "Holdings valued at current market prices from CoinGecko."],
    ["If sold now", "What the holdings would raise if sold today, after the price drop that a sale of this size causes."],
    ["Held every day", "The lowest value the wallets held at the end of any day in the period."],
    ["Stablecoin", "A token designed to stay worth one US dollar (or another currency), like USDC."],
    ["Tokenized stock", "A token that tracks the price of a listed company's share or a fund, issued by a regulated firm."],
    ["Attestation", "A tamper-proof record on Solana, signed by Avowry, holding this document's fingerprint."],
  ];
  for (const [t, dsc] of glossary) text(`${t}: ${dsc}`, { size: 8.5 });
  y -= 6;
  rule();

  // verification block
  ensure(150);
  const qr = await QRCode.toDataURL(verifyUrl, { margin: 0, width: 220 });
  const img = await doc.embedPng(qr);
  page.drawImage(img, { x: W - X - 96, y: y - 96, width: 96, height: 96 });
  const tx = X;
  const startY = y;
  text("HOW TO CHECK THIS STATEMENT", { size: 8, font: bold, color: SEAL, x: tx });
  text("Scan the code, or open the link below and drop this PDF onto the page.", { size: 9, x: tx });
  text("Editing anything in this file will make the check fail.", { size: 9, x: tx });
  y -= 4;
  page.drawText(clean(verifyUrl), { x: tx, y, size: 7.5, font: mono, color: INK });
  y -= 12;
  page.drawText(`Fingerprint (SHA-256): ${hash.slice(0, 32)}`, { x: tx, y, size: 7, font: mono, color: MUTED });
  y -= 9;
  page.drawText(`                       ${hash.slice(32)}`, { x: tx, y, size: 7, font: mono, color: MUTED });
  y -= 9;
  page.drawText(`Solana attestation: ${attestation}`, { x: tx, y, size: 7, font: mono, color: MUTED });
  y = Math.min(y, startY - 106);

  // cover letter for the reviewer, as the first page
  page = doc.insertPage(0, [W, H]);
  y = H - 56;
  page.drawCircle({ x: X + 10, y: y + 4, size: 10, borderColor: SEAL, borderWidth: 1.6 });
  page.drawText("A", { x: X + 6.4, y: y, size: 10, font: bold, color: SEAL });
  page.drawText("Avowry", { x: X + 28, y: y - 1, size: 18, font: serif, color: INK });
  page.drawText("A NOTE FOR THE REVIEWER", { x: W - X - bold.widthOfTextAtSize("A NOTE FOR THE REVIEWER", 9), y: y + 2, size: 9, font: bold, color: SEAL });
  y -= 40;
  const forWhat = s.requirement ? s.requirement.title : { visa: "a visa application", bank: "a bank", rental: "renting a home", loan: "a loan", other: "" }[s.purpose] ?? "";
  text("To whoever asked for proof of funds,", { size: 13, font: serif });
  y -= 4;
  text(
    `${d.name} has sent you an Avowry statement of funds${forWhat ? ` for ${forWhat}` : ""}. This page explains what it proves and how to check it in about 30 seconds. You don't need a crypto account or any app.`,
    { size: 11, font: serif },
  );
  y -= 10;
  const sect = (t: string) => {
    y -= 4;
    text(t, { size: 8, font: bold, color: SEAL });
  };
  const bullet = (t: string) => text(`•  ${t}`, { size: 9.5 });
  const shareOf = (o: string[]) => s.provenance.shares.filter((x) => o.includes(x.origin)).reduce((a, b) => a + b.valueUsd, 0) / (tot || 1);
  sect("WHAT IT PROVES");
  bullet(d.signatures.length > 1 ? `The holder controls the ${d.signatures.length} wallets in this statement. Each one signed the declaration, which nobody can do without that wallet's private key.` : "The holder controls the wallet in this statement. It signed the declaration, which nobody can do without the wallet's private key.");
  bullet(`Worth ${M(s.totals.marketFiat)} today, about ${M(s.totals.realisableFiat)} if sold now, and at least ${M(s.seasoning.floorFiat)} held at the end of every day for the last ${s.seasoning.days} days.`);
  const rq = requirementSentence(s, { code: true });
  if (rq) bullet(rq);
  bullet(
    `${Math.round(shareOf(["bought", "exchange", "own_wallet", "declared", "before_window"]) * 100)}% of today's value was bought, withdrawn from a known exchange, moved from the holder's own wallets, received from a source they named, or held before this period.${s.provenance.events.length ? " The full money trail, with every transaction, is on the next pages." : ""}`,
  );
  sect("HOW IT WAS MEASURED");
  bullet(`Prices and market data from the CoinGecko API, in ${f.toUpperCase()} (1 USD = ${s.usdToFiat.toLocaleString("en-GB")} ${f.toUpperCase()}).`);
  bullet("'Held every day' is the lowest end-of-day value, rebuilt from the wallets' full transfer history, so money borrowed for one day doesn't count.");
  bullet("'If sold now' uses exchange order books and Solana pool liquidity, so small tokens aren't counted at their sticker price.");
  bullet("Look-alike scam tokens and tokens with no market price count as zero.");
  sect("HOW TO CHECK IT IN 30 SECONDS");
  bullet(`Scan the QR code on the last page, or open ${verifyUrl}`);
  bullet(`Drop this PDF onto that page. A green check means every figure matches the record sealed on Solana on ${day(s.issuedAt)}. Change one character and it fails.`);
  bullet("Look at 'Still held' to see whether the money stayed in the wallets on every day since.");
  bullet("If the holder is with you, press 'Ask the holder to confirm now'. They sign on their phone and your page turns green within seconds.");
  sect("WHAT IT IS NOT");
  bullet(`Independent evidence from public blockchain data, not a bank letter or financial advice. The name is the holder's own declaration: compare it with their ID. Valid until ${day(s.expiresAt)}.`);

  // footer on every page
  for (const p of doc.getPages()) {
    p.drawText(
      clean(
        `Data by CoinGecko API. 'If sold now', 'held every day', 'came from', asset classes and the funds-rule check are Avowry calculations, not CoinGecko fields. Evidence, not a bank letter or financial advice.${input.cluster === "devnet" ? " Recorded on Solana devnet (test network)." : ""}`,
      ),
      { x: X, y: 34, size: 6.5, font: reg, color: MUTED, maxWidth: CW },
    );
  }

  return doc.save();
}

/** Reads the embedded statement and declaration back out of an Avowry PDF. */
export async function readStatementPdf(bytes: ArrayBuffer): Promise<SealedDocument> {
  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  } catch {
    throw new Error("This file isn't a readable PDF.");
  }
  const subject = pdf.getSubject();
  if (!subject?.startsWith(PDF_PREFIX)) throw new Error("This PDF wasn't made by Avowry.");
  const doc = JSON.parse(decodeURIComponent(escape(atob(subject.slice(PDF_PREFIX.length))))) as SealedDocument;
  if (!doc?.statement || !doc?.declaration) throw new Error("This PDF was made by an older version of Avowry.");
  return doc;
}
