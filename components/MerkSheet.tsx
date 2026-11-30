"use client";

import { useState } from "react";
import Sheet from "./Sheet";
import Spot from "./Illustrations";
import { MERK_ARTEN, type Merk, type MerkArt } from "@/lib/merkliste";
import type { Project } from "@/lib/types";
import { inputStyle, labelStyle, btnPrimary, btnSecondary } from "@/lib/style";
import { Trash2, ArrowRight } from "lucide-react";

// Eintrag der Merkliste anlegen/bearbeiten – und bei Bedarf in eine Reise übernehmen
export default function MerkSheet({
  initial, trips, onSave, onDelete, onMove, onClose,
}: {
  initial?: Merk;
  trips: Project[];
  onSave: (m: Omit<Merk, "id" | "created">) => Promise<void>;
  onDelete?: () => Promise<void>;
  onMove?: (projectId: string, data: Omit<Merk, "id" | "created">) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name || "");
  const [art, setArt] = useState<MerkArt>(initial?.art || "essen");
  const [ort, setOrt] = useState(initial?.ort || "");
  const [von, setVon] = useState(initial?.von || "");
  const [notiz, setNotiz] = useState(initial?.notiz || "");
  const [trip, setTrip] = useState(trips[0]?.id || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try { await fn(); onClose(); } catch (err: any) { setError("Das hat nicht geklappt: " + (err?.message || "unbekannter Fehler")); setBusy(false); }
  };

  return (
    <Sheet title={initial ? "Merkliste" : "Auf die Merkliste"} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) run(() => onSave({ name: name.trim(), art, ort: ort.trim() || undefined, von: von.trim() || undefined, notiz: notiz.trim() || undefined })); }}>
        <label htmlFor="merk-name" style={labelStyle}>Was möchtest du dir merken?</label>
        <input id="merk-name" autoFocus={!initial} value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Pastéis de Belém" style={{ ...inputStyle, marginBottom: 14 }} />

        <span style={labelStyle}>Art</span>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, marginBottom: 14 }}>
          {MERK_ARTEN.map((a) => {
            const active = art === a.id;
            return (
              <button key={a.id} type="button" onClick={() => setArt(a.id)} aria-pressed={active}
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 14, border: active ? "2px solid var(--aqua)" : "1px solid var(--line)", background: active ? "color-mix(in srgb, var(--aqua) 12%, var(--card))" : "var(--field)", color: "var(--ink)", fontSize: 13.5, fontWeight: 700, textAlign: "left" }}>
                <Spot name={a.spot} size={28} plain /> {a.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <label htmlFor="merk-ort" style={labelStyle}>Ort</label>
            <input id="merk-ort" value={ort} onChange={(e) => setOrt(e.target.value)} placeholder="z. B. Lissabon" style={inputStyle} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <label htmlFor="merk-von" style={labelStyle}>Empfohlen von</label>
            <input id="merk-von" value={von} onChange={(e) => setVon(e.target.value)} placeholder="z. B. Anna" style={inputStyle} />
          </div>
        </div>

        <label htmlFor="merk-notiz" style={labelStyle}>Notiz (optional)</label>
        <input id="merk-notiz" value={notiz} onChange={(e) => setNotiz(e.target.value)} placeholder="z. B. unbedingt früh hingehen" style={{ ...inputStyle, marginBottom: 18 }} />

        {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 14, margin: "-6px 0 12px" }}>{error}</p>}
        <button type="submit" disabled={busy || !name.trim()} style={{ ...btnPrimary, width: "100%", opacity: busy || !name.trim() ? 0.5 : 1 }}>
          {initial ? "Speichern" : "Merken"}
        </button>
      </form>

      {initial && onMove && trips.length > 0 && (
        <div style={{ marginTop: 22, padding: 14, borderRadius: 18, background: "var(--bg2)" }}>
          <div style={{ fontSize: 14.5, fontWeight: 800, marginBottom: 4 }}>In eine Reise übernehmen</div>
          <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 10px" }}>Landet dort unter „{MERK_ARTEN.find((a) => a.id === art)?.label}“ und verschwindet von der Merkliste.</p>
          <div style={{ display: "flex", gap: 8 }}>
            <select value={trip} onChange={(e) => setTrip(e.target.value)} aria-label="Reise auswählen" style={{ ...inputStyle, flex: 1 }}>
              {trips.map((t) => <option key={t.id} value={t.id}>{t.emoji} {t.name}</option>)}
            </select>
            <button type="button" disabled={busy || !trip} onClick={() => run(async () => {
              // mit den aktuellen Eingaben übernehmen
              await onMove(trip, { name: name.trim() || initial.name, art, ort: ort.trim() || undefined, von: von.trim() || undefined, notiz: notiz.trim() || undefined });
            })} style={{ ...btnSecondary, padding: "0 16px", flexShrink: 0 }} aria-label="In Reise übernehmen">
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      )}

      {onDelete && (
        <button type="button" onClick={() => { if (window.confirm(`„${initial?.name}“ von der Merkliste löschen?`)) run(onDelete); }}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", marginTop: 10, padding: 12, border: "none", background: "none", color: "var(--danger)", fontSize: 14.5, fontWeight: 700 }}>
          <Trash2 size={17} /> Löschen
        </button>
      )}
    </Sheet>
  );
}
