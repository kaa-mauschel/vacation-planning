"use client";

import { cacheGet, cacheSet } from "./offline";
import { distanceKm } from "./geo";

// Orte in der Umgebung aus OpenStreetMap (Overpass) – kostenlos, ohne Schlüssel.

export type NearCat = "essen" | "sehenswert" | "aussicht" | "strand" | "familie" | "baden";
export type NearPlace = { id: string; name: string; cat: NearCat; sub: string; lat: number; lon: number; km: number; free: boolean; family: boolean; indoor: boolean; hours?: string; website?: string;
  // Essen: Ernährung, Küche, Frühstück
  veg?: boolean; vegan?: boolean; cuisine?: string[]; breakfast?: boolean; amenity?: string;
  // Geheimtipps: wie bekannt (Wikipedia/Wikidata = bekannt)
  famous?: boolean };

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
  const key = `near2:${lat.toFixed(3)},${lon.toFixed(3)}:${radiusKm}`;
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
        id: `${el.type}${el.id}`, name: t["name:de"] || t.name, cat: c.cat, sub: (() => { const cu = (t.cuisine || "").split(";")[0].trim().toLowerCase(); return cu && c.cat === "essen" && !["vegan", "vegetarian"].includes(cu) ? `${c.sub} · ${cuisineLabel(cu)}` : c.sub; })(),
        lat: plat, lon: plon, km: distanceKm([lat, lon], [plat, plon]),
        free: t.fee === "no" || ["viewpoint"].includes(t.tourism) || t.natural === "beach" || t.leisure === "playground" || ["monument", "ruins"].includes(t.historic),
        family: ["zoo", "theme_park", "aquarium"].includes(t.tourism) || ["playground", "water_park"].includes(t.leisure) || t.natural === "beach" || t.amenity === "ice_cream" || t.kids === "yes" || t["kids_area"] === "yes",
        indoor, hours: t.opening_hours, website: t.website || t["contact:website"],
        ...(c.cat === "essen" ? essenInfo(t) : {}),
        famous: !!(t.wikipedia || t.wikidata),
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

// Restaurant-Merkmale aus OpenStreetMap
const CUISINE_DE: Record<string, string> = { italian: "Italienisch", pizza: "Pizza", regional: "Regional", local: "Regional", spanish: "Spanisch", tapas: "Tapas", greek: "Griechisch", french: "Französisch", portuguese: "Portugiesisch", seafood: "Fisch & Meeresfrüchte", fish: "Fisch", burger: "Burger", asian: "Asiatisch", chinese: "Chinesisch", japanese: "Japanisch", sushi: "Sushi", thai: "Thailändisch", indian: "Indisch", mexican: "Mexikanisch", vegan: "Vegan", vegetarian: "Vegetarisch", coffee_shop: "Kaffee", cake: "Kuchen", ice_cream: "Eis", german: "Deutsch", austrian: "Österreichisch", mediterranean: "Mediterran", steak_house: "Steak", turkish: "Türkisch", kebab: "Kebab", breakfast: "Frühstück", bakery: "Bäckerei", crepe: "Crêpes", international: "International" };
export const cuisineLabel = (c: string) => CUISINE_DE[c] || c.replace(/_/g, " ");
export function essenInfo(t: Record<string, string>) {
  const cuisine = (t.cuisine || "").split(";").map((x) => x.trim().toLowerCase()).filter(Boolean);
  const veg = ["yes", "only", "limited"].includes(t["diet:vegetarian"]) || cuisine.includes("vegetarian") || ["yes", "only"].includes(t["diet:vegan"]) || cuisine.includes("vegan");
  const vegan = ["yes", "only"].includes(t["diet:vegan"]) || cuisine.includes("vegan");
  const earlyOpen = /(^|[ ,;])0?[5-8]:\d{2}-/.test(t.opening_hours || "");
  const breakfast = t.amenity === "cafe" || t.breakfast === "yes" || cuisine.includes("breakfast") || cuisine.includes("coffee_shop") || earlyOpen;
  return { veg, vegan, cuisine, breakfast, amenity: t.amenity };
}

// ---------- Geheimtipps (Hidden Gems) ----------
export type GemCat = "bucht" | "dorf" | "aussicht" | "natur" | "historisch";
export const GEM_CATS: { id: GemCat; label: string; emoji: string }[] = [
  { id: "bucht", label: "Buchten & Strände", emoji: "🏝️" },
  { id: "dorf", label: "Kleine Dörfer", emoji: "🏘️" },
  { id: "aussicht", label: "Aussichtspunkte", emoji: "🌄" },
  { id: "natur", label: "Natur", emoji: "🌿" },
  { id: "historisch", label: "Ruinen & Historisches", emoji: "🏛️" },
];
export type Gem = { id: string; name: string; cat: GemCat; sub: string; lat: number; lon: number; km: number; famous: boolean; score: number; info?: string };

function gemClass(t: Record<string, string>): { cat: GemCat; sub: string } | null {
  if (t.natural === "bay") return { cat: "bucht", sub: "Bucht" };
  if (t.natural === "beach") return { cat: "bucht", sub: "Strand" };
  if (t.place === "village") return { cat: "dorf", sub: "Dorf" };
  if (t.place === "hamlet") return { cat: "dorf", sub: "Weiler" };
  if (t.tourism === "viewpoint") return { cat: "aussicht", sub: "Aussichtspunkt" };
  if (t.natural === "waterfall" || t.waterway === "waterfall") return { cat: "natur", sub: "Wasserfall" };
  if (t.natural === "cave_entrance") return { cat: "natur", sub: "Höhle" };
  if (t.natural === "spring") return { cat: "natur", sub: "Quelle" };
  if (t.natural === "peak") return { cat: "natur", sub: t.ele ? `Gipfel · ${t.ele} m` : "Gipfel" };
  if (t.natural === "hot_spring") return { cat: "natur", sub: "Heiße Quelle" };
  if (["ruins", "archaeological_site", "castle", "tower"].includes(t.historic)) return { cat: "historisch", sub: { ruins: "Ruine", archaeological_site: "Ausgrabung", castle: "Burg", tower: "Turm" }[t.historic] as string };
  return null;
}

export async function loadGems(lat: number, lon: number, radiusKm: number): Promise<Gem[]> {
  const key = `gems:${lat.toFixed(3)},${lon.toFixed(3)}:${radiusKm}`;
  const hit = cacheGet<{ t: number; g: Gem[] }>(key);
  if (hit && Date.now() - hit.t < 3 * 86400e3) return hit.g;
  const a = `(around:${Math.round(radiusKm * 1000)},${lat},${lon})`;
  const q = `[out:json][timeout:25];(
nwr${a}[natural~"^(bay|beach)$"][name];
node${a}[place~"^(village|hamlet)$"][name];
node${a}[tourism=viewpoint];
nwr${a}[natural~"^(waterfall|cave_entrance|spring|peak|hot_spring)$"][name];
nwr${a}[waterway=waterfall][name];
nwr${a}[historic~"^(ruins|archaeological_site|castle|tower)$"][name];
);out center tags 400;`;
  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "content-type": "application/x-www-form-urlencoded" } });
    if (!res.ok) return hit?.g || [];
    const j = await res.json();
    const seen = new Set<string>();
    const out: Gem[] = [];
    for (const el of j.elements || []) {
      const t = el.tags || {};
      const c = gemClass(t);
      const plat = el.lat ?? el.center?.lat, plon = el.lon ?? el.center?.lon;
      if (!c || plat == null) continue;
      const name = t["name:de"] || t.name || (c.cat === "aussicht" ? "Aussichtspunkt" : "");
      if (!name) continue;
      const k = `${name}|${c.cat}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const famous = !!(t.wikipedia || t.wikidata || t.tourism === "attraction");
      const busy = t.supervised === "yes" || t.lifeguard === "yes" || t.amenity === "parking" || !!t.fee;
      const km = distanceKm([lat, lon], [plat, plon]);
      // Geheimtipp-Wert: unbekannt, ruhig, nicht zu weit weg
      let score = (famous ? 0 : 3) + (busy ? 0 : 1) + (c.cat === "bucht" && t.natural === "bay" ? 1 : 0) + (c.cat === "dorf" && t.place === "hamlet" ? 1 : 0) - km / Math.max(5, radiusKm);
      if (c.cat === "aussicht" && !t.name) score -= 1;
      out.push({ id: `${el.type}${el.id}`, name, cat: c.cat, sub: c.sub, lat: plat, lon: plon, km, famous, score, info: t.description || t["description:de"] || undefined });
    }
    out.sort((x, y) => y.score - x.score);
    cacheSet(key, { t: Date.now(), g: out });
    return out;
  } catch {
    return hit?.g || [];
  }
}

// ---------- Essen entlang einer Strecke ----------
// Punkte etwa alle `stepKm` entlang der Straßenroute, dann Restaurants & Cafés im Umkreis
export type RouteFood = NearPlace & { atKm: number };
export async function loadRouteFood(line: [number, number][], stepKm = 30): Promise<RouteFood[]> {
  if (line.length < 2) return [];
  const samples: { p: [number, number]; km: number }[] = [];
  let acc = 0, next = stepKm / 2;
  for (let i = 1; i < line.length; i++) {
    acc += distanceKm(line[i - 1], line[i]);
    if (acc >= next) { samples.push({ p: line[i], km: acc }); next += stepKm; }
    if (samples.length >= 10) break;
  }
  if (!samples.length) samples.push({ p: line[Math.floor(line.length / 2)], km: acc / 2 });
  const key = `routefood:${samples.map((s) => s.p.map((x) => x.toFixed(2)).join(",")).join(";")}`;
  const hit = cacheGet<{ t: number; r: RouteFood[] }>(key);
  if (hit && Date.now() - hit.t < 3 * 86400e3) return hit.r;
  const parts = samples.map((s) => `nwr(around:2500,${s.p[0]},${s.p[1]})[amenity~"^(restaurant|cafe|fast_food)$"][name];`).join("\n");
  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: "data=" + encodeURIComponent(`[out:json][timeout:30];(\n${parts}\n);out center tags 300;`), headers: { "content-type": "application/x-www-form-urlencoded" } });
    if (!res.ok) return hit?.r || [];
    const j = await res.json();
    const seen = new Set<string>();
    const out: RouteFood[] = [];
    for (const el of j.elements || []) {
      const t = el.tags || {};
      const plat = el.lat ?? el.center?.lat, plon = el.lon ?? el.center?.lon;
      if (!t.name || plat == null || seen.has(t.name)) continue;
      seen.add(t.name);
      const near = samples.reduce((b, s) => { const d = distanceKm(s.p, [plat, plon]); return d < b.d ? { d, s } : b; }, { d: 1e9, s: samples[0] });
      out.push({
        id: `${el.type}${el.id}`, name: t["name:de"] || t.name, cat: "essen",
        sub: (t.amenity === "cafe" ? "Café" : t.amenity === "fast_food" ? "Imbiss" : "Restaurant") + (t.cuisine ? ` · ${cuisineLabel(t.cuisine.split(";")[0].trim().toLowerCase())}` : ""),
        lat: plat, lon: plon, km: near.d, atKm: Math.round(near.s.km), free: false, family: false, indoor: true, hours: t.opening_hours, website: t.website, ...essenInfo(t),
      });
    }
    out.sort((a, b) => a.atKm - b.atKm || a.km - b.km);
    cacheSet(key, { t: Date.now(), r: out });
    return out;
  } catch {
    return hit?.r || [];
  }
}
