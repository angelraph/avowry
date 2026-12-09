"use client";

import { useEffect, useState } from "react";

const KEY = "avowry.firstrun.v1";

const STEPS = [
  {
    t: "Say why you need it",
    d: "Pick the visa, landlord or bank. Avowry looks up the official amount and checks your funds against it.",
  },
  {
    t: "Prove the wallet is yours",
    d: "Your wallet app asks you to sign a short message. Signing is like a fingerprint: it proves ownership, and it can't send or approve anything.",
  },
  {
    t: "Share one link",
    d: "You get a PDF and a link. The reviewer opens it with no crypto app and sees a green check, plus whether the money stayed put after.",
  },
];

/** A plain-language start for someone who has never used crypto for paperwork. Dismissed once, remembered on this device. */
export function FirstRun() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      // localStorage is only readable after mount; showing the guide afterwards is intended
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShow(localStorage.getItem(KEY) !== "done");
    } catch {
      setShow(true);
    }
  }, []);
  if (!show) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, "done");
    } catch {
      /* private mode: just hide it */
    }
    setShow(false);
  };
  return (
    <section className="mt-6 rounded-2xl border border-gold/40 bg-gold-soft/50 p-5" aria-label="How this works">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#8a6420]">New to this? Here&apos;s all of it</p>
          <h2 className="mt-1 font-display text-xl font-medium text-navy">Three steps. Nothing leaves your wallet.</h2>
        </div>
        <button onClick={close} className="shrink-0 rounded-full border border-navy/20 bg-white px-3 py-1 text-sm text-navy hover:border-navy/50">
          Got it
        </button>
      </div>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.t} className="rounded-xl bg-white p-4">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-navy text-sm font-medium text-white">{i + 1}</span>
            <p className="mt-2 font-medium text-navy">{s.t}</p>
            <p className="mt-1 text-sm text-muted">{s.d}</p>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-muted">
        No wallet yet? You can still see a full sample statement first, with no sign-up.
      </p>
    </section>
  );
}
