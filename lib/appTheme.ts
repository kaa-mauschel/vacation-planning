"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "urlaubsplaner-app-theme";
export const APP_THEMES = [
  { id: "dunkel", label: "Dunkel" },
  { id: "hell", label: "Hell" },
  { id: "auto", label: "Wie Gerät" },
] as const;
export type AppTheme = (typeof APP_THEMES)[number]["id"];

export function getStoredAppTheme(): AppTheme {
  if (typeof window === "undefined") return "dunkel";
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    // Ältere Werte aus früheren Versionen übernehmen
    if (raw === "nacht") return "dunkel";
    if (raw === "blush") return "hell";
    if (raw === "dunkel" || raw === "hell" || raw === "auto") return raw;
    return "dunkel"; // Dunkel ist die Standardansicht
  } catch {
    return "dunkel";
  }
}

export function setStoredAppTheme(theme: AppTheme) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(STORAGE_KEY, theme); } catch {}
  applyTheme(theme);
  window.dispatchEvent(new Event("apptheme-changed"));
}

function resolveTheme(theme: AppTheme): string {
  if (theme === "auto") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dunkel" : "hell";
  }
  return theme;
}

function applyTheme(theme: AppTheme) {
  const resolved = resolveTheme(theme);
  document.documentElement.setAttribute("data-theme", resolved);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--bg").trim());
}

// Wendet das gespeicherte Theme an (einmalig beim App-Start aufrufen) und hält es
// synchron, falls es sich (z. B. in den Einstellungen) ändert.
export function useAppTheme(): [AppTheme, (t: AppTheme) => void] {
  const [theme, setThemeState] = useState<AppTheme>("dunkel");

  useEffect(() => {
    const stored = getStoredAppTheme();
    setThemeState(stored);
    applyTheme(stored);
    const handler = () => {
      const t = getStoredAppTheme();
      setThemeState(t);
      applyTheme(t);
    };
    window.addEventListener("apptheme-changed", handler);
    window.addEventListener("storage", handler);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener?.("change", handler);
    return () => {
      mq.removeEventListener?.("change", handler);
      window.removeEventListener("apptheme-changed", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  const setTheme = (t: AppTheme) => setStoredAppTheme(t);

  return [theme, setTheme];
}

// Aktuell sichtbarer Modus ("dunkel" | "hell"), z. B. für den Umschalt-Knopf
export function resolvedTheme(theme: AppTheme): "dunkel" | "hell" {
  if (typeof window === "undefined") return "dunkel";
  return resolveTheme(theme) as "dunkel" | "hell";
}
