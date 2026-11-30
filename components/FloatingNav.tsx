"use client";

import { useEffect, useState, type ComponentType } from "react";

export type NavItem = {
  id: string;
  label: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ComponentType<any>;
  active: boolean;
  onClick: () => void;
};

// Fest am unteren Rand angedockte, leicht transparente Navigationsleiste – auf allen Seiten gleich.
// Der angetippte Punkt wird sofort hervorgehoben (noch bevor die neue Seite geladen ist),
// damit sich die Bedienung direkt anfühlt.
export default function FloatingNav({ items, label }: { items: NavItem[]; label: string }) {
  const [pressed, setPressed] = useState<string | null>(null);
  // sobald die neue Seite aktiv ist, die vorläufige Markierung zurücksetzen
  const activeId = items.find((i) => i.active)?.id;
  useEffect(() => { setPressed(null); }, [activeId]);

  return (
    <nav
      aria-label={label}
      style={{
        position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 50,
        background: "var(--nav-bg)", backdropFilter: "saturate(1.8) blur(20px)", WebkitBackdropFilter: "saturate(1.8) blur(20px)",
        borderTop: "1px solid var(--glass-line)", borderRadius: "26px 26px 0 0", boxShadow: "0 -8px 28px rgba(0,0,0,0.18)",
        paddingBottom: "env(safe-area-inset-bottom)",
        transform: "translateZ(0)", // eigene Ebene: bleibt auf iOS beim Scrollen ruhig stehen
      }}
    >
      <div style={{ maxWidth: 560, margin: "0 auto", display: "grid", gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, padding: "6px 2px 4px" }}>
        {items.map((n) => {
          const Icon = n.icon;
          const on = pressed ? pressed === n.id : n.active;
          return (
            <button
              key={n.id}
              onClick={() => { setPressed(n.id); n.onClick(); }}
              aria-current={n.active ? "page" : undefined}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3,
                minHeight: 58, borderRadius: 18, border: "none", background: "transparent",
                color: on ? "var(--aqua)" : "var(--muted)",
                fontSize: 11, letterSpacing: "-0.01em", fontWeight: on ? 800 : 600, whiteSpace: "nowrap", minWidth: 0,
                transition: "color 0.15s ease", touchAction: "manipulation", WebkitTapHighlightColor: "transparent",
              }}
            >
              <span style={{
                width: 50, height: 32, borderRadius: 99, display: "flex", alignItems: "center", justifyContent: "center",
                background: on ? "color-mix(in srgb, var(--aqua) 16%, transparent)" : "transparent",
                transition: "background 0.2s ease, transform 0.2s ease", transform: on ? "scale(1.04)" : "none",
              }}>
                <Icon size={23} strokeWidth={on ? 2.3 : 1.8} fill={on && (n.id === "start" || n.id === "home") ? "currentColor" : "none"} />
              </span>
              <span style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis" }}>{n.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
