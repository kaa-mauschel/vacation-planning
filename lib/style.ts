import type { CSSProperties } from "react";

// STYLE zeigt auf CSS-Variablen (definiert in app/globals.css). Dadurch reagiert die
// gesamte App automatisch auf einen Theme-Wechsel (Hell / Blush / Nacht).
export const STYLE = {
  ink: "var(--ink)",
  sub: "var(--sub)",
  muted: "var(--muted)",
  faint: "var(--faint)",
  paper: "var(--card)",
  paperDim: "var(--bg)",
  accent: "var(--good)",       // Grün – Fortschritt, Häkchen
  accent2: "var(--gold)",
  accent3: "var(--c4)",        // Lila – KI
  accent4: "var(--accent)",    // Koralle – Hauptakzent
  warn: "var(--accent)",
  danger: "var(--danger)",
  headerBg: "var(--h1)",
  headerBg2: "var(--accent-soft)",
  headerText: "var(--ink)",
  hairline: "var(--line)",
  radius: 22,
};

export const FONT_DISPLAY = "var(--font-display)";
export const FONT_SCRIPT = "var(--font-script)";

// Früher wurden Fonts & Theme-Variablen in jeder Seite per <style> nachgeladen.
// Das liegt jetzt zentral in globals.css (kein Flackern, kein doppeltes Laden).
export const FONTS_IMPORT = "";

export const cardStyle: CSSProperties = {
  background: STYLE.paper,
  borderRadius: STYLE.radius,
  padding: 20,
  border: `1px solid ${STYLE.hairline}`,
  boxShadow: "var(--shadow)",
};

// Abdunkelung über Fotos, damit weiße Schrift immer lesbar bleibt
export const photoScrim = "linear-gradient(180deg, rgba(6,16,26,0.35) 0%, rgba(6,16,26,0) 30%, rgba(6,16,26,0) 50%, rgba(6,16,26,0.78) 100%)";
export const photoScrimBottom = "linear-gradient(180deg, rgba(6,16,26,0) 40%, rgba(6,16,26,0.8) 100%)";

// Glas-Fläche (z. B. Buttons auf Fotos)
export const glassBtn: CSSProperties = {
  width: 44, height: 44, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.25)",
  background: "rgba(10,21,32,0.35)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)",
  color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", padding: 0, flexShrink: 0,
};

export const pill: CSSProperties = {
  display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700,
  padding: "6px 11px", borderRadius: 99,
};

// ---- Wiederverwendbare Bausteine -------------------------------------------------

export const inputStyle: CSSProperties = {
  width: "100%",
  padding: "12px 14px",
  borderRadius: 12,
  border: "1px solid var(--line)",
  fontSize: 16, // 16px verhindert das automatische Hineinzoomen auf iOS
  background: "var(--field)",
  color: "var(--ink)",
  minWidth: 0,
};

export const labelStyle: CSSProperties = {
  display: "block",
  fontSize: 13,
  fontWeight: 600,
  color: "var(--sub)",
  marginBottom: 6,
};

export const btnPrimary: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  padding: "14px 18px",
  borderRadius: 16,
  border: "none",
  background: "var(--primary)",
  color: "var(--primary-t)",
  fontSize: 15,
  fontWeight: 600,
};

export const btnSecondary: CSSProperties = {
  ...btnPrimary,
  background: "var(--card)",
  color: "var(--ink)",
  border: "1px solid var(--line)",
};

export const iconBtn: CSSProperties = {
  width: 40,
  height: 40,
  borderRadius: 12,
  border: "none",
  background: "transparent",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "var(--ink)",
  flexShrink: 0,
};

export const sectionTitle: CSSProperties = {
  fontFamily: FONT_DISPLAY,
  fontWeight: 800,
  fontSize: 18,
  margin: 0,
};

export const eyebrow: CSSProperties = {
  fontSize: 11.5,
  fontWeight: 700,
  letterSpacing: 0.8,
  textTransform: "uppercase",
  color: "var(--muted)",
};
