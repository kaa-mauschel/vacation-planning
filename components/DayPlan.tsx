"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useItems } from "@/lib/useItems";
import { SECTIONS, type Item } from "@/lib/types";
import { cardStyle, inputStyle, labelStyle, btnPrimary, btnSecondary, FONT_DISPLAY } from "@/lib/style";
import { todayISO, toLocalISODate } from "@/lib/dateUtils";
import { getDayWeather, weatherInfo, type DayWeather } from "@/lib/weather";
import { cacheGet, cacheSet } from "@/lib/offline";
import { distanceKm } from "@/lib/geo";
import Spot, { type SpotName } from "./Illustrations";
import Sheet from "./Sheet";
import AutoPlanSheet from "./AutoPlanSheet";
import PerfectDaySheet from "./PerfectDaySheet";
import { Plus, Clock, MapPin, Pencil, Trash2, Sparkles, GripVertical, Check, Umbrella, Link2, Wand2 } from "lucide-react";

// Tagesplanung: ein Abschnitt pro Reisetag. Einträge können mit Highlights
// (Sehenswert, Ausflüge, Essen) verknüpft sein – Name, Ort und „erledigt“ kommen
// dann live vom Original. Reihenfolge per Ziehen (auch auf andere Tage),
// Wetter je Tag und Schlechtwetter-Ideen.

export type Entry = { date: string; time?: string; title?: string; ort?: string; note?: string; ref?: { section: string; id: string }; done?: boolean; order?: number };

function daysOf(start: string | null, end: string | null): string[] {
  if (!start) return [];
  const out: string[] = [];
  const d = new Date(start + "T00:00:00");
  const last = new Date((end || start) + "T00:00:00");
  while (d <= last && out.length < 60) { out.push(toLocalISODate(d)); d.setDate(d.getDate() + 1); }
  return out;
}
const fmtDay = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "long" });
export const sortEntries = (list: Item[]) => [...list].sort((a, b) => (a.data.order ?? 1e6) - (b.data.order ?? 1e6) || (a.data.time || "99").localeCompare(b.data.time || "99") || a.created_at.localeCompare(b.created_at));
const RAINY = (code: number) => (code >= 51 && code <= 67) || (code >= 80 && code <= 99);
export const INDOOR = /museum|museo|musée|therme|spa\b|wellness|aquarium|kirche|kathedrale|basilika|dom\b|markt|markthalle|halle|galerie|ausstellung|schloss|palast|palace|burg|indoor|kino|theater|oper|restaurant|café|cafe|bäckerei|eisdiele|bad\b|hallenbad|shopping|einkauf|kloster|höhle|grotte/i;

const SPOT_OF: Record<string, SpotName> = { [SECTIONS.MUSTDO]: "mustdo", [SECTIONS.AKTIVITAET]: "ideen", [SECTIONS.ESSEN]: "essen" };

// Wetter je Ort & Tag (3 Stunden auf dem Gerät gemerkt)
function useDayWeather(points: { date: string; lat?: string; lon?: string }[]) {
  const [wx, setWx] = useState<Record<string, DayWeather>>({});
  const key = points.map((p) => `${p.date}@${p.lat},${p.lon}`).join("|");
  useEffect(() => {
    let alive = true;
    (async () => {
      for (const p of points) {
        if (!p.lat || !p.lon) continue;
        const k = `wx:${Number(p.lat).toFixed(2)},${Number(p.lon).toFixed(2)}:${p.date}`;
        const hit = cacheGet<{ t: number; w: DayWeather }>(k);
        let w = hit && Date.now() - hit.t < 3 * 3600e3 ? hit.w : null;
        if (!w) {
          try { w = await getDayWeather(Number(p.lat), Number(p.lon), p.date); } catch { w = null; }
          if (w && !w.error) cacheSet(k, { t: Date.now(), w }); else if (hit) w = hit.w;
        }
        if (!alive) return;
        if (w && !w.error) setWx((prev) => ({ ...prev, [p.date]: w! }));
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return wx;
}

export default function DayPlan({ projectId, startDate, endDate }: { projectId: string; startDate: string | null; endDate: string | null }) {
  const { items, loading, addItem, updateItem, deleteItem } = useItems(projectId, SECTIONS.TAGESPLAN);
  const { items: stays } = useItems(projectId, SECTIONS.UNTERKUNFT);
  const mustdo = useItems(projectId, SECTIONS.MUSTDO);
  const akt = useItems(projectId, SECTIONS.AKTIVITAET);
  const essen = useItems(projectId, SECTIONS.ESSEN);
  const lists: Record<string, ReturnType<typeof useItems>> = { [SECTIONS.MUSTDO]: mustdo, [SECTIONS.AKTIVITAET]: akt, [SECTIONS.ESSEN]: essen };
  const [edit, setEdit] = useState<{ item?: Item; date: string } | null>(null);
  const [pick, setPick] = useState<{ date: string; indoor?: boolean } | null>(null);
  const [auto, setAuto] = useState(false);
  const [perfect, setPerfect] = useState<string | null>(null);
  const today = todayISO();

  const days = useMemo(() => {
    const base = daysOf(startDate, endDate);
    const extra = items.map((it) => it.data.date).filter((d: string) => d && !base.includes(d));
    return Array.from(new Set([...base, ...extra])).sort();
  }, [startDate, endDate, items]);

  const stayFor = (d: string) => stays.find((s) => s.data.von && s.data.bis && d >= s.data.von && d < s.data.bis) || stays.find((s) => s.data.von === d || s.data.bis === d);
  const wx = useDayWeather(days.map((d) => { const s = stayFor(d); return { date: d, lat: s?.data.lat, lon: s?.data.lon }; }));

  const highlightPool = [
    ...mustdo.items.map((it) => ({ it, section: SECTIONS.MUSTDO })),
    ...akt.items.map((it) => ({ it, section: SECTIONS.AKTIVITAET })),
    ...essen.items.map((it) => ({ it, section: SECTIONS.ESSEN })),
  ];
  const refOf = (e: Entry) => (e.ref ? lists[e.ref.section]?.items.find((x) => x.id === e.ref!.id) : undefined);
  const plannedIds = new Set(items.map((it) => it.data.ref?.id).filter(Boolean));

  // ---------- Ziehen & Ablegen (Zeiger-basiert: Maus & Touch, auch auf andere Tage) ----------
  const [drag, setDrag] = useState<{ id: string; dy: number; day: string; index: number } | null>(null);
  const dragStart = useRef<{ id: string; y: number } | null>(null);
  const computeTarget = (x: number, y: number) => {
    const el = document.elementsFromPoint(x, y).find((n) => (n as HTMLElement).dataset?.day) as HTMLElement | undefined;
    if (!el) return null;
    const day = el.dataset.day!;
    const rows = Array.from(el.querySelectorAll<HTMLElement>("[data-entry]")).filter((r) => r.dataset.entry !== dragStart.current?.id);
    const index = rows.filter((r) => { const b = r.getBoundingClientRect(); return b.top + b.height / 2 < y; }).length;
    return { day, index };
  };
  const onHandleDown = (e: React.PointerEvent, it: Item) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStart.current = { id: it.id, y: e.clientY };
    setDrag({ id: it.id, dy: 0, day: it.data.date, index: -1 });
  };
  const onHandleMove = (e: React.PointerEvent) => {
    if (!dragStart.current) return;
    const t = computeTarget(e.clientX, e.clientY);
    setDrag((d) => d && { ...d, dy: e.clientY - dragStart.current!.y, ...(t || {}) });
  };
  const onHandleUp = async () => {
    const d = drag;
    dragStart.current = null;
    setDrag(null);
    if (!d || d.index < 0) return;
    const moved = items.find((x) => x.id === d.id);
    if (!moved) return;
    const target = sortEntries(items.filter((x) => x.data.date === d.day && x.id !== d.id));
    target.splice(d.index, 0, moved);
    await Promise.all(target.map((it, i) => {
      const changed = it.data.order !== i || (it.id === moved.id && it.data.date !== d.day);
      return changed ? updateItem(it.id, { ...it.data, order: i, date: it.id === moved.id ? d.day : it.data.date }) : null;
    }));
  };

  const nextOrder = (date: string, time?: string) => {
    const list = sortEntries(items.filter((x) => x.data.date === date));
    if (!list.length) return 0;
    if (time) {
      const after = list.find((x) => x.data.time && x.data.time > time);
      if (after) return (after.data.order ?? list.indexOf(after)) - 0.5;
    }
    return Math.max(...list.map((x, i) => x.data.order ?? i)) + 1;
  };
  const planHighlight = (date: string, it: Item, section: string) =>
    addItem({ date, title: it.data.name, ort: it.data.context || it.data.group || "", ref: { section, id: it.id }, order: nextOrder(date) }, items.length);

  if (loading) return <div className="skeleton" style={{ height: 200 }} />;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 12 }}>
        <Spot name="tagesplan" size={44} />
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18 }}>Tagesplanung</span>
          <span style={{ display: "block", fontSize: 13.5, color: "var(--muted)", marginTop: 2 }}>
            {days.length ? `${days.length} Tage · ${items.filter((i) => i.data.title || i.data.ref).length} Programmpunkte · zum Verschieben am Griff ziehen` : "Lege im Reise-Menü (⋯) einen Zeitraum fest – dann erscheinen hier alle Tage."}
          </span>
        </span>
      </div>
      {days.length > 0 && highlightPool.length > 0 && (
        <button onClick={() => setAuto(true)} style={{ ...btnSecondary, width: "100%" }}><Wand2 size={17} /> Tage automatisch planen</button>
      )}

      {days.map((d, i) => {
        const entries = sortEntries(items.filter((it) => it.data.date === d));
        const isToday = d === today;
        const stay = stayFor(d);
        const w = wx[d];
        const rainy = w && RAINY(w.code);
        const pts = entries.map((it) => refOf(it.data as Entry)).filter((r) => r?.data.lat).map((r) => [parseFloat(r!.data.lat), parseFloat(r!.data.lon)] as [number, number]);
        const startPt = stay?.data.lat ? [[parseFloat(stay.data.lat), parseFloat(stay.data.lon)] as [number, number]] : [];
        const all = [...startPt, ...pts];
        const km = all.slice(1).reduce((s, p, k) => s + distanceKm(all[k], p), 0) * 1.3;
        const isTarget = drag && drag.day === d && drag.index >= 0;
        return (
          <section key={d} data-day={d} style={{ ...cardStyle, padding: 16, border: isToday ? "2px solid var(--aqua)" : isTarget ? "2px dashed var(--aqua)" : cardStyle.border }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ width: 46, height: 46, borderRadius: 14, background: isToday ? "var(--aqua)" : "var(--bg2)", color: isToday ? "var(--primary-t)" : "var(--ink)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <span style={{ fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", opacity: 0.75 }}>Tag</span>
                <span style={{ fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 800, lineHeight: 1 }}>{startDate && d >= startDate ? i + 1 : "–"}</span>
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 800, fontSize: 15.5, textTransform: "capitalize" }}>{fmtDay(d)}{isToday ? " · heute" : ""}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13, color: "var(--muted)", marginTop: 2 }}>
                  {stay && <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><MapPin size={13} /> {stay.data.station}</span>}
                  {w && <span title={weatherInfo(w.code).label}>{weatherInfo(w.code).icon} {Math.round(w.tempMax)}°/{Math.round(w.tempMin)}°{w.isForecast ? "" : " ⌀"}</span>}
                  {km > 1 && <span>· ca. {Math.round(km)} km</span>}
                </span>
              </span>
              <button onClick={() => setEdit({ date: d })} aria-label={`Eintrag für ${fmtDay(d)} hinzufügen`} style={{ width: 38, height: 38, borderRadius: "50%", border: "none", background: "var(--primary)", color: "var(--primary-t)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Plus size={19} strokeWidth={2.6} /></button>
            </div>

            {rainy && w.isForecast && (
              <button onClick={() => setPick({ date: d, indoor: true })} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", marginTop: 10, padding: "8px 10px", borderRadius: 12, border: "none", background: "color-mix(in srgb, #3E8FE0 14%, transparent)", color: "var(--ink)", fontSize: 13.5, textAlign: "left" }}>
                <Umbrella size={16} color="#3E8FE0" /> <span><b>{weatherInfo(w.code).label} erwartet</b> – Ideen für drinnen ansehen</span>
              </button>
            )}

            {w && w.isForecast && w.tempMax >= 30 && (
              <button onClick={() => setPerfect(d)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", marginTop: 10, padding: "8px 10px", borderRadius: 12, border: "none", background: "color-mix(in srgb, #F0A03C 16%, transparent)", color: "var(--ink)", fontSize: 13.5, textAlign: "left" }}>
                <span>🔥</span> <span><b>{Math.round(w.tempMax)} °C erwartet</b> – Tag hitzefreundlich planen (draußen morgens & abends)</span>
              </button>
            )}

            <div style={{ marginTop: entries.length || isTarget ? 12 : 0, display: "flex", flexDirection: "column", gap: 2, borderLeft: entries.length ? "2px dashed var(--soft-b)" : "none", marginLeft: 22, paddingLeft: 18, minHeight: isTarget && !entries.length ? 40 : undefined }}>
              {entries.map((it, idx) => {
                const e = it.data as Entry;
                const ref = refOf(e);
                const title = ref?.data.name || e.title;
                const done = ref ? !!ref.data.done : !!e.done;
                const toggleDone = () => (ref ? lists[e.ref!.section].updateItem(ref.id, { ...ref.data, done: !done }) : updateItem(it.id, { ...e, done: !done }));
                const dragging = drag?.id === it.id;
                const showLine = isTarget && drag!.index === idx && !dragging;
                return (
                  <div key={it.id} data-entry={it.id}>
                    {showLine && <div style={{ height: 3, borderRadius: 2, background: "var(--aqua)", margin: "2px 0" }} />}
                    <div style={{ position: "relative", display: "flex", alignItems: "flex-start", gap: 8, padding: "8px 0", transform: dragging ? `translateY(${drag!.dy}px)` : undefined, zIndex: dragging ? 5 : undefined, background: dragging ? "var(--card)" : undefined, boxShadow: dragging ? "var(--shadow-lg)" : undefined, borderRadius: 12, opacity: done && !dragging ? 0.6 : 1 }}>
                      <button onClick={toggleDone} aria-label={done ? "Als offen markieren" : "Als erledigt markieren"} aria-pressed={done}
                        style={{ position: "absolute", left: -29, top: 9, width: 20, height: 20, borderRadius: "50%", border: `2px solid ${done ? "var(--aqua)" : "var(--faint)"}`, background: done ? "var(--aqua)" : "var(--card)", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
                        {done && <Check size={12} color="var(--primary-t)" strokeWidth={3} />}
                      </button>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        {title ? (
                          <>
                            <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              {e.time && <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12.5, fontWeight: 800, color: "var(--aqua)" }}><Clock size={13} /> {e.time}</span>}
                              <span style={{ fontWeight: 700, fontSize: 15, textDecoration: done ? "line-through" : "none" }}>{title}</span>
                              {ref && <Spot name={SPOT_OF[e.ref!.section] || "ideen"} size={20} plain />}
                            </span>
                            {(ref?.data.group || e.ort) && <span style={{ display: "block", fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{e.ort || ref?.data.group}</span>}
                            {e.note && <span style={{ display: "block", fontSize: 13.5, color: "var(--sub)", marginTop: 3, whiteSpace: "pre-line" }}>{e.note}</span>}
                            {e.ref && !ref && <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--muted)", marginTop: 2 }}><Link2 size={12} /> Original wurde gelöscht</span>}
                          </>
                        ) : (
                          <span style={{ display: "block", fontSize: 14, color: "var(--sub)", whiteSpace: "pre-line" }}>{e.note || "Notiz"}</span>
                        )}
                      </span>
                      <button onClick={() => setEdit({ item: it, date: d })} aria-label="Bearbeiten" style={{ width: 30, height: 32, border: "none", background: "none", color: "var(--muted)", display: "flex", alignItems: "center", justifyContent: "center" }}><Pencil size={15} /></button>
                      <span onPointerDown={(ev) => onHandleDown(ev, it)} onPointerMove={onHandleMove} onPointerUp={onHandleUp} onPointerCancel={onHandleUp} aria-label="Ziehen zum Verschieben" role="button"
                        style={{ width: 30, height: 32, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted)", touchAction: "none", cursor: "grab" }}>
                        <GripVertical size={17} />
                      </span>
                    </div>
                  </div>
                );
              })}
              {isTarget && drag!.index >= entries.filter((x) => x.id !== drag!.id).length && <div style={{ height: 3, borderRadius: 2, background: "var(--aqua)", margin: "2px 0" }} />}
            </div>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 10 }}>
              {highlightPool.length > 0 && (
                <button onClick={() => setPick({ date: d })} style={{ display: "flex", alignItems: "center", gap: 6, border: "none", background: "none", padding: 0, color: "var(--aqua)", fontSize: 13.5, fontWeight: 700 }}>
                  <Sparkles size={15} /> Highlight einplanen
                </button>
              )}
              <button onClick={() => setPerfect(d)} style={{ display: "flex", alignItems: "center", gap: 6, border: "none", background: "none", padding: 0, color: "#9B84FF", fontSize: 13.5, fontWeight: 800 }}>
                <Wand2 size={15} /> Perfekten Tag planen
              </button>
            </div>
          </section>
        );
      })}

      {!startDate && (
        <button onClick={() => setEdit({ date: today })} style={{ ...btnSecondary, width: "100%" }}><Plus size={18} /> Eintrag mit Datum anlegen</button>
      )}

      {edit && (
        <EntrySheet
          initial={edit.item ? (edit.item.data as Entry) : { date: edit.date }}
          linkedName={edit.item ? refOf(edit.item.data as Entry)?.data.name : undefined}
          days={days.length ? days : [edit.date]}
          onSave={async (e) => {
            if (edit.item) await updateItem(edit.item.id, { ...e, order: e.date !== edit.item.data.date || e.time !== edit.item.data.time ? nextOrder(e.date, e.time) : edit.item.data.order });
            else await addItem({ ...e, order: nextOrder(e.date, e.time) }, items.length);
          }}
          onDelete={edit.item ? async () => { await deleteItem(edit.item!.id); } : undefined}
          onClose={() => setEdit(null)}
        />
      )}

      {pick && (() => {
        const pool = pick.indoor ? highlightPool.filter(({ it }) => INDOOR.test(`${it.data.name} ${it.data.type} ${it.data.note}`)) : highlightPool;
        return (
          <Sheet title={pick.indoor ? "Ideen für drinnen" : "Highlight einplanen"} onClose={() => setPick(null)}>
            <p style={{ fontSize: 14, color: "var(--muted)", margin: "-6px 0 12px" }}>
              Für {fmtDay(pick.date)} – {pick.indoor ? "Museen, Thermen, Märkte & Co. aus euren Highlights:" : "aus euren Highlights:"}
            </p>
            {pool.length === 0 && <p style={{ fontSize: 14, color: "var(--sub)" }}>Unter euren Highlights ist nichts für drinnen dabei. Tipp: In „Highlights“ die KI-Vorschläge nutzen – z. B. für Museen oder Thermen.</p>}
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {pool.map(({ it, section }) => (
                <button key={it.id} onClick={async () => { await planHighlight(pick.date, it, section); setPick(null); }}
                  style={{ display: "flex", alignItems: "center", gap: 12, padding: 10, borderRadius: 14, border: "1px solid var(--line)", background: "var(--card)", textAlign: "left", color: "var(--ink)" }}>
                  <Spot name={SPOT_OF[section]} size={36} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>{it.data.name}</span>
                    {(it.data.type || it.data.group) && <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>{it.data.type || it.data.group}</span>}
                  </span>
                  {plannedIds.has(it.id) && <span style={{ fontSize: 11.5, fontWeight: 800, color: "var(--aqua)" }}>schon geplant</span>}
                </button>
              ))}
            </div>
          </Sheet>
        );
      })()}

      {perfect && (
        <PerfectDaySheet projectId={projectId} date={perfect} stay={stayFor(perfect)} wx={wx[perfect]} pool={highlightPool} planned={items} onClose={() => setPerfect(null)} />
      )}
      {auto && (
        <AutoPlanSheet days={days} stays={stays} pool={highlightPool} planned={items} wx={wx}
          onApply={async (plan) => { for (const p of plan) await addItem({ date: p.date, title: p.it.data.name, ort: p.it.data.context || p.it.data.group || "", ref: { section: p.section, id: p.it.id }, order: p.order, ...(p.time ? { time: p.time } : {}) }, items.length); }}
          onClose={() => setAuto(false)} />
      )}
    </div>
  );
}

function EntrySheet({ initial, linkedName, days, onSave, onDelete, onClose }: { initial: Entry; linkedName?: string; days: string[]; onSave: (e: Entry) => Promise<void>; onDelete?: () => Promise<void>; onClose: () => void }) {
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time || "");
  const [title, setTitle] = useState(initial.title || "");
  const [ort, setOrt] = useState(initial.ort || "");
  const [note, setNote] = useState(initial.note || "");
  const [busy, setBusy] = useState(false);
  const allDays = days.includes(date) ? days : [...days, date].sort();
  const valid = !!(title.trim() || note.trim() || initial.ref);
  return (
    <Sheet title={onDelete ? "Eintrag bearbeiten" : "Neuer Programmpunkt"} onClose={onClose}>
      <form onSubmit={async (e) => { e.preventDefault(); if (!valid) return; setBusy(true); await onSave({ ...initial, date, time: time || undefined, title: title.trim() || undefined, ort: ort.trim() || undefined, note: note.trim() || undefined }); onClose(); }}>
        {linkedName && <p style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, color: "var(--sub)", margin: "-6px 0 12px" }}><Link2 size={14} /> Verknüpft mit „{linkedName}“</p>}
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
        <input id="dp-title" autoFocus={!linkedName} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={linkedName || "z. B. Fähre nach Porquerolles"} style={{ ...inputStyle, marginBottom: 14 }} />
        <label htmlFor="dp-ort" style={labelStyle}>Ort / Adresse</label>
        <input id="dp-ort" value={ort} onChange={(e) => setOrt(e.target.value)} placeholder="z. B. La Tour Fondue, Hyères" style={{ ...inputStyle, marginBottom: 14 }} />
        <label htmlFor="dp-note" style={labelStyle}>Notiz</label>
        <textarea id="dp-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="z. B. Tickets vorher online kaufen" style={{ ...inputStyle, resize: "vertical", marginBottom: 18, fontFamily: "inherit" }} />
        <button type="submit" disabled={busy || !valid} style={{ ...btnPrimary, width: "100%", opacity: busy || !valid ? 0.5 : 1 }}>Speichern</button>
        {onDelete && (
          <button type="button" onClick={async () => { if (window.confirm("Eintrag löschen?")) { await onDelete(); onClose(); } }} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", marginTop: 10, padding: 12, border: "none", background: "none", color: "var(--danger)", fontSize: 14.5, fontWeight: 700 }}>
            <Trash2 size={17} /> Löschen
          </button>
        )}
      </form>
    </Sheet>
  );
}
