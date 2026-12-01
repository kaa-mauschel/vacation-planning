"use client";

import { supabase } from "./supabaseClient";
import { getStoredApiKey } from "./theme";

// Aufruf der KI-Routen des Servers (mit Anmeldung und ggf. eigenem Schlüssel)
export async function callAi<T>(path: string, body: Record<string, unknown>): Promise<{ data?: T; error?: string }> {
  try {
    const { data: s } = await supabase.auth.getSession();
    const token = s.session?.access_token;
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ ...body, userKey: getStoredApiKey() || undefined }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { error: json.error || `Fehler (${res.status})` };
    return { data: json as T };
  } catch {
    return { error: navigator.onLine ? "Die KI ist gerade nicht erreichbar." : "Die KI geht nur mit Internetverbindung." };
  }
}

export function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
