"use client";

import type { ComponentType } from "react";

export type NavItem = {
  id: string;
  label: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ComponentType<any>;
  active: boolean;
  onClick: () => void;
};

// Schwebende, leicht transparente Navigationsleiste – auf allen Seiten gleich.
// Die Seite braucht unten etwa 120px Abstand, damit nichts verdeckt wird.
export default function FloatingNav({ items, label }: { items: NavItem[]; label: string }) {
  return (
    <nav
      aria-label={label}
      style={{
        position: "fixed", left: 12, right: 12, bottom: "calc(12px + env(safe-area-inset-bottom))", zIndex: 30,
        maxWidth: 520, margin: "0 auto",
        background: "var(--nav-bg)", backdropFilter: "saturate(1.8) blur(20px)", WebkitBackdropFilter: "saturate(1.8) blur(20px)",
        border: "1px solid var(--glass-line)", borderRadius: 30, boxShadow: "var(--shadow-lg)",
      }}
    >
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, padding: 6 }}>
        {items.map((n) => {
          const Icon = n.icon;
          return (
            <button
              key={n.id}
              onClick={n.onClick}
              aria-current={n.active ? "page" : undefined}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3,
                minHeight: 56, borderRadius: 24, border: "none",
                background: "transparent",
                color: n.active ? "var(--aqua)" : "var(--muted)",
                fontSize: 11.5, fontWeight: n.active ? 800 : 500, whiteSpace: "nowrap", minWidth: 0,
                transition: "background 0.25s ease, color 0.25s ease",
              }}
            >
              <span style={{ display: "flex", transform: n.active ? "translateY(-1px) scale(1.08)" : "none", transition: "transform 0.25s ease" }}>
                <Icon size={24} strokeWidth={n.active ? 2.2 : 1.8} fill={n.active && (n.id === "start" || n.id === "home") ? "currentColor" : "none"} />
              </span>
              {n.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
