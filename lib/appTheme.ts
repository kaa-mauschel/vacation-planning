"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "urlaubsplaner-app-theme";
export const APP_THEMES = [
  { id: "auto", label: "Automatisch (wie Gerät)" },
  { id: "hell", label: "Hell" },
  { id: "nacht", label: "Nacht (dunkel)" },
  { id: "blush", label: "Blush (Rosé)" },
] as const;
export type AppTheme = (typeof APP_THEMES)[number]["id"];

export function getStoredAppTheme(): AppTheme {
  if (typeof window === "undefined") return "auto";
  try {
    return (window.localStorage.getItem(STORAGE_KEY) as AppTheme) || "auto";
  } catch {
    return "auto";
  }
}

export function setStoredAppTheme(theme: AppTheme) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, theme);
  applyTheme(theme);
  window.dispatchEvent(new Event("apptheme-changed"));
}

function resolveTheme(theme: AppTheme): string {
  if (theme === "auto") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "nacht" : "hell";
  }
  return theme;
}

function applyTheme(theme: AppTheme) {
  const resolved = resolveTheme(theme);
  if (resolved === "hell") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", resolved);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--bg").trim());
}

// Wendet das gespeicherte Theme an (einmalig beim App-Start aufrufen) und hält es
// synchron, falls es sich (z. B. in den Einstellungen) ändert.
export function useAppTheme(): [AppTheme, (t: AppTheme) => void] {
  const [theme, setThemeState] = useState<AppTheme>("auto");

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
