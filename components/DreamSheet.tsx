"use client";

import { useState } from "react";
import Sheet from "./Sheet";
import Spot from "./Illustrations";
import { DREAM_CATEGORIES, type Dream } from "@/lib/dreams";
import { inputStyle, labelStyle, btnPrimary } from "@/lib/style";
import { ImagePlus, Loader2, Trash2, X } from "lucide-react";

// Traumziel anlegen oder bearbeiten
export default function DreamSheet({
  initial, prefillName, onSave, onDelete, onUpload, onClose,
}: {
  initial?: Dream;
  prefillName?: string;
  onSave: (d: Omit<Dream, "id" | "created">) => Promise<void>;
  onDelete?: () => Promise<void>;
  onUpload: (file: File) => Promise<string>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name || prefillName || "");
  const [note, setNote] = useState(initial?.note || "");
  const [category, setCategory] = useState(initial?.category || DREAM_CATEGORIES[0].id);
  const [image, setImage] = useState(initial?.image || "");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    try {
      await onSave({ name: name.trim(), note: note.trim() || undefined, category, image: image || undefined, planned: initial?.planned });
      onClose();
    } catch (err: any) {
      setError("Speichern hat nicht geklappt: " + (err?.message || "unbekannter Fehler"));
      setBusy(false);
    }
  };

  return (
    <Sheet title={initial ? "Traumziel bearbeiten" : "Neues Traumziel"} onClose={onClose}>
      <form onSubmit={save}>
        <label htmlFor="dream-name" style={labelStyle}>Wohin träumst du dich?</label>
        <input id="dream-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Polarlichter in Norwegen" style={{ ...inputStyle, marginBottom: 16 }} />

        <span style={labelStyle}>Art der Reise</span>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginBottom: 16 }}>
          {DREAM_CATEGORIES.map((c) => {
            const active = category === c.id;
            return (
              <button key={c.id} type="button" onClick={() => setCategory(c.id)} aria-pressed={active}
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 14, border: active ? "2px solid var(--aqua)" : "1px solid var(--line)", background: active ? "color-mix(in srgb, var(--aqua) 12%, var(--card))" : "var(--field)", color: "var(--ink)", fontSize: 13.5, fontWeight: 700 }}>
                <Spot name={c.id} size={28} plain /> {c.label}
              </button>
            );
          })}
        </div>

        <label htmlFor="dream-note" style={labelStyle}>Notiz (optional)</label>
        <input id="dream-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="z. B. im Winter, mit Hüttenurlaub" style={{ ...inputStyle, marginBottom: 16 }} />

        <span style={labelStyle}>Foto (optional)</span>
        {image ? (
          <div style={{ position: "relative", height: 140, borderRadius: 18, overflow: "hidden", marginBottom: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <button type="button" onClick={() => setImage("")} aria-label="Foto entfernen" style={{ position: "absolute", top: 8, right: 8, width: 36, height: 36, borderRadius: "50%", border: "none", background: "rgba(10,21,32,0.55)", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={18} /></button>
          </div>
        ) : (
          <label style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: 64, borderRadius: 16, border: "1.5px dashed var(--soft-b)", color: "var(--sub)", fontSize: 14.5, fontWeight: 700, cursor: "pointer", marginBottom: 18 }}>
            {uploading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
            {uploading ? "Wird hochgeladen…" : "Foto hinzufügen – sonst gibt's eine Illustration"}
            <input type="file" accept="image/*" style={{ display: "none" }} disabled={uploading} onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setUploading(true);
              setError("");
              try { setImage(await onUpload(file)); } catch (err: any) { setError("Hochladen hat nicht geklappt: " + (err?.message || "")); }
              setUploading(false);
            }} />
          </label>
        )}

        {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 14, margin: "-6px 0 12px" }}>{error}</p>}
        <button type="submit" disabled={busy || uploading || !name.trim()} style={{ ...btnPrimary, width: "100%", opacity: busy || uploading || !name.trim() ? 0.5 : 1 }}>
          {busy ? "Wird gespeichert…" : initial ? "Speichern" : "Auf die Wunschliste"}
        </button>
        {onDelete && (
          <button type="button" onClick={async () => { if (window.confirm(`„${initial?.name}“ von der Wunschliste löschen?`)) { await onDelete(); onClose(); } }}
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", marginTop: 10, padding: 12, border: "none", background: "none", color: "var(--danger)", fontSize: 14.5, fontWeight: 700 }}>
            <Trash2 size={17} /> Traumziel löschen
          </button>
        )}
      </form>
    </Sheet>
  );
}
