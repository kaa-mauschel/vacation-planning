"use client";

import { useState, useEffect } from "react";
import { useTripStops } from "@/lib/useTripStops";
import { getDayDetail, datesBetween, weatherInfo, type DayDetail } from "@/lib/weather";
import { STYLE, cardStyle } from "@/lib/style";
import { guessFlag } from "@/lib/types";
import { CloudSun } from "lucide-react";
import { todayISO } from "@/lib/dateUtils";

function fmtDay(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" });
}

function DayRow({ detail }: { detail: DayDetail }) {
  if (detail.error || detail.periods.length === 0) {
    return (
      <div style={{ padding: "8px 10px", background: STYLE.paperDim, borderRadius: 9, fontSize: 12, color: "var(--faint)" }}>
        {fmtDay(detail.date)}: keine Daten
      </div>
    );
  }
  return (
    <div style={{ padding: "9px 10px", background: STYLE.paperDim, borderRadius: 9 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
        <span style={{ fontSize: 12.5, fontWeight: 700 }}>{fmtDay(detail.date)}</span>
        {!detail.isForecast && (
          <span style={{ fontSize: 10, color: "var(--faint)", fontWeight: 600 }} title="Erfahrungswert der letzten 3 Jahre, echte Vorhersage gibt's erst ~2 Wochen vorher">
            Ø Erfahrungswert
          </span>
        )}
      </div>
      <div style={{ display: "flex", gap: 6, overflowX: "auto" }}>
        {detail.periods.map((p) => {
          const info = weatherInfo(p.code);
          return (
            <div key={p.key} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, background: "var(--field)", borderRadius: 8, padding: "7px 9px", minWidth: 62, flexShrink: 0 }}>
              <span style={{ fontSize: 10, color: "var(--muted)", fontWeight: 600 }}>{p.label}</span>
              <span style={{ fontSize: 18 }}>{info.icon}</span>
              <span style={{ fontFamily: "inherit", fontSize: 12.5, fontWeight: 700 }}>{p.temp}°</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StopWeather({ stop }: { stop: any }) {
  const [details, setDetails] = useState<DayDetail[] | null>(null);

  // Jeder Tag zwischen Ankunft und Abfahrt (bei einer Unterkunft normalerweise mehrere,
  // bei einem Zwischenstopp mit Ankunfts- UND Abfahrtstag genau diese zwei, sonst nur der
  // eine bekannte Tag) – bereits vergangene Tage werden rausgefiltert, die braucht man
  // beim Wetter nicht mehr.
  const today = todayISO();
  const dates = (stop.arrival && stop.departure
    ? datesBetween(stop.arrival, stop.departure)
    : [stop.departure || stop.arrival].filter(Boolean)
  ).filter((d: string) => d >= today);

  useEffect(() => {
    let cancelled = false;
    setDetails(null);
    Promise.all(dates.map((d: string) => getDayDetail(parseFloat(stop.lat), parseFloat(stop.lon), d))).then((res) => {
      if (!cancelled) setDetails(res);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stop.lat, stop.lon, stop.arrival, stop.departure]);

  if (dates.length === 0) return null; // Ort liegt komplett in der Vergangenheit

  return (
    <div style={cardStyle}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <span style={{
          width: 24, height: 24, borderRadius: "50%", background: STYLE.accent, color: "#fff", fontSize: 12, fontWeight: 700,
          display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontFamily: "inherit",
        }}>
          {stop.listNumber}
        </span>
        <span style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 16 }}>
          {stop.country ? guessFlag(stop.country) : ""} {stop.symbol || ""} {stop.name}
        </span>
      </div>

      {details === null ? (
        <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>Lädt…</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {details.map((d) => <DayRow key={d.date} detail={d} />)}
        </div>
      )}
    </div>
  );
}

export default function WeatherTab({ projectId }: { projectId: string }) {
  const { stops, loading } = useTripStops(projectId);
  const geoStops = stops.filter((s) => s.lat && s.lon);

  if (loading) return <p style={{ color: "var(--muted)", fontSize: 14 }}>Lädt…</p>;

  if (geoStops.length === 0) {
    return (
      <div style={{ ...cardStyle, textAlign: "center", padding: "28px 20px", color: "var(--faint)" }}>
        <CloudSun size={30} style={{ opacity: 0.6, marginBottom: 8 }} />
        <p style={{ fontSize: 14, margin: 0, color: STYLE.ink }}>
          Noch keine Orte mit Koordinaten – trag bei Unterkünften oder Route-Etappen Koordinaten ein
          (Button "Koordinaten finden" bzw. "berechnen"), dann erscheint hier das Wetter.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <p style={{ fontSize: 12.5, color: "var(--muted)", margin: 0 }}>
        Morgens · Mittags · Nachmittags · Abends · Nachts. Für Tage in den nächsten ~2 Wochen: echte
        Vorhersage. Für weiter entfernte Tage: Ø-Erfahrungswert der letzten 3 Jahre.
      </p>
      {geoStops.map((stop) => (
        <StopWeather key={stop.id} stop={stop} />
      ))}
    </div>
  );
}
