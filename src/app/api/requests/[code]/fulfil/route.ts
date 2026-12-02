import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { loadRequest, mismatches, saveRequest } from "@/lib/requests";
import { readAttestation } from "@/lib/sas";
import { documentHash } from "@/lib/declaration";
import { summarySentence } from "@/lib/format";
import { clientId, limited, LIMITS } from "@/lib/limit";
import type { SealedDocument } from "@/lib/types";

export const maxDuration = 30;

/**
 * The holder sends their issued statement to the reviewer who asked for it.
 * Accepted only if the document matches its Solana record and answers the request.
 */
export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const stop = await limited([[LIMITS.request, clientId(req)]], "requests");
  if (stop) return stop;
  const { code } = await params;
  try {
    const r = await loadRequest(code.toUpperCase());
    if (!r) throw new Error("This request doesn't exist or has expired.");
    const { attestation, doc } = (await req.json()) as { attestation: string; doc: SealedDocument };
    new PublicKey(attestation);
    if (!doc?.statement || !doc?.declaration) throw new Error("The statement is missing.");

    const chain = await readAttestation(attestation);
    if (!chain.data) throw new Error("No valid Avowry statement at that address.");
    if (chain.expiry && Date.now() / 1000 >= chain.expiry) throw new Error("That statement has expired. Make a new one.");
    if ((await documentHash(doc)) !== chain.data.document_hash)
      throw new Error("This statement doesn't match its record on Solana.");
    const problems = mismatches(r, doc);
    if (problems.length) throw new Error(problems.join(" "));

    r.fulfilment = {
      attestation,
      cluster: chain.network,
      at: Math.floor(Date.now() / 1000),
      doc,
      summary: summarySentence(doc.statement),
    };
    await saveRequest(r);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
