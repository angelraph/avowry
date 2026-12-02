"use client";

import { useState } from "react";
import type { FaqItem } from "@/lib/faq";

export function Faq({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <ul className="divide-y divide-rule border-y border-rule">
      {items.map((it, i) => {
        const isOpen = open === i;
        return (
          <li key={it.q}>
            <button
              className="flex w-full items-center justify-between gap-6 py-5 text-left"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : i)}
            >
              <span className="font-display text-lg font-medium text-navy sm:text-xl">{it.q}</span>
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border border-rule text-navy transition-transform duration-300 ${isOpen ? "rotate-45 bg-navy text-white" : ""}`}
                aria-hidden
              >
                +
              </span>
            </button>
            <div className={`grid transition-all duration-300 ${isOpen ? "grid-rows-[1fr] pb-6 opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
              <p className="overflow-hidden pr-12 leading-relaxed text-muted">{it.a}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
