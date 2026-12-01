"use client";

// Kartenkacheln fürs Reisegebiet offline speichern.
// Bewusst sparsam (OpenStreetMap-Nutzungsregeln): nur rund um Unterkünfte und
// Stationen, begrenzte Zoomstufen, höchstens MAX Kacheln, nacheinander mit Pause.
// Gespeichert im selben Cache, aus dem der Service Worker die Karte offline lädt.

const CACHE = "up-tiles";
const MAX = 450;
const key = (z: number, x: number, y: number) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
const lon2x = (lon: number, z: number) => Math.floor(((lon + 180) / 360) * 2 ** z);
const lat2y = (lat: number, z: number) => { const r = (lat * Math.PI) / 180; return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z); };

function box(z: number, s: number, w: number, n: number, e: number, out: Set<string>) {
  const x0 = lon2x(w, z), x1 = lon2x(e, z), y0 = lat2y(n, z), y1 = lat2y(s, z);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.add(key(z, x, y));
}

// Rund um jeden Punkt: Detailansicht (ca. 2,5 km) und Umgebung; dazu die Übersicht der ganzen Reise
export function tilesFor(points: [number, number][]): string[] {
  const out = new Set<string>();
  if (!points.length) return [];
  const lats = points.map((p) => p[0]), lons = points.map((p) => p[1]);
  const pad = 0.3;
  for (let z = 5; z <= 9; z++) box(z, Math.min(...lats) - pad, Math.min(...lons) - pad, Math.max(...lats) + pad, Math.max(...lons) + pad, out);
  const near: { z: number; km: number }[] = [{ z: 11, km: 12 }, { z: 12, km: 6 }, { z: 13, km: 3.5 }, { z: 14, km: 2.5 }, { z: 15, km: 1.5 }];
  for (const [lat, lon] of points) {
    for (const { z, km } of near) {
      const dLat = km / 111, dLon = km / (111 * Math.cos((lat * Math.PI) / 180));
      box(z, lat - dLat, lon - dLon, lat + dLat, lon + dLon, out);
    }
  }
  return Array.from(out).slice(0, MAX);
}

export async function countCached(urls: string[]): Promise<number> {
  if (!("caches" in window)) return 0;
  const cache = await caches.open(CACHE);
  let n = 0;
  for (const u of urls) if (await cache.match(u)) n++;
  return n;
}

export async function saveTiles(urls: string[], onProgress: (done: number, total: number) => void, signal?: { stop: boolean }) {
  const cache = await caches.open(CACHE);
  let done = 0;
  for (const u of urls) {
    if (signal?.stop) break;
    if (!(await cache.match(u))) {
      try {
        const res = await fetch(u, { mode: "cors", credentials: "omit" });
        if (res.ok) await cache.put(u, res);
      } catch { /* später erneut */ }
      await new Promise((r) => setTimeout(r, 120));
    }
    done++;
    onProgress(done, urls.length);
  }
}
