// Requests a reviewer made from this browser, with their private keys.
// No accounts: the list lives only on the reviewer's device.
"use client";

import { useMemo, useSyncExternalStore } from "react";

export interface MyRequest {
  code: string;
  key: string;
  label: string;
  title: string;
  createdAt: number;
}

const KEY = "avowry.requests.v1";
const EVT = "avowry:requests";

function read(): MyRequest[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as MyRequest[];
  } catch {
    return [];
  }
}

export function rememberRequest(r: MyRequest) {
  localStorage.setItem(KEY, JSON.stringify([r, ...read().filter((x) => x.code !== r.code)].slice(0, 100)));
  window.dispatchEvent(new Event(EVT));
}

export function forgetRequest(code: string) {
  localStorage.setItem(KEY, JSON.stringify(read().filter((x) => x.code !== code)));
  window.dispatchEvent(new Event(EVT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useMyRequests(): MyRequest[] {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY) ?? "[]", () => "[]");
  return useMemo(() => {
    try {
      return JSON.parse(raw) as MyRequest[];
    } catch {
      return [];
    }
  }, [raw]);
}

/** The private tracking link. The key sits after "#", so browsers never send it to any server. */
export const trackingUrl = (origin: string, code: string, key: string) => `${origin}/r/${code}#k=${key}`;
/** Short link for the applicant. Opens the builder filled in, and unfurls as a Solana Blink on X. */
export const applicantUrl = (origin: string, code: string) => `${origin}/a/${code}`;
