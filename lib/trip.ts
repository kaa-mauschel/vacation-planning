import { todayISO } from "./dateUtils";

// Gemeinsame Helfer rund um Reisedaten – vorher an mehreren Stellen doppelt definiert.

export const TRIP_EMOJIS = ["🧳", "🏔️", "🏖️", "🚐", "🌍", "⛺", "🚢", "🎒", "🚗", "✈️", "🏝️", "🚲", "🏕️", "🏙️", "⛷️", "🚆", "🏛️", "🧘"];

// Jede Reise bekommt anhand ihres Symbols eine eigene, ruhige Kartenfarbe.
// Text darauf ist immer dunkel (#1C2925), deshalb funktionieren die Farben auch im Dunkelmodus.
const TRIP_TINTS: Record<string, [string, string]> = {
  "🏔️": ["#D5E5F2", "#B9D2E8"], "⛷️": ["#D5E5F2", "#B9D2E8"],
  "🏖️": ["#F7E1C8", "#F1C9A0"], "🏝️": ["#CFEBE6", "#A8DBD2"],
  "🚢": ["#CFE3EE", "#A9CCE0"], "⛺": ["#DCE8D2", "#C2D9B2"], "🏕️": ["#DCE8D2", "#C2D9B2"],
  "🌍": ["#DCEBDF", "#BFDCC6"], "✈️": ["#E0DEF2", "#C8C3E8"], "🚐": ["#F3E2C4", "#EACB98"],
  "🚗": ["#F3D9D2", "#EBBFB2"], "🎒": ["#E6E0F0", "#D0C6E6"], "🚲": ["#E3ECCD", "#CFDFA9"],
  "🏙️": ["#E2E1DC", "#CBC9C1"], "🚆": ["#DDE6EC", "#C2D3DE"],
};
export function tripTint(emoji: string): { bg: string; strong: string } {
  const [bg, strong] = TRIP_TINTS[emoji] || ["#E3EEE8", "#C6DED1"];
  return { bg, strong };
}
export const ON_TINT = "#1C2925";

export function fmtDate(d: string, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }) {
  if (!d) return "";
  return new Date(d + "T00:00:00").toLocaleDateString("de-DE", opts);
}

// Kompakter Zeitraum, z. B. "10.–31. Juli 2027" oder "28. Dez. – 3. Jan. 2027"
export function fmtRange(start: string | null, end: string | null): string {
  if (!start) return "";
  const s = new Date(start + "T00:00:00");
  if (!end) return `ab ${s.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" })}`;
  const e = new Date(end + "T00:00:00");
  if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
    return `${s.getDate()}.–${e.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" })}`;
  }
  const sameYear = s.getFullYear() === e.getFullYear();
  return `${s.toLocaleDateString("de-DE", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) })} – ${e.toLocaleDateString("de-DE", { day: "numeric", month: "short", year: "numeric" })}`;
}

export function daysBetween(a: string, b: string) {
  return Math.round((new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / 86400000);
}

export type TripPhase = "none" | "upcoming" | "ongoing" | "past";

export function tripPhase(start: string | null, end: string | null): TripPhase {
  const today = todayISO();
  if (!start && !end) return "none";
  if (start && today < start) return "upcoming";
  if (end && today > end) return "past";
  if (start) return "ongoing";
  return "none";
}

export function daysUntil(start: string): number {
  return daysBetween(todayISO(), start);
}

export function countdownLabel(start: string): string {
  const d = daysUntil(start);
  if (d === 0) return "Heute geht's los!";
  if (d === 1) return "Morgen geht's los!";
  return `noch ${d} Tage`;
}
