"use client";

import { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import atlas from "world-atlas/countries-110m.json";
import { numericToIso2, countryName, STATUS_COLOR, type Welt } from "@/lib/welt";
import { Plus, Minus } from "lucide-react";

// Weltkarte als SVG: Länder je Status eingefärbt, antippen öffnet das Land.
const W = 960, H = 500;
const topo = atlas as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
const FEATURES = (feature(topo, topo.objects.countries) as unknown as GeoJSON.FeatureCollection<GeoJSON.Geometry, { name: string }>).features
  .filter((f) => f.properties.name !== "Antarctica");

export default function WorldMap({ welt, onPick, compact }: { welt: Welt; onPick: (iso2: string) => void; compact?: boolean }) {
  const [zoom, setZoom] = useState(1);
  const paths = useMemo(() => {
    const projection = geoNaturalEarth1().fitExtent([[4, 4], [W - 4, H - 4]], { type: "FeatureCollection", features: FEATURES } as GeoJSON.FeatureCollection);
    const path = geoPath(projection);
    return FEATURES.map((f) => ({ iso2: numericToIso2(f.id as string), d: path(f) || "", name: f.properties.name }));
  }, []);

  return (
    <div style={{ position: "relative", borderRadius: 20, border: "1px solid var(--line)", background: "color-mix(in srgb, #3E8FE0 16%, var(--card))", overflow: "hidden" }}>
      <div style={{ overflow: "auto", WebkitOverflowScrolling: "touch", maxHeight: zoom > 1 ? 420 : undefined }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: `${zoom * 100}%`, height: "auto" }} role="img" aria-label="Weltkarte">
          {paths.map((p, i) => {
            const st = p.iso2 ? welt[p.iso2]?.status : undefined;
            return (
              <path key={i} d={p.d} onClick={() => p.iso2 && onPick(p.iso2)}
                fill={st ? STATUS_COLOR[st] : "color-mix(in srgb, var(--ink) 26%, transparent)"} fillOpacity={st ? 1 : 0.9}
                stroke="var(--bg)" strokeWidth={0.6 / zoom} style={{ cursor: p.iso2 ? "pointer" : "default", transition: "fill 0.2s" }}>
                <title>{p.iso2 ? countryName(p.iso2) : p.name}</title>
              </path>
            );
          })}
        </svg>
      </div>
      {!compact && <div style={{ position: "absolute", right: 10, bottom: 10, display: "flex", flexDirection: "column", gap: 6 }}>
        {[{ i: <Plus size={17} />, f: () => setZoom((z) => Math.min(4, z + 1)), l: "Vergrößern" }, { i: <Minus size={17} />, f: () => setZoom((z) => Math.max(1, z - 1)), l: "Verkleinern" }].map((b) => (
          <button key={b.l} onClick={b.f} aria-label={b.l} style={{ width: 36, height: 36, borderRadius: "50%", border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "var(--shadow)" }}>{b.i}</button>
        ))}
      </div>}
    </div>
  );
}
