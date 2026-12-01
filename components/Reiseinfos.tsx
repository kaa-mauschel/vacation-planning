"use client";

import { useEffect, useRef, useState } from "react";
import { useItems } from "@/lib/useItems";
import type { Item } from "@/lib/types";
import { cardStyle, inputStyle, labelStyle, btnPrimary, FONT_DISPLAY } from "@/lib/style";
import { todayISO } from "@/lib/dateUtils";
import { uploadDocument, deleteDocument, fmtSize, type DocFile } from "@/lib/documents";
import Spot, { type SpotName } from "./Illustrations";
import Sheet from "./Sheet";
import DocViewer from "./DocViewer";
import CountryInfoCard from "./CountryInfoCard";
import BookingImport from "./BookingImport";
import { buildIcs, downloadIcs, bookingEvents } from "@/lib/ics";
import { Plus, ExternalLink, Pencil, Trash2, Phone, Copy, Paperclip, FileText, Image as ImageIcon, X, Loader2, AlarmClock, ArrowRight, CalendarPlus, Wand2 } from "lucide-react";

// Buchungen & Reiseinfos: Flüge, Züge, Fähren, Mietwagen, Tickets, Dokumente,
// Adressen, Notfallkontakte und Notizen – mit Zeiten, Buchungsnummer,
// Stornofrist und angehängten PDFs/Fotos (offline verfügbar).
// Gespeichert im Bereich "reiseinfo" der Reise – für alle Mitreisenden sichtbar.

type Art = "flug" | "zug" | "faehre" | "bus" | "mietwagen" | "ticket" | "buchung" | "dokument" | "adresse" | "notfall" | "notiz";
type Kind = "transport" | "mietwagen" | "termin" | "sonst";

const ARTEN: { id: Art; label: string; emoji: string; kind: Kind; ph: string }[] = [
  { id: "flug", label: "Flug", emoji: "✈️", kind: "transport", ph: "z. B. Hinflug" },
  { id: "zug", label: "Zug", emoji: "🚆", kind: "transport", ph: "z. B. ICE nach München" },
  { id: "faehre", label: "Fähre", emoji: "⛴️", kind: "transport", ph: "z. B. Fähre nach Korsika" },
  { id: "bus", label: "Bus / Transfer", emoji: "🚌", kind: "transport", ph: "z. B. Flughafentransfer" },
  { id: "mietwagen", label: "Mietwagen", emoji: "🚗", kind: "mietwagen", ph: "z. B. Mietwagen Mallorca" },
  { id: "ticket", label: "Ticket / Eintritt", emoji: "🎟️", kind: "termin", ph: "z. B. Alhambra 10:30" },
  { id: "buchung", label: "Sonstige Buchung", emoji: "🧾", kind: "termin", ph: "z. B. Bootstour, Tischreservierung" },
  { id: "dokument", label: "Dokument", emoji: "📄", kind: "sonst", ph: "z. B. Reiseversicherung, Ausweis-Kopie" },
  { id: "adresse", label: "Adresse", emoji: "📍", kind: "sonst", ph: "z. B. Deutsche Botschaft" },
  { id: "notfall", label: "Notfallkontakt", emoji: "🆘", kind: "sonst", ph: "z. B. Ärztin vor Ort" },
  { id: "notiz", label: "Notiz", emoji: "📝", kind: "sonst", ph: "z. B. WLAN-Passwort" },
];
const artOf = (id?: string) => ARTEN.find((a) => a.id === id) || ARTEN[ARTEN.length - 1];

const GRUPPEN: { id: string; label: string; spot: SpotName; arten: Art[] }[] = [
  { id: "transport", label: "Anreise & Unterwegs", spot: "route", arten: ["flug", "zug", "faehre", "bus", "mietwagen"] },
  { id: "tickets", label: "Tickets & Reservierungen", spot: "reiseinfo", arten: ["ticket", "buchung"] },
  { id: "dokumente", label: "Dokumente", spot: "vorabreise", arten: ["dokument"] },
  { id: "adressen", label: "Adressen & Notfall", spot: "favorit", arten: ["adresse", "notfall"] },
  { id: "notizen", label: "Notizen", spot: "tipps", arten: ["notiz"] },
];

export type Info = {
  typ: Art; titel: string;
  datum?: string; zeit?: string; // Abfahrt / Abholung / Termin
  bisDatum?: string; bisZeit?: string; // Ankunft / Rückgabe
  von?: string; nach?: string; // Strecke bzw. Abhol-/Rückgabeort
  anbieter?: string; verbindung?: string; sitz?: string;
  nummer?: string; // Buchungsnummer
  storno?: string; // kostenlos stornierbar bis
  checkin?: string; // Online-Check-in ab (Datum)
  details?: string; link?: string; telefon?: string;
  dateien?: DocFile[];
};

const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) => new Date(iso + "T00:00:00").toLocaleDateString("de-DE", opts);
const daysUntil = (iso: string) => Math.round((new Date(iso + "T00:00:00").getTime() - new Date(todayISO() + "T00:00:00").getTime()) / 86400000);
export const infoTitle = (d: Info) => d.titel?.trim() || (d.von && d.nach ? `${d.von} → ${d.nach}` : artOf(d.typ).label);

// Für Übersicht & Erinnerungen: alle datierten Buchungen ab heute, chronologisch
export function upcomingBookings(items: Item[]) {
  const today = todayISO();
  return items
    .filter((it) => it.data.datum && it.data.datum >= today && ["transport", "mietwagen", "termin"].includes(artOf(it.data.typ).kind))
    .sort((a, b) => `${a.data.datum} ${a.data.zeit || ""}`.localeCompare(`${b.data.datum} ${b.data.zeit || ""}`));
}

// Fristen der nächsten 14 Tage (Stornierung, Online-Check-in)
export function dueDeadlines(items: Item[]) {
  const out: { it: Item; label: string; days: number }[] = [];
  items.forEach((it) => {
    const d = it.data as Info;
    if (d.storno) { const n = daysUntil(d.storno); if (n >= 0 && n <= 14) out.push({ it, label: `Kostenlos stornierbar bis ${fmtDate(d.storno)}`, days: n }); }
    if (d.checkin) { const n = daysUntil(d.checkin); if (n >= -3 && n <= 7 && (!d.datum || d.datum >= todayISO())) out.push({ it, label: n <= 0 ? "Online-Check-in ist offen" : `Online-Check-in ab ${fmtDate(d.checkin)}`, days: n }); }
  });
  return out.sort((a, b) => a.days - b.days);
}

export default function Reiseinfos({ projectId }: { projectId: string }) {
  const { items, loading, addItem, updateItem, deleteItem } = useItems(projectId, "reiseinfo");
  const { items: stays } = useItems(projectId, "unterkunft");
  const { items: route } = useItems(projectId, "route");
  const countries = [...stays.map((s) => s.data.country), ...route.flatMap((r) => [r.data.toCountry, r.data.fromCountry])].filter(Boolean);
  const exportAll = () => {
    const ev = items.flatMap((it) => bookingEvents(it.id, it.data, infoTitle(it.data as Info)));
    if (!ev.length) return;
    downloadIcs("reise-termine.ics", buildIcs(ev));
  };
  const [edit, setEdit] = useState<{ item?: Item; typ: Art } | null>(null);
  const [viewing, setViewing] = useState<DocFile | null>(null);
  const [importing, setImporting] = useState(false);
  if (loading) return <div className="skeleton" style={{ height: 200 }} />;

  const next = upcomingBookings(items).slice(0, 3);
  const fristen = dueDeadlines(items);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 12 }}>
        <Spot name="reiseinfo" size={44} />
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18 }}>Buchungen & Infos</span>
          <span style={{ display: "block", fontSize: 13.5, color: "var(--muted)", marginTop: 2 }}>Flüge, Mietwagen, Tickets und Dokumente – mit PDFs, auch offline.</span>
        </span>
        <button onClick={() => setEdit({ typ: "flug" })} aria-label="Buchung hinzufügen" style={{ width: 42, height: 42, borderRadius: "50%", border: "none", background: "var(--primary)", color: "var(--primary-t)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Plus size={21} strokeWidth={2.6} /></button>
      </div>

      <button onClick={() => setImporting(true)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: 46, borderRadius: 99, border: "none", background: "linear-gradient(135deg, #5FD6CB, #7C5CFA)", color: "#FFFFFF", fontSize: 14.5, fontWeight: 800 }}>
        <Wand2 size={17} /> Bestätigung auslesen (Mail, PDF, Foto)
      </button>

      {items.some((it) => it.data.datum || it.data.storno || it.data.checkin) && (
        <button onClick={exportAll} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: 44, borderRadius: 99, border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", fontSize: 14, fontWeight: 700 }}>
          <CalendarPlus size={17} /> Alle Termine & Fristen in den Kalender (mit Erinnerung)
        </button>
      )}

      {fristen.length > 0 && (
        <div style={{ ...cardStyle, padding: 14, display: "flex", flexDirection: "column", gap: 8, border: "1px solid color-mix(in srgb, var(--accent) 45%, transparent)" }}>
          {fristen.map((f) => (
            <button key={f.it.id + f.label} onClick={() => setEdit({ item: f.it, typ: f.it.data.typ })} style={{ display: "flex", alignItems: "center", gap: 10, border: "none", background: "none", padding: 0, textAlign: "left", color: "var(--ink)" }}>
              <AlarmClock size={18} color="var(--accent)" style={{ flexShrink: 0 }} />
              <span style={{ fontSize: 14, lineHeight: 1.4 }}><b>{infoTitle(f.it.data as Info)}:</b> {f.label}{f.days === 0 ? " (heute)" : ""}</span>
            </button>
          ))}
        </div>
      )}

      {next.length > 0 && (
        <section style={{ ...cardStyle, padding: 16 }}>
          <div style={{ fontSize: 12.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--muted)", marginBottom: 8 }}>Als Nächstes</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {next.map((it) => <TimelineRow key={it.id} d={it.data as Info} onClick={() => setEdit({ item: it, typ: it.data.typ })} />)}
          </div>
        </section>
      )}

      {GRUPPEN.map((g) => {
        const list = items
          .filter((it) => g.arten.includes(artOf(it.data.typ).id))
          .sort((a, b) => `${a.data.datum || "9999"} ${a.data.zeit || ""}`.localeCompare(`${b.data.datum || "9999"} ${b.data.zeit || ""}`));
        return (
          <section key={g.id} style={{ ...cardStyle, padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Spot name={g.spot} size={34} />
              <span style={{ flex: 1, fontWeight: 800, fontSize: 16 }}>{g.label}</span>
              <button onClick={() => setEdit({ typ: g.arten[0] })} aria-label={`${g.label}: hinzufügen`} style={{ border: "none", background: "none", color: "var(--aqua)", fontSize: 13.5, fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}><Plus size={16} /> Neu</button>
            </div>
            {list.length === 0 ? (
              <p style={{ fontSize: 13.5, color: "var(--muted)", margin: "8px 0 0 44px" }}>Noch nichts eingetragen.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
                {list.map((it) => <InfoCard key={it.id} d={it.data as Info} onEdit={() => setEdit({ item: it, typ: it.data.typ })} onOpen={setViewing} />)}
              </div>
            )}
          </section>
        );
      })}

      <CountryInfoCard countries={countries} />

      {edit && (
        <InfoSheet projectId={projectId} initial={edit.item ? (edit.item.data as Info) : { typ: edit.typ, titel: "" }}
          onSave={async (d) => { if (edit.item) await updateItem(edit.item.id, d); else await addItem(d, items.length); }}
          onDelete={edit.item ? async () => { const files = (edit.item!.data.dateien || []) as DocFile[]; await deleteItem(edit.item!.id); files.forEach((f) => deleteDocument(f.path).catch(() => {})); } : undefined}
          onClose={() => setEdit(null)} />
      )}
      {importing && <BookingImport projectId={projectId} onClose={() => setImporting(false)} />}
      {viewing && <DocViewer file={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}

function timeSpan(d: Info) {
  if (!d.datum) return "";
  const start = `${fmtDate(d.datum)}${d.zeit ? ` · ${d.zeit}` : ""}`;
  if (!d.bisDatum && !d.bisZeit) return start;
  const sameDay = !d.bisDatum || d.bisDatum === d.datum;
  return `${start} – ${sameDay ? "" : fmtDate(d.bisDatum!) + (d.bisZeit ? " · " : "")}${d.bisZeit || ""}`;
}

function TimelineRow({ d, onClick }: { d: Info; onClick: () => void }) {
  const n = daysUntil(d.datum!);
  return (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", borderRadius: 14, border: "none", background: "var(--bg2)", color: "var(--ink)", textAlign: "left", width: "100%" }}>
      <span style={{ fontSize: 22 }} aria-hidden>{artOf(d.typ).emoji}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{infoTitle(d)}</span>
        <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>{timeSpan(d)}</span>
      </span>
      <span style={{ fontSize: 12.5, fontWeight: 800, color: n <= 1 ? "var(--accent)" : "var(--aqua)", flexShrink: 0 }}>{n === 0 ? "heute" : n === 1 ? "morgen" : `in ${n} T.`}</span>
    </button>
  );
}

function InfoCard({ d, onEdit, onOpen }: { d: Info; onEdit: () => void; onOpen: (f: DocFile) => void }) {
  const a = artOf(d.typ);
  const [copied, setCopied] = useState(false);
  const stornoDays = d.storno ? daysUntil(d.storno) : null;
  const chip = { display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 99, fontSize: 12.5, fontWeight: 700 } as const;
  return (
    <div style={{ padding: 12, borderRadius: 14, background: "var(--bg2)" }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <span style={{ fontSize: 22, lineHeight: 1.1 }} aria-hidden>{a.emoji}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>{infoTitle(d)}</span>
          {d.datum && <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>{timeSpan(d)}</span>}
          {(a.kind === "transport" || a.kind === "mietwagen") && d.von && d.nach && d.titel && (
            <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 13.5, color: "var(--sub)", marginTop: 4 }}>{d.von} <ArrowRight size={13} /> {d.nach}</span>
          )}
          {a.kind === "termin" && d.von && <span style={{ display: "block", fontSize: 13.5, color: "var(--sub)", marginTop: 4 }}>{d.von}</span>}
          {(d.anbieter || d.verbindung || d.sitz) && (
            <span style={{ display: "block", fontSize: 13.5, color: "var(--sub)", marginTop: 4 }}>{[d.anbieter, d.verbindung, d.sitz && `Platz ${d.sitz}`].filter(Boolean).join(" · ")}</span>
          )}
        </span>
        <button onClick={onEdit} aria-label="Bearbeiten" style={{ width: 32, height: 32, border: "none", background: "none", color: "var(--muted)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Pencil size={15} /></button>
      </div>
      {(d.nummer || d.storno || d.checkin) && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {d.nummer && (
            <button onClick={() => { navigator.clipboard?.writeText(d.nummer!); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
              style={{ ...chip, border: "1px dashed var(--soft-b)", background: "transparent", color: "var(--ink)", letterSpacing: 0.5 }}>
              {d.nummer} <Copy size={12} /> {copied && <span style={{ color: "var(--aqua)" }}>kopiert</span>}
            </button>
          )}
          {d.storno && stornoDays !== null && stornoDays >= 0 && (
            <span style={{ ...chip, background: stornoDays <= 7 ? "var(--danger-soft)" : "var(--chip)", color: stornoDays <= 7 ? "var(--danger)" : "var(--sub)" }}>Storno bis {fmtDate(d.storno, { day: "numeric", month: "short" })}</span>
          )}
          {d.checkin && <span style={{ ...chip, background: "var(--chip)", color: "var(--sub)" }}>Check-in ab {fmtDate(d.checkin, { day: "numeric", month: "short" })}</span>}
        </div>
      )}
      {d.details && <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "8px 0 0", whiteSpace: "pre-line", lineHeight: 1.45 }}>{d.details}</p>}
      {(d.dateien?.length || d.link || d.telefon || ((d.datum || d.storno || d.checkin) && a.kind !== "sonst")) ? (
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
          {(d.dateien || []).map((f) => (
            <button key={f.path} onClick={() => onOpen(f)} style={{ ...chip, border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", maxWidth: "100%" }}>
              {f.type.startsWith("image/") ? <ImageIcon size={14} /> : <FileText size={14} />}
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 180 }}>{f.name}</span>
            </button>
          ))}
          {d.link && <a href={d.link} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13.5, fontWeight: 700, color: "var(--aqua)", textDecoration: "none" }}><ExternalLink size={14} /> Link</a>}
          {(d.datum || d.storno || d.checkin) && a.kind !== "sonst" && <button onClick={() => downloadIcs(`${infoTitle(d)}.ics`, buildIcs(bookingEvents(d.nummer || infoTitle(d), d, infoTitle(d))))} style={{ display: "inline-flex", alignItems: "center", gap: 5, border: "none", background: "none", padding: 0, fontSize: 13.5, fontWeight: 700, color: "var(--aqua)" }}><CalendarPlus size={14} /> Kalender</button>}
          {d.telefon && <a href={`tel:${d.telefon.replace(/\s/g, "")}`} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13.5, fontWeight: 700, color: "var(--aqua)", textDecoration: "none" }}><Phone size={14} /> {d.telefon}</a>}
        </div>
      ) : null}
    </div>
  );
}

function InfoSheet({ projectId, initial, onSave, onDelete, onClose }: { projectId: string; initial: Info; onSave: (d: Info) => Promise<void>; onDelete?: () => Promise<void>; onClose: () => void }) {
  const [d, setD] = useState<Info>(initial);
  const [uploading, setUploading] = useState(false);
  const [upErr, setUpErr] = useState("");
  const fresh = useRef<string[]>([]); // in diesem Formular hochgeladen
  const saved = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const a = artOf(d.typ);
  const set = (k: keyof Info, v: string) => setD((p) => ({ ...p, [k]: v }));
  const valid = !!(d.titel.trim() || (d.von?.trim() && d.nach?.trim()));

  // Abgebrochen? Dann gerade hochgeladene Dateien wieder entfernen
  useEffect(() => () => { if (!saved.current) fresh.current.forEach((p) => deleteDocument(p).catch(() => {})); }, []);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true); setUpErr("");
    for (const file of Array.from(files)) {
      try {
        const doc = await uploadDocument(projectId, file);
        fresh.current.push(doc.path);
        setD((p) => ({ ...p, dateien: [...(p.dateien || []), doc] }));
      } catch (e: any) { setUpErr(e.message || "Hochladen hat nicht geklappt."); break; }
    }
    setUploading(false);
    if (fileInput.current) fileInput.current.value = "";
  };
  const removeFile = (f: DocFile) => {
    setD((p) => ({ ...p, dateien: (p.dateien || []).filter((x) => x.path !== f.path) }));
    // Nur sofort löschen, wenn gerade erst hochgeladen – sonst beim Speichern
    if (fresh.current.includes(f.path)) { deleteDocument(f.path).catch(() => {}); fresh.current = fresh.current.filter((p) => p !== f.path); }
  };

  const half = { flex: 1, minWidth: 0 } as const;
  const row = { display: "flex", gap: 10, marginBottom: 14 } as const;
  const labels = a.kind === "mietwagen"
    ? { von: "Abholort", nach: "Rückgabeort", start: "Abholung", end: "Rückgabe" }
    : a.kind === "transport"
      ? { von: "Von", nach: "Nach", start: "Abfahrt", end: "Ankunft" }
      : { von: "Ort", nach: "", start: "Datum", end: "" };
  const isBooking = a.kind !== "sonst";

  return (
    <Sheet title={onDelete ? "Eintrag bearbeiten" : "Neuer Eintrag"} onClose={onClose}>
      <form onSubmit={async (e) => {
        e.preventDefault();
        if (!valid) return;
        // beim Bearbeiten entfernte (ältere) Dateien jetzt löschen
        const keep = new Set((d.dateien || []).map((f) => f.path));
        (initial.dateien || []).filter((f) => !keep.has(f.path)).forEach((f) => deleteDocument(f.path).catch(() => {}));
        const clean = Object.fromEntries(Object.entries({ ...d, titel: d.titel.trim() }).filter(([, v]) => v !== "" && v !== undefined)) as Info;
        saved.current = true;
        await onSave(clean);
        onClose();
      }}>
        <span style={labelStyle}>Art</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 14 }}>
          {ARTEN.map((x) => (
            <button key={x.id} type="button" onClick={() => set("typ", x.id)} aria-pressed={d.typ === x.id}
              style={{ height: 34, padding: "0 12px", borderRadius: 99, fontSize: 13.5, fontWeight: 700, border: d.typ === x.id ? "1px solid transparent" : "1px solid var(--line)", background: d.typ === x.id ? "var(--primary)" : "var(--field)", color: d.typ === x.id ? "var(--primary-t)" : "var(--ink)" }}>
              <span aria-hidden>{x.emoji}</span> {x.label}
            </button>
          ))}
        </div>

        {(a.kind === "transport" || a.kind === "mietwagen") && (
          <div style={row}>
            <div style={half}><label htmlFor="ri-von" style={labelStyle}>{labels.von}</label><input id="ri-von" value={d.von || ""} onChange={(e) => set("von", e.target.value)} placeholder={a.id === "flug" ? "z. B. BER" : ""} style={inputStyle} /></div>
            <div style={half}><label htmlFor="ri-nach" style={labelStyle}>{labels.nach}</label><input id="ri-nach" value={d.nach || ""} onChange={(e) => set("nach", e.target.value)} placeholder={a.id === "flug" ? "z. B. PMI" : ""} style={inputStyle} /></div>
          </div>
        )}

        <label htmlFor="ri-t" style={labelStyle}>Titel{a.kind === "transport" || a.kind === "mietwagen" ? " (optional)" : ""}</label>
        <input id="ri-t" value={d.titel} onChange={(e) => set("titel", e.target.value)} placeholder={a.ph} style={{ ...inputStyle, marginBottom: 14 }} />

        {isBooking && (
          <>
            <div style={row}>
              <div style={half}><label htmlFor="ri-d" style={labelStyle}>{labels.start}</label><input id="ri-d" type="date" value={d.datum || ""} onChange={(e) => set("datum", e.target.value)} style={inputStyle} /></div>
              <div style={{ width: 112 }}><label htmlFor="ri-z" style={labelStyle}>Uhrzeit</label><input id="ri-z" type="time" value={d.zeit || ""} onChange={(e) => set("zeit", e.target.value)} style={inputStyle} /></div>
            </div>
            {labels.end ? (
              <div style={row}>
                <div style={half}><label htmlFor="ri-bd" style={labelStyle}>{labels.end}</label><input id="ri-bd" type="date" value={d.bisDatum || ""} onChange={(e) => set("bisDatum", e.target.value)} style={inputStyle} /></div>
                <div style={{ width: 112 }}><label htmlFor="ri-bz" style={labelStyle}>Uhrzeit</label><input id="ri-bz" type="time" value={d.bisZeit || ""} onChange={(e) => set("bisZeit", e.target.value)} style={inputStyle} /></div>
              </div>
            ) : (
              <><label htmlFor="ri-ort" style={labelStyle}>Ort</label><input id="ri-ort" value={d.von || ""} onChange={(e) => set("von", e.target.value)} style={{ ...inputStyle, marginBottom: 14 }} /></>
            )}
            <div style={row}>
              <div style={half}><label htmlFor="ri-a" style={labelStyle}>{a.id === "flug" ? "Airline" : "Anbieter"}</label><input id="ri-a" value={d.anbieter || ""} onChange={(e) => set("anbieter", e.target.value)} style={inputStyle} /></div>
              {a.kind === "transport" && <div style={half}><label htmlFor="ri-v" style={labelStyle}>{a.id === "flug" ? "Flugnummer" : "Verbindung"}</label><input id="ri-v" value={d.verbindung || ""} onChange={(e) => set("verbindung", e.target.value)} placeholder={a.id === "flug" ? "z. B. EW 582" : ""} style={inputStyle} /></div>}
            </div>
            <div style={row}>
              <div style={half}><label htmlFor="ri-n" style={labelStyle}>Buchungsnummer</label><input id="ri-n" value={d.nummer || ""} onChange={(e) => set("nummer", e.target.value)} placeholder="z. B. AB12CD" style={inputStyle} /></div>
              {a.kind === "transport" && <div style={{ width: 112 }}><label htmlFor="ri-s" style={labelStyle}>Sitzplatz</label><input id="ri-s" value={d.sitz || ""} onChange={(e) => set("sitz", e.target.value)} style={inputStyle} /></div>}
            </div>
            <div style={row}>
              <div style={half}><label htmlFor="ri-st" style={labelStyle}>Kostenlos stornierbar bis</label><input id="ri-st" type="date" value={d.storno || ""} onChange={(e) => set("storno", e.target.value)} style={inputStyle} /></div>
              {a.id === "flug" && <div style={half}><label htmlFor="ri-ci" style={labelStyle}>Online-Check-in ab</label><input id="ri-ci" type="date" value={d.checkin || ""} onChange={(e) => set("checkin", e.target.value)} style={inputStyle} /></div>}
            </div>
          </>
        )}

        <label htmlFor="ri-x" style={labelStyle}>{a.id === "adresse" ? "Adresse" : "Details"}</label>
        <textarea id="ri-x" rows={3} value={d.details || ""} onChange={(e) => set("details", e.target.value)} style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit", marginBottom: 14 }} />
        <div style={row}>
          <div style={{ flex: 3, minWidth: 0 }}><label htmlFor="ri-l" style={labelStyle}>Link</label><input id="ri-l" type="url" value={d.link || ""} onChange={(e) => set("link", e.target.value)} placeholder="https://…" style={inputStyle} /></div>
          <div style={{ flex: 2, minWidth: 0 }}><label htmlFor="ri-p" style={labelStyle}>Telefon</label><input id="ri-p" type="tel" value={d.telefon || ""} onChange={(e) => set("telefon", e.target.value)} style={inputStyle} /></div>
        </div>

        <span style={labelStyle}>Dateien (PDF, Foto) – auch offline verfügbar</span>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 18 }}>
          {(d.dateien || []).map((f) => (
            <div key={f.path} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 12, background: "var(--bg2)", fontSize: 13.5 }}>
              {f.type.startsWith("image/") ? <ImageIcon size={15} /> : <FileText size={15} />}
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
              <span style={{ color: "var(--muted)", fontSize: 12 }}>{fmtSize(f.size)}</span>
              <button type="button" onClick={() => removeFile(f)} aria-label={`${f.name} entfernen`} style={{ border: "none", background: "none", color: "var(--muted)", display: "flex", padding: 2 }}><X size={15} /></button>
            </div>
          ))}
          <input ref={fileInput} type="file" accept="application/pdf,image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
          <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading}
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: 44, borderRadius: 12, border: "1px dashed var(--soft-b)", background: "transparent", color: "var(--ink)", fontSize: 14, fontWeight: 700 }}>
            {uploading ? <><Loader2 size={16} className="animate-spin" /> Wird hochgeladen…</> : <><Paperclip size={16} /> Datei anhängen</>}
          </button>
          {upErr && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, margin: 0 }}>{upErr}</p>}
        </div>

        <button type="submit" disabled={!valid || uploading} style={{ ...btnPrimary, width: "100%", opacity: valid && !uploading ? 1 : 0.5 }}>Speichern</button>
        {onDelete && (
          <button type="button" onClick={async () => { if (window.confirm("Eintrag mit allen Dateien löschen?")) { await onDelete(); onClose(); } }} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", marginTop: 10, padding: 12, border: "none", background: "none", color: "var(--danger)", fontSize: 14.5, fontWeight: 700 }}>
            <Trash2 size={17} /> Löschen
          </button>
        )}
      </form>
    </Sheet>
  );
}
