"use client";

import { useMemo, useState } from "react";
import { useItems } from "@/lib/useItems";
import { SECTIONS, type Item } from "@/lib/types";
import { cardStyle, inputStyle, labelStyle, btnPrimary, btnSecondary, FONT_DISPLAY } from "@/lib/style";
import { todayISO, toLocalISODate } from "@/lib/dateUtils";
import Spot from "./Illustrations";
import Sheet from "./Sheet";
import { Plus, Clock, MapPin, Pencil, Trash2, Sparkles } from "lucide-react";

// Tagesplanung: ein Abschnitt pro Reisetag mit Einträgen (Uhrzeit, Titel, Ort, Notiz).
// Gespeichert im Bereich "tagesplan" der Reise. Ältere Einträge (nur Datum + Notiz)
// werden als Tagesnotiz weiter angezeigt.
type Entry = { date: string; time?: string; title?: string; ort?: string; note?: string };

function daysOf(start: string | null, end: string | null): string[] {
  if (!start) return [];
  const out: string[] = [];
  const d = new Date(start + "T00:00:00");
  const last = new Date((end || start) + "T00:00:00");
  while (d <= last && out.length < 60) { out.push(toLocalISODate(d)); d.setDate(d.getDate() + 1); }
  return out;
}
const fmtDay = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "long" });

export default function DayPlan({ projectId, startDate, endDate }: { projectId: string; startDate: string | null; endDate: string | null }) {
  const { items, loading, addItem, updateItem, deleteItem } = useItems(projectId, SECTIONS.TAGESPLAN);
  const { items: stays } = useItems(projectId, SECTIONS.UNTERKUNFT);
  const { items: mustdo } = useItems(projectId, SECTIONS.MUSTDO);
  const { items: akt } = useItems(projectId, SECTIONS.AKTIVITAET);
  const { items: essen } = useItems(projectId, SECTIONS.ESSEN);
  const [edit, setEdit] = useState<{ item?: Item; date: string } | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const today = todayISO();

  const days = useMemo(() => {
    const base = daysOf(startDate, endDate);
    // Einträge mit Datum außerhalb des Reisezeitraums trotzdem anzeigen
    const extra = items.map((it) => it.data.date).filter((d: string) => d && !base.includes(d));
    return Array.from(new Set([...base, ...extra])).sort();
  }, [startDate, endDate, items]);

  if (loading) return <div className="skeleton" style={{ height: 200 }} />;

  const stayFor = (d: string) => stays.find((s) => s.data.von && s.data.bis && d >= s.data.von && d < s.data.bis)?.data.station;
  const highlightPool = [
    ...mustdo.map((it) => ({ it, spot: "mustdo" as const })),
    ...akt.map((it) => ({ it, spot: "ideen" as const })),
    ...essen.map((it) => ({ it, spot: "essen" as const })),
  ];
  const planned = new Set(items.map((it) => it.data.title).filter(Boolean));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 12 }}>
        <Spot name="tagesplan" size={44} />
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18 }}>Tagesplanung</span>
          <span style={{ display: "block", fontSize: 13.5, color: "var(--muted)", marginTop: 2 }}>
            {days.length ? `${days.length} Tage · ${items.filter((i) => i.data.title).length} Programmpunkte` : "Lege im Reise-Menü (⋯) einen Zeitraum fest – dann erscheinen hier alle Tage."}
          </span>
        </span>
      </div>

      {days.map((d, i) => {
        const entries = items.filter((it) => it.data.date === d).sort((a, b) => (a.data.time || "99").localeCompare(b.data.time || "99"));
        const isToday = d === today;
        const stay = stayFor(d);
        return (
          <section key={d} style={{ ...cardStyle, padding: 16, border: isToday ? "2px solid var(--aqua)" : cardStyle.border }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ width: 46, height: 46, borderRadius: 14, background: isToday ? "var(--aqua)" : "var(--bg2)", color: isToday ? "var(--primary-t)" : "var(--ink)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <span style={{ fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", opacity: 0.75 }}>Tag</span>
                <span style={{ fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 800, lineHeight: 1 }}>{startDate && d >= startDate ? i + 1 : "–"}</span>
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 800, fontSize: 15.5, textTransform: "capitalize" }}>{fmtDay(d)}{isToday ? " · heute" : ""}</span>
                {stay && <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, color: "var(--muted)", marginTop: 2 }}><MapPin size={13} /> {stay}</span>}
              </span>
              <button onClick={() => setEdit({ date: d })} aria-label={`Eintrag für ${fmtDay(d)} hinzufügen`} style={{ width: 38, height: 38, borderRadius: "50%", border: "none", background: "var(--primary)", color: "var(--primary-t)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Plus size={19} strokeWidth={2.6} /></button>
            </div>

            {entries.length > 0 && (
              <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 2, borderLeft: "2px dashed var(--soft-b)", marginLeft: 22, paddingLeft: 18 }}>
                {entries.map((it) => {
                  const e = it.data as Entry;
                  return (
                    <div key={it.id} style={{ position: "relative", display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 0" }}>
                      <span aria-hidden style={{ position: "absolute", left: -25, top: 13, width: 12, height: 12, borderRadius: "50%", background: e.title ? "var(--aqua)" : "var(--faint)", border: "2px solid var(--card)" }} />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        {e.title ? (
                          <>
                            <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              {e.time && <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12.5, fontWeight: 800, color: "var(--aqua)" }}><Clock size={13} /> {e.time}</span>}
                              <span style={{ fontWeight: 700, fontSize: 15 }}>{e.title}</span>
                            </span>
                            {e.ort && <span style={{ display: "block", fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{e.ort}</span>}
                            {e.note && <span style={{ display: "block", fontSize: 13.5, color: "var(--sub)", marginTop: 3, whiteSpace: "pre-line" }}>{e.note}</span>}
                          </>
                        ) : (
                          <span style={{ display: "block", fontSize: 14, color: "var(--sub)", whiteSpace: "pre-line" }}>{e.note || "Notiz"}</span>
                        )}
                      </span>
                      <button onClick={() => setEdit({ item: it, date: d })} aria-label="Bearbeiten" style={{ width: 32, height: 32, border: "none", background: "none", color: "var(--muted)", display: "flex", alignItems: "center", justifyContent: "center" }}><Pencil size={15} /></button>
                    </div>
                  );
                })}
              </div>
            )}
            {highlightPool.length > 0 && (
              <button onClick={() => setPick(d)} style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10, border: "none", background: "none", padding: 0, color: "var(--aqua)", fontSize: 13.5, fontWeight: 700 }}>
                <Sparkles size={15} /> Highlight einplanen
              </button>
            )}
          </section>
        );
      })}

      {!startDate && (
        <button onClick={() => setEdit({ date: today })} style={{ ...btnSecondary, width: "100%" }}><Plus size={18} /> Eintrag mit Datum anlegen</button>
      )}

      {edit && (
        <EntrySheet
          initial={edit.item ? (edit.item.data as Entry) : { date: edit.date }}
          days={days.length ? days : [edit.date]}
          onSave={async (e) => { if (edit.item) await updateItem(edit.item.id, e); else await addItem(e, items.length); }}
          onDelete={edit.item ? async () => { await deleteItem(edit.item!.id); } : undefined}
          onClose={() => setEdit(null)}
        />
      )}

      {pick && (
        <Sheet title="Highlight einplanen" onClose={() => setPick(null)}>
          <p style={{ fontSize: 14, color: "var(--muted)", margin: "-6px 0 12px" }}>Für {fmtDay(pick)} – aus euren Highlights:</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {highlightPool.map(({ it, spot }) => (
              <button key={it.id} onClick={async () => { await addItem({ date: pick, title: it.data.name, ort: it.data.context || it.data.group || "", note: it.data.note || "" }, items.length); setPick(null); }}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: 10, borderRadius: 14, border: "1px solid var(--line)", background: "var(--card)", textAlign: "left", color: "var(--ink)" }}>
                <Spot name={spot} size={36} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>{it.data.name}</span>
                  {(it.data.type || it.data.group) && <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>{it.data.type || it.data.group}</span>}
                </span>
                {planned.has(it.data.name) && <span style={{ fontSize: 11.5, fontWeight: 800, color: "var(--aqua)" }}>schon geplant</span>}
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </div>
  );
}

function EntrySheet({ initial, days, onSave, onDelete, onClose }: { initial: Entry; days: string[]; onSave: (e: Entry) => Promise<void>; onDelete?: () => Promise<void>; onClose: () => void }) {
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time || "");
  const [title, setTitle] = useState(initial.title || (initial.note && !initial.title ? "" : ""));
  const [ort, setOrt] = useState(initial.ort || "");
  const [note, setNote] = useState(initial.note || "");
  const [busy, setBusy] = useState(false);
  const allDays = days.includes(date) ? days : [...days, date].sort();
  return (
    <Sheet title={onDelete ? "Eintrag bearbeiten" : "Neuer Programmpunkt"} onClose={onClose}>
      <form onSubmit={async (e) => { e.preventDefault(); if (!title.trim() && !note.trim()) return; setBusy(true); await onSave({ date, time: time || undefined, title: title.trim() || undefined, ort: ort.trim() || undefined, note: note.trim() || undefined }); onClose(); }}>
        <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
          <div style={{ flex: 2, minWidth: 0 }}>
            <label htmlFor="dp-day" style={labelStyle}>Tag (zum Verschieben ändern)</label>
            <select id="dp-day" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle}>
              {allDays.map((d) => <option key={d} value={d}>{fmtDay(d)}</option>)}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <label htmlFor="dp-time" style={labelStyle}>Uhrzeit</label>
            <input id="dp-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} style={inputStyle} />
          </div>
        </div>
        <label htmlFor="dp-title" style={labelStyle}>Was steht an?</label>
        <input id="dp-title" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="z. B. Fähre nach Porquerolles" style={{ ...inputStyle, marginBottom: 14 }} />
        <label htmlFor="dp-ort" style={labelStyle}>Ort / Adresse</label>
        <input id="dp-ort" value={ort} onChange={(e) => setOrt(e.target.value)} placeholder="z. B. La Tour Fondue, Hyères" style={{ ...inputStyle, marginBottom: 14 }} />
        <label htmlFor="dp-note" style={labelStyle}>Notiz</label>
        <textarea id="dp-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="z. B. Tickets vorher online kaufen" style={{ ...inputStyle, resize: "vertical", marginBottom: 18, fontFamily: "inherit" }} />
        <button type="submit" disabled={busy || (!title.trim() && !note.trim())} style={{ ...btnPrimary, width: "100%", opacity: busy || (!title.trim() && !note.trim()) ? 0.5 : 1 }}>Speichern</button>
        {onDelete && (
          <button type="button" onClick={async () => { if (window.confirm("Eintrag löschen?")) { await onDelete(); onClose(); } }} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", marginTop: 10, padding: 12, border: "none", background: "none", color: "var(--danger)", fontSize: 14.5, fontWeight: 700 }}>
            <Trash2 size={17} /> Löschen
          </button>
        )}
      </form>
    </Sheet>
  );
}
