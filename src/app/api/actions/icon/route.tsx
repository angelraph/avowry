import { ImageResponse } from "next/og";

export const revalidate = 300;

/** Square card used as the image of Avowry's Blinks. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const title = (q.get("t") ?? "Avowry").slice(0, 60);
  const line = (q.get("l") ?? "").slice(0, 90);
  const tone = q.get("tone");
  const accent = tone === "ok" ? "#6ee7b7" : tone === "warn" ? "#fcd34d" : "#d4a24c";
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "linear-gradient(160deg, #081533 0%, #0b1c45 55%, #14295f 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, letterSpacing: 6, fontWeight: 700 }}>
          <div style={{ display: "flex", width: 48, height: 48, borderRadius: 24, background: "#d4a24c", alignItems: "center", justifyContent: "center", color: "#0b1c45", fontSize: 30 }}>
            ✓
          </div>
          AVOWRY
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", width: 90, height: 8, borderRadius: 4, background: accent }} />
          <div style={{ display: "flex", fontSize: 62, fontWeight: 700, lineHeight: 1.1 }}>{title}</div>
          {line && <div style={{ display: "flex", fontSize: 32, color: "rgba(255,255,255,0.75)", lineHeight: 1.3 }}>{line}</div>}
        </div>
        <div style={{ display: "flex", fontSize: 22, color: "rgba(255,255,255,0.55)" }}>Proof of funds on Solana · Data by CoinGecko API</div>
      </div>
    ),
    { width: 800, height: 800 },
  );
}
