"use client";

import { DESTINATIONS, metaOf } from "./destinations";

// Lernende Empfehlungen: Was du dir ansiehst und merkst, fließt in
// „Für dich entdeckt“ und „Passend für dich“ ein (nur auf deinem Gerät gespeichert).
const VIEWS = "up-views";
const COMPARE = "up-compare";
export const COMPARE_EVENT = "compare-changed";

function read<T>(k: string, fb: T): T { try { const r = window.localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; } }
function write(k: string, v: unknown) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch {} }

export function trackView(destId: string) {
  const v = read<Record<string, number>>(VIEWS, {});
  v[destId] = (v[destId] || 0) + 1;
  write(VIEWS, v);
}

// Gewicht je Interesse/Kategorie aus angesehenen (1) und gemerkten (3) Zielen, 0–1 normiert
export function learnedWeights(savedIds: string[] = [], lovedIso: string[] = []): Record<string, number> {
  if (typeof window === "undefined") return {};
  const views = read<Record<string, number>>(VIEWS, {});
  const w: Record<string, number> = {};
  const add = (id: string, n: number) => {
    const d = DESTINATIONS.find((x) => x.id === id);
    if (!d) return;
    [...metaOf(d).interessen, d.kategorie].forEach((i) => { w[i] = (w[i] || 0) + n; });
  };
  Object.entries(views).forEach(([id, n]) => add(id, Math.min(n, 5)));
  savedIds.forEach((id) => add(id, 3));
  // Lieblingsländer aus „Meine Welt“: deren Ziele prägen, was „ähnlich“ ist
  DESTINATIONS.filter((d) => lovedIso.includes(d.iso2)).forEach((d) => add(d.id, 2));
  const max = Math.max(0, ...Object.values(w));
  if (!max) return {};
  Object.keys(w).forEach((k) => { w[k] = w[k] / max; });
  return w;
}

export function getCompare(): string[] { return typeof window === "undefined" ? [] : read<string[]>(COMPARE, []); }
export function toggleCompare(id: string) {
  const c = getCompare();
  const next = c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(-3);
  write(COMPARE, next);
  window.dispatchEvent(new Event(COMPARE_EVENT));
  return next;
}
export function clearCompare() { write(COMPARE, []); window.dispatchEvent(new Event(COMPARE_EVENT)); }
