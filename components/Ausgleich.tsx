"use client";

import { useState } from "react";
import { useItems } from "@/lib/useItems";
import type { Item } from "@/lib/types";
import { cardStyle, FONT_DISPLAY } from "@/lib/style";
import Spot from "./Illustrations";
import { ArrowRight, Check, ChevronDown, Undo2 } from "lucide-react";

// "Wer schuldet wem?": aus allen Ausgaben (wer hat bezahlt, für wen) die Salden
// berechnen und auf möglichst wenige Überweisungen reduzieren. Beglichene Beträge
// werden im Bereich "ausgleich" der Reise gespeichert.

const eur = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";

export function personsOf(kosten: Item[], extra: string[] = []): string[] {
  const set = new Set<string>();
  kosten.forEach((k) => {
    if (k.data.wer?.trim()) set.add(k.data.wer.trim());
    (k.data.fuer || []).forEach((n: string) => n?.trim() && set.add(n.trim()));
  });
  extra.forEach((n) => n?.trim() && set.add(n.trim()));
  return Array.from(set).sort((a, b) => a.localeCompare(b, "de"));
}

export function computeBalances(kosten: Item[], zahlungen: Item[], persons: string[]) {
  const bal: Record<string, number> = {};
  const paid: Record<string, number> = {};
  const share: Record<string, number> = {};
  persons.forEach((p) => { bal[p] = 0; paid[p] = 0; share[p] = 0; });
  kosten.forEach((k) => {
    const amount = Number(k.data.betrag) || 0;
    const payer = k.data.wer?.trim();
    if (!amount || !payer) return; // ohne Zahler: zählt nicht zum Ausgleich
    const fuer: string[] = (k.data.fuer || []).filter((n: string) => persons.includes(n));
    const group = fuer.length ? fuer : persons;
    bal[payer] += amount; paid[payer] += amount;
    group.forEach((p) => { bal[p] -= amount / group.length; share[p] += amount / group.length; });
  });
  zahlungen.forEach((z) => {
    const b = Number(z.data.betrag) || 0;
    if (bal[z.data.von] !== undefined) bal[z.data.von] += b;
    if (bal[z.data.an] !== undefined) bal[z.data.an] -= b;
  });
  return { bal, paid, share };
}

// Wenige Überweisungen: immer die größte Schuld mit dem größten Guthaben verrechnen
export function settle(bal: Record<string, number>) {
  const debt = Object.entries(bal).filter(([, v]) => v < -0.005).map(([n, v]) => ({ n, v: -v })).sort((a, b) => b.v - a.v);
  const cred = Object.entries(bal).filter(([, v]) => v > 0.005).map(([n, v]) => ({ n, v })).sort((a, b) => b.v - a.v);
  const out: { von: string; an: string; betrag: number }[] = [];
  let i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    const x = Math.min(debt[i].v, cred[j].v);
    out.push({ von: debt[i].n, an: cred[j].n, betrag: Math.round(x * 100) / 100 });
    debt[i].v -= x; cred[j].v -= x;
    if (debt[i].v < 0.005) i++;
    if (cred[j].v < 0.005) j++;
  }
  return out;
}

export default function Ausgleich({ projectId, kosten, extraPersons = [] }: { projectId: string; kosten: Item[]; extraPersons?: string[] }) {
  const { items: zahlungen, addItem, deleteItem } = useItems(projectId, "ausgleich");
  const [open, setOpen] = useState(false);
  const persons = personsOf(kosten, extraPersons);
  const mitZahler = kosten.filter((k) => k.data.wer?.trim() && Number(k.data.betrag));
  if (persons.length < 2 || mitZahler.length === 0) {
    return (
      <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 12 }}>
        <Spot name="kosten" size={42} />
        <span style={{ fontSize: 14, color: "var(--sub)", lineHeight: 1.45 }}>
          <b style={{ color: "var(--ink)" }}>Wer schuldet wem?</b> Trage bei Ausgaben ein, <b>wer</b> bezahlt hat (und optional <b>für wen</b>) – dann rechnet die App den Ausgleich aus.
        </span>
      </div>
    );
  }
  const { bal, paid, share } = computeBalances(kosten, zahlungen, persons);
  const plan = settle(bal);
  const ohneZahler = kosten.filter((k) => Number(k.data.betrag) && !k.data.wer?.trim()).length;

  return (
    <div style={cardStyle}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Spot name="kosten" size={38} />
        <span style={{ flex: 1, fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18 }}>Wer schuldet wem?</span>
      </div>

      {plan.length === 0 ? (
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12, padding: 12, borderRadius: 14, background: "color-mix(in srgb, var(--aqua) 12%, transparent)", color: "var(--ink)", fontWeight: 700, fontSize: 15 }}>
          <Check size={18} color="var(--aqua)" /> Alles ausgeglichen 🎉
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
          {plan.map((p) => (
            <div key={p.von + p.an} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 14, background: "var(--bg2)" }}>
              <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 15 }}>
                <b>{p.von}</b> <ArrowRight size={15} color="var(--muted)" /> <b>{p.an}</b>
                <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, color: "var(--accent)" }}>{eur(p.betrag)}</span>
              </span>
              <button onClick={() => addItem({ von: p.von, an: p.an, betrag: p.betrag, datum: new Date().toISOString().slice(0, 10) })}
                style={{ height: 34, padding: "0 12px", borderRadius: 99, border: "none", background: "var(--primary)", color: "var(--primary-t)", fontSize: 13, fontWeight: 800, flexShrink: 0 }}>
                Beglichen
              </button>
            </div>
          ))}
        </div>
      )}

      <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 12, border: "none", background: "none", padding: 0, color: "var(--aqua)", fontSize: 13.5, fontWeight: 700 }}>
        Details pro Person <ChevronDown size={15} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
      </button>
      {open && (
        <div className="fade-up" style={{ marginTop: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto", gap: "6px 12px", fontSize: 13.5, alignItems: "center" }}>
            <span style={{ color: "var(--muted)", fontWeight: 700 }}>Person</span>
            <span style={{ color: "var(--muted)", fontWeight: 700, textAlign: "right" }}>bezahlt</span>
            <span style={{ color: "var(--muted)", fontWeight: 700, textAlign: "right" }}>Anteil</span>
            <span style={{ color: "var(--muted)", fontWeight: 700, textAlign: "right" }}>Saldo</span>
            {persons.map((n) => (
              <span key={n} style={{ display: "contents" }}>
                <span style={{ fontWeight: 700 }}>{n}</span>
                <span style={{ textAlign: "right" }}>{eur(paid[n])}</span>
                <span style={{ textAlign: "right" }}>{eur(share[n])}</span>
                <span style={{ textAlign: "right", fontWeight: 800, color: bal[n] >= 0 ? "var(--aqua)" : "var(--accent)" }}>{bal[n] >= 0 ? "+" : ""}{eur(bal[n])}</span>
              </span>
            ))}
          </div>
          {zahlungen.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--muted)", marginBottom: 6 }}>Bereits beglichen</div>
              {zahlungen.map((z) => (
                <div key={z.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, padding: "4px 0" }}>
                  <span style={{ flex: 1 }}>{z.data.von} → {z.data.an}: <b>{eur(Number(z.data.betrag) || 0)}</b></span>
                  <button onClick={() => deleteItem(z.id)} aria-label="Rückgängig" style={{ border: "none", background: "none", color: "var(--muted)", display: "flex", alignItems: "center", gap: 4, fontSize: 12.5 }}><Undo2 size={14} /> rückgängig</button>
                </div>
              ))}
            </div>
          )}
          {ohneZahler > 0 && <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "10px 0 0" }}>{ohneZahler} {ohneZahler === 1 ? "Ausgabe ist" : "Ausgaben sind"} ohne „Wer“ eingetragen und zählen nicht zum Ausgleich.</p>}
        </div>
      )}
    </div>
  );
}
