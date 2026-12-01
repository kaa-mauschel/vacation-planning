"use client";

import { useState } from "react";
import type { Item } from "@/lib/types";
import type { DayWeather } from "@/lib/weather";
import { weatherInfo } from "@/lib/weather";
import { callAi } from "@/lib/ai";
import { loadNearby, cuisineLabel, type NearPlace } from "@/lib/nearby";
import { distanceKm } from "@/lib/geo";
import { loadUserData } from "@/lib/userData";
import { prefsForAi } from "@/lib/personalize";
import { supabase } from "@/lib/supabaseClient";
import { newId, SYNCED_EVENT } from "@/lib/offline";
import { btnPrimary, inputStyle, labelStyle } from "@/lib/style";
import Sheet from "./Sheet";
import { Sparkles, Loader2, Coffee, Utensils, MapPin, RefreshCw } from "lucide-react";

// „Perfekter Urlaubstag“: die KI plant einen ganzen Tag – passend zu Wetter,
// Unterkunft, Favoriten, Restaurants in der Nähe und gewünschtem Tempo.

type PoolEntry = { it: Item; section: string };
type Entry = { uhrzeit: string; titel: string; art: "programm" | "essen" | "pause"; refId: string; ort: string; notiz: string; kategorie: "mustdo" | "aktivitaet" | "essen" | "" };
type Plan = { titel: string; ueberblick: string; eintraege: Entry[] };

const LEVELS = [{ id: "entspannt", label: "😌 Entspannt" }, { id: "ausgewogen", label: "🙂 Ausgewogen" }, { id: "aktiv", label: "🏃 Aktiv" }];
const fmtDay = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });

export default function PerfectDaySheet({ projectId, date, stay, wx, pool, planned, onClose }: { projectId: string; date: string; stay?: Item; wx?: DayWeather; pool: PoolEntry[]; planned: Item[]; onClose: () => void }) {
  const [niveau, setNiveau] = useState("ausgewogen");
  const [wunsch, setWunsch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [restaurants, setRestaurants] = useState<NearPlace[]>([]);
  const [saving, setSaving] = useState(false);
  const center = stay?.data.lat ? [parseFloat(stay.data.lat), parseFloat(stay.data.lon)] as [number, number] : null;

  const generate = async () => {
    setBusy(true); setError("");
    const prefs = (await loadUserData().catch(() => null))?.praeferenzen || {};
    const rest = center ? (await loadNearby(center[0], center[1], 6)).filter((p) => p.cat === "essen").slice(0, 18) : [];
    setRestaurants(rest);
    const kand = pool.filter((p) => !p.it.data.done).map((p) => {
      const km = center && p.it.data.lat ? distanceKm(center, [parseFloat(p.it.data.lat), parseFloat(p.it.data.lon)]) : null;
      return { p, km };
    }).filter((x) => x.km === null || x.km < 80).sort((a, b) => (b.p.it.data.favorite ? 1 : 0) - (a.p.it.data.favorite ? 1 : 0) || (a.km ?? 99) - (b.km ?? 99)).slice(0, 30);
    const L: string[] = [];
    L.push(`Tag: ${fmtDay(date)}`);
    L.push(wx ? `Wetter: ${weatherInfo(wx.code).label}, ${Math.round(wx.tempMax)} °C / ${Math.round(wx.tempMin)} °C${wx.isForecast ? "" : " (Erfahrungswert, keine echte Vorhersage)"}` : "Wetter: unbekannt");
    if (stay) L.push(`Unterkunft: ${stay.data.name || ""} in ${stay.data.station}${stay.data.verpflegung ? ` (${stay.data.verpflegung})` : ""}`);
    const v = prefsForAi(prefs); if (v) L.push(`Vorlieben: ${v}`);
    const dayPlan = planned.filter((x) => x.data.date === date);
    if (dayPlan.length) L.push("Bereits geplant:\n" + dayPlan.map((x) => `- ${x.data.time || "ohne Uhrzeit"} ${x.data.title || x.data.note || ""}`).join("\n"));
    if (kand.length) L.push("Kandidaten (Highlights der Reise):\n" + kand.map(({ p, km }) => `- ${p.it.id} | ${p.it.data.name} | ${p.section} | ${p.it.data.type || ""}${p.it.data.favorite ? " | ♥ Favorit" : ""}${km !== null ? ` | ${km.toFixed(1)} km` : ""}`).join("\n"));
    if (rest.length) L.push("Restaurants & Cafés in der Nähe (OpenStreetMap):\n" + rest.map((r) => `- osm:${r.id} | ${r.name} | ${r.sub}${r.vegan ? " | vegan" : r.veg ? " | vegetarisch" : ""}${r.breakfast ? " | Frühstück" : ""}${r.hours ? ` | ${r.hours}` : ""} | ${r.km.toFixed(1)} km`).join("\n"));
    const { data, error } = await callAi<Plan>("/api/perfekter-tag", { kontext: L.join("\n\n"), niveau, wunsch });
    setBusy(false);
    if (error || !data) { setError(error || "Kein Plan erhalten."); return; }
    setPlan(data);
  };

  const apply = async () => {
    if (!plan) return;
    setSaving(true);
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user?.id || null;
    const base = planned.filter((x) => x.data.date === date).reduce((m, x) => Math.max(m, x.data.order ?? 0), -1) + 1;
    const rows: any[] = [];
    plan.eintraege.forEach((e, i) => {
      const entry: Record<string, any> = { date, time: e.uhrzeit, order: base + i, ...(e.notiz ? { note: e.notiz } : {}) };
      const hl = pool.find((p) => p.it.id === e.refId);
      const osm = e.refId.startsWith("osm:") ? restaurants.find((r) => `osm:${r.id}` === e.refId) : undefined;
      if (hl) {
        rows.push({ id: newId(), project_id: projectId, section: "tagesplan", position: 0, created_by: uid, data: { ...entry, title: hl.it.data.name, ref: { section: hl.section, id: hl.it.id } } });
      } else if (osm || (e.art !== "pause" && e.kategorie && e.ort)) {
        const id = newId();
        const section = osm ? "essen" : e.kategorie;
        rows.push({ id, project_id: projectId, section, position: 0, created_by: uid, data: { name: osm?.name || e.titel, type: osm?.sub || "", group: stay?.data.station || "", context: e.ort || stay?.data.station || "", note: e.notiz, rating: "", ki: true, ...(osm ? { lat: String(osm.lat), lon: String(osm.lon) } : {}) } });
        rows.push({ id: newId(), project_id: projectId, section: "tagesplan", position: 0, created_by: uid, data: { ...entry, title: osm?.name || e.titel, ref: { section, id } } });
      } else {
        rows.push({ id: newId(), project_id: projectId, section: "tagesplan", position: 0, created_by: uid, data: { ...entry, title: e.titel } });
      }
    });
    const { error } = await supabase.from("items").insert(rows);
    setSaving(false);
    if (error) { setError("Konnte nicht übernommen werden."); return; }
    window.dispatchEvent(new Event(SYNCED_EVENT));
    onClose();
  };

  const icon = (e: Entry) => (e.art === "essen" ? (Number(e.uhrzeit.slice(0, 2)) < 11 ? <Coffee size={15} /> : <Utensils size={15} />) : e.art === "pause" ? "☀️" : <MapPin size={15} />);

  return (
    <Sheet title="Perfekter Urlaubstag" onClose={onClose}>
      <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "-6px 0 14px", lineHeight: 1.5 }}>
        {fmtDay(date)}{wx ? ` · ${weatherInfo(wx.code).icon} ${Math.round(wx.tempMax)}°` : ""}{stay ? ` · ab ${stay.data.station}` : ""}. Die KI plant mit euren Favoriten, Restaurants in der Nähe und dem Wetter.
      </p>
      {!plan ? (
        <>
          <span style={labelStyle}>Wie soll der Tag sein?</span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
            {LEVELS.map((l) => <button key={l.id} onClick={() => setNiveau(l.id)} aria-pressed={niveau === l.id} style={{ height: 40, padding: "0 14px", borderRadius: 99, border: niveau === l.id ? "1px solid transparent" : "1px solid var(--line)", background: niveau === l.id ? "var(--primary)" : "var(--field)", color: niveau === l.id ? "var(--primary-t)" : "var(--ink)", fontSize: 14, fontWeight: 800 }}>{l.label}</button>)}
          </div>
          <label htmlFor="pd-w" style={labelStyle}>Besondere Wünsche (optional)</label>
          <input id="pd-w" value={wunsch} onChange={(e) => setWunsch(e.target.value)} placeholder="z. B. viel Strand, abends schick essen" style={{ ...inputStyle, marginBottom: 16 }} />
          {!center && <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "-6px 0 12px" }}>Tipp: Mit einer Unterkunft mit Adresse für diesen Tag werden Wege und Restaurants genauer.</p>}
          {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 13.5, margin: "0 0 12px" }}>{error}</p>}
          <button onClick={generate} disabled={busy} style={{ ...btnPrimary, width: "100%", background: "linear-gradient(135deg, #5FD6CB, #7C5CFA)", color: "#fff", opacity: busy ? 0.7 : 1 }}>
            {busy ? <><Loader2 size={17} className="animate-spin" /> Plant euren Tag …</> : <><Sparkles size={17} /> Tag planen</>}
          </button>
        </>
      ) : (
        <>
          <div style={{ padding: 14, borderRadius: 16, background: "var(--bg2)", marginBottom: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 16 }}>{plan.titel}</div>
            <div style={{ fontSize: 13.5, color: "var(--sub)", marginTop: 4, lineHeight: 1.45 }}>{plan.ueberblick}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2, borderLeft: "2px dashed var(--soft-b)", marginLeft: 8, paddingLeft: 14, marginBottom: 16 }}>
            {plan.eintraege.map((e, i) => (
              <div key={i} style={{ display: "flex", gap: 10, padding: "7px 0" }}>
                <span style={{ width: 44, fontSize: 13, fontWeight: 800, color: "var(--aqua)", flexShrink: 0 }}>{e.uhrzeit}</span>
                <span style={{ color: "var(--muted)", marginTop: 1 }}>{icon(e)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 700, fontSize: 14.5 }}>{e.titel}{pool.find((p) => p.it.id === e.refId)?.it.data.favorite ? " ♥" : ""}</span>
                  {e.notiz && <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>{e.notiz}</span>}
                </span>
              </div>
            ))}
          </div>
          {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 13.5, margin: "0 0 12px" }}>{error}</p>}
          <button onClick={apply} disabled={saving} style={{ ...btnPrimary, width: "100%" }}>{saving ? "Wird übernommen …" : "In den Tagesplan übernehmen"}</button>
          <button onClick={() => setPlan(null)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, width: "100%", marginTop: 10, padding: 10, border: "none", background: "none", color: "var(--aqua)", fontSize: 14, fontWeight: 700 }}><RefreshCw size={15} /> Anders planen</button>
          {restaurants.length > 0 && <p style={{ fontSize: 11.5, color: "var(--muted)", textAlign: "center", margin: "6px 0 0" }}>Restaurants: © OpenStreetMap · {Array.from(new Set(restaurants.flatMap((r) => r.cuisine || []))).slice(0, 4).map(cuisineLabel).join(", ")}</p>}
        </>
      )}
    </Sheet>
  );
}
