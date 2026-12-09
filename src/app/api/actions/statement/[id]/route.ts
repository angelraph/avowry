import { PublicKey } from "@solana/web3.js";
import { readAttestation } from "@/lib/sas";
import { money, day } from "@/lib/format";
import { ruleById } from "@/lib/requirements";
import { loadWatch } from "@/lib/watch";
import { summarize } from "@/lib/watchDays";
import { actionError, actionJson, actionOptions, iconUrl, originOf } from "@/lib/actions";

const VERDICT: Record<string, string> = {
  meets: "meets the funds rule",
  short: "did not meet the funds rule when issued",
  too_recent: "had enough, but not for long enough when issued",
  no_fixed_amount: "has no fixed amount for this rule",
};

/** Blink: a statement's live status, read from Solana, with Still held. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const origin = originOf(req);
  try {
    new PublicKey(id);
  } catch {
    return actionError("That isn't an Avowry statement link.");
  }
  try {
    const r = await readAttestation(id);
    if (!r.data || !r.genuineIssuer) {
      return actionJson({
        type: "action",
        icon: iconUrl(origin, { title: "Not valid", line: "No Avowry statement here. It may have been withdrawn.", tone: "warn" }),
        title: "Avowry statement: not valid",
        description: "No Avowry statement exists at this address. It may have been withdrawn by the holder.",
        label: "Not valid",
        disabled: true,
      });
    }
    const d = r.data;
    const expired = r.expiry !== 0 && Date.now() / 1000 >= r.expiry;
    const floor = money(Number(d.floor_fiat), d.fiat);
    const [ruleId, verdict] = d.requirement ? d.requirement.split(":") : [null, null];
    const rule = ruleId ? ruleById(ruleId) : undefined;

    const parts = [
      expired
        ? `This statement expired on ${day(r.expiry)}.`
        : `Genuine Avowry statement, recorded on Solana ${r.network === "mainnet-beta" ? "mainnet" : "devnet"} on ${day(d.issued_at)} and valid until ${day(r.expiry)}.`,
      `${floor} held every day for ${d.seasoning_days} days; worth ${money(Number(d.market_fiat), d.fiat)} when issued.`,
    ];
    if (rule && verdict) parts.push(`${rule.title}: ${VERDICT[verdict] ?? verdict}.`);
    const w = expired ? null : await loadWatch(id).catch(() => null);
    if (w && w.rule) {
      const s = summarize(w);
      if (s.status === "held") parts.push(`Still held: above ${money(w.rule.requiredAmount, w.rule.currency)} on all ${s.checkedDays} days checked since issue.`);
      else if (s.status === "dropped") parts.push(`Not held since issue: fell below the required amount on ${day(s.firstDropDay!)}.`);
    }
    parts.push("Open the check page and drop the PDF to check every figure. Data by CoinGecko API.");

    return actionJson({
      type: "action",
      icon: iconUrl(origin, {
        title: expired ? "Expired" : "Genuine statement",
        line: `${floor} held every day for ${d.seasoning_days} days`,
        tone: expired ? "warn" : "ok",
      }),
      title: expired ? "Avowry statement: expired" : "Avowry statement: genuine",
      description: parts.join(" "),
      label: "Open the check page",
      links: { actions: [{ type: "external-link", label: "Open the check page", href: `/api/actions/statement/${id}` }] },
    });
  } catch (e) {
    return actionError((e as Error).message, 502);
  }
}

/** The only button opens the full check page. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return actionJson({ type: "external-link", externalLink: `${originOf(req)}/v/${id}`, message: "Opening the check page." });
}

export const OPTIONS = actionOptions;
