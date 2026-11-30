// Kleine, liebevoll gezeichnete Bild-Icons ("Spots") für Kategorien und Bereiche.
// Jede Illustration sitzt in einem runden Sticker mit eigener Hintergrundfarbe.
// Die Farben sind bewusst fest gewählt, damit die Sticker in Hell UND Dunkel gleich
// fröhlich wirken – sie sind kleine Bildchen, keine UI-Flächen.

export type SpotName =
  | "strand" | "natur" | "stadt" | "kultur" | "wellness"
  | "route" | "unterkunft" | "packen" | "kosten" | "ideen" | "wetter"
  | "tagesplan" | "vorabreise" | "essen" | "mustdo" | "umgebung" | "tipps"
  | "koffer" | "favorit" | "karte" | "erinnerung" | "ski" | "camping" | "roadtrip" | "familie" | "abenteuer"
  | "reiseinfo";

const BG: Record<SpotName, string> = {
  strand: "#FCE5C3", natur: "#D4EAD9", stadt: "#F6DCD3", kultur: "#DCE3F5", wellness: "#F9D9E2",
  route: "#D2ECEA", unterkunft: "#F4E3C8", packen: "#E3DCF4", kosten: "#D9EED7", ideen: "#FBE7B5",
  wetter: "#D3E6F7", tagesplan: "#F8DCCB", vorabreise: "#DDEBD3", essen: "#FADFCF", mustdo: "#FDEBB8",
  umgebung: "#D4EAD9", tipps: "#FBF0BE", koffer: "#F6DCD3", favorit: "#F9D9E2", karte: "#D2ECEA",
  erinnerung: "#E3DCF4", ski: "#DCEBF7", camping: "#E2EDCF", roadtrip: "#F6E1C6",
  familie: "#FDE3C8", abenteuer: "#D2ECEA", reiseinfo: "#DCE3F5",
};

function Art({ name }: { name: SpotName }) {
  switch (name) {
    case "strand":
      return (<>
        <circle cx="34" cy="14" r="5" fill="#FFB547" />
        <path d="M4 40c8-4 16-4 24-1s14 2 16 1v8H4z" fill="#F4CF8E" />
        <path d="M4 36c6-2 10 1 16 0s12-3 24 0v4c-8-2-14 1-22 0S10 38 4 40z" fill="#3FB6C6" />
        <path d="M21 39c1-9 3-16 7-22" stroke="#8B5A3C" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M28 17c-6-3-12-1-15 3 5-1 10-2 15-3zM28 17c4-5 10-6 14-3-5 0-10 1-14 3zM28 17c-1-5-5-8-10-8 4 2 7 5 10 8zM28 17c5-1 10 2 12 6-4-2-8-4-12-6z" fill="#2E9B5E" />
      </>);
    case "natur":
      return (<>
        <circle cx="38" cy="12" r="4" fill="#FFC23D" />
        <path d="M2 40L16 18l8 10 8-14 14 26z" fill="#5D8F7B" />
        <path d="M16 18l4 6-3-1-2 3-2-3zM32 14l5 7-3-1-2 3-3-3-2 1z" fill="#FFFFFF" />
        <path d="M2 40c10-4 18-2 24-3s14-2 20 3v6H2z" fill="#7CC07A" />
        <path d="M10 38l3-8 3 8zM36 39l3-9 3 9z" fill="#2F6B4F" />
      </>);
    case "stadt":
      return (<>
        <rect x="7" y="20" width="9" height="22" rx="1" fill="#E58B6B" />
        <rect x="17" y="12" width="11" height="30" rx="1" fill="#4E7BB5" />
        <rect x="29" y="22" width="11" height="20" rx="1" fill="#F2B84B" />
        <path d="M22.5 6v6" stroke="#4E7BB5" strokeWidth="2" strokeLinecap="round" />
        <g fill="#FFFFFF" opacity="0.9">
          <rect x="9.5" y="24" width="4" height="3" /><rect x="9.5" y="30" width="4" height="3" />
          <rect x="19.5" y="16" width="2.5" height="3" /><rect x="23.5" y="16" width="2.5" height="3" />
          <rect x="19.5" y="23" width="2.5" height="3" /><rect x="23.5" y="23" width="2.5" height="3" />
          <rect x="19.5" y="30" width="2.5" height="3" /><rect x="23.5" y="30" width="2.5" height="3" />
          <rect x="31.5" y="26" width="2.5" height="3" /><rect x="35.5" y="26" width="2.5" height="3" />
        </g>
        <rect x="4" y="41" width="40" height="3" rx="1.5" fill="#6B7A8C" />
      </>);
    case "kultur":
      return (<>
        <rect x="8" y="16" width="32" height="22" rx="5" fill="#2F3E57" />
        <path d="M17 16l3-5h8l3 5z" fill="#2F3E57" />
        <circle cx="24" cy="27" r="7.5" fill="#9CC3F0" stroke="#FFFFFF" strokeWidth="2.5" />
        <circle cx="24" cy="27" r="3" fill="#2F3E57" />
        <circle cx="34.5" cy="20.5" r="1.8" fill="#FFB547" />
      </>);
    case "wellness":
    case "favorit":
      return (<>
        <path d="M24 40s-14-8.5-14-19a7.5 7.5 0 0114-3.8A7.5 7.5 0 0138 21c0 10.5-14 19-14 19z" fill="#E94B67" />
        <path d="M16 19a4 4 0 014-3" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.8" />
      </>);
    case "roadtrip":
      return (<>
        <path d="M4 40c10-2 30-2 40 0" stroke="#8C96A6" strokeWidth="3" strokeLinecap="round" />
        <path d="M8 32V20a5 5 0 015-5h16l9 8h2a4 4 0 014 4v5z" fill="#E2704A" />
        <path d="M14 18h10v7H12v-5a2 2 0 012-2zM27 18h2l6 7h-8z" fill="#BFE3F2" />
        <rect x="8" y="27" width="36" height="3" fill="#C9583A" />
        <circle cx="15" cy="34" r="4.5" fill="#2F3E57" /><circle cx="15" cy="34" r="1.8" fill="#D9DEE6" />
        <circle cx="35" cy="34" r="4.5" fill="#2F3E57" /><circle cx="35" cy="34" r="1.8" fill="#D9DEE6" />
        <rect x="14" y="10" width="14" height="5" rx="1.5" fill="#F2B84B" />
      </>);
    case "familie":
      return (<>
        <circle cx="24" cy="26" r="15" fill="#FFFFFF" />
        <path d="M24 11a15 15 0 0115 15H24z" fill="#E94B67" /><path d="M24 26h15a15 15 0 01-15 15z" fill="#3FB6C6" />
        <path d="M24 41a15 15 0 01-15-15h15z" fill="#FFC23D" /><path d="M9 26a15 15 0 0115-15v15z" fill="#7CC07A" />
        <circle cx="24" cy="26" r="3.5" fill="#FFFFFF" />
      </>);
    case "reiseinfo":
      return (<>
        <rect x="9" y="12" width="30" height="24" rx="4" fill="#4E7BB5" />
        <path d="M9 21h30" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="3 3" />
        <rect x="13" y="25" width="12" height="3" rx="1.5" fill="#FFFFFF" /><rect x="13" y="30" width="8" height="3" rx="1.5" fill="#BFD3EE" />
        <circle cx="32" cy="29" r="4" fill="#FFC23D" />
        <path d="M14 16h8" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
      </>);
    case "route":
    case "karte":
    case "abenteuer":
      return (<>
        <path d="M7 12l10-4 14 4 10-4v28l-10 4-14-4-10 4z" fill="#FFFFFF" />
        <path d="M17 8v28M31 12v28" stroke="#C9D8D6" strokeWidth="1.5" />
        <path d="M11 32c4-6 8-2 12-8s8-6 12-10" stroke="#E2704A" strokeWidth="2.2" strokeDasharray="3 3" fill="none" strokeLinecap="round" />
        <path d="M35 6a5 5 0 00-5 5c0 4 5 8 5 8s5-4 5-8a5 5 0 00-5-5z" fill="#1B8C8C" />
        <circle cx="35" cy="11" r="1.8" fill="#FFFFFF" />
      </>);
    case "unterkunft":
      return (<>
        <path d="M8 22L24 9l16 13v19H8z" fill="#FFFFFF" />
        <path d="M5 23L24 7l19 16" stroke="#D9704A" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <rect x="20" y="28" width="8" height="13" rx="1.5" fill="#1B8C8C" />
        <rect x="12" y="25" width="5" height="5" rx="1" fill="#9CC3F0" /><rect x="31" y="25" width="5" height="5" rx="1" fill="#9CC3F0" />
      </>);
    case "packen":
    case "koffer":
      return (<>
        <rect x="10" y="15" width="28" height="25" rx="5" fill="#E2704A" />
        <path d="M18 15v-4a2 2 0 012-2h8a2 2 0 012 2v4" stroke="#7A3E28" strokeWidth="2.5" fill="none" />
        <path d="M10 25h28" stroke="#C9583A" strokeWidth="2" />
        <circle cx="18" cy="31" r="3" fill="#FCE5C3" /><path d="M27 29l6 4-6 1z" fill="#3FB6C6" />
        <circle cx="15" cy="42" r="1.8" fill="#4A3A33" /><circle cx="33" cy="42" r="1.8" fill="#4A3A33" />
      </>);
    case "kosten":
      return (<>
        <rect x="7" y="16" width="30" height="20" rx="4" fill="#3E9E6B" />
        <circle cx="22" cy="26" r="5" fill="#A7DDB4" />
        <circle cx="33" cy="33" r="8" fill="#FFC84D" stroke="#E0A52A" strokeWidth="2" />
        <path d="M35 30.5a3.5 3.5 0 100 5M30.5 32h4M30.5 34h4" stroke="#9C6B12" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      </>);
    case "ideen":
      return (<>
        <path d="M24 7l3.5 9.5L37 20l-9.5 3.5L24 33l-3.5-9.5L11 20l9.5-3.5z" fill="#FFB547" />
        <path d="M36 30l1.5 4 4 1.5-4 1.5L36 41l-1.5-4-4-1.5 4-1.5zM12 31l1 2.5 2.5 1-2.5 1L12 38l-1-2.5-2.5-1 2.5-1z" fill="#E2704A" />
      </>);
    case "wetter":
      return (<>
        <circle cx="19" cy="18" r="8" fill="#FFC23D" />
        <path d="M19 5v3M8 9l2 2M5 19h3M30 9l-2 2" stroke="#FFC23D" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M16 38a7 7 0 010-14 9 9 0 0117 2 6 6 0 01-1 12z" fill="#FFFFFF" />
      </>);
    case "tagesplan":
      return (<>
        <rect x="9" y="11" width="30" height="29" rx="5" fill="#FFFFFF" />
        <path d="M9 16a5 5 0 015-5h20a5 5 0 015 5v4H9z" fill="#E2704A" />
        <path d="M17 8v6M31 8v6" stroke="#7A3E28" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M17 30l4 4 9-9" stroke="#1B8C8C" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>);
    case "vorabreise":
      return (<>
        <rect x="11" y="9" width="26" height="32" rx="4" fill="#FFFFFF" />
        <rect x="18" y="6" width="12" height="6" rx="2" fill="#5D8F7B" />
        <path d="M16 20l2 2 4-4M16 29l2 2 4-4" stroke="#2F7D6B" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M25 20h7M25 29h7" stroke="#B9C7C0" strokeWidth="2.2" strokeLinecap="round" />
      </>);
    case "essen":
      return (<>
        <path d="M17 24h14l-7 17z" fill="#E8B15D" />
        <path d="M18 24l13 0M20 30l9-3M22 35l6-2" stroke="#C88D3A" strokeWidth="1.3" />
        <circle cx="20" cy="19" r="6" fill="#F59BB1" /><circle cx="28" cy="18" r="6" fill="#9ED8C8" /><circle cx="24" cy="12" r="5.5" fill="#FFE1A6" />
        <circle cx="25" cy="7" r="2" fill="#E94B67" />
      </>);
    case "mustdo":
      return (<>
        <path d="M24 7l5 10.5 11.5 1.6-8.3 8 2 11.4L24 33l-10.2 5.5 2-11.4-8.3-8L19 17.5z" fill="#FFC23D" stroke="#E5A01E" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="20" cy="22" r="1.6" fill="#7A5310" /><circle cx="28" cy="22" r="1.6" fill="#7A5310" />
        <path d="M21 27c2 1.6 4 1.6 6 0" stroke="#7A5310" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </>);
    case "umgebung":
    case "camping":
      return (<>
        <path d="M24 8l9 13h-5l7 10h-6l6 8H13l6-8h-6l7-10h-5z" fill="#3E9E6B" />
        <rect x="22" y="38" width="4" height="5" rx="1" fill="#8B5A3C" />
        <circle cx="37" cy="12" r="4" fill="#FFC23D" />
      </>);
    case "tipps":
      return (<>
        <path d="M24 7a11 11 0 00-6 20.2V31h12v-3.8A11 11 0 0024 7z" fill="#FFD54F" />
        <rect x="18" y="32" width="12" height="4" rx="1.5" fill="#8C96A6" /><rect x="20" y="37" width="8" height="3.5" rx="1.5" fill="#8C96A6" />
        <path d="M21 20a3 3 0 013-3" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </>);
    case "erinnerung":
      return (<>
        <rect x="9" y="12" width="26" height="24" rx="3" fill="#FFFFFF" transform="rotate(-8 22 24)" />
        <rect x="13" y="14" width="26" height="24" rx="3" fill="#FFFFFF" stroke="#E3DCF4" />
        <rect x="16" y="17" width="20" height="14" rx="2" fill="#9CC3F0" />
        <path d="M16 31l6-7 4 4 3-3 7 6z" fill="#5D8F7B" /><circle cx="31" cy="21" r="2" fill="#FFC23D" />
      </>);
    case "ski":
      return (<>
        <path d="M2 40L18 14l10 12 6-8 12 22z" fill="#8FB3D9" />
        <path d="M18 14l5 7-4-1-2 3-3-3zM34 18l3 5-3-1-1 2-2-2z" fill="#FFFFFF" />
        <path d="M6 44l30-12M10 46l30-12" stroke="#E2704A" strokeWidth="2.5" strokeLinecap="round" />
      </>);
  }
}

export default function Spot({ name, size = 52, ring = false, plain = false }: { name: SpotName; size?: number; ring?: boolean; plain?: boolean }) {
  // "plain": nur die Illustration, ohne runden Sticker-Hintergrund (z. B. in Glas-Kacheln)
  if (plain) {
    return (
      <svg aria-hidden="true" width={size} height={size} viewBox="0 0 48 48" style={{ flexShrink: 0, filter: "drop-shadow(0 3px 6px rgba(0,0,0,0.25))" }}>
        <Art name={name} />
      </svg>
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{
        width: size, height: size, borderRadius: "50%", background: BG[name], flexShrink: 0,
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        boxShadow: ring ? "0 0 0 3px var(--card), 0 0 0 5px var(--aqua)" : "inset 0 -2px 0 rgba(0,0,0,0.06)",
        transition: "box-shadow 0.2s ease, transform 0.2s ease",
      }}
    >
      <svg width={size * 0.78} height={size * 0.78} viewBox="0 0 48 48">
        <Art name={name} />
      </svg>
    </span>
  );
}

// Reise-Kategorie aus dem gewählten Symbol ableiten (für die Highlight-Filter)
export const TRIP_CATEGORIES: { id: SpotName; label: string; emojis: string[] }[] = [
  { id: "strand", label: "Strände", emojis: ["🏖️", "🏝️", "🚢", "🌊"] },
  { id: "natur", label: "Natur", emojis: ["🏔️", "⛺", "🏕️", "🚲", "🎒", "⛷️"] },
  { id: "stadt", label: "Städte", emojis: ["🏙️", "🚆"] },
  { id: "kultur", label: "Kultur", emojis: ["🏛️", "🌍", "✈️"] },
  { id: "roadtrip", label: "Abenteuer", emojis: ["🚐", "🚗"] },
  { id: "wellness", label: "Wellness", emojis: ["🧘", "🧳"] },
];

export function categoryOf(emoji: string): SpotName {
  return TRIP_CATEGORIES.find((c) => c.emojis.includes(emoji))?.id || "wellness";
}
