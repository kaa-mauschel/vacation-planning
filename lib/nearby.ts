"use client";

import { cacheGet, cacheSet } from "./offline";
import { distanceKm } from "./geo";

// Orte in der Umgebung aus OpenStreetMap (Overpass) – kostenlos, ohne Schlüssel.

export type NearCat = "essen" | "sehenswert" | "aussicht" | "strand" | "familie" | "baden";
export type NearPlace = { id: string; name: string; cat: NearCat; sub: string; lat: number; lon: number; km: number; free: boolean; family: boolean; indoor: boolean; hours?: string; website?: string };

export const NEAR_CATS: { id: NearCat; label: string; emoji: string }[] = [
  { id: "essen", label: "Essen & Café", emoji: "🍴" },
  { id: "sehenswert", label: "Sehenswert", emoji: "🏛️" },
  { id: "aussicht", label: "Aussicht", emoji: "🌄" },
  { id: "strand", label: "Strand", emoji: "🏖️" },
  { id: "baden", label: "Baden", emoji: "🏊" },
  { id: "familie", label: "Familie", emoji: "🧸" },
];

const SUB: Record<string, string> = { restaurant: "Restaurant", cafe: "Café", ice_cream: "Eisdiele", attraction: "Sehenswürdigkeit", museum: "Museum", gallery: "Galerie", viewpoint: "Aussichtspunkt", zoo: "Zoo", theme_park: "Freizeitpark", aquarium: "Aquarium", beach: "Strand", castle: "Burg/Schloss", monument: "Denkmal", ruins: "Ruine", playground: "Spielplatz", water_park: "Wasserpark", swimming_pool: "Schwimmbad" };

function classify(t: Record<string, string>): { cat: NearCat; sub: string } | null {
  if (["restaurant", "cafe", "ice_cream"].includes(t.amenity)) return { cat: "essen", sub: SUB[t.amenity] };
  if (t.natural === "beach") return { cat: "strand", sub: "Strand" };
  if (t.tourism === "viewpoint") return { cat: "aussicht", sub: "Aussichtspunkt" };
  if (["zoo", "theme_park", "aquarium"].includes(t.tourism) || t.leisure === "playground") return { cat: "familie", sub: SUB[t.tourism || t.leisure] };
  if (["water_park", "swimming_pool"].includes(t.leisure)) return { cat: "baden", sub: SUB[t.leisure] };
  if (["attraction", "museum", "gallery"].includes(t.tourism) || ["castle", "monument", "ruins"].includes(t.historic)) return { cat: "sehenswert", sub: SUB[t.tourism] || SUB[t.historic] };
  return null;
}

export async function loadNearby(lat: number, lon: number, radiusKm: number): Promise<NearPlace[]> {
  const key = `near:${lat.toFixed(3)},${lon.toFixed(3)}:${radiusKm}`;
  const hit = cacheGet<{ t: number; p: NearPlace[] }>(key);
  if (hit && Date.now() - hit.t < 24 * 3600e3) return hit.p;
  const r = Math.round(radiusKm * 1000);
  const a = `(around:${r},${lat},${lon})`;
  const q = `[out:json][timeout:25];(
nwr${a}[amenity~"^(restaurant|cafe|ice_cream)$"][name];
nwr${a}[tourism~"^(attraction|museum|gallery|viewpoint|zoo|theme_park|aquarium)$"][name];
nwr${a}[historic~"^(castle|monument|ruins)$"][name];
nwr${a}[natural=beach][name];
nwr${a}[leisure~"^(playground|water_park|swimming_pool)$"][name][access!=private];
);out center tags 250;`;
  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "content-type": "application/x-www-form-urlencoded" } });
    if (!res.ok) return hit?.p || [];
    const j = await res.json();
    const seen = new Set<string>();
    const out: NearPlace[] = [];
    for (const el of j.elements || []) {
      const t = el.tags || {};
      const c = classify(t);
      const plat = el.lat ?? el.center?.lat, plon = el.lon ?? el.center?.lon;
      if (!c || !t.name || plat == null) continue;
      const k = `${t.name}|${c.cat}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const indoor = ["museum", "gallery", "aquarium"].includes(t.tourism) || t.amenity === "cafe" || t.amenity === "restaurant" || (t.leisure === "swimming_pool" && t.indoor === "yes") || t.historic === "castle";
      out.push({
        id: `${el.type}${el.id}`, name: t["name:de"] || t.name, cat: c.cat, sub: t.cuisine && c.cat === "essen" ? `${c.sub} · ${t.cuisine.split(";")[0].replace(/_/g, " ")}` : c.sub,
        lat: plat, lon: plon, km: distanceKm([lat, lon], [plat, plon]),
        free: t.fee === "no" || ["viewpoint"].includes(t.tourism) || t.natural === "beach" || t.leisure === "playground" || ["monument", "ruins"].includes(t.historic),
        family: ["zoo", "theme_park", "aquarium"].includes(t.tourism) || ["playground", "water_park"].includes(t.leisure) || t.natural === "beach" || t.amenity === "ice_cream" || t.kids === "yes" || t["kids_area"] === "yes",
        indoor, hours: t.opening_hours, website: t.website || t["contact:website"],
      });
    }
    out.sort((x, y) => x.km - y.km);
    cacheSet(key, { t: Date.now(), p: out });
    return out;
  } catch {
    return hit?.p || [];
  }
}

// Einfache Auswertung gängiger Öffnungszeiten ("Mo-Fr 09:00-18:00; Sa 10:00-14:00", "24/7").
// Liefert true/false oder null, wenn das Format nicht sicher erkannt wird.
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
export function isOpenNow(hours: string | undefined, now = new Date()): boolean | null {
  if (!hours) return null;
  const h = hours.trim();
  if (h === "24/7") return true;
  const day = (now.getDay() + 6) % 7; // 0 = Mo
  const mins = now.getHours() * 60 + now.getMinutes();
  let decided: boolean | null = null;
  for (const part of h.split(";").map((p) => p.trim()).filter(Boolean)) {
    const m = part.match(/^((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?(?:,(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*)?\s*(off|closed|(?:\d{1,2}:\d{2}-\d{1,2}:\d{2}(?:,\s*)?)+)$/);
    if (!m) return null;
    const dayExpr = m[1] || "Mo-Su";
    const applies = dayExpr.split(",").some((rng) => {
      const [a, b] = rng.split("-");
      const ia = DAYS.indexOf(a), ib = b ? DAYS.indexOf(b) : ia;
      return ia <= ib ? day >= ia && day <= ib : day >= ia || day <= ib;
    });
    if (!applies) continue;
    if (m[2] === "off" || m[2] === "closed") { decided = false; continue; }
    decided = m[2].split(",").some((span) => {
      const [s, e] = span.trim().split("-").map((x) => { const [hh, mm] = x.split(":").map(Number); return hh * 60 + mm; });
      return e > s ? mins >= s && mins < e : mins >= s || mins < e; // über Mitternacht
    });
  }
  return decided ?? false;
}
