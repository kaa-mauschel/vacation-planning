import type { CSSProperties } from "react";

// STYLE zeigt jetzt auf CSS-Variablen statt feste Farbwerte – dadurch reagiert die
// gesamte App (die überall STYLE.xxx in Inline-Styles nutzt) automatisch auf einen
// Theme-Wechsel, ohne dass jede einzelne Komponente angepasst werden muss.
export const STYLE = {
  ink: "var(--ink)",
  paper: "var(--card)",
  paperDim: "var(--bg)",
  accent: "var(--good)",       // Salbeigrün
  accent2: "var(--gold)",      // Gold
  accent3: "var(--c4)",        // Lila
  accent4: "var(--accent)",    // Terrakotta/Rosé – Hauptakzent für Hervorhebungen/CTAs
  warn: "var(--accent)",
  danger: "#D97878",
  // Pastellfarbene Kopfzeilen/Akzentflächen (dunkler Text statt weißer Text)
  headerBg: "#CDE6DB",         // pastelliges Minzgrün (eigene, projektweise wählbare Farbe – siehe theme.ts)
  headerBg2: "#F4D9C6",        // pastelliges Apricot (z. B. für Login)
  headerText: "var(--ink)",
  // Für dezente Rahmen/Trennlinien statt harter Volltonfarben
  hairline: "var(--line)",
  radius: 18,
};

// Zwei komplette Themes (Farb-Sets), umschaltbar über data-theme am <html>-Element.
// "hell" ist Standard, "blush" ein warmes Rosé-Thema.
export const THEME_CSS_VARS = `
:root{
  --bg:#F6F2E7; --card:#FFFDF6; --ink:#22332C; --muted:#8A8F82; --sub:#4A5B52;
  --line:#E8E1CE; --soft:#D9EBE1; --soft-b:#9DB5A8;
  --primary:#22332C; --primary-t:#F6F2E7;
  --accent:#C4633F; --gold:#E9C46A;
  --good:#5B8A72; --good2:#7FA98F; --track:#EFE8D5; --stat:#F3EEDF;
  --notebg:#FBF7EA; --noteline:#EFE6CE;
  --h1:#CDE6DB; --h2:#E4F1EA; --h3:#EFF6F1; --deco:#9DC4B2;
  --rowline:#F1EBDC; --land:#DCE7D6; --mapbg1:#E9EFE3; --mapbg2:#DFE9E0;
  --c1:#5B8A72; --c2:#C4633F; --c3:#E9C46A; --c4:#8A7BAF;
}
[data-theme='blush']{
  --bg:#FBF2F5; --card:#FFFDFE; --ink:#46283A; --muted:#A08694; --sub:#7A4B62;
  --line:#F3DCE5; --soft:#FADBE7; --soft-b:#E39CB8;
  --primary:#B34870; --primary-t:#FFF5F9;
  --accent:#D96A93; --gold:#F2B880;
  --good:#C95E8B; --good2:#E39CB8; --track:#F6E1EA; --stat:#F9EAF0;
  --notebg:#FDF2F6; --noteline:#F5D9E4;
  --h1:#F7CEDF; --h2:#FBE6EE; --h3:#FDF4F7; --deco:#E8A0C0;
  --rowline:#F7E7EE; --land:#F4DBE7; --mapbg1:#F8E9F0; --mapbg2:#F4DEE9;
  --c1:#C95E8B; --c2:#9C7BC8; --c3:#F2B880; --c4:#E76F8F;
}
`;

export const FONTS_IMPORT = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap');
${THEME_CSS_VARS}
* { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
body { background: var(--bg); transition: background 0.2s ease; }

/* Spürbares "Drücken" bei Tasten – kleines Detail, das viel für das Gefühl bringt */
button { transition: transform 0.12s ease, box-shadow 0.15s ease, opacity 0.15s ease, background 0.15s ease; }
button:active:not(:disabled) { transform: scale(0.96); }
button:disabled { cursor: default; }

/* Weicher Fokus-Ring statt hartem Browser-Standard-Rahmen */
input:focus, select:focus, textarea:focus {
  outline: none !important;
  border-color: var(--good) !important;
  box-shadow: 0 0 0 3px var(--soft);
}
input, select, textarea { transition: border-color 0.15s ease, box-shadow 0.15s ease; }

/* Feine, farblich passende Scrollbar statt Standard-Grau */
::-webkit-scrollbar { width: 8px; height: 8px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: var(--soft-b); border-radius: 8px; opacity: 0.5; }
::-webkit-scrollbar-thumb:hover { background: var(--sub); }

::selection { background: var(--soft); }
`;

// Zweischichtiger, weicher Schatten (nah + weiträumig) statt eines einzelnen harten
// Schattens – wirkt hochwertiger/"schwebender", ähnlich wie bei nativen iOS-Karten.
export const cardStyle: CSSProperties = {
  background: STYLE.paper,
  borderRadius: STYLE.radius,
  padding: 22,
  border: `1px solid ${STYLE.hairline}`,
  boxShadow: "0 1px 2px rgba(34,51,44,0.05), 0 6px 18px rgba(34,51,44,0.06)",
};
