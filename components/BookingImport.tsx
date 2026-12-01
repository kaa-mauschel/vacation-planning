"use client";

import { useRef, useState } from "react";
import { callAi, fileToBase64 } from "@/lib/ai";
import { uploadDocument, type DocFile } from "@/lib/documents";
import { resizeImage } from "@/lib/profiles";
import { geocodeQueued } from "@/lib/geo";
import { supabase } from "@/lib/supabaseClient";
import { newId, SYNCED_EVENT } from "@/lib/offline";
import { btnPrimary, inputStyle, labelStyle } from "@/lib/style";
import Sheet from "./Sheet";
import { Paperclip, Loader2, Check, FileText, Wand2 } from "lucide-react";

// Buchungsbestätigung (E-Mail-Text, PDF oder Foto) per KI auslesen und als
// Buchungen übernehmen – die Datei wird gleich als Anhang gespeichert.

type Extracted = Record<string, any> & { typ: string; unterkunft: { name: string; ort: string; land: string; verpflegung: string } };
const ICON: Record<string, string> = { flug: "✈️", zug: "🚆", faehre: "⛴️", bus: "🚌", mietwagen: "🚗", ticket: "🎟️", buchung: "🧾", unterkunft: "🏨" };

export default function BookingImport({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState<Extracted[] | null>(null);
  const [pick, setPick] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const read = async () => {
    setBusy(true); setError("");
    let payload: { data: string; type: string } | undefined;
    if (file) {
      let blob: Blob = file; let type = file.type;
      if (type.startsWith("image/")) { try { blob = await resizeImage(file, 1800); type = "image/jpeg"; } catch {} }
      if (blob.size > 3_000_000) { setBusy(false); setError("Die Datei ist zu groß (max. 3 MB)."); return; }
      payload = { data: await fileToBase64(blob), type };
    }
    const { data, error } = await callAi<{ buchungen: Extracted[] }>("/api/buchung-lesen", { text, file: payload });
    setBusy(false);
    if (error || !data) { setError(error || "Nichts gefunden."); return; }
    if (!data.buchungen.length) { setError("Darin wurde keine Buchung gefunden."); return; }
    setFound(data.buchungen);
    setPick(data.buchungen.map((_, i) => i));
  };

  const take = async () => {
    if (!found) return;
    setSaving(true);
    let doc: DocFile | null = null;
    if (file) { try { doc = await uploadDocument(projectId, file); } catch { /* ohne Anhang weiter */ } }
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user?.id || null;
    const clean = (o: Record<string, any>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v != null));
    const rows: any[] = [];
    for (const i of pick) {
      const b = found[i];
      if (b.typ === "unterkunft") {
        const u: Extracted["unterkunft"] = b.unterkunft || { name: "", ort: "", land: "", verpflegung: "" };
        const g = u.ort ? await geocodeQueued(`${u.ort}${u.land ? `, ${u.land}` : ""}`) : null;
        rows.push({ id: newId(), project_id: projectId, section: "unterkunft", position: 0, created_by: uid, data: clean({ station: u.ort || b.titel, name: u.name || b.titel, von: b.datum, bis: b.bisDatum, country: u.land, verpflegung: u.verpflegung, link: b.link, lat: g ? String(g.lat) : "", lon: g ? String(g.lon) : "" }) });
        rows.push({ id: newId(), project_id: projectId, section: "reiseinfo", position: 0, created_by: uid, data: clean({ typ: "buchung", titel: `Unterkunft: ${u.name || b.titel}`, datum: b.datum, zeit: b.zeit, von: u.ort, nummer: b.nummer, storno: b.storno, details: b.details, telefon: b.telefon, link: b.link, dateien: doc ? [doc] : undefined }) });
      } else {
        const { unterkunft: _u, ...rest } = b;
        void _u;
        rows.push({ id: newId(), project_id: projectId, section: "reiseinfo", position: 0, created_by: uid, data: clean({ ...rest, dateien: doc ? [doc] : undefined }) });
      }
    }
    const { error } = await supabase.from("items").insert(rows);
    setSaving(false);
    if (error) { setError("Speichern hat nicht geklappt."); return; }
    window.dispatchEvent(new Event(SYNCED_EVENT));
    onClose();
  };

  return (
    <Sheet title="Bestätigung auslesen" onClose={onClose}>
      {!found ? (
        <>
          <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "-6px 0 14px", lineHeight: 1.5 }}>Füge den Text der Bestätigungs-Mail ein oder wähle das PDF bzw. einen Screenshot. Die KI liest Flüge, Mietwagen, Hotels und Tickets aus – du prüfst vor dem Übernehmen.</p>
          <label htmlFor="bi-text" style={labelStyle}>E-Mail-Text</label>
          <textarea id="bi-text" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Text der Buchungsbestätigung hier einfügen …" style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit", marginBottom: 12 }} />
          <input ref={input} type="file" accept="application/pdf,image/*" hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <button type="button" onClick={() => input.current?.click()} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", height: 44, borderRadius: 12, border: "1px dashed var(--soft-b)", background: "transparent", color: "var(--ink)", fontSize: 14, fontWeight: 700, marginBottom: 14 }}>
            {file ? <><FileText size={16} /> {file.name}</> : <><Paperclip size={16} /> PDF oder Foto wählen</>}
          </button>
          {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 13.5, margin: "0 0 12px" }}>{error}</p>}
          <button onClick={read} disabled={busy || (!text.trim() && !file)} style={{ ...btnPrimary, width: "100%", opacity: busy || (!text.trim() && !file) ? 0.5 : 1 }}>
            {busy ? <><Loader2 size={17} className="animate-spin" /> Wird gelesen …</> : <><Wand2 size={17} /> Auslesen</>}
          </button>
        </>
      ) : (
        <>
          <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "-6px 0 12px" }}>Gefunden – bitte prüfen:</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
            {found.map((b, i) => {
              const on = pick.includes(i);
              const title = b.typ === "unterkunft" ? (b.unterkunft?.name || b.titel) : (b.titel || `${b.von} → ${b.nach}`);
              return (
                <button key={i} onClick={() => setPick(on ? pick.filter((x) => x !== i) : [...pick, i])} aria-pressed={on}
                  style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 12, borderRadius: 14, border: on ? "1.5px solid var(--aqua)" : "1px solid var(--line)", background: "var(--bg2)", color: "var(--ink)", textAlign: "left" }}>
                  <span style={{ fontSize: 22 }}>{ICON[b.typ] || "🧾"}</span>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: "var(--sub)", lineHeight: 1.45 }}>
                    <b style={{ display: "block", fontSize: 15, color: "var(--ink)" }}>{title}</b>
                    {[b.datum && `${b.datum}${b.zeit ? ` ${b.zeit}` : ""}${b.bisDatum || b.bisZeit ? ` – ${b.bisDatum || ""} ${b.bisZeit || ""}` : ""}`, b.von && b.nach && `${b.von} → ${b.nach}`, b.anbieter, b.verbindung, b.nummer && `Nr. ${b.nummer}`, b.storno && `Storno bis ${b.storno}`].filter(Boolean).join(" · ")}
                  </span>
                  <span style={{ width: 22, height: 22, borderRadius: 6, border: "2px solid var(--aqua)", background: on ? "var(--aqua)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{on && <Check size={14} color="var(--primary-t)" />}</span>
                </button>
              );
            })}
          </div>
          {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 13.5, margin: "0 0 12px" }}>{error}</p>}
          <button onClick={take} disabled={!pick.length || saving} style={{ ...btnPrimary, width: "100%", opacity: pick.length && !saving ? 1 : 0.5 }}>{saving ? "Wird gespeichert …" : `${pick.length} übernehmen${file ? " (mit Datei)" : ""}`}</button>
        </>
      )}
    </Sheet>
  );
}
