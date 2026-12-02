import { ImageResponse } from "next/og";
import { readAttestation } from "@/lib/sas";
import { money } from "@/lib/format";
import { ruleById } from "@/lib/requirements";

export const alt = "Avowry statement check";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 300;

const VERDICT: Record<string, string> = {
  meets: "Meets the funds rule",
  short: "Does not meet the funds rule yet",
  too_recent: "Enough money, not held long enough yet",
  no_fixed_amount: "No fixed amount for this rule",
};

/** The card people see when a statement link is shared in a chat or an email. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let title = "Statement not found";
  let line = "It may have been withdrawn by the holder.";
  let figure = "";
  let verdict = "";
  let ok = false;
  try {
    const r = await readAttestation(id);
    if (r.data) {
      const d = r.data;
      const expired = r.expiry !== 0 && Date.now() / 1000 >= r.expiry;
      ok = !expired;
      title = expired ? "This statement has expired" : "Genuine Avowry statement";
      figure = `${money(Number(d.floor_fiat), d.fiat)} held every day for ${d.seasoning_days} days`;
      line = `Worth ${money(Number(d.market_fiat), d.fiat)} when issued · recorded on Solana ${r.network === "mainnet-beta" ? "mainnet" : "devnet"}`;
      if (d.requirement) {
        const [ruleId, v] = d.requirement.split(":");
        verdict = `${ruleById(ruleId)?.title ?? ruleId}: ${VERDICT[v] ?? v}`;
      }
    }
  } catch {
    /* fall back to the not-found card */
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(160deg, #081533 0%, #0b1c45 55%, #14295f 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, letterSpacing: 6, fontWeight: 700 }}>
          <div style={{ display: "flex", width: 44, height: 44, borderRadius: 22, background: "#d4a24c", alignItems: "center", justifyContent: "center", color: "#0b1c45", fontSize: 28 }}>
            ✓
          </div>
          AVOWRY
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 30, color: ok ? "#6ee7b7" : "#fcd34d" }}>{ok ? "✓ " : "! "}{title}</div>
          {figure && <div style={{ display: "flex", fontSize: 64, fontWeight: 700, lineHeight: 1.1 }}>{figure}</div>}
          {verdict && <div style={{ display: "flex", fontSize: 32, color: "#d4a24c" }}>{verdict}</div>}
          <div style={{ display: "flex", fontSize: 26, color: "rgba(255,255,255,0.7)" }}>{line}</div>
        </div>
        <div style={{ display: "flex", fontSize: 22, color: "rgba(255,255,255,0.55)" }}>Open the link and drop the PDF to check every figure · Data by CoinGecko API</div>
      </div>
    ),
    { ...size },
  );
}
