"use client";

import { useState, useEffect, useMemo } from "react";
import { useTripStops } from "@/lib/useTripStops";
import { getDayDetail } from "@/lib/weather";
import { hintForWeather } from "@/lib/packingHints";
import { todayISO } from "@/lib/dateUtils";
import { STYLE } from "@/lib/style";
import { CloudSun } from "lucide-react";

// Schaut sich das Wetter am nächsten bevorstehenden Ort an (heute oder der nächste Tag
// mit Koordinaten) und zeigt bei Bedarf einen kurzen Packliste-Hinweis.
export default function WeatherPackingHint({ projectId }: { projectId: string }) {
  const { stops, loading } = useTripStops(projectId);
  const [hint, setHint] = useState<string | null>(null);

  const nextStop = useMemo(() => {
    const today = todayISO();
    return stops.find((s) => s.lat && s.lon && ((s.departure && s.departure >= today) || (s.arrival && s.arrival >= today)));
  }, [stops]);

  useEffect(() => {
    if (!nextStop) { setHint(null); return; }
    let cancelled = false;
    const date = (nextStop.arrival && nextStop.arrival >= todayISO() ? nextStop.arrival : nextStop.departure) || todayISO();
    getDayDetail(parseFloat(nextStop.lat), parseFloat(nextStop.lon), date).then((detail) => {
      if (cancelled || detail.error || detail.periods.length === 0) { setHint(null); return; }
      const tempMax = Math.max(...detail.periods.map((p) => p.temp));
      const counts: Record<number, number> = {};
      detail.periods.forEach((p) => { counts[p.code] = (counts[p.code] || 0) + 1; });
      const mainCode = Number(Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]);
      setHint(hintForWeather(mainCode, tempMax));
    });
    return () => { cancelled = true; };
  }, [nextStop]);

  if (loading || !hint) return null;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, background: "var(--soft, #D9EBE1)", borderRadius: 12, padding: "12px 14px", fontSize: 13.5, color: STYLE.ink }}>
      <CloudSun size={17} style={{ flexShrink: 0 }} />
      <span>{hint}</span>
    </div>
  );
}
