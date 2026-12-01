"use client";

import { useEffect, useState } from "react";
import { loadClimate, type ClimateMonth } from "@/lib/destInfo";
import { monatName } from "@/lib/destinations";

// Klima auf einen Blick: Höchstwerte je Monat als Balken, Regentage darunter.
// Beste Monate (aus dem Reiseführer) sind hervorgehoben.
export default function ClimateChart({ lat, lon, best = [] }: { lat: number; lon: number; best?: number[] }) {
  const [data, setData] = useState<ClimateMonth[] | null | undefined>(undefined);
  useEffect(() => { let a = true; loadClimate(lat, lon).then((d) => a && setData(d)); return () => { a = false; }; }, [lat, lon]);
  if (data === undefined) return <div className="skeleton" style={{ height: 120, borderRadius: 16 }} />;
  if (!data) return <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>Klimadaten gerade nicht verfügbar.</p>;
  const max = Math.max(...data.map((d) => d.tmax), 30), min = Math.min(0, ...data.map((d) => d.tmax));
  const now = new Date().getMonth() + 1;
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(12, minmax(0, 1fr))", gap: 4, alignItems: "end", height: 110 }}>
        {data.map((d) => {
          const h = 18 + ((d.tmax - min) / (max - min || 1)) * 70;
          const good = best.includes(d.m);
          return (
            <div key={d.m} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
              <span style={{ fontSize: 10.5, fontWeight: 800, color: "var(--ink)" }}>{d.tmax}°</span>
              <span title={`${monatName(d.m)}: ${d.tmax}° / ${d.tmin}°, ${d.rainDays} Regentage`} style={{ width: "100%", height: h, borderRadius: 6, marginTop: 3, background: d.tmax >= 25 ? "#F0A03C" : d.tmax >= 15 ? "#5FD6CB" : "#7BA7E8", opacity: good ? 1 : 0.45, outline: d.m === now ? "2px solid var(--ink)" : "none", outlineOffset: 1 }} />
            </div>
          );
        })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(12, minmax(0, 1fr))", gap: 4, marginTop: 4 }}>
        {data.map((d) => (
          <div key={d.m} style={{ textAlign: "center" }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "var(--muted)" }}>{monatName(d.m).slice(0, 1)}</div>
            <div style={{ fontSize: 9.5, color: "#7BA7E8", fontWeight: 700 }}>{d.rainDays}</div>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 11.5, color: "var(--muted)", margin: "6px 0 0" }}>Höchstwerte in °C · darunter Regentage pro Monat · kräftig = beste Reisezeit</p>
    </div>
  );
}
