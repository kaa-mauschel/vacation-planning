"use client";

import { useEffect, useState } from "react";
import { useAppTheme, resolvedTheme } from "@/lib/appTheme";

// Kleiner Umschalter Sonne/Mond – überall einsetzbar. Die Wahl wird gespeichert.
export default function ThemeToggle({ onPhoto = false }: { onPhoto?: boolean }) {
  const [theme, setTheme] = useAppTheme();
  const [mode, setMode] = useState<"dunkel" | "hell">("dunkel");

  useEffect(() => {
    setMode(resolvedTheme(theme));
  }, [theme]);

  const next = mode === "dunkel" ? "hell" : "dunkel";
  const label = mode === "dunkel" ? "Hellen Modus einschalten" : "Dunklen Modus einschalten";

  return (
    <button
      onClick={() => setTheme(next)}
      aria-label={label}
      title={label}
      style={{
        width: 44, height: 44, borderRadius: "50%", padding: 0, flexShrink: 0,
        display: "flex", alignItems: "center", justifyContent: "center",
        border: onPhoto ? "1px solid rgba(255,255,255,0.25)" : "1px solid var(--line)",
        background: onPhoto ? "rgba(10,21,32,0.35)" : "var(--card)",
        backdropFilter: onPhoto ? "blur(10px)" : undefined,
        WebkitBackdropFilter: onPhoto ? "blur(10px)" : undefined,
        color: onPhoto ? "#FFFFFF" : "var(--ink)",
        boxShadow: onPhoto ? "none" : "var(--shadow)",
      }}
    >
      <span key={mode} className="fade-up" style={{ display: "flex" }}>
        {mode === "dunkel" ? (
          // Sonne
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4.2" fill="#FFC56B" stroke="#FFC56B" />
            <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" />
          </svg>
        ) : (
          // Mond mit Stern
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" fill="#13212F" />
            <path d="M17.5 3.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="#D9A441" />
          </svg>
        )}
      </span>
    </button>
  );
}
