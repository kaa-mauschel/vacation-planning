"use client";

import { supabase } from "./supabaseClient";
import type { Item } from "./types";

// ==================================================================
// Offline-Modus
// 1. Lese-Speicher: Listen einer Reise werden auf dem Gerät gespeichert
//    (localStorage) und beim Öffnen sofort angezeigt.
// 2. Warteschlange: Änderungen ohne Netz werden gemerkt und automatisch
//    nachgeholt, sobald wieder Empfang da ist.
// ==================================================================

const PREFIX = "up-cache:";
const QUEUE_KEY = "up-queue";
export const QUEUE_EVENT = "offline-queue-changed";
export const SYNCED_EVENT = "offline-synced";

export function cacheGet<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function cacheSet(key: string, value: unknown) {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Speicher voll: ältere Reise-Caches löschen und einmal neu versuchen
    try {
      Object.keys(window.localStorage).filter((k) => k.startsWith(PREFIX + "items:")).slice(0, 20).forEach((k) => window.localStorage.removeItem(k));
      window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {}
  }
}

export const itemsKey = (projectId: string, section: string) => `items:${projectId}:${section}`;

// Sortierung wie bei der Datenbank-Abfrage (position aufsteigend, neueste zuerst)
export function sortItems(list: Item[]) {
  return [...list].sort((a, b) => (a.position - b.position) || (b.created_at || "").localeCompare(a.created_at || ""));
}

// Ist ein Fehler nur "kein Netz"? Dann wird später erneut versucht statt abzubrechen.
export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const msg = String((err as any)?.message || err || "");
  return /Failed to fetch|NetworkError|Load failed|network|fetch failed|ERR_INTERNET/i.test(msg);
}

// ---------- Warteschlange ----------
export type QueuedOp =
  | { id: string; kind: "insert"; rows: any[] }
  | { id: string; kind: "update"; rowId: string; data: any; project_id: string; section: string }
  | { id: string; kind: "delete"; rowId: string; project_id: string; section: string };

export function getQueue(): QueuedOp[] {
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setQueue(q: QueuedOp[]) {
  try { window.localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch {}
  window.dispatchEvent(new Event(QUEUE_EVENT));
}

type NewOp =
  | { kind: "insert"; rows: any[] }
  | { kind: "update"; rowId: string; data: any; project_id: string; section: string }
  | { kind: "delete"; rowId: string; project_id: string; section: string };

export function enqueue(op: NewOp) {
  const q = getQueue();
  q.push({ ...(op as any), id: Math.random().toString(36).slice(2) });
  setQueue(q);
}

// Noch nicht hochgeladene Änderungen auf frisch geladene Daten anwenden,
// damit nichts "zurückspringt", bevor der Abgleich fertig ist.
export function applyPending(rows: Item[], projectId: string, section: string): Item[] {
  let out = [...rows];
  for (const op of getQueue()) {
    if (op.kind === "insert") {
      for (const r of op.rows) if (r.project_id === projectId && r.section === section && !out.some((x) => x.id === r.id)) out.unshift(r);
    } else if (op.project_id === projectId && op.section === section) {
      if (op.kind === "update") out = out.map((x) => (x.id === op.rowId ? { ...x, data: op.data } : x));
      if (op.kind === "delete") out = out.filter((x) => x.id !== op.rowId);
    }
  }
  return out;
}

let flushing = false;
// Warteschlange abarbeiten (beim Start und sobald wieder Netz da ist)
export async function flushQueue(): Promise<number> {
  if (flushing) return getQueue().length;
  flushing = true;
  try {
    let q = getQueue();
    while (q.length) {
      const op = q[0];
      let error: any = null;
      if (op.kind === "insert") {
        // upsert: falls ein früherer Versuch schon angekommen ist, entsteht kein Duplikat
        ({ error } = await supabase.from("items").upsert(op.rows, { onConflict: "id", ignoreDuplicates: true }));
      } else if (op.kind === "update") {
        ({ error } = await supabase.from("items").update({ data: op.data }).eq("id", op.rowId));
      } else {
        ({ error } = await supabase.from("items").delete().eq("id", op.rowId));
      }
      if (error && isNetworkError(error)) break; // immer noch offline -> später erneut
      if (error) console.warn("Offline-Änderung verworfen", op, error);
      q = getQueue().filter((x) => x.id !== op.id);
      setQueue(q);
    }
    if (!getQueue().length) window.dispatchEvent(new Event(SYNCED_EVENT));
    return getQueue().length;
  } finally {
    flushing = false;
  }
}

// Eindeutige ID schon auf dem Gerät erzeugen – so funktionieren auch spätere
// Änderungen an offline angelegten Einträgen.
export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// Alles Gespeicherte zu einer Reise vom Gerät entfernen (nach Löschen/Verlassen)
export function forgetTrip(projectId: string) {
  try {
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith(`${PREFIX}items:${projectId}:`) || k === `${PREFIX}project:${projectId}`)
      .forEach((k) => window.localStorage.removeItem(k));
    const trips = cacheGet<{ project: { id: string } }[]>("trips");
    if (trips) cacheSet("trips", trips.filter((t) => t.project.id !== projectId));
    setQueue(getQueue().filter((op) => (op.kind === "insert" ? !op.rows.some((r) => r.project_id === projectId) : op.project_id !== projectId)));
  } catch {}
}
