"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "urlaubsplaner-app-theme";
export const APP_THEMES = [
  { id: "hell", label: "Hell (Salbei)" },
  { id: "blush", label: "Blush (Rosé)" },
] as const;
export type AppTheme = (typeof APP_THEMES)[number]["id"];

export function getStoredAppTheme(): AppTheme {
  if (typeof window === "undefined") return "hell";
  return (window.localStorage.getItem(STORAGE_KEY) as AppTheme) || "hell";
}

export function setStoredAppTheme(theme: AppTheme) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, theme);
  applyTheme(theme);
  window.dispatchEvent(new Event("apptheme-changed"));
}

function applyTheme(theme: AppTheme) {
  if (theme === "blush") document.documentElement.setAttribute("data-theme", "blush");
  else document.documentElement.removeAttribute("data-theme");
}

// Wendet das gespeicherte Theme an (einmalig beim App-Start aufrufen) und hält es
// synchron, falls es sich (z. B. in den Einstellungen) ändert.
export function useAppTheme(): [AppTheme, (t: AppTheme) => void] {
  const [theme, setThemeState] = useState<AppTheme>("hell");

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
    return () => {
      window.removeEventListener("apptheme-changed", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  const setTheme = (t: AppTheme) => setStoredAppTheme(t);

  return [theme, setTheme];
}
