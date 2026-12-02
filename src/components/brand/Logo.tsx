// Avowry mark: an "A" whose left side is a document with three lines, crossed by
// a gold check. Drawn as SVG from the brand logo so it stays sharp at any size.

export function LogoMark({ size = 32, mono, className }: { size?: number; mono?: "light" | "dark"; className?: string }) {
  const navy = mono === "light" ? "#ffffff" : "var(--brand-navy, #0B1C45)";
  const gold = mono ? navy : "var(--brand-gold, #D4A24C)";
  return (
    <svg width={size} height={(size * 100) / 120} viewBox="0 0 120 100" aria-hidden className={className}>
      {/* A body: left leg and top, with the document cut out */}
      <path
        d="M4 96 L42 9 Q44.5 4 50 4 H67 Q72.5 4 75 9 L90.5 38 L83 45.5 L71.5 23.5 Q70.2 21 67.5 21 H63 L58.5 13 Q57 10.5 54 10.5 H51 Q48 10.5 46.7 13.2 L26 82 H72 L81 96 Z"
        fill={navy}
      />
      {/* document lines */}
      <rect x="47" y="35" width="32" height="6" rx="3" fill={navy} />
      <rect x="42" y="49" width="34" height="6" rx="3" fill={navy} />
      <rect x="37.5" y="63" width="22" height="6" rx="3" fill={navy} />
      {/* gold check */}
      <path d="M66 63.5 L76.5 75 L109 40.5" fill="none" stroke={gold} strokeWidth="9.5" strokeLinecap="square" strokeLinejoin="miter" />
      {/* right leg */}
      <path d="M93 51 L116 96 H97 L84.5 72 Z" fill={navy} />
    </svg>
  );
}

export function Logo({ size = 28, mono, wordmark = true, className }: { size?: number; mono?: "light" | "dark"; wordmark?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <LogoMark size={size} mono={mono} />
      {wordmark && (
        <span
          className="font-display font-semibold tracking-[0.14em]"
          style={{ fontSize: size * 0.62, color: mono === "light" ? "#fff" : "var(--brand-navy, #0B1C45)" }}
        >
          AVOWRY
        </span>
      )}
    </span>
  );
}
