"use client";

import { useState } from "react";
import { useAppPrefs } from "@/lib/prefs";
import { packSuggestions } from "@/lib/packSuggestions";
import type { Item } from "@/lib/types";
import { cardStyle } from "@/lib/style";
import Spot from "./Illustrations";
import { Plus, Check, X, ChevronDown } from "lucide-react";

// Passende Packliste-Ergänzungen aus den Reisepräferenzen (Urlaubsarten,
// Interessen, Kinder) – nur was noch nicht auf der Liste steht.
export default function PackSuggestions({ items, onAdd }: { items: Item[]; onAdd: (category: string, texts: string[]) => void }) {
  const { prefs, loaded } = useAppPrefs();
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState<string[]>([]);
  if (!loaded || hidden) return null;
  const have = new Set(items.map((it) => String(it.data.text || "").trim().toLowerCase()));
  const groups = packSuggestions(prefs)
    .map((g) => ({ ...g, items: g.items.filter((t) => !have.has(t.toLowerCase()) && !added.includes(t)) }))
    .filter((g) => g.items.length);
  if (!groups.length) return null;
  const chip = { display: "inline-flex", alignItems: "center", gap: 5, height: 32, padding: "0 12px", borderRadius: 99, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 13, fontWeight: 700 } as const;

  const count = groups.reduce((n, g) => n + g.items.length, 0);
  return (
    <div style={{ ...cardStyle, padding: open ? 16 : "12px 16px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ flex: 1, display: "flex", alignItems: "center", gap: 10, border: "none", background: "none", padding: 0, textAlign: "left", color: "var(--ink)" }}>
          <Spot name="packen" size={32} />
          <span style={{ flex: 1 }}>
            <span style={{ display: "block", fontWeight: 800, fontSize: 15 }}>{count} Vorschläge, die zu euch passen</span>
            <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>{groups.map((g) => g.why).join(" · ")}</span>
          </span>
          <ChevronDown size={18} color="var(--muted)" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
        </button>
        <button onClick={() => setHidden(true)} aria-label="Vorschläge ausblenden" style={{ border: "none", background: "none", color: "var(--muted)", padding: 4, display: "flex" }}><X size={17} /></button>
      </div>
      {open && (
        <div className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
          {groups.map((g) => (
            <div key={g.category}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: "var(--sub)" }}>{g.icon} {g.category}</span>
                <button onClick={() => { onAdd(g.category, g.items); setAdded((a) => [...a, ...g.items]); }} style={{ border: "none", background: "none", color: "var(--aqua)", fontSize: 12.5, fontWeight: 800, display: "flex", alignItems: "center", gap: 3 }}><Check size={14} /> alle hinzufügen</button>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {g.items.map((t) => (
                  <button key={t} onClick={() => { onAdd(g.category, [t]); setAdded((a) => [...a, t]); }} style={chip}><Plus size={13} /> {t}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
