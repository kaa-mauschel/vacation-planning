"use client";

import { useEffect, useRef, useState } from "react";
import { useItems } from "@/lib/useItems";
import { SECTIONS, type Item } from "@/lib/types";
import { uploadDocument, getDocument, deleteDocument, type DocFile } from "@/lib/documents";
import { useTripPeople } from "@/lib/useTripPeople";
import { todayISO } from "@/lib/dateUtils";
import { cardStyle, inputStyle, labelStyle, btnPrimary, FONT_DISPLAY } from "@/lib/style";
import Spot from "./Illustrations";
import Sheet from "./Sheet";
import DocViewer from "./DocViewer";
import { Plus, Camera, Pencil, Trash2, Loader2, X } from "lucide-react";

// Reisejournal: Erlebnisse mit Fotos und Stimmung pro Tag – plus Rückblick mit
// Zahlen zur Reise (Tage, Länder, Kilometer, erlebte Highlights, Kosten p. P.).

type Entry = { date: string; text: string; stimmung?: string; ort?: string; fotos?: DocFile[] };
const MOODS = ["🤩", "😊", "😌", "🥵", "🌧️", "😴"];
const fmtDay = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });

export function useTripRecap(projectId: string, startDate: string | null, endDate: string | null) {
  const { items: stays } = useItems(projectId, SECTIONS.UNTERKUNFT);
  const { items: route } = useItems(projectId, SECTIONS.ROUTE);
  const { items: kosten } = useItems(projectId, SECTIONS.KOSTEN);
  const { items: m } = useItems(projectId, SECTIONS.MUSTDO);
  const { items: a } = useItems(projectId, SECTIONS.AKTIVITAET);
  const { items: e } = useItems(projectId, SECTIONS.ESSEN);
  const { items: journal } = useItems(projectId, "journal");
  const { people } = useTripPeople(projectId);
  const tage = startDate && endDate ? Math.round((new Date(endDate + "T00:00:00").getTime() - new Date(startDate + "T00:00:00").getTime()) / 86400000) + 1 : 0;
  const laender = new Set([...stays.map((s) => s.data.country), ...route.flatMap((r) => [r.data.fromCountry, r.data.toCountry])].filter(Boolean)).size;
  const km = route.reduce((s, r) => s + (parseFloat(String(r.data.km || "").replace(/[^\d,.]/g, "").replace(",", ".")) || 0), 0);
  const erlebt = [...m, ...a, ...e].filter((x) => x.data.done);
  const bezahlt = kosten.filter((k) => !k.data.geplant).reduce((s, k) => s + (Number(k.data.betrag) || 0), 0);
  const pp = people.length ? bezahlt / people.length : 0;
  const fotos = journal.reduce((n, j) => n + (j.data.fotos?.length || 0), 0);
  return { tage, laender, km, erlebt, bezahlt, pp, fotos, stationen: stays.length, journal: journal.length };
}

export function TripRecap({ projectId, startDate, endDate, title = "Euer Rückblick" }: { projectId: string; startDate: string | null; endDate: string | null; title?: string }) {
  const r = useTripRecap(projectId, startDate, endDate);
  const stats = [
    { v: r.tage || "–", l: "Tage" }, { v: r.laender || "–", l: r.laender === 1 ? "Land" : "Länder" }, { v: r.km ? Math.round(r.km).toLocaleString("de-DE") : "–", l: "km Route" },
    { v: r.erlebt.length, l: "erlebt" }, { v: r.pp ? `${Math.round(r.pp).toLocaleString("de-DE")} €` : "–", l: "pro Person" }, { v: r.fotos, l: "Fotos" },
  ];
  return (
    <div style={{ ...cardStyle, background: "linear-gradient(150deg, color-mix(in srgb, #7C5CFA 22%, var(--card)), var(--card))" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18 }}><Spot name="favorit" size={36} /> {title}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 12 }}>
        {stats.map((s) => (
          <div key={s.l} style={{ padding: "10px 6px", borderRadius: 14, background: "var(--bg2)", textAlign: "center" }}>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 20 }}>{s.v}</div>
            <div style={{ fontSize: 11.5, color: "var(--muted)", fontWeight: 700 }}>{s.l}</div>
          </div>
        ))}
      </div>
      {r.erlebt.length > 0 && (
        <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "12px 0 0", lineHeight: 1.5 }}>
          <b style={{ color: "var(--ink)" }}>Erlebt:</b> {r.erlebt.slice(0, 8).map((x) => `${x.data.favorite ? "♥ " : ""}${x.data.name}`).join(" · ")}{r.erlebt.length > 8 ? ` … und ${r.erlebt.length - 8} mehr` : ""}
        </p>
      )}
    </div>
  );
}

function Photo({ f, onOpen }: { f: DocFile; onOpen: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => { let u = ""; let a = true; getDocument(f).then((b) => { if (a) { u = URL.createObjectURL(b); setUrl(u); } }).catch(() => {}); return () => { a = false; if (u) URL.revokeObjectURL(u); }; }, [f]);
  return (
    <button onClick={onOpen} style={{ width: 92, height: 92, flexShrink: 0, borderRadius: 14, border: "none", padding: 0, overflow: "hidden", background: "var(--bg2)" }}>
      {url ? <img src={url} alt={f.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <div className="skeleton" style={{ width: "100%", height: "100%" }} />}
    </button>
  );
}

export default function Journal({ projectId, startDate, endDate }: { projectId: string; startDate: string | null; endDate: string | null }) {
  const { items, loading, addItem, updateItem, deleteItem } = useItems(projectId, "journal");
  const [edit, setEdit] = useState<{ item?: Item } | null>(null);
  const [view, setView] = useState<DocFile | null>(null);
  const today = todayISO();
  const showRecap = startDate && today >= startDate;
  if (loading) return <div className="skeleton" style={{ height: 200 }} />;
  const sorted = [...items].sort((a, b) => (b.data.date || "").localeCompare(a.data.date || "") || b.created_at.localeCompare(a.created_at));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {showRecap && <TripRecap projectId={projectId} startDate={startDate} endDate={endDate} title={endDate && today > endDate ? "Euer Rückblick" : "Bisher erlebt"} />}
      <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 12 }}>
        <Spot name="tipps" size={44} />
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18 }}>Reisejournal</span>
          <span style={{ display: "block", fontSize: 13.5, color: "var(--muted)", marginTop: 2 }}>Erlebnisse, Fotos und Stimmung – für euch alle.</span>
        </span>
        <button onClick={() => setEdit({})} aria-label="Eintrag schreiben" style={{ width: 42, height: 42, borderRadius: "50%", border: "none", background: "var(--primary)", color: "var(--primary-t)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Plus size={21} strokeWidth={2.6} /></button>
      </div>
      {sorted.length === 0 && <p style={{ fontSize: 14, color: "var(--muted)", textAlign: "center", margin: "8px 0" }}>Noch keine Einträge. Halte fest, was ihr erlebt habt – mit Fotos.</p>}
      {sorted.map((it) => {
        const e = it.data as Entry;
        return (
          <article key={it.id} style={{ ...cardStyle, padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 26 }}>{e.stimmung || "📝"}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 800, fontSize: 15.5, textTransform: "capitalize" }}>{fmtDay(e.date)}</span>
                {e.ort && <span style={{ display: "block", fontSize: 13, color: "var(--muted)" }}>{e.ort}</span>}
              </span>
              <button onClick={() => setEdit({ item: it })} aria-label="Bearbeiten" style={{ width: 32, height: 32, border: "none", background: "none", color: "var(--muted)", display: "flex", alignItems: "center", justifyContent: "center" }}><Pencil size={15} /></button>
            </div>
            {e.text && <p style={{ fontSize: 14.5, lineHeight: 1.55, margin: "10px 0 0", whiteSpace: "pre-line" }}>{e.text}</p>}
            {!!e.fotos?.length && <div className="hscroll" style={{ gap: 8, marginTop: 12 }}>{e.fotos.map((f) => <Photo key={f.path} f={f} onOpen={() => setView(f)} />)}</div>}
          </article>
        );
      })}
      {edit && (
        <EntrySheet projectId={projectId} initial={edit.item ? (edit.item.data as Entry) : { date: startDate && today >= startDate && (!endDate || today <= endDate) ? today : endDate || today, text: "" }}
          onSave={async (e) => { if (edit.item) await updateItem(edit.item.id, e); else await addItem(e); }}
          onDelete={edit.item ? async () => { const f = (edit.item!.data.fotos || []) as DocFile[]; await deleteItem(edit.item!.id); f.forEach((x) => deleteDocument(x.path).catch(() => {})); } : undefined}
          onClose={() => setEdit(null)} />
      )}
      {view && <DocViewer file={view} onClose={() => setView(null)} />}
    </div>
  );
}

function EntrySheet({ projectId, initial, onSave, onDelete, onClose }: { projectId: string; initial: Entry; onSave: (e: Entry) => Promise<void>; onDelete?: () => Promise<void>; onClose: () => void }) {
  const [e, setE] = useState<Entry>(initial);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");
  const fresh = useRef<string[]>([]);
  const saved = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (!saved.current) fresh.current.forEach((p) => deleteDocument(p).catch(() => {})); }, []);
  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true); setErr("");
    for (const f of Array.from(files)) {
      try { const d = await uploadDocument(projectId, f); fresh.current.push(d.path); setE((p) => ({ ...p, fotos: [...(p.fotos || []), d] })); }
      catch (x: any) { setErr(x.message); break; }
    }
    setUploading(false);
    if (input.current) input.current.value = "";
  };
  return (
    <Sheet title={onDelete ? "Eintrag bearbeiten" : "Neuer Journal-Eintrag"} onClose={onClose}>
      <form onSubmit={async (ev) => {
        ev.preventDefault();
        if (!e.text.trim() && !e.fotos?.length) return;
        const keep = new Set((e.fotos || []).map((f) => f.path));
        (initial.fotos || []).filter((f) => !keep.has(f.path)).forEach((f) => deleteDocument(f.path).catch(() => {}));
        saved.current = true;
        await onSave({ ...e, text: e.text.trim() });
        onClose();
      }}>
        <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
          <div style={{ flex: 1 }}><label htmlFor="j-d" style={labelStyle}>Tag</label><input id="j-d" type="date" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} style={inputStyle} /></div>
          <div style={{ flex: 1 }}><label htmlFor="j-o" style={labelStyle}>Ort</label><input id="j-o" value={e.ort || ""} onChange={(x) => setE({ ...e, ort: x.target.value })} placeholder="optional" style={inputStyle} /></div>
        </div>
        <span style={labelStyle}>Stimmung</span>
        <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
          {MOODS.map((m) => <button key={m} type="button" onClick={() => setE({ ...e, stimmung: e.stimmung === m ? undefined : m })} aria-pressed={e.stimmung === m} style={{ width: 44, height: 44, borderRadius: 12, border: e.stimmung === m ? "2px solid var(--aqua)" : "1px solid var(--line)", background: "var(--field)", fontSize: 22 }}>{m}</button>)}
        </div>
        <label htmlFor="j-t" style={labelStyle}>Was habt ihr erlebt?</label>
        <textarea id="j-t" rows={5} value={e.text} onChange={(x) => setE({ ...e, text: x.target.value })} placeholder="z. B. Morgens am Strand, mittags die beste Pizza der Reise …" style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit", marginBottom: 14 }} />
        <span style={labelStyle}>Fotos</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
          {(e.fotos || []).map((f) => (
            <span key={f.path} style={{ position: "relative" }}>
              <Photo f={f} onOpen={() => {}} />
              <button type="button" onClick={() => { setE((p) => ({ ...p, fotos: (p.fotos || []).filter((x) => x.path !== f.path) })); if (fresh.current.includes(f.path)) { deleteDocument(f.path).catch(() => {}); fresh.current = fresh.current.filter((x) => x !== f.path); } }} aria-label="Foto entfernen" style={{ position: "absolute", top: 4, right: 4, width: 24, height: 24, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.6)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><X size={14} /></button>
            </span>
          ))}
          <input ref={input} type="file" accept="image/*" multiple hidden onChange={(x) => addPhotos(x.target.files)} />
          <button type="button" onClick={() => input.current?.click()} disabled={uploading} style={{ width: 92, height: 92, borderRadius: 14, border: "1px dashed var(--soft-b)", background: "transparent", color: "var(--muted)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 12, fontWeight: 700 }}>
            {uploading ? <Loader2 size={20} className="animate-spin" /> : <><Camera size={20} /> Foto</>}
          </button>
        </div>
        {err && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, margin: "-8px 0 12px" }}>{err}</p>}
        <button type="submit" disabled={uploading || (!e.text.trim() && !e.fotos?.length)} style={{ ...btnPrimary, width: "100%", opacity: uploading || (!e.text.trim() && !e.fotos?.length) ? 0.5 : 1 }}>Speichern</button>
        {onDelete && <button type="button" onClick={async () => { if (window.confirm("Eintrag mit Fotos löschen?")) { await onDelete(); onClose(); } }} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", marginTop: 10, padding: 12, border: "none", background: "none", color: "var(--danger)", fontSize: 14.5, fontWeight: 700 }}><Trash2 size={17} /> Löschen</button>}
      </form>
    </Sheet>
  );
}
