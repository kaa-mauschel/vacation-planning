import { DESTINATIONS, metaOf, inSaison, type Destination } from "./destinations";
import type { Prefs } from "./prefs";
import { weltForAi, regionNear } from "./welt";
import { COORDS } from "./destInfo";

// Persönliche Empfehlungen aus den Reisepräferenzen im Profil.
// Genutzt von Start ("Für dich entdeckt"), Entdecken ("Passend für dich"),
// KI-Vorschlägen und Packliste – an einer Stelle, damit überall dasselbe gilt.

export const SAISON_MONATE: Record<string, number[]> = { fruehling: [3, 4, 5], sommer: [6, 7, 8], herbst: [9, 10, 11], winter: [12, 1, 2] };
const SAISON_LABEL: Record<string, string> = { fruehling: "Frühling", sommer: "Sommer", herbst: "Herbst", winter: "Winter" };
const ART_LABEL: Record<string, string> = { strand: "Strand", natur: "Natur", stadt: "Städte", kultur: "Kultur", roadtrip: "Roadtrip", wellness: "Wellness", aktiv: "Aktiv", kulinarik: "Kulinarik", abenteuer: "Abenteuer" };

export const AUSSCHLUESSE = [
  { id: "langstrecke", label: "Keine Langstrecke (über 6 Std.)" },
  { id: "grossstadt", label: "Keine Großstädte" },
  { id: "massen", label: "Keine Touristen-Hotspots" },
] as const;

export const ERNAEHRUNG = [
  { id: "vegetarisch", label: "Vegetarisch" },
  { id: "vegan", label: "Vegan" },
  { id: "glutenfrei", label: "Glutenfrei" },
  { id: "laktosefrei", label: "Laktosefrei" },
  { id: "halal", label: "Halal" },
] as const;

export function hasPrefs(p: Prefs) {
  return !!(Object.values(p.weltRegionen || {}).some((x) => x.status !== "besucht" || x.wieder === "nein") || Object.values(p.welt || {}).some((x) => x.status !== "besucht" || x.wieder === "nein") || p.urlaubsarten?.length || p.interessen?.length || p.budget || p.reisezeiten?.length || p.familie || p.ausschluesse?.length);
}

export function isExcluded(d: Destination, p: Prefs) {
  const m = metaOf(d);
  const ex = p.ausschluesse || [];
  if (ex.includes("langstrecke") && m.anreise > 6 && d.region === "Weltweit") return true;
  if (ex.includes("grossstadt") && d.kategorie === "stadt") return true;
  return false;
}

export function scoreDestination(d: Destination, p: Prefs, learned: Record<string, number> = {}): { score: number; reason: string } {
  if (isExcluded(d, p)) return { score: -99, reason: "" };
  const m = metaOf(d);
  let score = 0;
  const reasons: string[] = [];
  const matchesArt = (a: string) => d.kategorie === a || (m.interessen as string[]).includes(a);
  (p.urlaubsarten || []).forEach((a) => { if (matchesArt(a)) { score += 2; reasons.push(ART_LABEL[a] || a); } });
  (p.interessen || []).forEach((i) => { if ((m.interessen as string[]).includes(i)) { score += 2; if (!reasons.includes(ART_LABEL[i])) reasons.push(ART_LABEL[i] || i); } });
  if (p.budget) score += m.budget <= p.budget ? 1 : -2;
  if (p.familie) score += m.familie ? 1 : -3;
  const zeit = (p.reisezeiten || []).find((z) => SAISON_MONATE[z]?.some((mo) => m.monate.includes(mo)));
  if (zeit) score += 1;
  if ((p.ausschluesse || []).includes("massen")) { if (m.label === "Beliebt") score -= 2; if (m.label === "Geheimtipp") score += 1; }
  if (inSaison(d)) score += 0.5;
  // Meine Welt: Herz und Wunschland stark nach vorn, „eher nicht wieder“ nach hinten –
  // „schon besucht“ allein ist neutral (wer ein Land liebt, fährt oft gern wieder hin)
  // Regionen (z. B. Südtirol) in der Nähe des Ziels gehen dem ganzen Land vor
  const c = COORDS[d.id];
  const reg = c ? regionNear(p.weltRegionen, c[0], c[1]) : null;
  const w = reg || p.welt?.[d.iso2];
  let weltReason = "";
  if (w?.status === "liebe" && w.wieder !== "nein") { score += 4; weltReason = `Du liebst ${reg ? reg.name : d.land} ♥`; }
  else if (w?.status === "will") { score += 3; weltReason = "Auf deiner Wunschliste"; }
  if (w?.wieder === "nein") score -= 3;
  // Gelerntes aus angesehenen & gemerkten Zielen (max. +2)
  const lw = [...(m.interessen as string[]), d.kategorie].reduce((acc, i) => Math.max(acc, learned[i] || 0), 0);
  score += lw * 2;
  const learnedReason = lw >= 0.6 && !reasons.length ? "Ähnlich wie deine Favoriten" : "";
  const reason = weltReason || learnedReason || (reasons.length ? `Passt zu ${reasons.slice(0, 2).join(" & ")}` : zeit ? `Ideal im ${SAISON_LABEL[zeit]}` : p.familie && m.familie ? "Familienfreundlich" : "Passt zu dir");
  return { score, reason };
}

export function personalPicks(p: Prefs, limit = 8, list: Destination[] = DESTINATIONS, learned: Record<string, number> = {}) {
  if (!hasPrefs(p) && !Object.keys(learned).length) return [];
  return list
    .map((d) => ({ d, ...scoreDestination(d, p, learned) }))
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// Kurzbeschreibung für die KI ("Reisende mögen …")
export function prefsForAi(p: Prefs, peopleCount = 0): string {
  const parts: string[] = [];
  const arten = [...(p.urlaubsarten || []), ...(p.interessen || [])].map((a) => ART_LABEL[a] || a);
  if (arten.length) parts.push(`Interessen: ${Array.from(new Set(arten)).join(", ")}`);
  if (p.budget) parts.push(`Budget: ${["", "eher günstig", "mittel", "gehoben"][p.budget]}`);
  if (p.familie) parts.push("mit Kindern unterwegs – bitte familienfreundlich");
  if (peopleCount > 1) parts.push(`${peopleCount} Personen`);
  if (p.ernaehrung?.length) parts.push(`Ernährung: ${p.ernaehrung.join(", ")} – Restaurants mit passenden Gerichten bevorzugen`);
  if ((p.ausschluesse || []).includes("massen")) parts.push("lieber ruhigere Orte abseits großer Touristenmassen");
  const welt = weltForAi(p.welt, p.weltRegionen);
  if (welt) parts.push(welt);
  return parts.join("; ");
}

// Noch nicht entdeckt: Ziele, bei denen weder das Land „viel gesehen“ ist noch ein
// besuchter Pin in der Nähe liegt – sortiert nach persönlicher Passung
export function unentdeckt(p: Prefs, limit = 10, learned: Record<string, number> = {}) {
  const seenPins = Object.fromEntries(Object.entries(p.weltRegionen || {}).filter(([, r]) => r.status !== "will"));
  return DESTINATIONS
    .filter((d) => {
      const w = p.welt?.[d.iso2];
      if (w && w.status !== "will") return false;
      const c = COORDS[d.id];
      return !(c && regionNear(seenPins, c[0], c[1], 60));
    })
    .map((d) => ({ d, ...scoreDestination(d, p, learned) }))
    .filter((x) => x.score > -50)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
