"use client";

import { useState } from "react";
import { useItems } from "@/lib/useItems";
import type { Item } from "@/lib/types";
import { cardStyle, inputStyle, labelStyle, btnPrimary, FONT_DISPLAY } from "@/lib/style";
import Spot, { type SpotName } from "./Illustrations";
import Sheet from "./Sheet";
import { Plus, ExternalLink, Pencil, Trash2, Phone, Copy } from "lucide-react";

// Reiseinfos: Buchungen, Tickets, Dokumente, wichtige Adressen, Notfallkontakte, Notizen.
// Gespeichert im Bereich "reiseinfo" der Reise – für alle Mitreisenden sichtbar.
const TYPEN: { id: string; label: string; spot: SpotName; ph: string }[] = [
  { id: "buchung", label: "Buchungen", spot: "reiseinfo", ph: "z. B. Fähre Toulon – Porquerolles" },
  { id: "ticket", label: "Tickets", spot: "reiseinfo", ph: "z. B. Eintritt Alhambra 10:30" },
  { id: "dokument", label: "Dokumente", spot: "vorabreise", ph: "z. B. Mietwagenvertrag" },
  { id: "adresse", label: "Wichtige Adressen", spot: "unterkunft", ph: "z. B. Deutsche Botschaft" },
  { id: "notfall", label: "Notfallkontakte", spot: "favorit", ph: "z. B. Notruf / Ärztin vor Ort" },
  { id: "notiz", label: "Notizen", spot: "tipps", ph: "z. B. WLAN-Passwort" },
];

type Info = { typ: string; titel: string; nummer?: string; datum?: string; details?: string; link?: string; telefon?: string };

export default function Reiseinfos({ projectId }: { projectId: string }) {
  const { items, loading, addItem, updateItem, deleteItem } = useItems(projectId, "reiseinfo");
  const [edit, setEdit] = useState<{ item?: Item; typ: string } | null>(null);
  const [copied, setCopied] = useState("");
  if (loading) return <div className="skeleton" style={{ height: 200 }} />;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 12 }}>
        <Spot name="reiseinfo" size={44} />
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18 }}>Reiseinfos</span>
          <span style={{ display: "block", fontSize: 13.5, color: "var(--muted)", marginTop: 2 }}>Buchungsnummern, Tickets, Adressen und Notfallkontakte an einem Ort.</span>
        </span>
        <button onClick={() => setEdit({ typ: "buchung" })} aria-label="Info hinzufügen" style={{ width: 42, height: 42, borderRadius: "50%", border: "none", background: "var(--primary)", color: "var(--primary-t)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Plus size={21} strokeWidth={2.6} /></button>
      </div>

      {TYPEN.map((t) => {
        const list = items.filter((it) => (it.data.typ || "notiz") === t.id);
        return (
          <section key={t.id} style={{ ...cardStyle, padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Spot name={t.spot} size={34} />
              <span style={{ flex: 1, fontWeight: 800, fontSize: 16 }}>{t.label}</span>
              <button onClick={() => setEdit({ typ: t.id })} aria-label={`${t.label} hinzufügen`} style={{ border: "none", background: "none", color: "var(--aqua)", fontSize: 13.5, fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}><Plus size={16} /> Neu</button>
            </div>
            {list.length === 0 ? (
              <p style={{ fontSize: 13.5, color: "var(--muted)", margin: "8px 0 0 44px" }}>Noch nichts eingetragen.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
                {list.map((it) => {
                  const d = it.data as Info;
                  return (
                    <div key={it.id} style={{ padding: 12, borderRadius: 14, background: "var(--bg2)" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>{d.titel}</span>
                          {d.datum && <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>{new Date(d.datum + "T00:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "long" })}</span>}
                        </span>
                        <button onClick={() => setEdit({ item: it, typ: t.id })} aria-label="Bearbeiten" style={{ width: 32, height: 32, border: "none", background: "none", color: "var(--muted)", display: "flex", alignItems: "center", justifyContent: "center" }}><Pencil size={15} /></button>
                      </div>
                      {d.nummer && (
                        <button onClick={() => { navigator.clipboard?.writeText(d.nummer!); setCopied(it.id); setTimeout(() => setCopied(""), 1500); }}
                          style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 8, padding: "5px 10px", borderRadius: 99, border: "1px dashed var(--soft-b)", background: "transparent", color: "var(--ink)", fontSize: 13.5, fontWeight: 700, letterSpacing: 0.5 }}>
                          {d.nummer} <Copy size={13} /> {copied === it.id && <span style={{ color: "var(--aqua)", fontSize: 12 }}>kopiert</span>}
                        </button>
                      )}
                      {d.details && <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "8px 0 0", whiteSpace: "pre-line", lineHeight: 1.45 }}>{d.details}</p>}
                      {(d.link || d.telefon) && (
                        <div style={{ display: "flex", gap: 14, marginTop: 8, flexWrap: "wrap" }}>
                          {d.link && <a href={d.link} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13.5, fontWeight: 700, color: "var(--aqua)", textDecoration: "none" }}><ExternalLink size={14} /> Öffnen</a>}
                          {d.telefon && <a href={`tel:${d.telefon.replace(/\s/g, "")}`} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13.5, fontWeight: 700, color: "var(--aqua)", textDecoration: "none" }}><Phone size={14} /> {d.telefon}</a>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
      <p style={{ fontSize: 12.5, color: "var(--muted)", textAlign: "center", margin: 0 }}>Tipp: Für PDFs (Tickets, Bestätigungen) den Link aus der Mail oder aus deiner Cloud eintragen.</p>

      {edit && (
        <InfoSheet initial={edit.item ? (edit.item.data as Info) : { typ: edit.typ, titel: "" }}
          onSave={async (d) => { if (edit.item) await updateItem(edit.item.id, d); else await addItem(d, items.length); }}
          onDelete={edit.item ? async () => { await deleteItem(edit.item!.id); } : undefined}
          onClose={() => setEdit(null)} />
      )}
    </div>
  );
}

function InfoSheet({ initial, onSave, onDelete, onClose }: { initial: Info; onSave: (d: Info) => Promise<void>; onDelete?: () => Promise<void>; onClose: () => void }) {
  const [d, setD] = useState<Info>(initial);
  const t = TYPEN.find((x) => x.id === d.typ) || TYPEN[0];
  const set = (k: keyof Info, v: string) => setD({ ...d, [k]: v });
  return (
    <Sheet title={onDelete ? "Info bearbeiten" : "Neue Reiseinfo"} onClose={onClose}>
      <form onSubmit={async (e) => { e.preventDefault(); if (!d.titel.trim()) return; await onSave({ ...d, titel: d.titel.trim() }); onClose(); }}>
        <span style={labelStyle}>Art</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 14 }}>
          {TYPEN.map((x) => (
            <button key={x.id} type="button" onClick={() => set("typ", x.id)} aria-pressed={d.typ === x.id}
              style={{ height: 34, padding: "0 12px", borderRadius: 99, fontSize: 13.5, fontWeight: 700, border: d.typ === x.id ? "1px solid transparent" : "1px solid var(--line)", background: d.typ === x.id ? "var(--primary)" : "var(--field)", color: d.typ === x.id ? "var(--primary-t)" : "var(--ink)" }}>{x.label}</button>
          ))}
        </div>
        <label htmlFor="ri-t" style={labelStyle}>Titel</label>
        <input id="ri-t" autoFocus value={d.titel} onChange={(e) => set("titel", e.target.value)} placeholder={t.ph} style={{ ...inputStyle, marginBottom: 14 }} />
        <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <label htmlFor="ri-n" style={labelStyle}>Buchungs-/Ticketnr.</label>
            <input id="ri-n" value={d.nummer || ""} onChange={(e) => set("nummer", e.target.value)} placeholder="z. B. AB12CD" style={inputStyle} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <label htmlFor="ri-d" style={labelStyle}>Datum</label>
            <input id="ri-d" type="date" value={d.datum || ""} onChange={(e) => set("datum", e.target.value)} style={inputStyle} />
          </div>
        </div>
        <label htmlFor="ri-x" style={labelStyle}>Details / Adresse</label>
        <textarea id="ri-x" rows={3} value={d.details || ""} onChange={(e) => set("details", e.target.value)} style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit", marginBottom: 14 }} />
        <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>
          <div style={{ flex: 3, minWidth: 0 }}>
            <label htmlFor="ri-l" style={labelStyle}>Link</label>
            <input id="ri-l" type="url" value={d.link || ""} onChange={(e) => set("link", e.target.value)} placeholder="https://…" style={inputStyle} />
          </div>
          <div style={{ flex: 2, minWidth: 0 }}>
            <label htmlFor="ri-p" style={labelStyle}>Telefon</label>
            <input id="ri-p" type="tel" value={d.telefon || ""} onChange={(e) => set("telefon", e.target.value)} style={inputStyle} />
          </div>
        </div>
        <button type="submit" disabled={!d.titel.trim()} style={{ ...btnPrimary, width: "100%", opacity: d.titel.trim() ? 1 : 0.5 }}>Speichern</button>
        {onDelete && (
          <button type="button" onClick={async () => { if (window.confirm("Info löschen?")) { await onDelete(); onClose(); } }} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", marginTop: 10, padding: 12, border: "none", background: "none", color: "var(--danger)", fontSize: 14.5, fontWeight: 700 }}>
            <Trash2 size={17} /> Löschen
          </button>
        )}
      </form>
    </Sheet>
  );
}
