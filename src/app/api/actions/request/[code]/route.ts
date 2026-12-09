import { loadRequest } from "@/lib/requests";
import { requestAmount, requestLines, requestTitle } from "@/lib/requestText";
import { actionError, actionJson, actionOptions, iconUrl, originOf } from "@/lib/actions";

/** Blink: a reviewer's request for proof of funds. The button opens the builder, already filled in. */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const origin = originOf(req);
  const r = await loadRequest(code.toUpperCase());
  if (!r)
    return actionJson({
      type: "action",
      icon: iconUrl(origin, { title: "Request expired", line: "Ask for a new link.", tone: "warn" }),
      title: "Avowry request: expired",
      description: "This request has expired or doesn't exist.",
      label: "Expired",
      disabled: true,
    });
  const amount = requestAmount(r);
  const done = !!r.fulfilment;
  return actionJson({
    type: "action",
    icon: iconUrl(origin, { title: requestTitle(r), line: amount ?? `${r.label} asks for proof of funds`, tone: done ? "ok" : "brand" }),
    title: `${r.label} asks for proof of funds`,
    description: [
      `${requestTitle(r)}${amount ? `: ${amount}` : ""}.`,
      ...requestLines(r).map((l) => `${l}.`),
      done
        ? "A statement has already been sent for this request."
        : "Make a statement from your Solana wallets in about two minutes. You only sign messages, never a transaction.",
    ].join(" "),
    label: done ? "Already answered" : "Make my statement",
    disabled: done,
    links: done ? undefined : { actions: [{ type: "external-link", label: "Make my statement", href: `/api/actions/request/${r.code}` }] },
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = await loadRequest(code.toUpperCase());
  if (!r) return actionError("This request has expired.");
  return actionJson({ type: "external-link", externalLink: `${originOf(req)}/app/new?request=${r.code}`, message: "Opening the statement builder." });
}

export const OPTIONS = actionOptions;
