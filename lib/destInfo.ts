import { DESTINATIONS, metaOf, type Destination } from "./destinations";
import { MORE_COORDS } from "./destinations2";
import { distanceKm } from "./geo";
import { cacheGet, cacheSet } from "./offline";

// Zusatzwissen zum Reiseführer: Lage, Anreise ab deinem Wohnort, Klima,
// geschätzte Kosten und ähnliche Ziele.

const BASE_COORDS: Record<string, [number, number]> = {
  mallorca: [39.62, 2.98], andalusien: [37.39, -5.98], barcelona: [41.39, 2.17], teneriffa: [28.29, -16.63],
  algarve: [37.09, -8.25], lissabon: [38.72, -9.14], toskana: [43.47, 11.25], rom: [41.9, 12.5],
  gardasee: [45.65, 10.65], amalfi: [40.63, 14.6], sardinien: [40.12, 9.01], dolomiten: [46.5, 11.8],
  paris: [48.86, 2.35], "cote-azur": [43.7, 7.26], provence: [43.95, 5.05], dalmatien: [43.51, 16.44],
  kreta: [35.24, 24.81], santorini: [36.39, 25.46], norwegen: [61.2, 7.1], island: [64.15, -21.94],
  schottland: [57.12, -4.71], amsterdam: [52.37, 4.9], prag: [50.08, 14.44], wien: [48.21, 16.37],
  "alpen-schweiz": [46.62, 8.04], ostsee: [54.35, 12.4], azoren: [37.78, -25.5], madeira: [32.65, -16.91],
  albanien: [40.1, 19.75], kotor: [42.42, 18.77], slowenien: [46.36, 14.09], lappland: [67.8, 25.0],
  marrakesch: [31.63, -7.99], "new-york": [40.71, -74.0], thailand: [7.88, 98.39], bali: [-8.4, 115.19],
  japan: [35.68, 139.69], kanada: [51.18, -115.57], malediven: [3.2, 73.22],
};
export const COORDS: Record<string, [number, number]> = { ...BASE_COORDS, ...MORE_COORDS };


export type Heimat = { name: string; lat: number; lon: number };
const BERLIN: Heimat = { name: "Berlin", lat: 52.52, lon: 13.4 };

// Grobe Anreise: bis ~750 km Luftlinie Auto/Bahn (Fahrzeit), sonst Flug (Flugzeit)
export function travelEstimate(coords: [number, number] | undefined, heimat?: Heimat | null) {
  const h = heimat || BERLIN;
  if (!coords) return null;
  const air = distanceKm([h.lat, h.lon], coords);
  const fly = air > 750;
  const km = air * (fly ? 1.1 : 1.25);
  const hours = fly ? km / 800 + 0.5 : km / 85; // Flugzeit bzw. reine Fahrzeit
  return { km: Math.round(km), mode: fly ? "Flug" : "Auto/Bahn", hours, from: h.name };
}
export const fmtHours = (h: number) => (h < 1 ? "unter 1 Std." : h < 10 ? `ca. ${Math.round(h * 2) / 2} Std.`.replace(".5", ",5") : `ca. ${Math.round(h)} Std.`);
export function anreiseHours(d: Destination, heimat?: Heimat | null) {
  return travelEstimate(COORDS[d.id], heimat)?.hours ?? metaOf(d).anreise;
}

// Kosten pro Person und Woche (grobe Schätzung: Unterkunft, Essen, Aktivitäten + Anreise)
export function costEstimate(d: Destination, heimat?: Heimat | null) {
  const base = { 1: [450, 700], 2: [700, 1100], 3: [1100, 1800] }[metaOf(d).budget];
  const t = travelEstimate(COORDS[d.id], heimat);
  const travel = !t ? 150 : t.mode === "Flug" ? 80 + t.km * 0.11 : t.km * 2 * 0.09;
  const r = (n: number) => Math.round(n / 50) * 50;
  return { min: r(base[0] + travel * 0.8), max: r(base[1] + travel * 1.3) };
}

export function similarDestinations(d: Destination, n = 4) {
  const m = metaOf(d);
  return DESTINATIONS.filter((x) => x.id !== d.id)
    .map((x) => {
      const mx = metaOf(x);
      let s = mx.interessen.filter((i) => m.interessen.includes(i)).length * 2;
      if (x.kategorie === d.kategorie) s += 2;
      if (mx.budget === m.budget) s += 1;
      if (x.region === d.region) s += 1;
      if (mx.monate.some((mo) => m.monate.includes(mo))) s += 1;
      return { x, s };
    })
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map((v) => v.x);
}

// Klima: Monatswerte aus dem letzten vollen Jahr (Open-Meteo Archiv), dauerhaft gemerkt
export type ClimateMonth = { m: number; tmax: number; tmin: number; rainDays: number };
export async function loadClimate(lat: number, lon: number): Promise<ClimateMonth[] | null> {
  const key = `climate:${lat.toFixed(1)},${lon.toFixed(1)}`;
  const hit = cacheGet<ClimateMonth[]>(key);
  if (hit) return hit;
  const y = new Date().getFullYear() - 1;
  try {
    const res = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${y}-01-01&end_date=${y}-12-31&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`);
    if (!res.ok) return null;
    const j = await res.json();
    const t: string[] = j.daily?.time || [];
    const out: ClimateMonth[] = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, tmax: 0, tmin: 0, rainDays: 0 }));
    const cnt = Array(12).fill(0);
    t.forEach((day, i) => {
      const mo = Number(day.slice(5, 7)) - 1;
      const mx = j.daily.temperature_2m_max[i], mn = j.daily.temperature_2m_min[i], pr = j.daily.precipitation_sum[i];
      if (mx == null || mn == null) return;
      out[mo].tmax += mx; out[mo].tmin += mn; cnt[mo]++;
      if ((pr || 0) >= 1) out[mo].rainDays++;
    });
    out.forEach((o, i) => { if (cnt[i]) { o.tmax = Math.round(o.tmax / cnt[i]); o.tmin = Math.round(o.tmin / cnt[i]); } });
    if (!cnt.some(Boolean)) return null;
    cacheSet(key, out);
    return out;
  } catch {
    return null;
  }
}

// Freie Ortssuche (alle Orte weltweit) – für die Suche auf Start & Entdecken
export type Place = { name: string; land: string; lat: number; lon: number; typ: string };
export async function searchPlaces(q: string): Promise<Place[]> {
  const key = `places:${q.trim().toLowerCase()}`;
  const hit = cacheGet<Place[]>(key);
  if (hit) return hit;
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=6&addressdetails=1&accept-language=de&q=${encodeURIComponent(q)}`);
    if (!res.ok) return [];
    const data = await res.json();
    const seen = new Set<string>();
    const out: Place[] = (data || [])
      .filter((r: any) => ["place", "boundary", "natural", "tourism", "leisure"].includes(r.class))
      .map((r: any) => {
        const a = r.address || {};
        const name = a.city || a.town || a.village || a.island || a.state || r.name || r.display_name.split(",")[0];
        return { name, land: a.country || "", lat: parseFloat(r.lat), lon: parseFloat(r.lon), typ: r.type };
      })
      .filter((p: Place) => { const k = `${p.name}|${p.land}`; if (seen.has(k)) return false; seen.add(k); return true; });
    cacheSet(key, out);
    return out;
  } catch {
    return [];
  }
}
