"use client";

import { getStoredApiKey } from "./theme";
import { supabase } from "./supabaseClient";
import { loadUserData } from "./userData";
import { prefsForAi } from "./personalize";

export type Suggestion = {
  name: string;
  type: string;
  group: string;
  context: string;
  note: string;
  rating?: string;
};

// KI-Vorschläge über unseren Server (app/api/vorschlaege). Ist dort ein zentraler
// Schlüssel hinterlegt, braucht niemand einen eigenen Key; sonst wird der eigene Key
// aus den Einstellungen mitgeschickt.
export async function getAiSuggestions(opts: {
  projectName: string;
  routeContext: string; // z. B. "Berlin -> Bramberg am Wildkogel -> Soragna"
  kind: "essen" | "aktivitaet" | "mustdo" | "geheimtipp";
}): Promise<{ suggestions: Suggestion[]; error?: string }> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    // Vorlieben aus dem Profil (Interessen, Budget, Kinder, Ernährung) mitgeben
    const prefs = (await loadUserData().catch(() => null))?.praeferenzen || {};
    const vorlieben = prefsForAi(prefs);
    const res = await fetch("/api/vorschlaege", {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ ...opts, vorlieben, userKey: getStoredApiKey() || undefined }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { suggestions: [], error: json.error || `Fehler (${res.status})` };
    return { suggestions: Array.isArray(json.suggestions) ? json.suggestions : [] };
  } catch {
    return { suggestions: [], error: "Keine Verbindung – KI-Vorschläge gehen nur online." };
  }
}

// Hat der Server einen zentralen Schlüssel? Dann ist der eigene Key optional.
export async function hasCentralKey(): Promise<boolean> {
  try {
    const res = await fetch("/api/vorschlaege");
    return Boolean((await res.json()).central);
  } catch {
    return false;
  }
}
