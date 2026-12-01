import countries from "i18n-iso-countries";
import de from "i18n-iso-countries/langs/de.json";
import { countryInfo } from "./countries";

// „Meine Welt“: wo du schon warst, was du liebst und wo du hinwillst.
// Gespeichert in den Reisepräferenzen (prefs.welt, Schlüssel = ISO-Code klein, z. B. "pt").
countries.registerLocale(de);

export type WeltStatus = "besucht" | "liebe" | "will";
export type WeltEntry = { status: WeltStatus; jahr?: number; wieder?: "gern" | "vielleicht" | "nein"; auto?: boolean };
export type Welt = Record<string, WeltEntry>;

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

export function weltStats(w: Welt = {}) {
  const e = Object.values(w);
  const besucht = e.filter((x) => x.status === "besucht" || x.status === "liebe").length;
  return { besucht, herzen: e.filter((x) => x.status === "liebe").length, will: e.filter((x) => x.status === "will").length, prozent: Math.round((besucht / 195) * 100) };
}

// „Mal wieder?“: Länder mit Herz, die mindestens 2 Jahre her sind (oder ohne Jahr), nicht „eher nicht“
export function malWiederLaender(w: Welt = {}, year = new Date().getFullYear()) {
  return Object.entries(w).filter(([, x]) => x.status === "liebe" && x.wieder !== "nein" && (!x.jahr || year - x.jahr >= 2)).map(([k]) => k);
}

// Kurzfassung für die KI
export function weltForAi(w: Welt = {}) {
  const fmt = (k: string, x: WeltEntry) => `${countryName(k)}${x.jahr ? ` (zuletzt ${x.jahr})` : ""}`;
  const by = (f: (x: WeltEntry) => boolean) => Object.entries(w).filter(([, x]) => f(x)).map(([k, x]) => fmt(k, x));
  const parts: string[] = [];
  const liebe = by((x) => x.status === "liebe"); if (liebe.length) parts.push(`Lieblingsländer (gern wieder): ${liebe.join(", ")}`);
  const will = by((x) => x.status === "will"); if (will.length) parts.push(`Wunschländer: ${will.join(", ")}`);
  const nein = by((x) => x.wieder === "nein"); if (nein.length) parts.push(`eher nicht nochmal: ${nein.join(", ")}`);
  const besucht = by((x) => x.status === "besucht" && x.wieder !== "nein"); if (besucht.length) parts.push(`schon besucht: ${besucht.join(", ")}`);
  return parts.join("; ");
}
