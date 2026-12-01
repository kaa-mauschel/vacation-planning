"use client";

import { useEffect, useRef, useState } from "react";
import type { Project, Item } from "@/lib/types";
import { callAi } from "@/lib/ai";
import { buildTripContext, loadTripItems } from "@/lib/tripContext";
import { supabase } from "@/lib/supabaseClient";
import { newId, SYNCED_EVENT, cacheGet, cacheSet } from "@/lib/offline";
import { todayISO } from "@/lib/dateUtils";
import Sheet from "./Sheet";
import { Sparkles, Send, MapPin, Check, Plus, Trash2, Loader2 } from "lucide-react";

// KI-Reiseassistent: kennt die ganze Reise, beantwortet Fragen und schlägt
// Änderungen vor (Highlights, Tagesplan), die man mit einem Tipp übernimmt.

type Aktion = { typ: "highlight" | "tagesplan"; kategorie: "mustdo" | "aktivitaet" | "essen"; name: string; ort: string; notiz: string; datum: string; uhrzeit: string };
type Msg = { role: "user" | "assistant"; content: string; aktionen?: Aktion[]; applied?: number[] };

const KAT_LABEL: Record<string, string> = { mustdo: "Sehenswert", aktivitaet: "Ausflug/Aktivität", essen: "Essen" };
const fmtDay = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" });

export default function TripAssistant({ project, open, onClose }: { project: Project; open: boolean; onClose: () => void }) {
  const key = `chat:${project.id}`;
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [useLoc, setUseLoc] = useState(false);
  const [loc, setLoc] = useState<{ lat: number; lon: number } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setMsgs(cacheGet<Msg[]>(key) || []); }, [key]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);
  const save = (m: Msg[]) => { setMsgs(m); cacheSet(key, m.slice(-30)); };

  const toggleLoc = () => {
    if (useLoc) { setUseLoc(false); return; }
    navigator.geolocation?.getCurrentPosition(
      (p) => { setLoc({ lat: p.coords.latitude, lon: p.coords.longitude }); setUseLoc(true); },
      () => setError("Standort nicht verfügbar – bitte in den Einstellungen erlauben."),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  };

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    setError(""); setInput("");
    const next: Msg[] = [...msgs, { role: "user", content: t }];
    save(next);
    setBusy(true);
    const items = await loadTripItems(project.id);
    const kontext = await buildTripContext(project, items);
    const { data, error } = await callAi<{ antwort: string; aktionen: Aktion[] }>("/api/assistent", {
      messages: next.map((m) => ({ role: m.role, content: m.content + (m.aktionen?.length ? `\n[Vorgeschlagen: ${m.aktionen.map((a) => a.name).join(", ")}]` : "") })),
      kontext, standort: useLoc ? loc : null, heute: todayISO(),
    });
    setBusy(false);
    if (error || !data) { setError(error || "Keine Antwort."); return; }
    save([...next, { role: "assistant", content: data.antwort, aktionen: data.aktionen || [] }]);
  };

  const apply = async (msgIndex: number, idxs: number[]) => {
    const m = msgs[msgIndex];
    if (!m.aktionen) return;
    const items: Item[] = await loadTripItems(project.id);
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user?.id || null;
    const rows: any[] = [];
    for (const i of idxs) {
      const a = m.aktionen[i];
      let hl = items.find((x) => ["mustdo", "aktivitaet", "essen"].includes(x.section) && String(x.data.name).toLowerCase() === a.name.toLowerCase());
      if (!hl) {
        const id = newId();
        const row = { id, project_id: project.id, section: a.kategorie, position: 0, created_by: uid, data: { name: a.name, type: "", group: a.ort.split(",")[0] || "", context: a.ort, note: a.notiz, rating: "", ki: true } };
        rows.push(row);
        hl = row as unknown as Item;
        items.push(hl);
      }
      if (a.typ === "tagesplan" && /^\d{4}-\d{2}-\d{2}$/.test(a.datum)) {
        rows.push({ id: newId(), project_id: project.id, section: "tagesplan", position: 0, created_by: uid, data: { date: a.datum, ...(a.uhrzeit ? { time: a.uhrzeit } : {}), title: a.name, ort: a.ort, ref: { section: hl.section, id: hl.id } } });
      }
    }
    if (rows.length) {
      const { error } = await supabase.from("items").insert(rows);
      if (error) { setError("Konnte nicht übernommen werden."); return; }
      window.dispatchEvent(new Event(SYNCED_EVENT));
    }
    const copy = [...msgs];
    copy[msgIndex] = { ...m, applied: Array.from(new Set([...(m.applied || []), ...idxs])) };
    save(copy);
  };

  if (!open) return null;
  const starters = [
    "Was können wir morgen machen?",
    "Was machen wir bei Regen?",
    "Empfiehl uns Restaurants für heute Abend",
    "Plane einen entspannten Tag für uns",
    "Optimiere die Reihenfolge im Tagesplan",
    "Woran sollten wir vor der Abreise noch denken?",
  ];

  return (
    <Sheet title="Reiseassistent" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, minHeight: "50vh" }}>
        {msgs.length === 0 && (
          <div style={{ padding: 14, borderRadius: 16, background: "var(--bg2)", fontSize: 14, lineHeight: 1.5 }}>
            <Sparkles size={18} color="var(--aqua)" style={{ verticalAlign: "-3px" }} /> Ich kenne eure Reise – Unterkünfte, Highlights, Tagesplan und Vorlieben. Frag mich etwas oder lass mich planen. Vorschläge kannst du mit einem Tipp übernehmen.
          </div>
        )}
        {msgs.map((m, mi) => (
          <div key={mi} style={{ alignSelf: m.role === "user" ? "flex-end" : "stretch", maxWidth: m.role === "user" ? "85%" : "100%" }}>
            <div style={{ padding: "10px 13px", borderRadius: 16, background: m.role === "user" ? "var(--primary)" : "var(--bg2)", color: m.role === "user" ? "var(--primary-t)" : "var(--ink)", fontSize: 14.5, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{m.content}</div>
            {!!m.aktionen?.length && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 6 }}>
                {m.aktionen.map((a, ai) => {
                  const done = m.applied?.includes(ai);
                  return (
                    <div key={ai} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 14, border: "1px solid var(--line)", background: "var(--card2)" }}>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "block", fontWeight: 700, fontSize: 14 }}>{a.name}</span>
                        <span style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>{a.typ === "tagesplan" && a.datum ? `📅 ${fmtDay(a.datum)}${a.uhrzeit ? ` · ${a.uhrzeit}` : ""} · ` : ""}{KAT_LABEL[a.kategorie]}{a.notiz ? ` · ${a.notiz}` : ""}</span>
                      </span>
                      <button onClick={() => apply(mi, [ai])} disabled={done} aria-label={done ? "Übernommen" : "Übernehmen"} style={{ width: 34, height: 34, borderRadius: "50%", border: "none", background: done ? "var(--soft)" : "var(--primary)", color: done ? "var(--aqua)" : "var(--primary-t)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        {done ? <Check size={16} /> : <Plus size={17} />}
                      </button>
                    </div>
                  );
                })}
                {m.aktionen.length > 1 && (m.applied?.length || 0) < m.aktionen.length && (
                  <button onClick={() => apply(mi, m.aktionen!.map((_, i) => i).filter((i) => !m.applied?.includes(i)))} style={{ alignSelf: "flex-start", border: "none", background: "none", color: "var(--aqua)", fontWeight: 800, fontSize: 13.5, padding: "2px 0" }}>Alle übernehmen</button>
                )}
              </div>
            )}
          </div>
        ))}
        {busy && <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--muted)", fontSize: 14 }}><Loader2 size={16} className="animate-spin" /> denkt nach …</div>}
        {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 13.5, margin: 0 }}>{error}</p>}
        <div ref={endRef} />
      </div>

      {msgs.length === 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "10px 0" }}>
          {starters.map((s) => <button key={s} onClick={() => send(s)} style={{ padding: "7px 12px", borderRadius: 99, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 13, fontWeight: 700 }}>{s}</button>)}
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); send(input); }} style={{ position: "sticky", bottom: 0, display: "flex", gap: 8, alignItems: "center", paddingTop: 10, background: "var(--card)" }}>
        <button type="button" onClick={toggleLoc} aria-pressed={useLoc} title="Meinen Standort berücksichtigen" style={{ width: 42, height: 42, borderRadius: "50%", border: "1px solid var(--line)", background: useLoc ? "var(--soft)" : "var(--field)", color: useLoc ? "var(--aqua)" : "var(--muted)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><MapPin size={18} /></button>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Frag etwas zu eurer Reise …" aria-label="Nachricht" style={{ flex: 1, minWidth: 0, height: 44, borderRadius: 22, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", padding: "0 16px", fontSize: 15 }} />
        <button type="submit" disabled={!input.trim() || busy} aria-label="Senden" style={{ width: 44, height: 44, borderRadius: "50%", border: "none", background: "var(--primary)", color: "var(--primary-t)", display: "flex", alignItems: "center", justifyContent: "center", opacity: input.trim() && !busy ? 1 : 0.5, flexShrink: 0 }}><Send size={18} /></button>
      </form>
      {msgs.length > 0 && <button onClick={() => save([])} style={{ display: "flex", alignItems: "center", gap: 6, margin: "10px auto 0", border: "none", background: "none", color: "var(--muted)", fontSize: 12.5 }}><Trash2 size={13} /> Unterhaltung löschen</button>}
    </Sheet>
  );
}
