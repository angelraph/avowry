// Streams a long build as newline-delimited JSON: progress lines, then one result or error line.
import { buildForWallets, type BuildRequest } from "./build";
import { statementHash } from "./engine/statement";
import { summarySentence } from "./format";
import { sealStatement } from "./auth";
import { hasRedis, redis } from "./store";

const SAMPLE_TTL = 900;

async function cached(key: string): Promise<string | null> {
  if (!hasRedis()) return null;
  try {
    return (await redis(["GET", key])) as string | null;
  } catch {
    return null;
  }
}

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

export function streamBuild(req: BuildRequest, opts: { preview: boolean; cacheKey?: string }): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (line: StreamLine) => controller.enqueue(enc.encode(`${JSON.stringify(line)}\n`));
      try {
        // previews of public sample wallets are shared for a few minutes; real statements never are
        const hit = opts.preview && opts.cacheKey ? await cached(opts.cacheKey) : null;
        if (hit) {
          send({ type: "progress", step: "Ready", done: 1, total: 1 });
          controller.enqueue(enc.encode(`${hit}\n`));
          return;
        }
        const r = await buildForWallets(req, (step, done, total) => send({ type: "progress", step, done, total }));
        const hash = await statementHash(r.statement);
        const done: StreamLine = {
          type: "done",
          statement: r.statement,
          hash,
          summary: summarySentence(r.statement),
          // previews are never sealed, so they can never be issued
          seal: opts.preview ? null : sealStatement(hash, req.wallets),
          preview: opts.preview,
          calls: r.calls,
          unnamedSenders: r.unnamedSenders,
        };
        send(done);
        if (opts.preview && opts.cacheKey && hasRedis())
          await redis(["SET", opts.cacheKey, JSON.stringify(done), "EX", SAMPLE_TTL]).catch(() => {});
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
