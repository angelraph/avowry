/** CoinGecko attribution, shown wherever CoinGecko figures appear (per CoinGecko's attribution guide). */
export function CgCredit({ className = "", dark }: { className?: string; dark?: boolean }) {
  return (
    <p className={`text-xs ${dark ? "text-white/60" : "text-muted"} ${className}`}>
      Price and market data by{" "}
      <a
        href="https://www.coingecko.com/en/api?utm_source=avowry&utm_medium=referral"
        target="_blank"
        rel="noreferrer"
        className={`font-medium underline underline-offset-2 ${dark ? "text-white" : "text-navy"}`}
      >
        CoinGecko
      </a>
    </p>
  );
}
