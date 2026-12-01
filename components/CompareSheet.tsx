"use client";

import { useEffect, useState } from "react";
import { DESTINATIONS, metaOf, monatName, type Destination } from "@/lib/destinations";
import { COORDS, loadClimate, travelEstimate, fmtHours, costEstimate, type ClimateMonth } from "@/lib/destInfo";
import { scoreDestination } from "@/lib/personalize";
import { learnedWeights } from "@/lib/signals";
import { useAppPrefs } from "@/lib/prefs";
import Sheet from "./Sheet";
import Spot from "./Illustrations";
import { X } from "lucide-react";

// Bis zu drei Reiseziele nebeneinander: Klima im gewählten Monat, beste Reisezeit,
// Anreise, Kosten, Familie, Schwerpunkte – und wie gut sie zu dir passen.
const INT_LABEL: Record<string, string> = { natur: "Natur", strand: "Strand", kultur: "Kultur", aktiv: "Aktiv", kulinarik: "Kulinarik", wellness: "Wellness", roadtrip: "Roadtrip", abenteuer: "Abenteuer" };

export default function CompareSheet({ ids, onRemove, onOpen, onClose }: { ids: string[]; onRemove: (id: string) => void; onOpen: (d: Destination) => void; onClose: () => void }) {
  const { prefs } = useAppPrefs();
  const [month, setMonth] = useState(((new Date().getMonth() + 1) % 12) + 1);
  const [climate, setClimate] = useState<Record<string, ClimateMonth[] | null>>({});
  const dests = ids.map((id) => DESTINATIONS.find((d) => d.id === id)).filter(Boolean) as Destination[];
  useEffect(() => {
    dests.forEach((d) => { const c = COORDS[d.id]; if (c && !(d.id in climate)) loadClimate(c[0], c[1]).then((r) => setClimate((p) => ({ ...p, [d.id]: r }))); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join(",")]);
  const learned = learnedWeights();
  const scores = dests.map((d) => scoreDestination(d, prefs, learned).score);
  const best = Math.max(...scores);

  const rows: { label: string; cell: (d: Destination, i: number) => React.ReactNode }[] = [
    { label: `Klima im ${monatName(month)}`, cell: (d) => { const c = climate[d.id]?.[month - 1]; return c ? <><b>{c.tmax}°</b> / {c.tmin}°<br /><span style={{ color: "var(--muted)" }}>{c.rainDays} Regentage</span></> : climate[d.id] === null ? "–" : "…"; } },
    { label: "Beste Reisezeit", cell: (d) => <>{metaOf(d).monate.includes(month) ? <b style={{ color: "var(--aqua)" }}>✓ passt</b> : <span style={{ color: "var(--muted)" }}>eher nicht</span>}<br /><span style={{ fontSize: 12 }}>{d.reisezeit}</span></> },
    { label: "Anreise", cell: (d) => { const t = travelEstimate(COORDS[d.id], prefs.heimat); return t ? <>{t.mode === "Flug" ? "✈️" : "🚗"} {fmtHours(t.hours)}</> : "–"; } },
    { label: "Kosten p. P./Woche", cell: (d) => { const c = costEstimate(d, prefs.heimat); return `${c.min.toLocaleString("de-DE")}–${c.max.toLocaleString("de-DE")} €`; } },
    { label: "Familie", cell: (d) => (metaOf(d).familie ? "👨‍👩‍👧 ja" : "eher nein") },
    { label: "Schwerpunkte", cell: (d) => metaOf(d).interessen.map((i) => INT_LABEL[i]).join(", ") },
    { label: "Passt zu dir", cell: (d, i) => <b style={{ color: scores[i] === best ? "var(--aqua)" : "var(--ink)" }}>{scores[i] === best ? "★ " : ""}{Math.max(0, Math.round(scores[i] * 10) / 10)} Pkt.</b> },
  ];

  return (
    <Sheet title="Ziele vergleichen" onClose={onClose}>
      <div className="hscroll" style={{ gap: 6, marginBottom: 12 }}>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
          <button key={m} onClick={() => setMonth(m)} style={{ flexShrink: 0, height: 32, padding: "0 11px", borderRadius: 99, border: month === m ? "1px solid transparent" : "1px solid var(--line)", background: month === m ? "var(--primary)" : "var(--field)", color: month === m ? "var(--primary-t)" : "var(--ink)", fontSize: 13, fontWeight: 700 }}>{monatName(m)}</button>
        ))}
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, tableLayout: "fixed", minWidth: 100 + dests.length * 110 }}>
          <thead>
            <tr>
              <th style={{ width: 92 }} />
              {dests.map((d) => (
                <th key={d.id} style={{ padding: "0 4px 10px", verticalAlign: "top", textAlign: "left" }}>
                  <button onClick={() => onOpen(d)} style={{ border: "none", background: "none", padding: 0, color: "var(--ink)", textAlign: "left" }}>
                    <Spot name={d.kategorie} size={34} />
                    <span style={{ display: "block", fontWeight: 800, fontSize: 14, marginTop: 4 }}>{d.name}</span>
                    <span style={{ display: "block", fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{d.land}</span>
                  </button>
                  <button onClick={() => onRemove(d.id)} aria-label={`${d.name} entfernen`} style={{ display: "flex", alignItems: "center", gap: 3, border: "none", background: "none", padding: 0, marginTop: 4, color: "var(--muted)", fontSize: 11.5 }}><X size={12} /> entfernen</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} style={{ borderTop: "1px solid var(--line)" }}>
                <td style={{ padding: "9px 6px 9px 0", color: "var(--muted)", fontWeight: 700, fontSize: 12, verticalAlign: "top" }}>{r.label}</td>
                {dests.map((d, i) => <td key={d.id} style={{ padding: "9px 4px", verticalAlign: "top", lineHeight: 1.4 }}>{r.cell(d, i)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dests.length < 2 && <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 12 }}>Öffne ein weiteres Ziel und tippe auf „Vergleichen“.</p>}
    </Sheet>
  );
}
