// Statements the holder issued from this browser. We keep no accounts and no
// server copy, so this list lives only on the holder's device.
"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { SealedDocument } from "./types";
import type { RequirementInput } from "./requirements";

/** What the holder chose when building, so "Renew" can rebuild the same statement. */
export interface StatementSettings {
  requirement: RequirementInput | null;
  fiat: string;
  seasoningDays: 28 | 60 | 90 | 184;
  disclosure: "totals" | "itemised";
  reviewerLanguage: string;
  network?: string;
}

export interface SavedStatement {
  attestation: string;
  signature: string;
  cluster: string;
  documentHash: string;
  verifyUrl: string;
  issuedAt: number;
  expiresAt: number;
  title: string; // e.g. "UK Student visa, course in London"
  headline: string; // e.g. "£15,940 held every day"
  verdict: string | null;
  withdrawn?: boolean;
  settings?: StatementSettings;
  doc: SealedDocument;
}

const KEY = "avowry.statements.v1";

export function loadSaved(): SavedStatement[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as SavedStatement[];
  } catch {
    return [];
  }
}

const EVT = "avowry:saved";
const notify = () => window.dispatchEvent(new Event(EVT));

function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** The saved list, kept in sync across tabs and after every change. */
export function useSaved(): SavedStatement[] {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY) ?? "[]", () => "[]");
  return useMemo(() => {
    try {
      return JSON.parse(raw) as SavedStatement[];
    } catch {
      return [];
    }
  }, [raw]);
}

/** Current time in seconds (to the minute), read on the client. */
export function useNowSeconds(): number {
  return useSyncExternalStore(
    () => () => {},
    () => Math.floor(Date.now() / 60000) * 60,
    () => 0,
  );
}

export function saveStatement(s: SavedStatement) {
  const list = loadSaved().filter((x) => x.attestation !== s.attestation);
  localStorage.setItem(KEY, JSON.stringify([s, ...list].slice(0, 50)));
  notify();
}

export function markWithdrawn(attestation: string) {
  localStorage.setItem(KEY, JSON.stringify(loadSaved().map((x) => (x.attestation === attestation ? { ...x, withdrawn: true } : x))));
  notify();
}

export function forget(attestation: string) {
  localStorage.setItem(KEY, JSON.stringify(loadSaved().filter((x) => x.attestation !== attestation)));
  notify();
}
