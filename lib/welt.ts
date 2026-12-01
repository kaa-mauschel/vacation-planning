import countries from "i18n-iso-countries";
import de from "i18n-iso-countries/langs/de.json";
import { countryInfo } from "./countries";
import { searchLocalRegions } from "./regions";

// „Meine Welt“: wo du schon warst, was du liebst und wo du hinwillst.
// Gespeichert in den Reisepräferenzen (prefs.welt, Schlüssel = ISO-Code klein, z. B. "pt").
countries.registerLocale(de);

export type WeltStatus = "besucht" | "liebe" | "will";
export type WeltEntry = { status: WeltStatus; jahr?: number; wieder?: "gern" | "vielleicht" | "nein"; auto?: boolean; ausRegion?: boolean };
export type Welt = Record<string, WeltEntry>;
// Regionen & Orte (z. B. Südtirol): Schlüssel "land:name", mit Koordinaten für Karte & Empfehlungen
export type RegionEntry = WeltEntry & { name: string; land: string; lat: number; lon: number; typ?: string };
export const isCity = (r: { typ?: string }) => r.typ === "Stadt";
export type Regionen = Record<string, RegionEntry>;
export const regionKey = (land: string, name: string) => `${land}:${name.trim().toLowerCase()}`;

export const STATUS_LABEL: Record<WeltStatus, string> = { besucht: "Besucht", liebe: "Liebe ich ♥", will: "Will ich hin" };
export const STATUS_COLOR: Record<WeltStatus, string> = { besucht: "#5FD6CB", liebe: "#FF5A7A", will: "#F0B43C" };

export const countryName = (iso2: string) => countries.getName(iso2.toUpperCase(), "de") || iso2.toUpperCase();
export const numericToIso2 = (num: string | number) => (countries.numericToAlpha2(String(num).padStart(3, "0")) || "").toLowerCase();
export const flagEmoji = (iso2: string) => iso2.toUpperCase().replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));

// Ländername (deutsch/englisch/lokal) -> ISO-Code
export function toIso2(name?: string): string {
  if (!name) return "";
  const n = name.trim();
  return (countryInfo(n)?.iso2 || countries.getAlpha2Code(n, "de") || countries.getAlpha2Code(n, "en") || "").toLowerCase();
}

export function allCountries(): { iso2: string; name: string }[] {
  const names = countries.getNames("de", { select: "official" });
  return Object.entries(names).map(([k, v]) => ({ iso2: k.toLowerCase(), name: v })).sort((a, b) => a.name.localeCompare(b.name, "de"));
}

export function weltStats(w: Welt = {}, r: Regionen = {}) {
  const e = Object.values(w);
  const rv = Object.values(r);
  // Länder, in denen du warst: ganz markierte + Länder mit besuchten Pins
  const besucht = new Set([...Object.entries(w).filter(([, x]) => x.status !== "will").map(([k]) => k), ...rv.filter((x) => x.status !== "will").map((x) => x.land)]).size;
  return {
    besucht, herzen: e.filter((x) => x.status === "liebe").length + rv.filter((x) => x.status === "liebe").length,
    will: e.filter((x) => x.status === "will").length + rv.filter((x) => x.status === "will").length,
    regionen: rv.filter((x) => x.status !== "will" && !isCity(x)).length, staedte: rv.filter((x) => x.status !== "will" && isCity(x)).length, prozent: Math.round((besucht / 195) * 100),
  };
}

// „Mal wieder?“: Länder mit Herz, die mindestens 2 Jahre her sind (oder ohne Jahr), nicht „eher nicht“
export function malWiederLaender(w: Welt = {}, year = new Date().getFullYear()) {
  return Object.entries(w).filter(([, x]) => x.status === "liebe" && x.wieder !== "nein" && (!x.jahr || year - x.jahr >= 2)).map(([k]) => k);
}

// Kurzfassung für die KI
export function weltForAi(w: Welt = {}, r: Regionen = {}) {
  const fmt = (k: string, x: WeltEntry) => `${countryName(k)}${x.jahr ? ` (zuletzt ${x.jahr})` : ""}`;
  const by = (f: (x: WeltEntry) => boolean) => Object.entries(w).filter(([, x]) => f(x)).map(([k, x]) => fmt(k, x));
  const parts: string[] = [];
  const liebe = by((x) => x.status === "liebe"); if (liebe.length) parts.push(`Lieblingsländer (gern wieder): ${liebe.join(", ")}`);
  const will = by((x) => x.status === "will"); if (will.length) parts.push(`Wunschländer: ${will.join(", ")}`);
  const nein = by((x) => x.wieder === "nein"); if (nein.length) parts.push(`eher nicht nochmal: ${nein.join(", ")}`);
  const besucht = by((x) => x.status === "besucht" && x.wieder !== "nein"); if (besucht.length) parts.push(`schon besucht: ${besucht.join(", ")}`);
  const rv = Object.values(r);
  const rf = (st: WeltStatus, city: boolean) => rv.filter((x) => x.status === st && isCity(x) === city).map((x) => `${x.name} (${countryName(x.land)}${x.jahr ? `, zuletzt ${x.jahr}` : ""})`);
  if (rf("liebe", false).length) parts.push(`Lieblingsregionen: ${rf("liebe", false).join(", ")}`);
  if (rf("liebe", true).length) parts.push(`Lieblingsstädte: ${rf("liebe", true).join(", ")}`);
  if (rf("will", false).length) parts.push(`Wunschregionen: ${rf("will", false).join(", ")}`);
  if (rf("will", true).length) parts.push(`Wunschstädte: ${rf("will", true).join(", ")}`);
  if (rf("besucht", false).length) parts.push(`besuchte Regionen: ${rf("besucht", false).join(", ")}`);
  if (rf("besucht", true).length) parts.push(`besuchte Städte: ${rf("besucht", true).join(", ")}`);
  return parts.join("; ");
}

// Regionen in der Nähe eines Ziels (für Empfehlungen), nächste zuerst
export function regionNear(r: Regionen = {}, lat: number, lon: number, maxKm = 120): RegionEntry | null {
  let best: RegionEntry | null = null, bestD = Infinity;
  for (const x of Object.values(r)) {
    const R = 6371, toRad = (v: number) => (v * Math.PI) / 180;
    const dLat = toRad(x.lat - lat), dLon = toRad(x.lon - lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat)) * Math.cos(toRad(x.lat)) * Math.sin(dLon / 2) ** 2;
    const d = 2 * R * Math.asin(Math.sqrt(h));
    const limit = isCity(x) ? Math.min(35, maxKm) : maxKm; // Städte gelten nur für die Stadt selbst
    if (d <= limit && d < bestD) { best = x; bestD = d; }
  }
  return best;
}

// Region/Ort innerhalb eines Landes suchen (OpenStreetMap)
export type RegionHit = { name: string; land: string; lat: number; lon: number; typ: string };
export async function searchRegions(q: string, land: string): Promise<RegionHit[]> {
  const local = searchLocalRegions(q, land);
  const online = await searchRegionsOnline(q, land);
  const seen = new Set(local.map((x) => x.name.toLowerCase()));
  return [...local, ...online.filter((x) => !seen.has(x.name.toLowerCase()))].slice(0, 10);
}
async function searchRegionsOnline(q: string, land: string): Promise<RegionHit[]> {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&addressdetails=1&accept-language=de&countrycodes=${land}&q=${encodeURIComponent(q)}`);
    if (!res.ok) return [];
    const data = await res.json();
    const TYP: Record<string, string> = { state: "Region", province: "Provinz", region: "Region", county: "Landkreis", city: "Stadt", town: "Stadt", village: "Dorf", island: "Insel", archipelago: "Inselgruppe", administrative: "Region", municipality: "Gemeinde", peninsula: "Halbinsel", mountain_range: "Gebirge", bay: "Bucht", valley: "Tal" };
    const seen = new Set<string>();
    return (data || [])
      .filter((r: any) => ["boundary", "place", "natural"].includes(r.category || r.class))
      .map((r: any) => ({ name: r.name || String(r.display_name).split(",")[0], land, lat: parseFloat(r.lat), lon: parseFloat(r.lon), typ: TYP[r.addresstype] || TYP[r.type] || "Ort" }))
      .filter((r: RegionHit) => { const k = r.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  } catch {
    return [];
  }
}

// Was liegt an dieser Stelle? (Antippen auf der Weltkarte) – Region/Insel + Land
export async function reverseRegion(lat: number, lon: number): Promise<RegionHit | null> {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=6&addressdetails=1&accept-language=de&lat=${lat}&lon=${lon}`);
    if (!res.ok) return null;
    const r = await res.json();
    const a = r.address || {};
    const land = String(a.country_code || "").toLowerCase();
    const name = a.island || a.archipelago || a.state || a.region || a.province || a.county || r.name;
    if (!land || !name) return null;
    return { name, land, lat, lon, typ: a.island ? "Insel" : "Region" };
  } catch {
    return null;
  }
}

// Städte weltweit suchen (für Städtetrips) – direkt von der Startseite von Meine Welt
// Orte weltweit (Regionen, Inseln, Küsten, Städte) – eingebaute Liste zuerst, dann online
export async function searchCities(q: string): Promise<RegionHit[]> {
  const local = searchLocalRegions(q, undefined, 6);
  let online: RegionHit[] = [];
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&addressdetails=1&accept-language=de&q=${encodeURIComponent(q)}`);
    if (res.ok) {
      const data = await res.json();
      online = (data || [])
        .filter((r: any) => ["boundary", "place", "natural"].includes(r.category || r.class) && r.addresstype !== "country")
        .map((r: any) => ({ name: r.name || String(r.display_name).split(",")[0], land: String(r.address?.country_code || "").toLowerCase(), lat: parseFloat(r.lat), lon: parseFloat(r.lon), typ: ONLINE_TYP[r.addresstype] || ONLINE_TYP[r.type] || "Ort" }));
    }
  } catch { /* offline: nur eingebaute Liste */ }
  const seen = new Set<string>();
  return [...local, ...online].filter((r) => { const k = `${r.land}:${r.name.toLowerCase()}`; if (!r.land || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
}
const ONLINE_TYP: Record<string, string> = { state: "Region", province: "Region", region: "Region", county: "Region", city: "Stadt", town: "Stadt", village: "Ort", island: "Insel", archipelago: "Insel", municipality: "Ort", peninsula: "Region", bay: "Küste", coastline: "Küste" };
