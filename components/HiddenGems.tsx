"use client";

import { useEffect, useState } from "react";
import { useItems } from "@/lib/useItems";
import { SECTIONS } from "@/lib/types";
import { loadGems, GEM_CATS, type Gem, type GemCat } from "@/lib/nearby";
import { getAiSuggestions, type Suggestion } from "@/lib/aiSuggestions";
import { cardStyle, btnPrimary, FONT_DISPLAY } from "@/lib/style";
import { todayISO } from "@/lib/dateUtils";
import Spot from "./Illustrations";
import { Navigation, Plus, Check, Sparkles, Loader2, MapPin } from "lucide-react";

// Geheimtipps: versteckte Buchten, kleine Dörfer, Aussichtspunkte, Natur und
// Historisches rund um eure Unterkünfte – aus OpenStreetMap, bevorzugt
// Unbekanntes (ohne Wikipedia-Eintrag, ohne Badeaufsicht/Gebühr), plus KI-Tipps.

export default function HiddenGems({ projectId, projectName, routeContext }: { projectId: string; projectName: string; routeContext: string }) {
  const { items: stays } = useItems(projectId, SECTIONS.UNTERKUNFT);
  const akt = useItems(projectId, SECTIONS.AKTIVITAET);
  const mustdo = useItems(projectId, SECTIONS.MUSTDO);
  const geoStays = stays.filter((s) => s.data.lat && s.data.lon);
  const today = todayISO();
  const current = geoStays.find((s) => s.data.von <= today && today < s.data.bis) || geoStays[0];
  const [center, setCenter] = useState<{ lat: number; lon: number; label: string } | null>(null);
  const [radius, setRadius] = useState(15);
  const [cats, setCats] = useState<GemCat[]>([]);
  const [onlySecret, setOnlySecret] = useState(true);
  const [gems, setGems] = useState<Gem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [ai, setAi] = useState<Suggestion[] | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState("");
  const [locErr, setLocErr] = useState("");
  const known = new Set([...akt.items, ...mustdo.items].map((it) => String(it.data.name).toLowerCase()));
  const [added, setAdded] = useState<string[]>([]);

  useEffect(() => { if (!center && current) setCenter({ lat: parseFloat(current.data.lat), lon: parseFloat(current.data.lon), label: current.data.station }); }, [center, current]);
  useEffect(() => {
    if (!center) return;
    let a = true; setLoading(true); setGems(null);
    loadGems(center.lat, center.lon, radius).then((g) => { if (a) { setGems(g); setLoading(false); } });
    return () => { a = false; };
  }, [center, radius]);

  const shown = (gems || []).filter((g) => (!cats.length || cats.includes(g.cat)) && (!onlySecret || !g.famous));
  const save = async (name: string, data: Record<string, any>) => {
    if (known.has(name.toLowerCase()) || added.includes(name)) return;
    await akt.addItem({ name, rating: "", group: center?.label || "", context: "", note: "", ...data, geheimtipp: true });
    setAdded((x) => [...x, name]);
  };
  const askAi = async () => {
    setAiBusy(true); setAiErr("");
    const { suggestions, error } = await getAiSuggestions({ projectName, routeContext: center ? `${routeContext} (Schwerpunkt rund um ${center.label})` : routeContext, kind: "geheimtipp" });
    setAiBusy(false);
    if (error) setAiErr(error); else setAi(suggestions);
  };
  const fmtKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0).replace(".", ",")} km`);
  const chip = (on: boolean) => ({ flexShrink: 0, height: 34, padding: "0 12px", borderRadius: 99, border: on ? "1px solid transparent" : "1px solid var(--line)", background: on ? "var(--primary)" : "var(--card)", color: on ? "var(--primary-t)" : "var(--ink)", fontSize: 13, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 5 }) as const;
  const Act = ({ name, onSave, lat, lon }: { name: string; onSave: () => void; lat?: number; lon?: number }) => {
    const isIn = known.has(name.toLowerCase()) || added.includes(name);
    return (
      <span style={{ display: "flex", gap: 14, marginTop: 8 }}>
        <button onClick={onSave} disabled={isIn} style={{ border: "none", background: "none", padding: 0, color: isIn ? "var(--muted)" : "var(--aqua)", fontSize: 13, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 4 }}>{isIn ? <><Check size={14} /> in der Reise</> : <><Plus size={14} /> Merken</>}</button>
        {lat != null && <a href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`} target="_blank" rel="noopener noreferrer" style={{ color: "var(--aqua)", fontSize: 13, fontWeight: 800, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}><Navigation size={13} /> Hin</a>}
      </span>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 12, background: "linear-gradient(150deg, color-mix(in srgb, #2BB3A3 22%, var(--card)), var(--card))" }}>
        <Spot name="natur" size={44} />
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18 }}>Geheimtipps</span>
          <span style={{ display: "block", fontSize: 13.5, color: "var(--muted)", marginTop: 2 }}>Versteckte Buchten, kleine Dörfer, Aussichtspunkte – abseits der Massen.</span>
        </span>
      </div>

      <div className="hscroll" style={{ gap: 8, margin: "0 -16px", padding: "0 16px" }}>
        <button onClick={() => navigator.geolocation?.getCurrentPosition((p) => setCenter({ lat: p.coords.latitude, lon: p.coords.longitude, label: "Mein Standort" }), () => setLocErr("Standort nicht verfügbar."), { timeout: 10000 })} style={chip(center?.label === "Mein Standort")}><MapPin size={14} /> Mein Standort</button>
        {geoStays.map((s) => <button key={s.id} onClick={() => setCenter({ lat: parseFloat(s.data.lat), lon: parseFloat(s.data.lon), label: s.data.station })} style={chip(center?.label === s.data.station)}>{s.data.station}</button>)}
      </div>
      {locErr && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, margin: 0 }}>{locErr}</p>}
      <div className="hscroll" style={{ gap: 8, margin: "0 -16px", padding: "0 16px" }}>
        {[5, 15, 30, 50].map((r) => <button key={r} onClick={() => setRadius(r)} style={chip(radius === r)}>{r} km</button>)}
        <button onClick={() => setOnlySecret(!onlySecret)} style={chip(onlySecret)}>🤫 Nur Unbekanntes</button>
      </div>
      <div className="hscroll" style={{ gap: 8, margin: "0 -16px", padding: "0 16px" }}>
        {GEM_CATS.map((c) => <button key={c.id} onClick={() => setCats(cats.includes(c.id) ? cats.filter((x) => x !== c.id) : [...cats, c.id])} style={chip(cats.includes(c.id))}>{c.emoji} {c.label}</button>)}
      </div>

      <button onClick={askAi} disabled={aiBusy} style={{ ...btnPrimary, width: "100%", background: "linear-gradient(135deg, #5FD6CB, #7C5CFA)", color: "#fff", opacity: aiBusy ? 0.7 : 1 }}>
        {aiBusy ? <><Loader2 size={17} className="animate-spin" /> Sucht Geheimtipps …</> : <><Sparkles size={17} /> KI-Geheimtipps &amp; besondere Erlebnisse</>}
      </button>
      {aiErr && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, margin: 0 }}>{aiErr}</p>}
      {ai && ai.map((s) => (
        <div key={s.name} style={{ ...cardStyle, padding: 12, border: "1px solid color-mix(in srgb, #7C5CFA 40%, transparent)" }}>
          <span style={{ display: "block", fontWeight: 800, fontSize: 15 }}>✨ {s.name}</span>
          <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>{[s.type, s.group].filter(Boolean).join(" · ")}</span>
          {s.note && <span style={{ display: "block", fontSize: 13.5, color: "var(--sub)", marginTop: 4, lineHeight: 1.45 }}>{s.note}</span>}
          <Act name={s.name} onSave={() => save(s.name, { type: s.type, group: s.group, context: s.context, note: s.note, ki: true })} />
        </div>
      ))}

      {!center && <p style={{ fontSize: 14, color: "var(--muted)" }}>Wähle „Mein Standort“ oder trag Unterkünfte mit Adresse ein.</p>}
      {loading && <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--muted)", fontSize: 14 }}><Loader2 size={16} className="animate-spin" /> Sucht versteckte Orte …</div>}
      {gems && (
        <>
          <div style={{ fontSize: 12.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--muted)", marginTop: 4 }}>Rund um {center?.label} ({shown.length})</div>
          {shown.length === 0 && <p style={{ fontSize: 14, color: "var(--muted)", margin: 0 }}>Nichts gefunden – vergrößere den Umkreis oder schalte „Nur Unbekanntes“ aus.</p>}
          {shown.slice(0, 50).map((g) => (
            <div key={g.id} style={{ ...cardStyle, padding: 12, display: "flex", gap: 12 }}>
              <span style={{ fontSize: 24 }}>{GEM_CATS.find((c) => c.id === g.cat)?.emoji}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 800, fontSize: 15 }}>{g.name}</span>
                <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>{g.sub} · {fmtKm(g.km)}{!g.famous ? " · 🤫 wenig bekannt" : ""}</span>
                {g.info && <span style={{ display: "block", fontSize: 13, color: "var(--sub)", marginTop: 3 }}>{g.info.slice(0, 140)}</span>}
                <Act name={g.name} lat={g.lat} lon={g.lon} onSave={() => save(g.name, { type: g.sub, lat: String(g.lat), lon: String(g.lon) })} />
              </span>
            </div>
          ))}
          <p style={{ fontSize: 11.5, color: "var(--muted)", margin: 0 }}>Daten: © OpenStreetMap-Mitwirkende. Bitte vor Ort Zugang und Wege prüfen.</p>
        </>
      )}
    </div>
  );
}
