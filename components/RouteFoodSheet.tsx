"use client";

import { useEffect, useState } from "react";
import { roadRoute } from "@/lib/geo";
import { loadRouteFood, type RouteFood } from "@/lib/nearby";
import { useAppPrefs } from "@/lib/prefs";
import Sheet from "./Sheet";
import { Loader2, Navigation } from "lucide-react";

// „Essen unterwegs“: Restaurants & Cafés entlang einer Etappe (Straßenroute),
// sortiert nach Kilometer der Strecke – mit Filter für vegetarisch/vegan/Café.
export default function RouteFoodSheet({ from, to, label, onClose }: { from: [number, number]; to: [number, number]; label: string; onClose: () => void }) {
  const { prefs } = useAppPrefs();
  const [list, setList] = useState<RouteFood[] | null>(null);
  const [f, setF] = useState({ veg: false, vegan: false, cafe: false });
  useEffect(() => {
    if (prefs.ernaehrung?.includes("vegan")) setF((x) => ({ ...x, vegan: true }));
    else if (prefs.ernaehrung?.includes("vegetarisch")) setF((x) => ({ ...x, veg: true }));
  }, [prefs.ernaehrung]);
  useEffect(() => {
    let a = true;
    (async () => {
      const line = (await roadRoute([from, to])) || [from, to];
      const r = await loadRouteFood(line);
      if (a) setList(r);
    })();
    return () => { a = false; };
  }, [from, to]);
  const shown = (list || []).filter((p) => (!f.veg || p.veg) && (!f.vegan || p.vegan) && (!f.cafe || p.amenity === "cafe" || p.breakfast));
  const chip = (on: boolean) => ({ height: 34, padding: "0 12px", borderRadius: 99, border: on ? "1px solid transparent" : "1px solid var(--line)", background: on ? "var(--primary)" : "var(--field)", color: on ? "var(--primary-t)" : "var(--ink)", fontSize: 13, fontWeight: 700 }) as const;
  return (
    <Sheet title="Essen unterwegs" onClose={onClose}>
      <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "-6px 0 12px" }}>{label} – Restaurants & Cafés nahe der Strecke.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <button onClick={() => setF({ ...f, veg: !f.veg })} style={chip(f.veg)}>🌱 Vegetarisch</button>
        <button onClick={() => setF({ ...f, vegan: !f.vegan })} style={chip(f.vegan)}>🥗 Vegan</button>
        <button onClick={() => setF({ ...f, cafe: !f.cafe })} style={chip(f.cafe)}>☕ Café & Frühstück</button>
      </div>
      {!list && <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--muted)", fontSize: 14, padding: "20px 0" }}><Loader2 size={16} className="animate-spin" /> Sucht entlang der Strecke …</div>}
      {list && shown.length === 0 && <p style={{ fontSize: 14, color: "var(--muted)" }}>{list.length ? "Mit diesen Filtern nichts gefunden – nicht jedes Restaurant hat das in OpenStreetMap eingetragen." : "Entlang der Strecke nichts gefunden."}</p>}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {shown.slice(0, 40).map((p) => (
          <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", borderRadius: 14, background: "var(--bg2)" }}>
            <span style={{ width: 52, fontSize: 12, fontWeight: 800, color: "var(--aqua)", flexShrink: 0 }}>nach {p.atKm} km</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontWeight: 700, fontSize: 14.5 }}>{p.name}</span>
              <span style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>{p.sub}{p.vegan ? " · vegan" : p.veg ? " · vegetarisch" : ""} · {p.km < 1 ? `${Math.round(p.km * 1000)} m` : `${p.km.toFixed(1).replace(".", ",")} km`} von der Strecke</span>
            </span>
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`} target="_blank" rel="noopener noreferrer" aria-label="Route" style={{ color: "var(--aqua)", display: "flex" }}><Navigation size={17} /></a>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 11.5, color: "var(--muted)", margin: "12px 0 0" }}>Daten: © OpenStreetMap-Mitwirkende.</p>
    </Sheet>
  );
}
