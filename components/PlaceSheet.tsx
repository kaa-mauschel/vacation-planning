"use client";

import { useEffect, useState } from "react";
import Sheet from "./Sheet";
import Spot from "./Illustrations";
import ClimateChart from "./ClimateChart";
import { searchPlaces, travelEstimate, fmtHours, type Place } from "@/lib/destInfo";
import { useAppPrefs } from "@/lib/prefs";
import { btnPrimary, btnSecondary, FONT_DISPLAY } from "@/lib/style";
import { Plus, Heart, FolderPlus, MapPin, ExternalLink } from "lucide-react";

// Ein beliebiger Ort aus der freien Suche (außerhalb des eingebauten Reiseführers):
// Klima, Anreise-Schätzung, merken, Reise planen oder zu einer Reise hinzufügen.
export default function PlaceSheet({ place, saved, onSave, onPlan, onAddToTrip, onClose }: { place: Place; saved: boolean; onSave: () => void; onPlan: () => void; onAddToTrip: () => void; onClose: () => void }) {
  const { prefs } = useAppPrefs();
  const t = travelEstimate([place.lat, place.lon], prefs.heimat);
  return (
    <Sheet title={place.name} onClose={onClose}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14.5, color: "var(--sub)", margin: "-8px 0 14px" }}><MapPin size={16} /> {place.land || "Ort"}</div>
      <h3 style={{ fontFamily: FONT_DISPLAY, fontSize: 17, fontWeight: 800, margin: "0 0 8px" }}>Klima</h3>
      <div style={{ marginBottom: 16 }}><ClimateChart lat={place.lat} lon={place.lon} best={[]} /></div>
      {t && (
        <div style={{ padding: 12, borderRadius: 16, background: "var(--bg2)", marginBottom: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--muted)" }}>Anreise</div>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 17, marginTop: 2 }}>{t.mode === "Flug" ? "✈️" : "🚗"} {fmtHours(t.hours)}</div>
          <div style={{ fontSize: 12.5, color: "var(--sub)" }}>{t.mode === "Flug" ? "Flugzeit" : "Fahrzeit"} · ca. {t.km.toLocaleString("de-DE")} km ab {t.from}</div>
        </div>
      )}
      <button onClick={onPlan} style={{ ...btnPrimary, width: "100%" }}><Plus size={18} strokeWidth={2.6} /> Reise nach {place.name} planen</button>
      <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
        <button onClick={onSave} aria-pressed={saved} style={{ ...btnSecondary, flex: 1, color: saved ? "var(--heart)" : "var(--ink)" }}><Heart size={18} fill={saved ? "var(--heart)" : "none"} /> {saved ? "Gemerkt" : "Merken"}</button>
        <button onClick={onAddToTrip} style={{ ...btnSecondary, flex: 1 }}><FolderPlus size={18} /> Zu Reise</button>
      </div>
      <a href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lon}`} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 14, fontSize: 13.5, fontWeight: 700, color: "var(--aqua)", textDecoration: "none" }}><ExternalLink size={14} /> Auf der Karte ansehen</a>
    </Sheet>
  );
}

// Weltweite Ortssuche mit kurzer Verzögerung beim Tippen
export function usePlaceSearch(query: string) {
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) { setPlaces([]); return; }
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => searchPlaces(q).then((p) => { if (alive) { setPlaces(p); setLoading(false); } }), 650);
    return () => { alive = false; clearTimeout(t); };
  }, [query]);
  return { places, loading };
}

export function PlaceRow({ p, onClick }: { p: Place; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: 10, border: "none", background: "none", borderRadius: 12, textAlign: "left", color: "var(--ink)" }}>
      <Spot name="karte" size={38} />
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: "block", fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
        <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>Ort · {p.land}</span>
      </span>
    </button>
  );
}
