"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";

// Persönliche Reisepräferenzen aus dem Profil (im eigenen Konto gespeichert).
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
    supabase.auth.getUser().then(({ data }) => {
      setPrefs((data.user?.user_metadata?.praeferenzen as Prefs) || {});
      setLoaded(true);
    });
  }, []);
  const save = async (next: Prefs) => {
    setPrefs(next);
    const { error } = await supabase.auth.updateUser({ data: { praeferenzen: next } });
    if (error) throw error;
  };
  return { prefs, loaded, save };
}
