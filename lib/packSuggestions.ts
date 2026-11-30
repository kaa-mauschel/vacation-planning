import type { Prefs } from "./prefs";

// Packliste-Bausteine je Urlaubsart/Interesse – die Auswahl trifft packSuggestions()
type Group = { key: string; category: string; icon: string; items: string[] };

const GROUPS: Group[] = [
  { key: "strand", category: "Strand & Baden", icon: "🏖️", items: ["Badesachen", "Sonnencreme LSF 50", "Strandtuch", "After-Sun", "Badeschuhe", "Sonnenhut"] },
  { key: "outdoor", category: "Outdoor", icon: "🥾", items: ["Wanderschuhe", "Regenjacke", "Tagesrucksack", "Trinkflasche", "Blasenpflaster", "Stirnlampe"] },
  { key: "stadt", category: "Stadt & Kultur", icon: "🏛️", items: ["Bequeme Schuhe", "Powerbank", "Kleine Umhängetasche", "Tuch für Kirchenbesuche"] },
  { key: "roadtrip", category: "Auto & Roadtrip", icon: "🚗", items: ["Handyhalterung", "Ladekabel fürs Auto", "Snacks & Getränke", "Warnwesten", "Offline-Karten laden"] },
  { key: "wellness", category: "Erholung", icon: "🧖", items: ["Buch / E-Reader", "Badeschlappen", "Schlafmaske", "Ohrstöpsel"] },
  { key: "familie", category: "Kinder", icon: "🧸", items: ["Kinder-Sonnencreme", "Spielzeug für unterwegs", "Snacks für die Fahrt", "Kinder-Reiseapotheke", "Kopfhörer für Kinder", "Feuchttücher"] },
];

const WHY: Record<string, string> = { strand: "Strandurlaub", outdoor: "Natur & Aktiv", stadt: "Städte & Kultur", roadtrip: "Roadtrip", wellness: "Erholung", familie: "mit Kindern" };

export function packSuggestions(p: Prefs) {
  const wants = new Set([...(p.urlaubsarten || []), ...(p.interessen || [])]);
  const keys: string[] = [];
  if (wants.has("strand")) keys.push("strand");
  if (wants.has("natur") || wants.has("aktiv") || wants.has("abenteuer")) keys.push("outdoor");
  if (wants.has("stadt") || wants.has("kultur")) keys.push("stadt");
  if (wants.has("roadtrip")) keys.push("roadtrip");
  if (wants.has("wellness")) keys.push("wellness");
  if (p.familie) keys.push("familie");
  return keys.map((k) => { const g = GROUPS.find((x) => x.key === k)!; return { ...g, why: WHY[k] }; });
}
