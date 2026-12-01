"use client";

import { geocode } from "./routing";
import { cacheGet, cacheSet } from "./offline";

// Koordinaten für Highlights, Restaurants & Co. – damit sie auf der Karte erscheinen.
// Nominatim erlaubt höchstens 1 Anfrage pro Sekunde, deshalb läuft alles über eine
// gemeinsame Warteschlange. Ergebnisse werden am Eintrag gespeichert (für alle
// Mitreisenden) und zusätzlich auf dem Gerät gemerkt.

let chain: Promise<unknown> = Promise.resolve();
let last = 0;

export function geocodeQueued(query: string): Promise<{ lat: number; lon: number } | null> {
  const key = `geo:${query.trim().toLowerCase()}`;
  const hit = cacheGet<{ lat: number; lon: number } | false>(key);
  if (hit) return Promise.resolve(hit);
  if (hit === false) return Promise.resolve(null);
  const run = chain.then(async () => {
    const wait = Math.max(0, last + 1100 - Date.now());
    if (wait) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    try {
      const g = await geocode(query);
      const val = g ? { lat: g.lat, lon: g.lon } : null;
      cacheSet(key, val || false);
      return val;
    } catch {
      return null; // offline o. Ä. – später erneut
    }
  });
  chain = run.catch(() => {});
  return run;
}

export const placeQuery = (d: Record<string, any>) => [d.name, d.context || d.group].filter(Boolean).join(", ");

// Straßenroute (OSRM) durch mehrere Punkte – für die Karte; Ergebnis wird gemerkt
export async function roadRoute(points: [number, number][]): Promise<[number, number][] | null> {
  if (points.length < 2) return null;
  const pts = points.slice(0, 25);
  const coords = pts.map(([lat, lon]) => `${lon.toFixed(5)},${lat.toFixed(5)}`).join(";");
  const key = `osrm:${coords}`;
  const hit = cacheGet<[number, number][]>(key);
  if (hit) return hit;
  try {
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=simplified&geometries=geojson`);
    if (!res.ok) return null;
    const data = await res.json();
    const line = data?.routes?.[0]?.geometry?.coordinates as [number, number][] | undefined;
    if (!line) return null;
    const out = line.map(([lon, lat]) => [lat, lon] as [number, number]);
    cacheSet(key, out);
    return out;
  } catch {
    return null;
  }
}

// Luftlinie in km (für Tagesrouten-Hinweise)
export function distanceKm(a: [number, number], b: [number, number]) {
  const R = 6371, toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]), dLon = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
