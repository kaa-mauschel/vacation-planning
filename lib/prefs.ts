"use client";

import { useEffect, useState } from "react";
import { loadUserData, saveUserField } from "./userData";

// Persönliche Reisepräferenzen aus dem Profil (Tabelle "user_data", siehe lib/userData.ts).
// Genutzt für "Passend für dich" in Entdecken und als Vorschläge in der Packliste.
export type Prefs = {
  urlaubsarten?: string[];
  interessen?: string[];
  budget?: number;        // 1 günstig · 2 mittel · 3 gehoben · 0 egal
  reisezeiten?: string[]; // fruehling | sommer | herbst | winter
  familie?: boolean;      // mit Kindern unterwegs
  mitreisende?: string[]; // Namen von Familie & Freunden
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
