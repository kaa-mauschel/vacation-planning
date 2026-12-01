"use client";

import { useEffect, useState } from "react";
import { loadUserData, saveUserField } from "./userData";

// Persönliche Reisepräferenzen aus dem Profil (Tabelle "user_data", siehe lib/userData.ts).
// Ausgewertet in lib/personalize.ts (Start, Entdecken, KI-Vorschläge, Packliste).
export type Prefs = {
  urlaubsarten?: string[];
  interessen?: string[];
  budget?: number;        // 1 günstig · 2 mittel · 3 gehoben · 0 egal
  reisezeiten?: string[]; // fruehling | sommer | herbst | winter
  familie?: boolean;      // mit Kindern unterwegs
  mitreisende?: string[]; // Namen von Familie & Freunden
  ausschluesse?: string[]; // langstrecke | grossstadt | massen
  ernaehrung?: string[];
  welt?: Record<string, { status: "besucht" | "liebe" | "will"; jahr?: number; wieder?: "gern" | "vielleicht" | "nein"; auto?: boolean; ausRegion?: boolean }>; // Meine Welt
  weltIgnoriert?: string[]; // Länder, die nicht automatisch aus vergangenen Reisen übernommen werden sollen
  weltRegionen?: Record<string, { name: string; land: string; lat: number; lon: number; status: "besucht" | "liebe" | "will"; jahr?: number; wieder?: "gern" | "vielleicht" | "nein"; typ?: string; auto?: boolean }>; // Regionen & Orte in Meine Welt
  heimat?: { name: string; lat: number; lon: number }; // Wohnort für Anreise-Schätzungen   // vegetarisch | vegan | glutenfrei | laktosefrei | halal
};

export function useAppPrefs() {
  const [prefs, setPrefs] = useState<Prefs>({});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    loadUserData().then((d) => { if (!alive) return; setPrefs((d.praeferenzen as Prefs) || {}); setLoaded(true); });
    return () => { alive = false; };
  }, []);
  const save = async (next: Prefs) => {
    setPrefs(next);
    await saveUserField("praeferenzen", next);
  };
  return { prefs, loaded, save };
}
