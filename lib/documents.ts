"use client";

import { supabase } from "./supabaseClient";
import { resizeImage } from "./profiles";
import { newId } from "./offline";

// Dokumente & Tickets (PDFs, Fotos) einer Reise.
// - liegen im privaten Speicher "reise-dokumente" im Ordner der Reise
//   (nur Mitreisende haben Zugriff, siehe supabase/2026-12-dokumente.sql)
// - werden nach dem ersten Öffnen bzw. vorab für anstehende Reisen auf dem
//   Gerät gespeichert (Cache Storage "up-docs"), damit sie offline gehen.

export const DOC_BUCKET = "reise-dokumente";
const CACHE = "up-docs";
const MAX_BYTES = 15 * 1024 * 1024;

export type DocFile = { path: string; name: string; type: string; size: number };

const cacheKey = (path: string) => `${window.location.origin}/__docs/${encodeURIComponent(path)}`;
const hasCaches = () => typeof window !== "undefined" && "caches" in window;

export async function uploadDocument(projectId: string, file: File): Promise<DocFile> {
  let body: Blob = file;
  let type = file.type || "application/octet-stream";
  let name = file.name || "Dokument";
  // Fotos verkleinern (Handyfotos sind oft 5–10 MB), PDFs bleiben unverändert
  if (type.startsWith("image/") && !type.includes("gif") && !type.includes("svg")) {
    try { body = await resizeImage(file, 2000); type = "image/jpeg"; name = name.replace(/\.(heic|heif|png|webp)$/i, ".jpg"); } catch {}
  }
  if (body.size > MAX_BYTES) throw new Error("Die Datei ist größer als 15 MB.");
  const safe = name.normalize("NFD").replace(/[^\w.\-]+/g, "_").slice(-80);
  const path = `${projectId}/${newId()}-${safe}`;
  const { error } = await supabase.storage.from(DOC_BUCKET).upload(path, body, { contentType: type, upsert: false });
  if (error) {
    if (!navigator.onLine) throw new Error("Zum Hochladen brauchst du eine Internetverbindung.");
    if (/bucket|not found/i.test(error.message)) throw new Error("Der Dokumenten-Speicher ist noch nicht eingerichtet – bitte das SQL-Update (supabase/2026-12-dokumente.sql) ausführen.");
    throw new Error("Hochladen hat nicht geklappt.");
  }
  await putCache(path, body, type);
  return { path, name, type, size: body.size };
}

async function putCache(path: string, blob: Blob, type: string) {
  if (!hasCaches()) return;
  try {
    const cache = await caches.open(CACHE);
    await cache.put(cacheKey(path), new Response(blob, { headers: { "content-type": type } }));
  } catch {}
}

export async function isCached(path: string): Promise<boolean> {
  if (!hasCaches()) return false;
  try { return !!(await (await caches.open(CACHE)).match(cacheKey(path))); } catch { return false; }
}

// Datei holen: zuerst vom Gerät, sonst herunterladen (und dann merken)
export async function getDocument(file: DocFile): Promise<Blob> {
  if (hasCaches()) {
    try {
      const hit = await (await caches.open(CACHE)).match(cacheKey(file.path));
      if (hit) return await hit.blob();
    } catch {}
  }
  const { data, error } = await supabase.storage.from(DOC_BUCKET).download(file.path);
  if (error || !data) throw new Error(navigator.onLine ? "Die Datei konnte nicht geladen werden." : "Diese Datei ist noch nicht auf dem Gerät gespeichert – öffne sie einmal mit Internet.");
  await putCache(file.path, data, file.type);
  return data;
}

export async function deleteDocument(path: string) {
  await supabase.storage.from(DOC_BUCKET).remove([path]);
  if (hasCaches()) { try { await (await caches.open(CACHE)).delete(cacheKey(path)); } catch {} }
}

export async function removeTripDocuments(projectId: string) {
  const { data } = await supabase.storage.from(DOC_BUCKET).list(projectId, { limit: 1000 });
  const paths = (data || []).map((f) => `${projectId}/${f.name}`);
  if (paths.length) await supabase.storage.from(DOC_BUCKET).remove(paths);
  if (hasCaches()) {
    try {
      const cache = await caches.open(CACHE);
      await Promise.all(paths.map((p) => cache.delete(cacheKey(p))));
    } catch {}
  }
}

// Für den Offline-Modus: alle Dateien anstehender Reisen vorab aufs Gerät holen
export async function prefetchDocuments(files: DocFile[]) {
  for (const f of files) {
    if (await isCached(f.path)) continue;
    try { await getDocument(f); } catch { /* später erneut */ }
  }
}

export const fmtSize = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
