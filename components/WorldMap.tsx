"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import atlas from "world-atlas/countries-110m.json";
import { numericToIso2, countryName, STATUS_COLOR, type Welt, type Regionen } from "@/lib/welt";
import { Plus, Minus } from "lucide-react";

// Weltkarte als SVG: Länder je Status eingefärbt, antippen öffnet das Land.
const W = 960, H = 500;
const topo = atlas as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
type Feat = GeoJSON.Feature<GeoJSON.Geometry, { name: string }>;
// Überseegebiete abtrennen, damit z. B. „Frankreich“ nicht auch Französisch-Guayana einfärbt
const OVERSEAS: { from: string; to: string; name: string; test: (lon: number, lat: number) => boolean }[] = [
  { from: "250", to: "254", name: "French Guiana", test: (lon) => lon < -30 }, // Frankreich -> Französisch-Guayana
  { from: "578", to: "744", name: "Svalbard", test: (_lon, lat) => lat > 74 }, // Norwegen -> Spitzbergen
];
function splitOverseas(features: Feat[]): Feat[] {
  const out: Feat[] = [];
  for (const f of features) {
    const rule = OVERSEAS.filter((o) => o.from === f.id);
    if (!rule.length || f.geometry.type !== "MultiPolygon") { out.push(f); continue; }
    const main: GeoJSON.Position[][][] = [];
    const extra = new Map<string, GeoJSON.Position[][][]>();
    for (const poly of f.geometry.coordinates) {
      const [lon, lat] = poly[0][0];
      const r = rule.find((o) => o.test(lon, lat));
      if (r) extra.set(r.to, [...(extra.get(r.to) || []), poly]); else main.push(poly);
    }
    out.push({ ...f, geometry: { type: "MultiPolygon", coordinates: main } });
    extra.forEach((coords, id) => out.push({ type: "Feature", id, properties: { name: rule.find((o) => o.to === id)!.name }, geometry: { type: "MultiPolygon", coordinates: coords } }));
  }
  return out;
}
const FEATURES = splitOverseas((feature(topo, topo.objects.countries) as unknown as GeoJSON.FeatureCollection<GeoJSON.Geometry, { name: string }>).features
  .filter((f) => f.properties.name !== "Antarctica"));

export default function WorldMap({ welt, regionen = {}, onPick, onPickRegion, compact }: { welt: Welt; regionen?: Regionen; onPick: (iso2: string, at?: [number, number]) => void; onPickRegion?: (key: string) => void; compact?: boolean }) {
  const [zoom, setZoom] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const prevZoom = useRef(1);
  // Beim Zoomen die Bildmitte beibehalten (sonst springt die Ansicht nach Amerika)
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || prevZoom.current === zoom) return;
    const f = zoom / prevZoom.current;
    const cx = el.scrollLeft + el.clientWidth / 2, cy = el.scrollTop + el.clientHeight / 2;
    if (prevZoom.current === 1) {
      // erster Zoom: auf Europa ausrichten
      el.scrollLeft = el.scrollWidth * 0.5 - el.clientWidth / 2;
      el.scrollTop = el.scrollHeight * 0.22 - el.clientHeight / 2;
    } else {
      el.scrollLeft = cx * f - el.clientWidth / 2;
      el.scrollTop = cy * f - el.clientHeight / 2;
    }
    prevZoom.current = zoom;
  }, [zoom]);
  const { paths, project } = useMemo(() => {
    const projection = geoNaturalEarth1().fitExtent([[4, 4], [W - 4, H - 4]], { type: "FeatureCollection", features: FEATURES } as GeoJSON.FeatureCollection);
    const path = geoPath(projection);
    return { paths: FEATURES.map((f) => ({ iso2: numericToIso2(f.id as string), d: path(f) || "", name: f.properties.name })), project: projection };
  }, []);

  return (
    <div style={{ position: "relative", borderRadius: 20, border: "1px solid var(--line)", background: "color-mix(in srgb, #3E8FE0 16%, var(--card))", overflow: "hidden" }}>
      <div ref={box} style={{ overflow: "auto", WebkitOverflowScrolling: "touch", maxHeight: zoom > 1 ? 420 : undefined }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: `${zoom * 100}%`, height: "auto" }} role="img" aria-label="Weltkarte">
          {paths.map((p, i) => {
            const st = p.iso2 ? welt[p.iso2]?.status : undefined;
            return (
              <path key={i} d={p.d} onClick={(e) => {
                if (!p.iso2) return;
                // angetippte Stelle in Koordinaten umrechnen (für „Was liegt hier?“)
                const svg = (e.currentTarget as SVGPathElement).ownerSVGElement!;
                const r = svg.getBoundingClientRect();
                const inv = project.invert?.([((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]);
                onPick(p.iso2, inv ? [inv[1], inv[0]] : undefined);
              }}
                fill={st ? STATUS_COLOR[st] : "color-mix(in srgb, var(--ink) 26%, transparent)"} fillOpacity={st ? 1 : 0.9}
                stroke="var(--bg)" strokeWidth={0.6 / zoom} style={{ cursor: p.iso2 ? "pointer" : "default", transition: "fill 0.2s" }}>
                <title>{p.iso2 ? countryName(p.iso2) : p.name}</title>
              </path>
            );
          })}
          {/* Regionen & Orte als Punkte */}
          {Object.entries(regionen).map(([k, r]) => {
            const pt = project([r.lon, r.lat]);
            if (!pt) return null;
            const rad = (compact ? 4 : 5.5) / Math.sqrt(zoom);
            return (
              <circle key={k} cx={pt[0]} cy={pt[1]} r={r.typ === "Stadt" ? rad * 0.85 : rad} fill={r.typ === "Stadt" ? "#FFFFFF" : STATUS_COLOR[r.status]} stroke={r.typ === "Stadt" ? STATUS_COLOR[r.status] : "#FFFFFF"} strokeWidth={(r.typ === "Stadt" ? 2.4 : 1.4) / Math.sqrt(zoom)} onClick={(e) => { e.stopPropagation(); onPickRegion?.(k); }} style={{ cursor: "pointer" }}>
                <title>{r.name}</title>
              </circle>
            );
          })}
        </svg>
      </div>
      {!compact && <div style={{ position: "absolute", right: 10, bottom: 10, display: "flex", flexDirection: "column", gap: 6 }}>
        {[{ i: <Plus size={17} />, f: () => setZoom((z) => Math.min(6, z + 1)), l: "Vergrößern" }, { i: <Minus size={17} />, f: () => setZoom((z) => Math.max(1, z - 1)), l: "Verkleinern" }].map((b) => (
          <button key={b.l} onClick={b.f} aria-label={b.l} style={{ width: 36, height: 36, borderRadius: "50%", border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "var(--shadow)" }}>{b.i}</button>
        ))}
      </div>}
    </div>
  );
}
