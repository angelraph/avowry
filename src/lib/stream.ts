// Streams a long build as newline-delimited JSON: progress lines, then one result or error line.
import { buildForWallets, type BuildRequest } from "./build";
import { statementHash } from "./engine/statement";
import { summarySentence } from "./format";
import { sealStatement } from "./auth";

export type StreamLine =
  | { type: "progress"; step: string; done: number; total: number }
  | {
      type: "done";
      statement: Awaited<ReturnType<typeof buildForWallets>>["statement"];
      hash: string;
      summary: string;
      seal: string | null;
      preview: boolean;
      calls: { path: string; ms: number; status: number }[];
      unnamedSenders: { address: string; count: number }[];
    }
  | { type: "error"; error: string };

export function streamBuild(req: BuildRequest, opts: { preview: boolean }): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (line: StreamLine) => controller.enqueue(enc.encode(`${JSON.stringify(line)}\n`));
      try {
        const r = await buildForWallets(req, (step, done, total) => send({ type: "progress", step, done, total }));
        const hash = await statementHash(r.statement);
        send({
          type: "done",
          statement: r.statement,
          hash,
          summary: summarySentence(r.statement),
          // previews are never sealed, so they can never be issued
          seal: opts.preview ? null : sealStatement(hash, req.wallets),
          preview: opts.preview,
          calls: r.calls,
          unnamedSenders: r.unnamedSenders,
        });
      } catch (e) {
        console.error(e);
        send({ type: "error", error: (e as Error).message });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
