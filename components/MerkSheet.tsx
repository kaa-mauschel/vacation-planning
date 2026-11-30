"use client";

import { useState } from "react";
import Sheet from "./Sheet";
import Spot from "./Illustrations";
import { MERK_ARTEN, type Merk, type MerkArt, type Sammlung } from "@/lib/merkliste";
import type { Project } from "@/lib/types";
import { inputStyle, labelStyle, btnPrimary, btnSecondary } from "@/lib/style";
import { Trash2, ArrowRight, BookOpen, ImagePlus, Loader2, X, Plus } from "lucide-react";

type Data = Omit<Merk, "id" | "created">;

// Merkliste-Eintrag anlegen/bearbeiten, Sammlungen zuordnen und in eine Reise übernehmen
export default function MerkSheet({
  initial, trips, sammlungen, onSave, onDelete, onMove, onAddSammlung, onUpload, onShowDest, onClose,
}: {
  initial?: Merk;
  trips: Project[];
  sammlungen: Sammlung[];
  onSave: (m: Data) => Promise<void>;
  onDelete?: () => Promise<void>;
  onMove?: (projectId: string, data: Data) => Promise<void>;
  onAddSammlung: (name: string) => Promise<Sammlung>;
  onUpload: (file: File) => Promise<string>;
  onShowDest?: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name || "");
  const [art, setArt] = useState<MerkArt>(initial?.art || "reiseziel");
  const [ort, setOrt] = useState(initial?.ort || "");
  const [von, setVon] = useState(initial?.von || "");
  const [notiz, setNotiz] = useState(initial?.notiz || "");
  const [image, setImage] = useState(initial?.image || "");
  const [sm, setSm] = useState<string[]>(initial?.sammlungen || []);
  const [newSm, setNewSm] = useState("");
  const [trip, setTrip] = useState(trips[0]?.id || "");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const data = (): Data => ({ name: name.trim() || initial?.name || "", art, ort: ort.trim() || undefined, von: von.trim() || undefined, notiz: notiz.trim() || undefined, image: image || undefined, destId: initial?.destId, sammlungen: sm });
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try { await fn(); onClose(); } catch (err: any) { setError("Das hat nicht geklappt: " + (err?.message || "unbekannter Fehler")); setBusy(false); }
  };

  return (
    <Sheet title={initial ? "Gemerkt" : "Auf die Merkliste"} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) run(() => onSave(data())); }}>
        {initial?.destId && onShowDest && (
          <button type="button" onClick={onShowDest} style={{ ...btnSecondary, width: "100%", marginBottom: 16 }}>
            <BookOpen size={18} /> Infos im Reiseführer ansehen
          </button>
        )}
        <label htmlFor="merk-name" style={labelStyle}>Was möchtest du dir merken?</label>
        <input id="merk-name" autoFocus={!initial} value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Strand von Porquerolles" style={{ ...inputStyle, marginBottom: 14 }} />

        <span style={labelStyle}>Kategorie</span>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, marginBottom: 14 }}>
          {MERK_ARTEN.map((a) => {
            const active = art === a.id;
            return (
              <button key={a.id} type="button" onClick={() => setArt(a.id)} aria-pressed={active}
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 9px", borderRadius: 14, border: active ? "2px solid var(--aqua)" : "1px solid var(--line)", background: active ? "color-mix(in srgb, var(--aqua) 12%, var(--card))" : "var(--field)", color: "var(--ink)", fontSize: 13, fontWeight: 700, textAlign: "left", minWidth: 0 }}>
                <Spot name={a.spot} size={26} /> <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <label htmlFor="merk-ort" style={labelStyle}>Ort / Region</label>
            <input id="merk-ort" value={ort} onChange={(e) => setOrt(e.target.value)} placeholder="z. B. Südfrankreich" style={inputStyle} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <label htmlFor="merk-von" style={labelStyle}>Empfohlen von</label>
            <input id="merk-von" value={von} onChange={(e) => setVon(e.target.value)} placeholder="z. B. Anna" style={inputStyle} />
          </div>
        </div>

        <label htmlFor="merk-notiz" style={labelStyle}>Notiz</label>
        <input id="merk-notiz" value={notiz} onChange={(e) => setNotiz(e.target.value)} placeholder="z. B. früh hingehen" style={{ ...inputStyle, marginBottom: 14 }} />

        <span style={labelStyle}>Sammlungen</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 8 }}>
          {sammlungen.map((s) => {
            const on = sm.includes(s.id);
            return (
              <button key={s.id} type="button" onClick={() => setSm(on ? sm.filter((x) => x !== s.id) : [...sm, s.id])} aria-pressed={on}
                style={{ height: 34, padding: "0 12px", borderRadius: 99, fontSize: 13.5, fontWeight: 700, border: on ? "1px solid transparent" : "1px solid var(--line)", background: on ? "var(--primary)" : "var(--field)", color: on ? "var(--primary-t)" : "var(--ink)" }}>
                {on ? "✓ " : ""}{s.name}
              </button>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          <input value={newSm} onChange={(e) => setNewSm(e.target.value)} placeholder="Neue Sammlung, z. B. Weihnachtsideen" aria-label="Neue Sammlung" style={{ ...inputStyle, flex: 1 }} />
          <button type="button" disabled={!newSm.trim()} onClick={async () => { try { const s = await onAddSammlung(newSm); setSm([...sm, s.id]); setNewSm(""); } catch {} }}
            style={{ ...btnSecondary, padding: "0 14px", opacity: newSm.trim() ? 1 : 0.5 }} aria-label="Sammlung anlegen"><Plus size={18} /></button>
        </div>

        <span style={labelStyle}>Foto (optional)</span>
        {image ? (
          <div style={{ position: "relative", height: 130, borderRadius: 18, overflow: "hidden", marginBottom: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <button type="button" onClick={() => setImage("")} aria-label="Foto entfernen" style={{ position: "absolute", top: 8, right: 8, width: 36, height: 36, borderRadius: "50%", border: "none", background: "rgba(10,21,32,0.55)", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={18} /></button>
          </div>
        ) : (
          <label style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: 56, borderRadius: 16, border: "1.5px dashed var(--soft-b)", color: "var(--sub)", fontSize: 14, fontWeight: 700, cursor: "pointer", marginBottom: 18 }}>
            {uploading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
            {uploading ? "Wird hochgeladen…" : "Foto hinzufügen"}
            <input type="file" accept="image/*" style={{ display: "none" }} disabled={uploading} onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setUploading(true);
              try { setImage(await onUpload(file)); } catch (err: any) { setError("Hochladen hat nicht geklappt: " + (err?.message || "")); }
              setUploading(false);
            }} />
          </label>
        )}

        {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 14, margin: "-6px 0 12px" }}>{error}</p>}
        <button type="submit" disabled={busy || uploading || !name.trim()} style={{ ...btnPrimary, width: "100%", opacity: busy || uploading || !name.trim() ? 0.5 : 1 }}>
          {initial ? "Speichern" : "Merken"}
        </button>
      </form>

      {initial && onMove && trips.length > 0 && (
        <div style={{ marginTop: 20, padding: 14, borderRadius: 18, background: "var(--bg2)" }}>
          <div style={{ fontSize: 14.5, fontWeight: 800, marginBottom: 4 }}>Einer Reise hinzufügen</div>
          <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 10px" }}>Landet in der Reise unter „Highlights“ bzw. „Unterkünfte“ und verschwindet von der Merkliste.</p>
          <div style={{ display: "flex", gap: 8 }}>
            <select value={trip} onChange={(e) => setTrip(e.target.value)} aria-label="Reise auswählen" style={{ ...inputStyle, flex: 1 }}>
              {trips.map((t) => <option key={t.id} value={t.id}>{t.emoji} {t.name}</option>)}
            </select>
            <button type="button" disabled={busy || !trip} onClick={() => run(() => onMove(trip, data()))} style={{ ...btnSecondary, padding: "0 16px", flexShrink: 0 }} aria-label="Zur Reise hinzufügen">
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      )}

      {onDelete && (
        <button type="button" onClick={() => { if (window.confirm(`„${initial?.name}“ von der Merkliste entfernen?`)) run(onDelete); }}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", marginTop: 10, padding: 12, border: "none", background: "none", color: "var(--danger)", fontSize: 14.5, fontWeight: 700 }}>
          <Trash2 size={17} /> Entfernen
        </button>
      )}
    </Sheet>
  );
}
