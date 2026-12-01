"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/useUser";
import { useAppPrefs } from "@/lib/prefs";
import { useProjects, tripStatus } from "@/lib/useProjects";
import { supabase } from "@/lib/supabaseClient";
import { DESTINATIONS } from "@/lib/destinations";
import { unentdeckt } from "@/lib/personalize";
import { toIso2, countryName, flagEmoji, allCountries, weltStats, STATUS_COLOR, STATUS_LABEL, regionKey, searchRegions, reverseRegion, searchCities, isCity, type Welt, type WeltEntry, type WeltStatus, type Regionen, type RegionEntry, type RegionHit } from "@/lib/welt";
import AppNav from "@/components/AppNav";
import Sheet from "@/components/Sheet";
import Spot from "@/components/Illustrations";
import { STYLE, cardStyle, btnPrimary, inputStyle, labelStyle, FONT_DISPLAY } from "@/lib/style";
import { mainPad, pageBottom } from "@/components/ui";
import { ChevronLeft, Search } from "lucide-react";

const WorldMap = dynamic(() => import("@/components/WorldMap"), { ssr: false, loading: () => <div className="skeleton" style={{ height: 220, borderRadius: 20 }} /> });

// Meine Welt: Länder als besucht, ♥ geliebt oder „will ich hin“ markieren.
// Fließt in alle Empfehlungen und den KI-Assistenten ein.
export default function WeltPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const { prefs, loaded, save } = useAppPrefs();
  const { trips } = useProjects(!!user);
  const [pick, setPick] = useState<string | null>(null);
  const [tapAt, setTapAt] = useState<[number, number] | null>(null);
  const [q, setQ] = useState("");
  const [imported, setImported] = useState(0);
  const did = useRef(false);
  const welt: Welt = useMemo(() => prefs.welt || {}, [prefs.welt]);
  const regionen: Regionen = useMemo(() => prefs.weltRegionen || {}, [prefs.weltRegionen]);
  const [pickRegion, setPickRegion] = useState<{ key: string; draft?: RegionEntry } | null>(null);

  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [loading, user, router]);

  // Vergangene Reisen als Pins übernehmen (Unterkünfte & Etappenziele) – nicht als ganze Länder.
  // Früher automatisch markierte Länder (aus Reisen oder Regionen) werden dabei in Pins umgewandelt.
  useEffect(() => {
    if (!loaded || did.current) return;
    did.current = true;
    (async () => {
      const past = trips.filter((t) => tripStatus(t.project) === "vergangen");
      const ign = new Set(prefs.weltIgnoriert || []);
      const nextW: Welt = { ...welt };
      const nextR: Regionen = { ...regionen };
      let changed = false, n = 0;
      // alte Automatik-Länder entfernen
      Object.entries(nextW).forEach(([iso, e]) => { if (e.auto || e.ausRegion) { delete nextW[iso]; changed = true; } });
      if (past.length) {
        const ids = past.map((t) => t.project.id);
        const { data } = await supabase.from("items").select("project_id, section, data, position").in("project_id", ids).in("section", ["unterkunft", "route"]);
        const homes = new Set<string>([String(prefs.heimat?.name || "").toLowerCase()]);
        // Startort der ersten Etappe je Reise ist meist das Zuhause
        ids.forEach((id) => { const first = (data || []).filter((r: any) => r.project_id === id && r.section === "route").sort((a: any, b: any) => a.position - b.position)[0]; if (first?.data?.from) homes.add(String(first.data.from).toLowerCase()); });
        (data || []).forEach((r: any) => {
          const year = Number((past.find((t) => t.project.id === r.project_id)?.project.end_date || "").slice(0, 4)) || undefined;
          const d = r.data || {};
          const place = r.section === "unterkunft" ? { name: d.station, lat: d.lat, lon: d.lon, land: toIso2(d.country) } : { name: d.to, lat: d.toLat, lon: d.toLon, land: toIso2(d.toCountry) };
          if (!place.name || !place.lat || !place.land || homes.has(String(place.name).toLowerCase())) return;
          const key = regionKey(place.land, place.name);
          if (ign.has(key)) return;
          if (!nextR[key]) { nextR[key] = { name: place.name, land: place.land, lat: parseFloat(place.lat), lon: parseFloat(place.lon), typ: "Ort", status: "besucht", ...(year ? { jahr: year } : {}), auto: true }; n++; changed = true; }
          else if (year && nextR[key].status !== "will" && (!nextR[key].jahr || year > nextR[key].jahr!)) { nextR[key] = { ...nextR[key], jahr: year }; changed = true; }
        });
      }
      if (changed) { await save({ ...prefs, welt: nextW, weltRegionen: nextR }); if (n) setImported(n); }
    })().catch(() => {});
  }, [loaded, trips, welt, regionen, prefs, save]);

  const setEntry = async (iso: string, e: WeltEntry | null) => {
    const next = { ...welt };
    const removed = !e && !!next[iso];
    if (e) next[iso] = { ...e }; else delete next[iso];
    // Entfernt? Dann nicht wieder automatisch aus vergangenen Reisen eintragen; Regionen des Landes gehen mit
    const ign = new Set(prefs.weltIgnoriert || []);
    if (removed) ign.add(iso); else if (e) ign.delete(iso);
    const nextR = removed ? Object.fromEntries(Object.entries(regionen).filter(([, r]) => r.land !== iso)) : regionen;
    await save({ ...prefs, welt: next, weltRegionen: nextR, weltIgnoriert: Array.from(ign) });
  };

  // Region/Stadt speichern – setzt nur einen Pin, das Land selbst bleibt unverändert
  const setRegion = async (key: string, e: RegionEntry | null) => {
    const nextR = { ...regionen };
    const ign = new Set(prefs.weltIgnoriert || []);
    if (e) { nextR[key] = { ...e, auto: undefined }; ign.delete(key); }
    else { if (nextR[key]?.auto) ign.add(key); delete nextR[key]; }
    await save({ ...prefs, weltRegionen: nextR, weltIgnoriert: Array.from(ign) });
  };

  const stats = weltStats(welt, regionen);
  const all = useMemo(() => allCountries(), []);
  const hits = q.trim().length >= 2 ? all.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : [];
  const [cityHits, setCityHits] = useState<RegionHit[]>([]);
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setCityHits([]); return; }
    let a = true;
    const h = setTimeout(() => searchCities(t).then((r) => a && setCityHits(r)), 600);
    return () => { a = false; clearTimeout(h); };
  }, [q]);
  const group = (st: WeltStatus) => Object.entries(welt).filter(([, e]) => e.status === st).sort((a, b) => countryName(a[0]).localeCompare(countryName(b[0]), "de"));

  if (loading || !user) return <div style={{ minHeight: "100vh", background: STYLE.paperDim }}><AppNav /></div>;

  return (
    <div style={{ minHeight: "100vh", background: STYLE.paperDim, paddingBottom: pageBottom }}>
      <main style={{ ...mainPad, paddingTop: "calc(16px + env(safe-area-inset-top))" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <button onClick={() => router.push("/reisen")} aria-label="Zurück zu Meine Reisen" style={{ width: 42, height: 42, borderRadius: "50%", border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center" }}><ChevronLeft size={20} /></button>
          <h1 style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 28, margin: 0 }}>Meine Welt</h1>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginBottom: 12 }}>
          {[{ v: stats.besucht, l: stats.regionen || stats.staedte ? `Länder${stats.regionen ? ` · ${stats.regionen} Regionen` : ""}${stats.staedte ? ` · ${stats.staedte} ${stats.staedte === 1 ? "Stadt" : "Städte"}` : ""}` : `Länder · ${stats.prozent} %`, c: STATUS_COLOR.besucht }, { v: stats.herzen, l: "mit Herz", c: STATUS_COLOR.liebe }, { v: stats.will, l: "Wunschziele", c: STATUS_COLOR.will }].map((s) => (
            <div key={s.l} style={{ ...cardStyle, padding: "12px 8px", textAlign: "center" }}>
              <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 24, color: s.c }}>{s.v}</div>
              <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>{s.l}</div>
            </div>
          ))}
        </div>

        <WorldMap welt={welt} regionen={regionen} onPick={(iso, at) => { setTapAt(at || null); setPick(iso); }} onPickRegion={(key) => setPickRegion({ key })} />
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12.5, color: "var(--sub)", margin: "8px 2px 0" }}>
          {(Object.keys(STATUS_LABEL) as WeltStatus[]).map((st) => <span key={st} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 5, background: STATUS_COLOR[st] }} /> {STATUS_LABEL[st]}</span>)}
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>📍 Pin = Stadt/Region (Land eingefärbt = viel gesehen)</span>
          <span style={{ color: "var(--muted)" }}>Suche oben oder Land antippen – Städte, Regionen & Inseln werden als Pin gesetzt</span>
        </div>
        {imported > 0 && <p style={{ fontSize: 13, color: "var(--aqua)", margin: "10px 2px 0" }}>✓ {imported} {imported === 1 ? "Ort" : "Orte"} aus deinen vergangenen Reisen als Pins übernommen – vergib jetzt deine Herzen.</p>}

        <div style={{ position: "relative", marginTop: 16 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, height: 48, borderRadius: 24, padding: "0 16px", background: "var(--card)", border: "1px solid var(--line)" }}>
            <Search size={17} color="var(--muted)" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Land, Region, Insel oder Stadt suchen" aria-label="Land, Region, Insel oder Stadt suchen" style={{ flex: 1, border: "none", background: "transparent", color: "var(--ink)", fontSize: 15, outline: "none" }} />
          </label>
          {(hits.length > 0 || cityHits.length > 0) && (
            <div style={{ ...cardStyle, padding: 6, marginTop: 6 }}>
              {cityHits.map((c) => {
                const k = regionKey(c.land, c.name);
                const ex = regionen[k];
                return (
                  <button key={k} onClick={() => { setPickRegion({ key: k, draft: ex || { ...c, status: "besucht" } }); setQ(""); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: 10, border: "none", background: "none", color: "var(--ink)", fontSize: 15, textAlign: "left" }}>
                    <span style={{ fontSize: 20 }}>{placeIcon(c.typ)}</span> {c.name} <span style={{ fontSize: 13, color: "var(--muted)" }}>{c.typ} · {flagEmoji(c.land)} {countryName(c.land)}</span>
                    {ex && <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 800, color: STATUS_COLOR[ex.status] }}>{STATUS_LABEL[ex.status]}</span>}
                  </button>
                );
              })}
              {hits.map((c) => (
                <button key={c.iso2} onClick={() => { setTapAt(null); setPick(c.iso2); setQ(""); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: 10, border: "none", background: "none", color: "var(--ink)", fontSize: 15, textAlign: "left" }}>
                  <span style={{ fontSize: 20 }}>{flagEmoji(c.iso2)}</span> {c.name}
                  {welt[c.iso2] && <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 800, color: STATUS_COLOR[welt[c.iso2].status] }}>{STATUS_LABEL[welt[c.iso2].status]}</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        {(["liebe", "besucht", "will"] as WeltStatus[]).map((st) => {
          const list = group(st);
          const regs = Object.entries(regionen).filter(([, r]) => r.status === st).sort((a, b) => a[1].name.localeCompare(b[1].name, "de"));
          if (!list.length && !regs.length) return null;
          return (
            <section key={st} style={{ marginTop: 18 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--muted)", marginBottom: 8 }}>{STATUS_LABEL[st]} ({list.length + regs.length})</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {list.map(([iso, e]) => (
                  <button key={iso} onClick={() => setPick(iso)} style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 36, padding: "0 12px", borderRadius: 99, border: `1px solid color-mix(in srgb, ${STATUS_COLOR[st]} 50%, transparent)`, background: `color-mix(in srgb, ${STATUS_COLOR[st]} 14%, var(--card))`, color: "var(--ink)", fontSize: 13.5, fontWeight: 700 }}>
                    {flagEmoji(iso)} {countryName(iso)}{e.jahr ? <span style={{ color: "var(--muted)", fontWeight: 600 }}>· {e.jahr}</span> : null}{e.wieder === "nein" ? " 👎" : ""}
                  </button>
                ))}
                {regs.map(([k, r]) => (
                  <button key={k} onClick={() => setPickRegion({ key: k })} style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 36, padding: "0 12px", borderRadius: 99, border: `1px dashed color-mix(in srgb, ${STATUS_COLOR[st]} 60%, transparent)`, background: "var(--card)", color: "var(--ink)", fontSize: 13.5, fontWeight: 700 }}>
                    {placeIcon(r.typ)} {r.name} <span style={{ color: "var(--muted)", fontWeight: 600 }}>{flagEmoji(r.land)}{r.jahr ? ` · ${r.jahr}` : ""}</span>{r.wieder === "nein" ? " 👎" : ""}
                  </button>
                ))}
              </div>
            </section>
          );
        })}

        <Unentdeckt onOpen={(id) => router.push(`/entdecken?ziel=${id}`)} />

        {!Object.keys(welt).length && (
          <div style={{ ...cardStyle, display: "flex", gap: 12, alignItems: "center", marginTop: 18 }}>
            <Spot name="karte" size={46} />
            <span style={{ fontSize: 14, color: "var(--sub)", lineHeight: 1.5 }}>Tippe auf der Karte die Länder an, in denen du schon warst. Mit ♥ zeigst du, was du besonders liebst – dann schlägt dir die App dort und Ähnliches öfter vor, auch „Mal wieder?“.</span>
          </div>
        )}
      </main>

      {pick && <CountrySheet iso={pick} entry={welt[pick]} regionen={regionen} tapAt={tapAt} onSave={(e) => setEntry(pick, e)} onClose={() => setPick(null)}
        onOpenRegion={(key, draft) => { setPick(null); setPickRegion({ key, draft }); }} onRemoveRegion={(key) => setRegion(key, null)} />}
      {pickRegion && (regionen[pickRegion.key] || pickRegion.draft) && (
        <RegionSheet entry={(regionen[pickRegion.key] || pickRegion.draft)!} isNew={!regionen[pickRegion.key]}
          onSave={(e) => setRegion(pickRegion.key, e)} onClose={() => setPickRegion(null)} />
      )}
      <AppNav />
    </div>
  );
}

function CountrySheet({ iso, entry, regionen, tapAt, onSave, onClose, onOpenRegion, onRemoveRegion }: { iso: string; entry?: WeltEntry; regionen: Regionen; tapAt?: [number, number] | null; onSave: (e: WeltEntry | null) => Promise<void>; onClose: () => void; onOpenRegion: (key: string, draft?: RegionEntry) => void; onRemoveRegion: (key: string) => void }) {
  const [st, setSt] = useState<WeltStatus | null>(entry?.status || null);
  const [jahr, setJahr] = useState(entry?.jahr ? String(entry.jahr) : "");
  const [wieder, setWieder] = useState<WeltEntry["wieder"]>(entry?.wieder);
  const ziele = DESTINATIONS.filter((d) => d.iso2 === iso);
  // Angetippte Stelle: welche Region/Insel liegt dort?
  const [here, setHere] = useState<RegionHit | null | undefined>(tapAt ? undefined : null);
  useEffect(() => { if (tapAt) reverseRegion(tapAt[0], tapAt[1]).then((r) => setHere(r && r.land === iso ? r : null)); }, [tapAt, iso]);
  const chip = (on: boolean, color?: string) => ({ height: 42, padding: "0 14px", borderRadius: 99, border: on ? "1px solid transparent" : "1px solid var(--line)", background: on ? (color || "var(--primary)") : "var(--field)", color: on ? "#0B1A26" : "var(--ink)", fontSize: 14, fontWeight: 800 }) as const;
  return (
    <Sheet title={`${flagEmoji(iso)} ${countryName(iso)}`} onClose={onClose}>
      {here === undefined && <p style={{ fontSize: 13, color: "var(--muted)", margin: "-8px 0 12px" }}>Schaue, was hier liegt …</p>}
      {here && (() => {
        const k = regionKey(iso, here.name);
        const ex = regionen[k];
        return (
          <button onClick={() => onOpenRegion(k, ex || { ...here, status: "besucht" })} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: 12, marginBottom: 14, borderRadius: 14, border: "1px dashed var(--soft-b)", background: "var(--bg2)", color: "var(--ink)", textAlign: "left" }}>
            <span style={{ fontSize: 22 }}>📍</span>
            <span style={{ flex: 1 }}>
              <span style={{ display: "block", fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>Hier angetippt</span>
              <span style={{ display: "block", fontWeight: 800, fontSize: 15.5 }}>{here.name} <span style={{ fontWeight: 600, color: "var(--muted)", fontSize: 13 }}>({here.typ})</span></span>
            </span>
            <span style={{ fontSize: 13, fontWeight: 800, color: ex ? STATUS_COLOR[ex.status] : "var(--aqua)" }}>{ex ? STATUS_LABEL[ex.status] : "+ eintragen"}</span>
          </button>
        );
      })()}
      <span style={labelStyle}>Ganzes Land</span>
      <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "-2px 0 8px" }}>Nur markieren, wenn du viel von {countryName(iso)} gesehen hast – einzelne Städte & Regionen trägst du unten als Pin ein.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        {(["besucht", "liebe", "will"] as WeltStatus[]).map((s) => <button key={s} onClick={() => setSt(st === s ? null : s)} aria-pressed={st === s} style={chip(st === s, STATUS_COLOR[s])}>{STATUS_LABEL[s]}</button>)}
      </div>
      {(st === "besucht" || st === "liebe") && (
        <>
          <label htmlFor="w-j" style={labelStyle}>Zuletzt dort (Jahr, optional)</label>
          <input id="w-j" inputMode="numeric" value={jahr} onChange={(e) => setJahr(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="z. B. 2019" style={{ ...inputStyle, marginBottom: 16, maxWidth: 160 }} />
          <span style={labelStyle}>Würdest du wieder hinfahren?</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
            {([["gern", "Gern wieder 😍"], ["vielleicht", "Vielleicht"], ["nein", "Eher nicht"]] as const).map(([v, l]) => <button key={v} onClick={() => setWieder(wieder === v ? undefined : v)} aria-pressed={wieder === v} style={chip(wieder === v)}>{l}</button>)}
          </div>
        </>
      )}
      {ziele.length > 0 && <p style={{ fontSize: 13, color: "var(--sub)", margin: "0 0 16px" }}>Im Reiseführer: {ziele.map((d) => d.name).join(", ")}</p>}
      <RegionPicker iso={iso} regionen={regionen} onOpen={onOpenRegion} onRemove={onRemoveRegion} />
      <button onClick={async () => { const y = Number(jahr); await onSave(st ? { status: st, ...(y > 1900 && (st !== "will") ? { jahr: y } : {}), ...(wieder && st !== "will" ? { wieder } : {}) } : null); onClose(); }} style={{ ...btnPrimary, width: "100%" }}>
        {st ? "Speichern" : entry ? "Markierung entfernen" : "Schließen"}
      </button>
      {entry && (
        <button onClick={async () => { if (window.confirm(`${countryName(iso)} wirklich entfernen?${Object.values(regionen).some((r) => r.land === iso) ? " Die eingetragenen Regionen & Städte dieses Landes werden ebenfalls entfernt." : ""}`)) { await onSave(null); onClose(); } }}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, width: "100%", marginTop: 10, height: 44, borderRadius: 99, border: "1px solid color-mix(in srgb, var(--danger) 45%, transparent)", background: "transparent", color: "var(--danger)", fontSize: 14.5, fontWeight: 700 }}>
          🗑 {countryName(iso)} entfernen
        </button>
      )}
    </Sheet>
  );
}

// Regionen & Orte eines Landes: vorhandene anzeigen, neue suchen
function RegionPicker({ iso, regionen, onOpen, onRemove }: { iso: string; regionen: Regionen; onOpen: (key: string, draft?: RegionEntry) => void; onRemove: (key: string) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<RegionHit[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setHits([]); return; }
    let a = true;
    setBusy(true);
    const h = setTimeout(() => searchRegions(t, iso).then((r) => { if (a) { setHits(r); setBusy(false); } }), 600);
    return () => { a = false; clearTimeout(h); };
  }, [q, iso]);
  const mine = Object.entries(regionen).filter(([, r]) => r.land === iso);
  return (
    <div style={{ padding: 14, borderRadius: 16, background: "var(--bg2)", marginBottom: 16 }}>
      <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 8 }}>📍 Regionen, Inseln & Städte</div>
      {mine.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
          {mine.map(([k, r]) => (
            <span key={k} style={{ display: "inline-flex", alignItems: "center", height: 32, borderRadius: 99, background: `color-mix(in srgb, ${STATUS_COLOR[r.status]} 22%, var(--card))` }}>
              <button onClick={() => onOpen(k)} style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 32, padding: "0 4px 0 11px", border: "none", background: "none", color: "var(--ink)", fontSize: 13, fontWeight: 700 }}>
                <span style={{ width: 8, height: 8, borderRadius: 4, background: STATUS_COLOR[r.status] }} /> {placeIcon(r.typ)} {r.name}
              </button>
              <button onClick={() => onRemove(k)} aria-label={`${r.name} entfernen`} style={{ width: 28, height: 32, border: "none", background: "none", color: "var(--muted)", fontSize: 15, lineHeight: 1 }}>✕</button>
            </span>
          ))}
        </div>
      )}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={iso === "it" ? "z. B. Südtirol, Sizilien, Rom" : "Region, Insel oder Stadt suchen"} aria-label="Region suchen" style={{ ...inputStyle, width: "100%" }} />
      {busy && <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "6px 0 0" }}>sucht …</p>}
      {hits.map((h) => {
        const k = regionKey(iso, h.name);
        return (
          <button key={k} onClick={() => onOpen(k, regionen[k] || { ...h, status: "besucht" })} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "9px 4px", border: "none", borderBottom: "1px solid var(--line)", background: "none", color: "var(--ink)", fontSize: 14.5, textAlign: "left" }}>
            <span style={{ flex: 1 }}>{h.name}</span><span style={{ fontSize: 12, color: "var(--muted)" }}>{h.typ}{regionen[k] ? ` · ${STATUS_LABEL[regionen[k].status]}` : ""}</span>
          </button>
        );
      })}
    </div>
  );
}

function RegionSheet({ entry, isNew, onSave, onClose }: { entry: RegionEntry; isNew: boolean; onSave: (e: RegionEntry | null) => Promise<void>; onClose: () => void }) {
  const [st, setSt] = useState<WeltStatus>(entry.status);
  const [jahr, setJahr] = useState(entry.jahr ? String(entry.jahr) : "");
  const [wieder, setWieder] = useState<WeltEntry["wieder"]>(entry.wieder);
  const chip = (on: boolean, color?: string) => ({ height: 42, padding: "0 14px", borderRadius: 99, border: on ? "1px solid transparent" : "1px solid var(--line)", background: on ? (color || "var(--primary)") : "var(--field)", color: on ? "#0B1A26" : "var(--ink)", fontSize: 14, fontWeight: 800 }) as const;
  const near = DESTINATIONS.filter((d) => d.iso2 === entry.land);
  return (
    <Sheet title={`${placeIcon(entry.typ)} ${entry.name}`} onClose={onClose}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "-8px 0 14px" }}>
        <p style={{ flex: 1, fontSize: 13.5, color: "var(--sub)", margin: 0 }}>{flagEmoji(entry.land)} {countryName(entry.land)}{isCity(entry) ? " · Städtetrip" : entry.typ ? ` · ${entry.typ}` : ""}</p>
        {!isNew && (
          <button onClick={async () => { await onSave(null); onClose(); }} style={{ height: 34, padding: "0 12px", borderRadius: 99, border: "1px solid color-mix(in srgb, var(--danger) 45%, transparent)", background: "transparent", color: "var(--danger)", fontSize: 13, fontWeight: 800 }}>
            🗑 Entfernen
          </button>
        )}
      </div>
      <span style={labelStyle}>Status</span>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        {(["besucht", "liebe", "will"] as WeltStatus[]).map((s) => <button key={s} onClick={() => setSt(s)} aria-pressed={st === s} style={chip(st === s, STATUS_COLOR[s])}>{STATUS_LABEL[s]}</button>)}
      </div>
      {st !== "will" && (
        <>
          <label htmlFor="r-j" style={labelStyle}>Zuletzt dort (Jahr, optional)</label>
          <input id="r-j" inputMode="numeric" value={jahr} onChange={(e) => setJahr(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="z. B. 2022" style={{ ...inputStyle, marginBottom: 16, maxWidth: 160 }} />
          <span style={labelStyle}>Würdest du wieder hinfahren?</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
            {([["gern", "Gern wieder 😍"], ["vielleicht", "Vielleicht"], ["nein", "Eher nicht"]] as const).map(([v, l]) => <button key={v} onClick={() => setWieder(wieder === v ? undefined : v)} aria-pressed={wieder === v} style={chip(wieder === v)}>{l}</button>)}
          </div>
        </>
      )}
      {near.length > 0 && <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 14px" }}>Ziele im Reiseführer in der Nähe werden entsprechend öfter oder seltener vorgeschlagen.</p>}
      <button onClick={async () => { const y = Number(jahr); const { jahr: _j, wieder: _w, ...base } = entry; void _j; void _w; await onSave({ ...base, status: st, ...(y > 1900 && st !== "will" ? { jahr: y } : {}), ...(wieder && st !== "will" ? { wieder } : {}) }); onClose(); }} style={{ ...btnPrimary, width: "100%" }}>{isNew ? (isCity(entry) ? "Stadt eintragen" : "Region eintragen") : "Speichern"}</button>
      {!isNew && <button onClick={async () => { await onSave(null); onClose(); }} style={{ width: "100%", marginTop: 10, height: 44, borderRadius: 99, border: "1px solid color-mix(in srgb, var(--danger) 45%, transparent)", background: "transparent", color: "var(--danger)", fontSize: 14.5, fontWeight: 700 }}>🗑 {isCity(entry) ? "Stadt entfernen" : "Region entfernen"}</button>}
    </Sheet>
  );
}

const placeIcon = (typ?: string) => (typ === "Stadt" ? "🏙️" : typ === "Insel" ? "🏝️" : typ === "Küste" ? "🏖️" : "📍");

// Noch nicht entdeckt – Empfehlungen aus dem Reiseführer, die zu dir passen
function Unentdeckt({ onOpen }: { onOpen: (id: string) => void }) {
  const { prefs } = useAppPrefs();
  const list = unentdeckt(prefs, 8);
  if (!list.length) return null;
  return (
    <section style={{ marginTop: 22 }}>
      <div style={{ fontSize: 12.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--muted)", marginBottom: 4 }}>Noch nicht entdeckt</div>
      <p style={{ fontSize: 13, color: "var(--sub)", margin: "0 0 10px" }}>Weiße Flecken auf deiner Karte, die zu dir passen:</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {list.map(({ d, reason }) => (
          <button key={d.id} onClick={() => onOpen(d.id)} className="lift" style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 12, padding: 12, textAlign: "left", color: "var(--ink)", width: "100%" }}>
            <Spot name={d.kategorie} size={40} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontWeight: 800, fontSize: 15 }}>{d.name}</span>
              <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>{flagEmoji(d.iso2)} {d.land} · {reason}</span>
            </span>
            <span style={{ color: "var(--aqua)", fontWeight: 800 }}>›</span>
          </button>
        ))}
      </div>
    </section>
  );
}
