"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useItems } from "@/lib/useItems";
import { useTripStops } from "@/lib/useTripStops";
import { SECTIONS, type Item } from "@/lib/types";
import { geocodeQueued, placeQuery, roadRoute, distanceKm } from "@/lib/geo";
import { cardStyle, btnPrimary, FONT_DISPLAY } from "@/lib/style";
import { toLocalISODate } from "@/lib/dateUtils";
import Sheet from "./Sheet";
import { Heart, Navigation, CalendarPlus, Loader2, Check, Download } from "lucide-react";
import { tilesFor, countCached, saveTiles } from "@/lib/offlineMap";

// Große Reisekarte: Stationen (mit echter Straßenroute), Sehenswürdigkeiten,
// Aktivitäten und Restaurants in Farben, Favoriten markiert, Filter, Tagesrouten
// aus der Tagesplanung – und Orte mit einem Tipp in den Tagesplan übernehmen.

export const CATS = [
  { id: "mustdo", section: SECTIONS.MUSTDO, label: "Sehenswert", color: "#E8635A", emoji: "📍" },
  { id: "aktivitaet", section: SECTIONS.AKTIVITAET, label: "Ausflüge & Aktivitäten", color: "#3E8FE0", emoji: "🧭" },
  { id: "essen", section: SECTIONS.ESSEN, label: "Essen", color: "#F0A03C", emoji: "🍴" },
] as const;
const STAY_COLOR = "#2BB3A3";

function dot(color: string, opts: { label?: string; fav?: boolean; done?: boolean; size?: number } = {}) {
  const size = opts.size || (opts.label ? 26 : 18);
  const ring = opts.fav ? "box-shadow:0 0 0 3px #FF5A7A,0 2px 6px rgba(0,0,0,.35);" : "box-shadow:0 2px 6px rgba(0,0,0,.35);";
  return L.divIcon({
    className: "",
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};opacity:${opts.done ? 0.45 : 1};border:2px solid #fff;${ring}display:flex;align-items:center;justify-content:center;color:#fff;font:800 ${size > 22 ? 12 : 10}px/1 system-ui">${opts.label ?? (opts.fav ? "♥" : "")}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function FitBounds({ points, dep }: { points: [number, number][]; dep: string }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 12);
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dep]);
  return null;
}

type Poi = { it: Item; cat: (typeof CATS)[number]; lat: number; lon: number };

function daysOf(start: string | null, end: string | null) {
  if (!start) return [] as string[];
  const out: string[] = [];
  const d = new Date(start + "T00:00:00");
  const last = new Date((end || start) + "T00:00:00");
  while (d <= last && out.length < 60) { out.push(toLocalISODate(d)); d.setDate(d.getDate() + 1); }
  return out;
}
const fmtDay = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" });

export default function TripMap({ projectId, startDate, endDate }: { projectId: string; startDate: string | null; endDate: string | null }) {
  const { stops } = useTripStops(projectId);
  const { items: stays } = useItems(projectId, SECTIONS.UNTERKUNFT);
  const mustdo = useItems(projectId, SECTIONS.MUSTDO);
  const akt = useItems(projectId, SECTIONS.AKTIVITAET);
  const essen = useItems(projectId, SECTIONS.ESSEN);
  const plan = useItems(projectId, SECTIONS.TAGESPLAN);
  const lists = { mustdo, aktivitaet: akt, essen } as const;

  const [show, setShow] = useState<Record<string, boolean>>({ stops: true, mustdo: true, aktivitaet: true, essen: true });
  const [onlyFav, setOnlyFav] = useState(false);
  const [day, setDay] = useState<string>("");
  const [planFor, setPlanFor] = useState<Poi | null>(null);
  const [geoProgress, setGeoProgress] = useState<{ done: number; total: number } | null>(null);
  const [stopLine, setStopLine] = useState<[number, number][] | null>(null);
  const [dayLine, setDayLine] = useState<[number, number][] | null>(null);
  const running = useRef(false);
  const [offline, setOffline] = useState<{ cached: number; total: number; saving?: boolean } | null>(null);

  // Alle Orte mit Koordinaten
  const pois: Poi[] = useMemo(() => CATS.flatMap((cat) =>
    lists[cat.id].items
      .filter((it) => it.data.lat && it.data.lon)
      .map((it) => ({ it, cat, lat: parseFloat(it.data.lat), lon: parseFloat(it.data.lon) }))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [mustdo.items, akt.items, essen.items]);

  // Fehlende Koordinaten im Hintergrund ermitteln (1 Anfrage/Sek.) und am Eintrag speichern
  const missing = CATS.flatMap((cat) => lists[cat.id].items.filter((it) => !it.data.lat && !it.data.geoFail && placeQuery(it.data)).map((it) => ({ it, cat })));
  const missingKey = missing.map((m) => m.it.id).join(",");
  useEffect(() => {
    if (running.current || missing.length === 0 || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    running.current = true;
    let alive = true;
    (async () => {
      const todo = missing.slice(0, 40);
      setGeoProgress({ done: 0, total: todo.length });
      for (let i = 0; i < todo.length && alive; i++) {
        const { it, cat } = todo[i];
        const q = placeQuery(it.data);
        const res = await geocodeQueued(q);
        if (!alive) break;
        if (res) await lists[cat.id].updateItem(it.id, { ...it.data, lat: String(res.lat), lon: String(res.lon) });
        else if (navigator.onLine) await lists[cat.id].updateItem(it.id, { ...it.data, geoFail: q });
        setGeoProgress({ done: i + 1, total: todo.length });
      }
      setGeoProgress(null);
      running.current = false;
    })();
    return () => { alive = false; running.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingKey]);

  // Straßenroute zwischen den Stationen
  const stopPts: [number, number][] = stops.filter((s) => s.lat && s.lon).map((s) => [parseFloat(s.lat), parseFloat(s.lon)]);
  const stopKey = stopPts.map((p) => p.join(",")).join(";");
  useEffect(() => { let a = true; setStopLine(null); roadRoute(stopPts).then((l) => a && setStopLine(l)); return () => { a = false; }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopKey]);

  // Tagesroute: Unterkunft des Tages -> Einträge des Tages (in Reihenfolge)
  const days = useMemo(() => {
    const base = daysOf(startDate, endDate);
    const extra = plan.items.map((it) => it.data.date).filter((d: string) => d && !base.includes(d));
    return Array.from(new Set([...base, ...extra])).sort();
  }, [startDate, endDate, plan.items]);
  const stayFor = (d: string) => stays.find((s) => s.data.von && s.data.bis && d >= s.data.von && d < s.data.bis && s.data.lat);
  const allItems = [...mustdo.items, ...akt.items, ...essen.items];
  const dayStops = useMemo(() => {
    if (!day) return [];
    const entries = plan.items.filter((it) => it.data.date === day)
      .sort((a, b) => (a.data.order ?? 999) - (b.data.order ?? 999) || (a.data.time || "99").localeCompare(b.data.time || "99"));
    return entries.map((e) => {
      const ref = e.data.ref ? allItems.find((x) => x.id === e.data.ref.id) : null;
      const lat = ref?.data.lat || e.data.lat, lon = ref?.data.lon || e.data.lon;
      return lat && lon ? { e, title: ref?.data.name || e.data.title || e.data.ort, lat: parseFloat(lat), lon: parseFloat(lon), cat: CATS.find((c) => c.section === e.data.ref?.section) } : null;
    }).filter(Boolean) as { e: Item; title: string; lat: number; lon: number; cat?: (typeof CATS)[number] }[];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, plan.items, mustdo.items, akt.items, essen.items]);
  const dayStay = day ? stayFor(day) : undefined;
  const dayPts: [number, number][] = [
    ...(dayStay ? [[parseFloat(dayStay.data.lat), parseFloat(dayStay.data.lon)] as [number, number]] : []),
    ...dayStops.map((s) => [s.lat, s.lon] as [number, number]),
  ];
  const dayKey = dayPts.map((p) => p.join(",")).join(";");
  useEffect(() => { let a = true; setDayLine(null); if (dayPts.length > 1) roadRoute(dayPts).then((l) => a && setDayLine(l)); return () => { a = false; }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKey]);
  const dayKm = dayPts.slice(1).reduce((s, p, i) => s + distanceKm(dayPts[i], p), 0);

  const visiblePois = day ? [] : pois.filter((p) => show[p.cat.id] && (!onlyFav || p.it.data.favorite));
  const fitPts: [number, number][] = day ? dayPts : [...(show.stops ? stopPts : []), ...visiblePois.map((p) => [p.lat, p.lon] as [number, number])];
  const totalPlaces = CATS.reduce((n, c) => n + lists[c.id].items.length, 0);
  const center: [number, number] = fitPts[0] || [48.1, 11.6];
  const chip = (active: boolean, color?: string) => ({ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 6, height: 34, padding: "0 12px", borderRadius: 99, fontSize: 13, fontWeight: 700, border: active ? "1px solid transparent" : "1px solid var(--line)", background: active ? (color ? `color-mix(in srgb, ${color} 22%, var(--card))` : "var(--primary)") : "var(--card)", color: active && !color ? "var(--primary-t)" : "var(--ink)" }) as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {/* Tage */}
      <div className="hscroll" style={{ gap: 8, margin: "0 -16px", padding: "0 16px" }}>
        <button onClick={() => setDay("")} style={chip(!day)}>Alle Orte</button>
        {days.map((d) => {
          const n = plan.items.filter((it) => it.data.date === d).length;
          return <button key={d} onClick={() => setDay(d)} style={{ ...chip(day === d), opacity: n ? 1 : 0.55 }}>{fmtDay(d)}{n ? ` · ${n}` : ""}</button>;
        })}
      </div>

      {/* Filter */}
      {!day && (
        <div className="hscroll" style={{ gap: 8, margin: "0 -16px", padding: "0 16px" }}>
          <button onClick={() => setShow({ ...show, stops: !show.stops })} style={chip(show.stops, STAY_COLOR)}><span style={{ width: 10, height: 10, borderRadius: 5, background: STAY_COLOR }} /> Stationen</button>
          {CATS.map((c) => (
            <button key={c.id} onClick={() => setShow({ ...show, [c.id]: !show[c.id] })} style={chip(show[c.id], c.color)}>
              <span style={{ width: 10, height: 10, borderRadius: 5, background: c.color }} /> {c.label}
            </button>
          ))}
          <button onClick={() => setOnlyFav(!onlyFav)} style={chip(onlyFav, "#FF5A7A")}><Heart size={13} fill={onlyFav ? "#FF5A7A" : "none"} color="#FF5A7A" /> Nur Favoriten</button>
        </div>
      )}

      <div style={{ position: "relative", isolation: "isolate", zIndex: 0, borderRadius: 20, overflow: "hidden", border: "1px solid var(--line)" }}>
        <MapContainer center={center} zoom={6} scrollWheelZoom={false} style={{ height: "58vh", minHeight: 340, width: "100%" }}>
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <FitBounds points={fitPts} dep={`${day}|${fitPts.length}|${onlyFav}|${JSON.stringify(show)}`} />

          {!day && show.stops && (
            <>
              <Polyline positions={stopLine || stopPts} pathOptions={{ color: STAY_COLOR, weight: 4, opacity: 0.8, dashArray: stopLine ? undefined : "6 8" }} />
              {stops.filter((s) => s.lat && s.lon).map((s, i) => (
                <Marker key={s.id} position={[parseFloat(s.lat), parseFloat(s.lon)]} icon={dot(STAY_COLOR, { label: String(s.listNumber ?? i + 1), size: s.isStay ? 28 : 22 })}>
                  <Popup><b>{s.symbol} {s.name}</b>{s.arrival && <div style={{ fontSize: 12 }}>{fmtDay(s.arrival)}{s.departure ? ` – ${fmtDay(s.departure)}` : ""}</div>}</Popup>
                </Marker>
              ))}
            </>
          )}

          {visiblePois.map((p) => (
            <Marker key={p.it.id} position={[p.lat, p.lon]} icon={dot(p.cat.color, { fav: !!p.it.data.favorite, done: !!p.it.data.done })}>
              <Popup>
                <div style={{ minWidth: 180 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: p.cat.color, textTransform: "uppercase" }}>{p.cat.label}</div>
                  <div style={{ fontWeight: 800, fontSize: 14, margin: "2px 0" }}>{p.it.data.name}</div>
                  {p.it.data.note && <div style={{ fontSize: 12, color: "#555", marginBottom: 6 }}>{String(p.it.data.note).slice(0, 120)}</div>}
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button onClick={() => lists[p.cat.id].updateItem(p.it.id, { ...p.it.data, favorite: !p.it.data.favorite })} style={popBtn}><Heart size={13} fill={p.it.data.favorite ? "#FF5A7A" : "none"} color="#FF5A7A" /> {p.it.data.favorite ? "Favorit" : "Merken"}</button>
                    <button onClick={() => setPlanFor(p)} style={popBtn}><CalendarPlus size={13} /> Einplanen</button>
                    <a href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`} target="_blank" rel="noopener noreferrer" style={{ ...popBtn, textDecoration: "none" }}><Navigation size={13} /> Hin</a>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

          {day && (
            <>
              {dayPts.length > 1 && <Polyline positions={dayLine || dayPts} pathOptions={{ color: "#7C5CFA", weight: 4, opacity: 0.85, dashArray: dayLine ? undefined : "6 8" }} />}
              {dayStay && <Marker position={[parseFloat(dayStay.data.lat), parseFloat(dayStay.data.lon)]} icon={dot(STAY_COLOR, { label: "⌂", size: 28 })}><Popup><b>{dayStay.data.name || dayStay.data.station}</b><div style={{ fontSize: 12 }}>Unterkunft</div></Popup></Marker>}
              {dayStops.map((s, i) => (
                <Marker key={s.e.id} position={[s.lat, s.lon]} icon={dot(s.cat?.color || "#7C5CFA", { label: String(i + 1), done: !!s.e.data.done })}>
                  <Popup><b>{s.title}</b>{s.e.data.time && <div style={{ fontSize: 12 }}>{s.e.data.time} Uhr</div>}</Popup>
                </Marker>
              ))}
            </>
          )}
        </MapContainer>
      </div>

      <OfflineMapButton points={[...stays.filter((s) => s.data.lat).map((s) => [parseFloat(s.data.lat), parseFloat(s.data.lon)] as [number, number]), ...stopPts]} state={offline} setState={setOffline} />

      {geoProgress && (
        <p style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--muted)", margin: 0 }}>
          <Loader2 size={14} className="animate-spin" /> Orte werden auf der Karte gesucht … {geoProgress.done}/{geoProgress.total}
        </p>
      )}
      {day ? (
        <div style={{ ...cardStyle, padding: 14 }}>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 16 }}>Tagesroute {fmtDay(day)}</div>
          {dayStops.length === 0 ? (
            <p style={{ fontSize: 13.5, color: "var(--muted)", margin: "6px 0 0" }}>Für diesen Tag sind noch keine Orte mit Kartenposition geplant. Tipp: In „Alle Orte“ einen Punkt antippen → „Einplanen“.</p>
          ) : (
            <>
              <p style={{ fontSize: 13, color: "var(--muted)", margin: "4px 0 8px" }}>{dayStops.length} Stopps · ca. {Math.round(dayKm * 1.3)} km{dayStay ? " ab Unterkunft" : ""}</p>
              <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.7 }}>{dayStops.map((s) => <li key={s.e.id}>{s.e.data.time ? `${s.e.data.time} · ` : ""}{s.title}</li>)}</ol>
            </>
          )}
        </div>
      ) : (
        totalPlaces > 0 && pois.length < totalPlaces && !geoProgress && (
          <p style={{ fontSize: 12.5, color: "var(--muted)", margin: 0 }}>{totalPlaces - pois.length} Orte konnten nicht gefunden werden – ergänze bei ihnen „Adresse/Kontext für Maps“ (z. B. Ort, Land).</p>
        )
      )}
      {!day && totalPlaces === 0 && stopPts.length === 0 && (
        <p style={{ fontSize: 13.5, color: "var(--muted)", margin: 0 }}>Noch keine Orte. Trage Route, Unterkünfte oder Highlights ein – sie erscheinen dann automatisch hier.</p>
      )}

      {planFor && <PlanSheet poi={planFor} days={days} onClose={() => setPlanFor(null)} onPick={async (d) => {
        const order = plan.items.filter((it) => it.data.date === d).reduce((m, it) => Math.max(m, it.data.order ?? 0), 0) + 1;
        await plan.addItem({ date: d, title: planFor.it.data.name, ort: planFor.it.data.group || "", ref: { section: planFor.cat.section, id: planFor.it.id }, order });
      }} />}
    </div>
  );
}

const popBtn = { display: "inline-flex", alignItems: "center", gap: 4, padding: "5px 8px", borderRadius: 8, border: "1px solid #ddd", background: "#fff", color: "#222", fontSize: 12, fontWeight: 700, cursor: "pointer" } as const;

function PlanSheet({ poi, days, onPick, onClose }: { poi: Poi; days: string[]; onPick: (d: string) => Promise<void>; onClose: () => void }) {
  const [done, setDone] = useState("");
  return (
    <Sheet title="Einplanen" onClose={onClose}>
      <p style={{ fontSize: 14.5, margin: "0 0 12px" }}><b>{poi.it.data.name}</b> – an welchem Tag?</p>
      {days.length === 0 ? (
        <p style={{ fontSize: 14, color: "var(--muted)" }}>Lege zuerst Start- und Enddatum der Reise fest.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 8 }}>
          {days.map((d) => (
            <button key={d} onClick={async () => { await onPick(d); setDone(d); setTimeout(onClose, 600); }}
              style={{ height: 46, borderRadius: 12, border: "1px solid var(--line)", background: done === d ? "var(--primary)" : "var(--field)", color: done === d ? "var(--primary-t)" : "var(--ink)", fontSize: 13.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
              {done === d && <Check size={14} />}{fmtDay(d)}
            </button>
          ))}
        </div>
      )}
      <button onClick={onClose} style={{ ...btnPrimary, width: "100%", marginTop: 16, background: "var(--bg2)", color: "var(--ink)" }}>Schließen</button>
    </Sheet>
  );
}

// „Karte offline speichern“: Kacheln rund um Unterkünfte & Stationen aufs Gerät
function OfflineMapButton({ points, state, setState }: { points: [number, number][]; state: { cached: number; total: number; saving?: boolean } | null; setState: (s: { cached: number; total: number; saving?: boolean } | null) => void }) {
  const uniq = points.filter((p, i) => points.findIndex((q) => distanceKm(p, q) < 2) === i);
  const urls = useMemo(() => tilesFor(uniq), [JSON.stringify(uniq)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (urls.length) countCached(urls).then((c) => setState({ cached: c, total: urls.length })); }, [urls]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!urls.length || typeof window === "undefined" || !("caches" in window)) return null;
  const complete = state && state.cached >= state.total;
  return (
    <button disabled={!!state?.saving || !!complete || !navigator.onLine}
      onClick={async () => { setState({ cached: state?.cached || 0, total: urls.length, saving: true }); await saveTiles(urls, (d, t) => setState({ cached: d, total: t, saving: d < t })); setState({ cached: await countCached(urls), total: urls.length }); }}
      style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: 44, marginRight: 64, borderRadius: 99, border: "1px solid var(--line)", background: complete ? "var(--soft)" : "var(--card)", color: complete ? "var(--aqua)" : "var(--ink)", fontSize: 14, fontWeight: 700 }}>
      {complete ? <><Check size={16} /> Karte offline gespeichert</>
        : state?.saving ? <><Loader2 size={16} className="animate-spin" /> Speichert Karte … {Math.round((state.cached / state.total) * 100)} %</>
        : <><Download size={16} /> Karte offline speichern{state && state.cached > 0 ? ` (${Math.round((state.cached / state.total) * 100)} % da)` : ""}</>}
    </button>
  );
}
