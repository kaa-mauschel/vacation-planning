"use client";

import { cacheGet, cacheSet } from "./offline";

// Wechselkurse der EZB (frankfurter.app): 1 EUR = x Fremdwährung.
// 12 Stunden gemerkt, offline wird der letzte bekannte Kurs genutzt.
export async function rate(code: string): Promise<number | null> {
  if (code === "EUR") return 1;
  const k = `fx:${code}`;
  const hit = cacheGet<{ t: number; r: number }>(k);
  if (hit && Date.now() - hit.t < 12 * 3600e3) return hit.r;
  try {
    const res = await fetch(`https://api.frankfurter.app/latest?from=EUR&to=${code}`);
    const j = await res.json();
    const r = j?.rates?.[code];
    if (r) { cacheSet(k, { t: Date.now(), r }); return r; }
  } catch {}
  return hit?.r ?? null;
}

// Häufige Reisewährungen (von der EZB unterstützt)
export const CURRENCIES = ["EUR", "USD", "GBP", "CHF", "DKK", "SEK", "NOK", "ISK", "CZK", "PLN", "HUF", "RON", "TRY", "THB", "JPY", "IDR", "CAD", "AUD", "NZD", "MXN", "ZAR", "SGD", "HKD", "CNY", "KRW", "INR", "BRL", "ILS", "MYR", "PHP"];
export const fmtMoney = (n: number, code: string) => n.toLocaleString("de-DE", { minimumFractionDigits: ["JPY", "ISK", "HUF", "IDR", "KRW"].includes(code) ? 0 : 2, maximumFractionDigits: ["JPY", "ISK", "HUF", "IDR", "KRW"].includes(code) ? 0 : 2 }) + " " + (code === "EUR" ? "€" : code);
