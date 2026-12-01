"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@/lib/useUser";
import { cardStyle, STYLE, FONT_DISPLAY } from "@/lib/style";
import { Search, X, SlidersHorizontal } from "lucide-react";
import Spot, { type SpotName } from "@/components/Illustrations";
import AppNav from "@/components/AppNav";
import DestinationLayer from "@/components/DestinationLayer";
import { usePlaceSearch, PlaceRow } from "@/components/PlaceSheet";
import type { Place } from "@/lib/destInfo";
import { anreiseHours, COORDS } from "@/lib/destInfo";
import { PageHero, SectionHead, DestCard, mainPad, pageBottom } from "@/components/ui";
import { useProjects, tripStatus } from "@/lib/useProjects";
import { useMerkliste } from "@/lib/merkliste";
import { useAppPrefs } from "@/lib/prefs";
import { learnedWeights } from "@/lib/signals";
import { personalPicks, unentdeckt } from "@/lib/personalize";
import { malWiederLaender, regionNear } from "@/lib/welt";
import { DESTINATIONS, THEMES, metaOf, searchDestinations, monatName, type Destination, type Interesse } from "@/lib/destinations";

// Kategorien (gleiche Illustrationen wie auf dem Dashboard)
const DISCOVER_CATS: { id: string; label: string; spot: SpotName; match: (d: Destination) => boolean }[] = [
  { id: "strand", label: "Strände", spot: "strand", match: (d) => d.kategorie === "strand" || metaOf(d).interessen.includes("strand") },
  { id: "natur", label: "Natur", spot: "natur", match: (d) => d.kategorie === "natur" || metaOf(d).interessen.includes("natur") },
  { id: "stadt", label: "Städte", spot: "stadt", match: (d) => d.kategorie === "stadt" },
  { id: "roadtrip", label: "Roadtrips", spot: "roadtrip", match: (d) => metaOf(d).interessen.includes("roadtrip") },
  { id: "abenteuer", label: "Abenteuer", spot: "abenteuer", match: (d) => metaOf(d).interessen.includes("abenteuer") },
  { id: "wellness", label: "Wellness", spot: "wellness", match: (d) => d.kategorie === "wellness" || metaOf(d).interessen.includes("wellness") },
  { id: "kultur", label: "Kultur", spot: "kultur", match: (d) => d.kategorie === "kultur" || metaOf(d).interessen.includes("kultur") },
  { id: "familie", label: "Familie", spot: "familie", match: (d) => metaOf(d).familie },
];

const SEASONS: { id: string; label: string; months: number[] }[] = [
  { id: "fruehling", label: "Frühling", months: [3, 4, 5] },
  { id: "sommer", label: "Sommer", months: [6, 7, 8] },
  { id: "herbst", label: "Herbst", months: [9, 10, 11] },
  { id: "winter", label: "Winter", months: [12, 1, 2] },
];
const INTERESSEN: { id: Interesse; label: string }[] = [
  { id: "natur", label: "Natur" }, { id: "strand", label: "Strand" }, { id: "kultur", label: "Kultur" },
  { id: "aktiv", label: "Aktiv & Sport" }, { id: "kulinarik", label: "Kulinarik" }, { id: "wellness", label: "Erholung" },
];

type Filters = { region: "alle" | "Europa" | "Weltweit"; land: string; saison: string; budget: number; anreise: number; interessen: Interesse[]; familie: boolean };
const EMPTY: Filters = { region: "alle", land: "", saison: "", budget: 0, anreise: 0, interessen: [], familie: false };

export default function EntdeckenPage() {
  return <Suspense fallback={<div style={{ minHeight: "100vh", background: "var(--bg)" }} />}><Entdecken /></Suspense>;
}

function Entdecken() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, loading } = useUser();
  const { trips, reload } = useProjects(!!user);
  const merk = useMerkliste();
  const prefs = useAppPrefs();
  const [cat, setCat] = useState<string>("");
  const [query, setQuery] = useState("");
  const [f, setF] = useState<Filters>(EMPTY);
  const [showFilter, setShowFilter] = useState(false);
  const [dest, setDest] = useState<Destination | null>(null);
  const [place, setPlace] = useState<Place | null>(null);

  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [loading, user, router]);
  useEffect(() => { const k = params.get("kat"); if (k) setCat(k); const z = params.get("ziel"); if (z) { const d = DESTINATIONS.find((x) => x.id === z); if (d) setDest(d); } }, [params]);

  const lands = useMemo(() => Array.from(new Set(DESTINATIONS.map((d) => d.land))).sort((a, b) => a.localeCompare(b, "de")), []);
  const activeFilters = (f.region !== "alle" ? 1 : 0) + (f.land ? 1 : 0) + (f.saison ? 1 : 0) + (f.budget ? 1 : 0) + (f.anreise ? 1 : 0) + f.interessen.length + (f.familie ? 1 : 0);
  const searching = query.trim().length >= 2;
  const filtering = !!cat || activeFilters > 0 || searching;

  const results = useMemo(() => {
    let list = searching ? searchDestinations(query) : DESTINATIONS;
    const c = DISCOVER_CATS.find((x) => x.id === cat);
    if (c) list = list.filter(c.match);
    return list.filter((d) => {
      const m = metaOf(d);
      if (f.region !== "alle" && d.region !== f.region) return false;
      if (f.land && d.land !== f.land) return false;
      if (f.saison && !SEASONS.find((s) => s.id === f.saison)!.months.some((x) => m.monate.includes(x))) return false;
      if (f.budget && m.budget > f.budget) return false;
      if (f.anreise && anreiseHours(d, prefs.prefs.heimat) > f.anreise) return false;
      if (f.interessen.length && !f.interessen.some((i) => m.interessen.includes(i))) return false;
      if (f.familie && !m.familie) return false;
      return true;
    });
  }, [cat, f, query, searching, prefs.prefs.heimat]);
  const { places, loading: placesLoading } = usePlaceSearch(searching ? query : "");

  // "Passend für dich" – aus den Reisepräferenzen im Profil (lib/personalize.ts)
  const savedIds = merk.items.map((m) => m.destId).filter(Boolean) as string[];
  const forYouPicks = useMemo(() => personalPicks(prefs.prefs, 10, undefined, learnedWeights(savedIds, Object.entries(prefs.prefs.welt || {}).filter(([, e]) => e.status === "liebe").map(([k]) => k))), [prefs.prefs, savedIds.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const forYou = forYouPicks.map((x) => x.d);
  // „Neu für dich“: noch nicht entdeckte Ziele (nur wenn Meine Welt gepflegt ist)
  const neuFuerDich = useMemo(() => (Object.keys(prefs.prefs.welt || {}).length || Object.keys(prefs.prefs.weltRegionen || {}).length ? unentdeckt(prefs.prefs, 10) : []), [prefs.prefs]);
  // „Mal wieder?“ aus Meine Welt
  const malWieder = useMemo(() => {
    const l = malWiederLaender(prefs.prefs.welt);
    // auch Lieblingsregionen (z. B. Südtirol), die länger her sind
    const y = new Date().getFullYear();
    const regs = Object.fromEntries(Object.entries(prefs.prefs.weltRegionen || {}).filter(([, r]) => r.status === "liebe" && r.wieder !== "nein" && (!r.jahr || y - r.jahr >= 2)));
    return DESTINATIONS.filter((d) => l.includes(d.iso2) || (COORDS[d.id] && regionNear(regs, COORDS[d.id][0], COORDS[d.id][1]))).slice(0, 10);
  }, [prefs.prefs.welt, prefs.prefs.weltRegionen]);

  if (loading || !user) return <div style={{ minHeight: "100vh", background: STYLE.paperDim }}><AppNav /></div>;
  const toggleI = (i: Interesse) => setF({ ...f, interessen: f.interessen.includes(i) ? f.interessen.filter((x) => x !== i) : [...f.interessen, i] });

  return (
    <div style={{ minHeight: "100vh", background: STYLE.paperDim, paddingBottom: pageBottom }}>
      <PageHero image="/covers/sup-bucht.jpg" eyebrow="Good Vibes. Great Trips." title="Entdecke die Welt" sub="Finde deinen nächsten Lieblingsort." height={300} />

      <div style={{ ...mainPad, marginTop: -30, position: "relative", zIndex: 2 }}>
        {/* Suche + Filter */}
        <div style={{ display: "flex", gap: 10 }}>
          <label style={{ flex: 1, display: "flex", alignItems: "center", gap: 10, height: 58, borderRadius: 29, padding: "0 8px 0 20px", background: "color-mix(in srgb, var(--card2) 75%, transparent)", border: "1px solid var(--glass-line)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", boxShadow: "var(--shadow-lg)", minWidth: 0 }}>
            <Search size={20} color="var(--ink)" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Land, Region oder Ort" aria-label="Reiseziele suchen"
              style={{ flex: 1, minWidth: 0, border: "none", background: "transparent", outline: "none", boxShadow: "none", fontSize: 16, color: "var(--ink)" }} />
            {query && <button onClick={() => setQuery("")} aria-label="Suche leeren" style={{ width: 40, height: 40, borderRadius: "50%", border: "none", background: "var(--chip)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink)" }}><X size={17} /></button>}
          </label>
          <button onClick={() => setShowFilter(!showFilter)} aria-expanded={showFilter} aria-label="Filter"
            style={{ position: "relative", width: 58, height: 58, borderRadius: "50%", border: "none", background: showFilter || activeFilters ? "#5FD6CB" : "color-mix(in srgb, var(--card2) 75%, transparent)", color: showFilter || activeFilters ? "#06222A" : "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "var(--shadow-lg)", flexShrink: 0 }}>
            <SlidersHorizontal size={21} />
            {activeFilters > 0 && <span style={{ position: "absolute", top: 2, right: 2, minWidth: 20, height: 20, borderRadius: 10, background: "var(--accent)", color: "#FFFFFF", fontSize: 11.5, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 5px" }}>{activeFilters}</span>}
          </button>
        </div>

        {showFilter && (
          <div className="fade-up" style={{ marginTop: 12, padding: 16, borderRadius: 24, background: "var(--card)", border: "1px solid var(--line)", boxShadow: "var(--shadow-lg)", display: "flex", flexDirection: "column", gap: 14 }}>
            <FilterRow label="Region">
              {(["alle", "Europa", "Weltweit"] as const).map((r) => <Chip key={r} active={f.region === r} onClick={() => setF({ ...f, region: r, land: "" })}>{r === "alle" ? "Überall" : r}</Chip>)}
              <select value={f.land} onChange={(e) => setF({ ...f, land: e.target.value })} aria-label="Land" style={{ height: 36, borderRadius: 99, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", padding: "0 12px", fontSize: 14, fontWeight: 600 }}>
                <option value="">Alle Länder</option>
                {lands.filter((l) => f.region === "alle" || DESTINATIONS.some((d) => d.land === l && d.region === f.region)).map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </FilterRow>
            <FilterRow label="Reisezeit">
              {SEASONS.map((s) => <Chip key={s.id} active={f.saison === s.id} onClick={() => setF({ ...f, saison: f.saison === s.id ? "" : s.id })}>{s.label}</Chip>)}
            </FilterRow>
            <FilterRow label="Urlaubsart">
              {DISCOVER_CATS.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(cat === c.id ? "" : c.id)}>{c.label}</Chip>)}
            </FilterRow>
            <FilterRow label="Budget">
              {[{ v: 1, l: "€ günstig" }, { v: 2, l: "bis €€" }, { v: 3, l: "egal" }].map((b) => <Chip key={b.v} active={f.budget === b.v} onClick={() => setF({ ...f, budget: f.budget === b.v ? 0 : b.v })}>{b.l}</Chip>)}
            </FilterRow>
            <FilterRow label={`Anreise ab ${prefs.prefs.heimat?.name || "Berlin"}`}>
              {[{ v: 3, l: "bis 3 h" }, { v: 6, l: "bis 6 h" }, { v: 10, l: "bis 10 h" }].map((a) => <Chip key={a.v} active={f.anreise === a.v} onClick={() => setF({ ...f, anreise: f.anreise === a.v ? 0 : a.v })}>{a.l}</Chip>)}
            </FilterRow>
            <FilterRow label="Interessen">
              {INTERESSEN.map((i) => <Chip key={i.id} active={f.interessen.includes(i.id)} onClick={() => toggleI(i.id)}>{i.label}</Chip>)}
            </FilterRow>
            <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14.5, fontWeight: 700, cursor: "pointer" }}>
              <input type="checkbox" checked={f.familie} onChange={(e) => setF({ ...f, familie: e.target.checked })} style={{ width: 20, height: 20, accentColor: "var(--aqua)" }} />
              Nur familienfreundliche Ziele
            </label>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => { setF(EMPTY); setCat(""); }} style={{ flex: 1, height: 44, borderRadius: 14, border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", fontSize: 14.5, fontWeight: 700 }}>Zurücksetzen</button>
              <button onClick={() => setShowFilter(false)} style={{ flex: 2, height: 44, borderRadius: 14, border: "none", background: "var(--primary)", color: "var(--primary-t)", fontSize: 14.5, fontWeight: 800 }}>{results.length} Ziele anzeigen</button>
            </div>
          </div>
        )}

        {/* Kategorien */}
        <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8, marginTop: 18 }}>
          {DISCOVER_CATS.map((c) => {
            const active = cat === c.id;
            return (
              <button key={c.id} onClick={() => setCat(active ? "" : c.id)} aria-pressed={active} className="lift"
                style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 7, padding: "12px 2px 10px", borderRadius: 22, minWidth: 0,
                  background: active ? "color-mix(in srgb, var(--aqua) 18%, var(--card))" : "var(--card)", border: active ? "1.5px solid var(--aqua)" : "1px solid var(--line)",
                  boxShadow: active ? "0 0 20px color-mix(in srgb, var(--aqua) 30%, transparent)" : "var(--shadow)", color: "var(--ink)", fontSize: 12.5, fontWeight: 700 }}>
                <Spot name={c.spot} size={46} />
                <span style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", padding: "0 2px" }}>{c.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <main style={mainPad}>
        {filtering ? (
          <section style={{ marginTop: 26 }}>
            <SectionHead title={searching ? `Ergebnisse für „${query.trim()}“` : DISCOVER_CATS.find((c) => c.id === cat)?.label || "Gefilterte Ziele"} action={<span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--muted)" }}>{results.length} Ziele</span>} />
            {results.length === 0 ? (
              <div style={{ textAlign: "center", padding: "26px 10px", color: "var(--muted)", fontSize: 14.5 }}>
                <Spot name="karte" size={54} />
                <p style={{ margin: "12px 0 0" }}>Keine Ziele für diese Auswahl – probier weniger Filter.</p>
              </div>
            ) : (
              <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12 }}>
                {results.map((d) => <DestCard key={d.id} d={d} width="100%" height={210} saved={merk.isSavedDest(d.id)} onSave={() => merk.toggleDest(d)} onOpen={() => setDest(d)} />)}
              </div>
            )}
            {searching && (places.length > 0 || placesLoading) && (
              <div style={{ marginTop: 22 }}>
                <SectionHead title="Weitere Orte weltweit" action={placesLoading ? <span style={{ fontSize: 13, color: "var(--muted)" }}>sucht …</span> : undefined} />
                <div style={{ ...cardStyle, padding: 6 }}>
                  {places.filter((p) => !results.some((d) => d.name === p.name)).map((p) => <PlaceRow key={`${p.name}${p.lat}`} p={p} onClick={() => setPlace(p)} />)}
                </div>
              </div>
            )}
          </section>
        ) : (
          <>
            {forYou.length > 0 && (
              <ThemeRow title="Passend für dich" sub="Nach deinen Reisepräferenzen im Profil" items={forYou} merk={merk} onOpen={setDest} badgeFor={(d) => forYouPicks.find((x) => x.d.id === d.id)?.reason || ""} />
            )}
            {neuFuerDich.length > 0 && (
              <ThemeRow title="Neu für dich" sub="Noch nicht entdeckt – und passt zu dir" items={neuFuerDich.map((x) => x.d)} merk={merk} onOpen={setDest} badgeFor={(d) => neuFuerDich.find((x) => x.d.id === d.id)?.reason || ""} />
            )}
            {malWieder.length > 0 && (
              <ThemeRow title="Mal wieder?" sub="Länder & Regionen mit Herz, in denen du länger nicht warst" items={malWieder} merk={merk} onOpen={setDest}
                badgeFor={(d) => { const c = COORDS[d.id]; const r = c ? regionNear(prefs.prefs.weltRegionen, c[0], c[1]) : null; const j = r?.jahr || prefs.prefs.welt?.[d.iso2]?.jahr; return j ? `Zuletzt ${j}` : r ? r.name : "Lieblingsland"; }} />
            )}
            {THEMES.map((t) => (
              <ThemeRow key={t.id} title={t.title} sub={t.sub} items={t.ids.map((id) => DESTINATIONS.find((d) => d.id === id)!).filter(Boolean)} merk={merk} onOpen={setDest}
                badgeFor={t.id === "weihnachten" ? () => `${monatName(12)} – ${monatName(1)}` : undefined} />
            ))}
            <section style={{ marginTop: 30 }}>
              <SectionHead title="Alle Reiseziele" action={<span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--muted)" }}>{DESTINATIONS.length}</span>} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12 }}>
                {DESTINATIONS.map((d) => <DestCard key={d.id} d={d} width="100%" height={200} saved={merk.isSavedDest(d.id)} onSave={() => merk.toggleDest(d)} onOpen={() => setDest(d)} />)}
              </div>
            </section>
          </>
        )}
        <p style={{ fontSize: 12.5, color: "var(--muted)", textAlign: "center", margin: "28px 0 0", lineHeight: 1.5 }}>
          Infos aus dem eingebauten Reiseführer. Anreisezeiten sind grobe Richtwerte ab deinem Wohnort (im Profil, sonst Berlin).
        </p>
      </main>

      <AppNav />
      <DestinationLayer dest={dest} place={place} onClosePlace={() => setPlace(null)} onClose={() => setDest(null)} merk={merk} trips={trips.map((t) => t.project).filter((p) => tripStatus(p) !== "vergangen")} userId={user.id} onTripCreated={reload} />
    </div>
  );
}

function ThemeRow({ title, sub, items, merk, onOpen, badgeFor }: { title: string; sub: string; items: Destination[]; merk: ReturnType<typeof useMerkliste>; onOpen: (d: Destination) => void; badgeFor?: (d: Destination) => string }) {
  return (
    <section style={{ marginTop: 28 }}>
      <div style={{ marginBottom: 12 }}>
        <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 20, fontWeight: 800, margin: 0, letterSpacing: "-0.02em" }}>{title}</h2>
        <p style={{ fontSize: 13.5, color: "var(--muted)", margin: "3px 0 0" }}>{sub}</p>
      </div>
      <div className="hscroll" style={{ margin: "0 -20px", padding: "2px 20px 8px" }}>
        {items.map((d) => <DestCard key={d.id} d={d} badge={badgeFor?.(d)} width={210} height={250} saved={merk.isSavedDest(d.id)} onSave={() => merk.toggleDest(d)} onOpen={() => onOpen(d)} />)}
      </div>
    </section>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", color: "var(--muted)", marginBottom: 7 }}>{label}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>{children}</div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active}
      style={{ height: 36, padding: "0 13px", borderRadius: 99, fontSize: 13.5, fontWeight: 700, border: active ? "1px solid transparent" : "1px solid var(--line)", background: active ? "var(--primary)" : "var(--field)", color: active ? "var(--primary-t)" : "var(--ink)" }}>
      {children}
    </button>
  );
}

