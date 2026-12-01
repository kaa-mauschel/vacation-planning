"use client";

import Sheet from "./Sheet";
import Spot from "./Illustrations";
import type { Destination } from "@/lib/destinations";
import { btnPrimary, btnSecondary, FONT_DISPLAY } from "@/lib/style";
import { CalendarDays, Lightbulb, Plus, Heart, FolderPlus } from "lucide-react";
import { metaOf, type Destination as Dest } from "@/lib/destinations";
import { COORDS, travelEstimate, fmtHours, costEstimate, similarDestinations } from "@/lib/destInfo";
import { useAppPrefs } from "@/lib/prefs";
import ClimateChart from "./ClimateChart";

export const DEST_TINTS: Record<string, string> = {
  strand: "linear-gradient(150deg, #1B8C8C 0%, #0F4C5C 100%)",
  natur: "linear-gradient(150deg, #2F7D6B 0%, #133F45 100%)",
  stadt: "linear-gradient(150deg, #4A5F8C 0%, #1D2B4A 100%)",
  kultur: "linear-gradient(150deg, #6F5FA8 0%, #2B2550 100%)",
  roadtrip: "linear-gradient(150deg, #C2683F 0%, #4A2A20 100%)",
  wellness: "linear-gradient(150deg, #B85A7A 0%, #4A2236 100%)",
};

export function Flag({ iso2, size = 20 }: { iso2: string; size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`https://flagcdn.com/40x30/${iso2}.png`} alt="" width={size} height={Math.round(size * 0.75)}
      style={{ display: "inline-block", borderRadius: 3, boxShadow: "0 0 0 1px rgba(0,0,0,0.12)", flexShrink: 0 }} />
  );
}

// Detailansicht eines Reiseziels aus dem eingebauten Reiseführer
export default function DestinationSheet({ d, saved, onToggleSave, onAddToTrip, onPlan, onClose, onOpenOther, inCompare, onToggleCompare }: { d: Destination; saved: boolean; onToggleSave: () => void; onAddToTrip: () => void; onPlan: () => void; onClose: () => void; onOpenOther?: (d: Dest) => void; inCompare?: boolean; onToggleCompare?: () => void }) {
  const m = metaOf(d);
  const { prefs } = useAppPrefs();
  const coords = COORDS[d.id];
  const trip = travelEstimate(coords, prefs.heimat);
  const cost = costEstimate(d, prefs.heimat);
  const similar = similarDestinations(d);
  const facts = [
    m.budget === 1 ? "€ günstig" : m.budget === 2 ? "€€ mittel" : "€€€ gehoben",
    m.familie ? "familienfreundlich" : "eher für Erwachsene",
  ];
  const h3 = { fontFamily: FONT_DISPLAY, fontSize: 17, fontWeight: 800, margin: "0 0 8px" } as const;
  return (
    <Sheet title={d.name} onClose={onClose}>
      <div style={{ position: "relative", borderRadius: 22, overflow: "hidden", background: DEST_TINTS[d.kategorie] || DEST_TINTS.strand, color: "#FFFFFF", padding: "18px 18px 16px", marginBottom: 16 }}>
        <span aria-hidden className="floaty" style={{ position: "absolute", right: 14, top: 12, display: "flex" }}><Spot name={d.kategorie} size={72} /></span>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700 }}>
          <Flag iso2={d.iso2} /> {d.land}
        </div>
        <p style={{ fontSize: 15, lineHeight: 1.5, margin: "10px 0 0", maxWidth: "72%" }}>{d.kurz}</p>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 12, fontSize: 13, fontWeight: 700, background: "rgba(255,255,255,0.18)", padding: "6px 10px", borderRadius: 99 }}>
          <CalendarDays size={15} /> Beste Reisezeit: {d.reisezeit}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {facts.map((f) => <span key={f} style={{ fontSize: 12, fontWeight: 700, background: "rgba(255,255,255,0.14)", padding: "4px 9px", borderRadius: 99 }}>{f}</span>)}
        </div>
      </div>

      <h3 style={{ fontFamily: FONT_DISPLAY, fontSize: 17, fontWeight: 800, margin: "0 0 8px" }}>Highlights</h3>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 16 }}>
        {d.highlights.map((h) => (
          <div key={h.name} style={{ display: "flex", alignItems: "center", gap: 12, padding: "6px 0" }}>
            <Spot name={h.art === "mustdo" ? "mustdo" : "ideen"} size={36} />
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>{h.name}</span>
              <span style={{ display: "block", fontSize: 13, color: "var(--muted)" }}>{h.info}</span>
            </span>
          </div>
        ))}
      </div>

      <h3 style={{ fontFamily: FONT_DISPLAY, fontSize: 17, fontWeight: 800, margin: "0 0 8px" }}>Typisch probieren</h3>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        {d.essen.map((e) => (
          <span key={e} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 12px", borderRadius: 99, background: "var(--accent-soft)", color: "var(--accent)", fontSize: 13.5, fontWeight: 700 }}>
            {e}
          </span>
        ))}
      </div>

      <div style={{ display: "flex", gap: 10, padding: 12, borderRadius: 16, background: "var(--bg2)", fontSize: 14, lineHeight: 1.45, marginBottom: 18 }}>
        <Lightbulb size={18} color="var(--gold)" style={{ flexShrink: 0, marginTop: 2 }} />
        <span>{d.tipp}</span>
      </div>

      {coords && (
        <>
          <h3 style={h3}>Klima</h3>
          <div style={{ marginBottom: 18 }}><ClimateChart lat={coords[0]} lon={coords[1]} best={m.monate} /></div>
        </>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 18 }}>
        {trip && (
          <div style={{ padding: 12, borderRadius: 16, background: "var(--bg2)" }}>
            <div style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--muted)" }}>Anreise</div>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 17, marginTop: 2 }}>{trip.mode === "Flug" ? "✈️" : "🚗"} {fmtHours(trip.hours)}</div>
            <div style={{ fontSize: 12.5, color: "var(--sub)" }}>{trip.mode === "Flug" ? "Flugzeit" : "Fahrzeit"} · ca. {trip.km.toLocaleString("de-DE")} km ab {trip.from}</div>
          </div>
        )}
        <div style={{ padding: 12, borderRadius: 16, background: "var(--bg2)" }}>
          <div style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--muted)" }}>Kosten</div>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 17, marginTop: 2 }}>{cost.min.toLocaleString("de-DE")}–{cost.max.toLocaleString("de-DE")} €</div>
          <div style={{ fontSize: 12.5, color: "var(--sub)" }}>pro Person & Woche inkl. Anreise (grob geschätzt)</div>
        </div>
      </div>
      {!prefs.heimat && <p style={{ fontSize: 12, color: "var(--muted)", margin: "-10px 0 16px" }}>Tipp: Im Profil deinen Wohnort eintragen – dann rechnet die Anreise ab dort.</p>}

      {onOpenOther && similar.length > 0 && (
        <>
          <h3 style={h3}>Ähnliche Ziele</h3>
          <div className="hscroll" style={{ gap: 8, marginBottom: 18 }}>
            {similar.map((x) => (
              <button key={x.id} onClick={() => onOpenOther(x)} style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "8px 12px 8px 8px", borderRadius: 14, border: "1px solid var(--line)", background: "var(--card2)", color: "var(--ink)" }}>
                <Spot name={x.kategorie} size={30} />
                <span style={{ textAlign: "left" }}>
                  <span style={{ display: "block", fontWeight: 700, fontSize: 14 }}>{x.name}</span>
                  <span style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>{x.land}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      <button onClick={onPlan} style={{ ...btnPrimary, width: "100%" }}>
        <Plus size={18} strokeWidth={2.6} /> Neue Reise daraus erstellen
      </button>
      <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
        <button onClick={onToggleSave} aria-pressed={saved} style={{ ...btnSecondary, flex: 1, color: saved ? "var(--heart)" : "var(--ink)" }}>
          <Heart size={18} fill={saved ? "var(--heart)" : "none"} /> {saved ? "Gemerkt" : "Merken"}
        </button>
        <button onClick={onAddToTrip} style={{ ...btnSecondary, flex: 1 }}>
          <FolderPlus size={18} /> Zu Reise
        </button>
      </div>
      {onToggleCompare && (
        <button onClick={onToggleCompare} aria-pressed={inCompare} style={{ ...btnSecondary, width: "100%", marginTop: 10, color: inCompare ? "var(--aqua)" : "var(--ink)" }}>
          ⚖️ {inCompare ? "Im Vergleich ✓" : "Vergleichen"}
        </button>
      )}
      <p style={{ fontSize: 12, color: "var(--muted)", textAlign: "center", margin: "12px 0 0" }}>
        Infos aus dem eingebauten Reiseführer – vor der Reise bitte aktuelle Bestimmungen prüfen.
      </p>
    </Sheet>
  );
}
