// Avowry brand marks, cut from the original logo file (public/brand, built by
// scripts/brand-assets.py). The mark is an "A" shaped like a document, crossed by a gold check.
import Image from "next/image";

const MARK_RATIO = 407 / 256; // width / height of avowry-mark.png

export function LogoMark({ size = 32, mono, className }: { size?: number; mono?: "light" | "dark"; className?: string }) {
  const h = Math.round(size * 0.8);
  const w = Math.round(h * MARK_RATIO);
  return (
    <Image
      src={mono === "light" ? "/brand/avowry-mark-white.png" : "/brand/avowry-mark.png"}
      alt=""
      width={w}
      height={h}
      className={className}
      style={{ width: w, height: h }}
      priority
    />
  );
}

export function Logo({ size = 28, mono, wordmark = true, className }: { size?: number; mono?: "light" | "dark"; wordmark?: boolean; className?: string }) {
  const wordH = Math.round(size * 0.48);
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <LogoMark size={size} mono={mono} />
      {wordmark && (
        <Image
          src={mono === "light" ? "/brand/avowry-wordmark-white.png" : "/brand/avowry-wordmark.png"}
          alt="Avowry"
          width={Math.round(wordH * 6.6)}
          height={wordH}
          style={{ height: wordH, width: "auto" }}
          priority
        />
      )}
    </span>
  );
}
