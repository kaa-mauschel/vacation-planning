"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useUser } from "@/lib/useUser";
import { STYLE, FONT_DISPLAY, FONT_SCRIPT, cardStyle, btnPrimary, btnSecondary } from "@/lib/style";
import { ChevronRight, Search, X, Plus, UserPlus, CalendarDays } from "lucide-react";
import NamePrompt from "@/components/NamePrompt";
import ThemeToggle from "@/components/ThemeToggle";
import Spot, { categoryOf, type SpotName } from "@/components/Illustrations";
import AppNav from "@/components/AppNav";
import DestinationLayer from "@/components/DestinationLayer";
import { usePlaceSearch, PlaceRow } from "@/components/PlaceSheet";
import type { Place } from "@/lib/destInfo";
import MerkCard from "@/components/MerkCard";
import { NewProjectSheet, JoinProjectSheet, type TripPreset } from "@/components/TripSheets";
import { SectionHead, AllLink, PhotoTile, DestCard, Dots, ProgressRing, mainPad, pageBottom } from "@/components/ui";
import { useDisplayName, useMyAvatar } from "@/lib/profiles";
import { timeGreeting } from "@/lib/greeting";
import { useProjects, tripStatus, type TripInfo } from "@/lib/useProjects";
import { useMerkliste, artOf } from "@/lib/merkliste";
import { useAppPrefs } from "@/lib/prefs";
import { learnedWeights } from "@/lib/signals";
import { personalPicks, isExcluded } from "@/lib/personalize";
import { DESTINATIONS, searchDestinations, inSaison, metaOf, type Destination } from "@/lib/destinations";
import { fmtRange, tripPhase, daysUntil, daysBetween } from "@/lib/trip";

// Kategorien auf dem Dashboard – führen in "Entdecken" mit passendem Filter
const CATEGORY_TILES: { id: string; spot: SpotName; label: string }[] = [
  { id: "strand", spot: "strand", label: "Strände" },
  { id: "natur", spot: "natur", label: "Natur" },
  { id: "stadt", spot: "stadt", label: "Städte" },
  { id: "abenteuer", spot: "abenteuer", label: "Abenteuer" },
  { id: "kultur", spot: "kultur", label: "Kultur" },
  { id: "wellness", spot: "wellness", label: "Wellness" },
];

const MONTH = new Date().getMonth() + 1;

export default function StartPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const displayName = useDisplayName();
  const avatar = useMyAvatar();
  const { trips, loading: loadingTrips, error: loadError, reload } = useProjects(!!user);
  const merk = useMerkliste();
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<{ project_id: string; section: string; data: any }[]>([]);
  const [dest, setDest] = useState<Destination | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [preset, setPreset] = useState<TripPreset | null>(null);
  const [showJoin, setShowJoin] = useState(false);
  const [toast, setToast] = useState("");
  const [inspoIndex, setInspoIndex] = useState(0);
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2600); };

  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [loading, user, router]);
  useEffect(() => {
    if (!user) return;
    supabase.from("items").select("project_id, section, data").in("section", ["route", "unterkunft"]).limit(500).then(({ data }) => setPlaces(data || []));
  }, [user]);

  const projects = trips.map((t) => t.project);
  const upcoming = trips.filter((t) => tripStatus(t.project) !== "vergangen");
  const hero = upcoming.find((t) => tripPhase(t.project.start_date, t.project.end_date) === "ongoing") || upcoming.find((t) => t.project.start_date);

  // "Für dich entdeckt": mit Reisepräferenzen persönliche Treffer (inkl. Saison),
  // sonst Ziele mit Saison in den nächsten Wochen, dann Top-Tipps & Geheimtipps
  const { prefs } = useAppPrefs();
  const inspo = useMemo(() => {
    const personal = personalPicks(prefs, 6, undefined, learnedWeights(merk.items.map((m) => m.destId).filter(Boolean) as string[], Object.entries(prefs.welt || {}).filter(([, e]) => e.status === "liebe").map(([k]) => k)));
    if (personal.length >= 3) return personal.map(({ d, reason }) => ({ d, badge: reason }));
    const seasonal = DESTINATIONS.filter((d) => inSaison(d) && metaOf(d).label && !isExcluded(d, prefs)).slice(0, 4);
    const rest = DESTINATIONS.filter((d) => !seasonal.includes(d) && !isExcluded(d, prefs) && (metaOf(d).label === "Geheimtipp" || metaOf(d).label === "Top Tipp")).slice(0, 6 - seasonal.length);
    return [...seasonal.map((d) => ({ d, badge: "Saison-Tipp" })), ...rest.map((d) => ({ d, badge: metaOf(d).label }))];
  }, [prefs, merk.items]);

  const [place, setPlace] = useState<Place | null>(null);
  const { places: worldPlaces } = usePlaceSearch(query);
  type Hit = { key: string; title: string; sub: string; spot: SpotName; onSelect: () => void };
  const searchHits = useMemo((): Hit[] | null => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const has = (v: unknown) => typeof v === "string" && v.toLowerCase().includes(q);
    const hits: Hit[] = [];
    searchDestinations(q).slice(0, 3).forEach((d) => hits.push({ key: "r" + d.id, title: d.name, sub: `Reiseziel · ${d.land}`, spot: d.kategorie, onSelect: () => { setQuery(""); setDest(d); } }));
    projects.filter((p) => has(p.name)).forEach((p) => hits.push({ key: "p" + p.id, title: p.name, sub: p.start_date ? `Deine Reise · ${fmtRange(p.start_date, p.end_date)}` : "Deine Reise", spot: categoryOf(p.emoji), onSelect: () => router.push(`/projects/${p.id}`) }));
    const seen = new Set<string>();
    places.forEach((it) => {
      const d = it.data || {};
      const names = it.section === "unterkunft" ? [d.station, d.name, d.country] : [d.from, d.to, d.fromCountry, d.toCountry];
      const name = names.find(has);
      const trip = projects.find((p) => p.id === it.project_id);
      if (!name || !trip) return;
      const key = trip.id + "|" + String(name).toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      hits.push({ key: "o" + key, title: String(name), sub: `Ort in „${trip.name}“`, spot: it.section === "unterkunft" ? "unterkunft" : "route", onSelect: () => router.push(`/projects/${trip.id}?tab=${it.section === "unterkunft" ? "unterkuenfte" : "route"}`) });
    });
    merk.items.filter((m) => has(m.name) || has(m.ort)).forEach((m) => hits.push({ key: "m" + m.id, title: m.name, sub: `Merkliste${m.ort ? " · " + m.ort : ""}`, spot: artOf(m.art).spot, onSelect: () => router.push(`/merkliste?id=${m.id}`) }));
    return hits.slice(0, 7);
  }, [query, projects, places, merk.items, router]);
  const searchTerm = query.trim();
  const searchTermNice = searchTerm.charAt(0).toUpperCase() + searchTerm.slice(1);
  const heroImage = "/covers/wasserfall-see.jpg";

  if (loading || !user) return <PlaneLoader />;

  return (
    <div style={{ minHeight: "100vh", background: STYLE.paperDim, paddingBottom: pageBottom }}>
      <NamePrompt />

      {/* ---------- "Explore the World": großes Urlaubsfoto mit Headline ---------- */}
      <section style={{ position: "relative", overflow: "hidden", color: "#FFFFFF", minHeight: 470 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={heroImage} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 35%" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(6,16,26,0.55) 0%, rgba(6,16,26,0.1) 70%), linear-gradient(180deg, rgba(6,16,26,0.35) 0%, rgba(6,16,26,0) 30%, rgba(6,16,26,0.2) 70%, var(--bg) 100%)" }} />
        <div style={{ position: "relative", maxWidth: 720, margin: "0 auto", padding: "calc(14px + env(safe-area-inset-top)) 20px 70px" }}>
          {/* Flugzeug mit gestrichelter Route + Profil */}
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
            <svg aria-hidden width="230" height="92" viewBox="0 0 230 92" style={{ marginLeft: -20, overflow: "visible" }}>
              <path d="M0 50C30 40 50 30 70 26M92 24c20 2 26 14 18 18s-14-8-4-14 30-4 48 2 34 18 42 30c4 6-2 10-6 6s4-10 12-6" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="2" strokeDasharray="6 7" fill="none" strokeLinecap="round" className="route-dash" />
              <g transform="translate(68 10) rotate(78 12 12)"><path d={PLANE_PATH} fill="#FFFFFF" /></g>
            </svg>
            <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <ThemeToggle onPhoto />
              <button
                onClick={() => router.push("/settings")}
                aria-label="Profil und Einstellungen"
                style={{ width: 56, height: 56, borderRadius: "50%", border: "3px solid rgba(255,255,255,0.95)", background: "#F2C9A8", padding: 0, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", color: "#13212F", fontWeight: 800, fontSize: 19, boxShadow: "0 6px 18px rgba(0,0,0,0.35)" }}
              >
                {avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (displayName ? displayName.charAt(0).toUpperCase() : "?")}
              </button>
            </span>
          </div>

          <div className="fade-up" style={{ marginTop: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: FONT_SCRIPT, fontSize: 25, color: "#8BEFE4", textShadow: "0 1px 12px rgba(0,0,0,0.4)" }}>
              Good Vibes. Great Trips.
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#8BEFE4" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" /></svg>
            </div>
            <h1 style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 58, lineHeight: 0.95, letterSpacing: "-0.04em", margin: "4px 0 0", textShadow: "0 2px 24px rgba(0,0,0,0.35)" }}>
              Explore<br />the World
            </h1>
            <p style={{ fontSize: 17, fontWeight: 500, margin: "14px 0 0", textShadow: "0 1px 10px rgba(0,0,0,0.4)", position: "relative", display: "inline-block" }}>
              Deine nächste Reise <span style={{ position: "relative" }}>beginnt hier.
                <svg aria-hidden width="100%" height="8" viewBox="0 0 100 8" preserveAspectRatio="none" style={{ position: "absolute", left: 0, bottom: -7 }}>
                  <path d="M2 5C30 1 70 1 98 4" stroke="#5FD6CB" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                </svg>
              </span>
            </p>
            {displayName && (
              <div style={{ fontSize: 14, fontWeight: 600, marginTop: 16, opacity: 0.85, textShadow: "0 1px 8px rgba(0,0,0,0.4)" }}>{timeGreeting()}, {displayName} 👋</div>
            )}
          </div>
        </div>
      </section>

      {/* ---------- Suche + Kategorien (schieben sich über das Foto) ---------- */}
      <div style={{ position: "relative", maxWidth: 720, margin: "-46px auto 0", padding: "0 20px", zIndex: 2 }}>
        <div style={{ position: "relative" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 12, height: 62, borderRadius: 31, padding: "0 8px 0 22px", background: "color-mix(in srgb, var(--card2) 72%, transparent)", border: "1px solid var(--glass-line)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", boxShadow: "var(--shadow-lg)" }}>
            <Search size={21} color="var(--ink)" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Wohin möchtest du reisen?"
              aria-label="Reisen und gemerkte Orte durchsuchen"
              style={{ flex: 1, minWidth: 0, border: "none", background: "transparent", outline: "none", boxShadow: "none", fontSize: 16, color: "var(--ink)" }}
            />
            {query ? (
              <button onClick={() => setQuery("")} aria-label="Suche leeren" style={{ width: 46, height: 46, borderRadius: "50%", border: "none", background: "var(--chip)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink)" }}><X size={18} /></button>
            ) : (
              <span style={{ width: 48, height: 48, borderRadius: "50%", background: "#5FD6CB", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 16px rgba(95,214,203,0.45)" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="#06222A" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8z" /></svg>
              </span>
            )}
          </label>
          {searchHits && (
            <div className="fade-up" style={{ position: "absolute", left: 0, right: 0, top: 70, zIndex: 20, ...cardStyle, padding: 6, color: "var(--ink)" }}>
              {searchHits.length > 0 && (
                <div style={{ padding: "6px 10px 2px", fontSize: 12, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "var(--muted)" }}>Gefunden</div>
              )}
              {searchHits.map((h) => (
                <button key={h.key} onClick={h.onSelect} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: 10, border: "none", background: "none", borderRadius: 12, textAlign: "left", color: "var(--ink)" }}>
                  <Spot name={h.spot} size={38} />
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ display: "block", fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.title}</span>
                    <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>{h.sub}</span>
                  </span>
                  <ChevronRight size={17} color="var(--faint)" />
                </button>
              ))}
              {worldPlaces.filter((p) => !searchHits.some((h) => h.title === p.name)).slice(0, 4).map((p) => <PlaceRow key={`${p.name}${p.lat}`} p={p} onClick={() => { setQuery(""); setPlace(p); }} />)}
              {/* Für neue Ziele: direkt merken oder planen */}
              <div style={{ borderTop: searchHits.length ? "1px solid var(--line)" : "none", marginTop: searchHits.length ? 4 : 0, paddingTop: 4 }}>
                <button onClick={async () => { const t = searchTermNice; setQuery(""); try { await merk.add({ name: t, art: "reiseziel" }); flash(`„${t}“ ist auf deiner Merkliste ♥`); } catch {} }} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: 10, border: "none", background: "none", borderRadius: 12, textAlign: "left", color: "var(--ink)" }}>
                  <span style={{ width: 38, height: 38, borderRadius: "50%", background: "#FFD8B0", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="#3A2412" aria-hidden="true"><path d="M12 2l3 7 7 .6-5.3 4.7L18.2 22 12 18l-6.2 4 1.5-7.7L2 9.6 9 9z" /></svg>
                  </span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>„{searchTermNice}“ auf die Merkliste</span>
                    <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>Als Reiseziel merken – für später</span>
                  </span>
                </button>
                <button onClick={() => { setPreset({ title: searchTermNice, emoji: "✈️" }); setQuery(""); }} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: 10, border: "none", background: "none", borderRadius: 12, textAlign: "left", color: "var(--ink)" }}>
                  <span style={{ width: 38, height: 38, borderRadius: "50%", background: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Plus size={20} color="var(--primary-t)" strokeWidth={2.6} />
                  </span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>Reise nach „{searchTermNice}“ planen</span>
                    <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>Neue Reise mit diesem Namen anlegen</span>
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Kategorien – führen zu "Entdecken" mit passendem Filter */}
        <div className="hscroll stagger" style={{ gap: 8, margin: "18px -20px 0", padding: "2px 20px 4px" }}>
          {CATEGORY_TILES.map((c) => (
            <button key={c.id} onClick={() => router.push(`/entdecken?kat=${c.id}`)} className="lift"
              style={{ width: 82, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "11px 0 9px", borderRadius: 20, background: "var(--card)", border: "1px solid var(--line)", boxShadow: "var(--shadow)", color: "var(--ink)", fontSize: 12.5, fontWeight: 700 }}>
              <Spot name={c.spot} size={40} />
              <span style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", padding: "0 2px" }}>{c.label}</span>
            </button>
          ))}
        </div>
      </div>

      <main style={mainPad}>
        {/* ---------- Für dich entdeckt ---------- */}
        <section style={{ marginTop: 30 }}>
          <SectionHead title="Für dich entdeckt" action={<AllLink onClick={() => router.push("/entdecken")} />} />
          <div className="hscroll" onScroll={(e) => { const el = e.currentTarget; const c = el.firstElementChild as HTMLElement | null; if (c) setInspoIndex(Math.round(el.scrollLeft / (c.offsetWidth + 12))); }}
            style={{ margin: "0 -20px", padding: "2px 20px 6px", scrollPaddingLeft: 20 }}>
            {inspo.map(({ d, badge }) => (
              <DestCard key={d.id} d={d} big badge={badge} width="min(88vw, 600px)" height={230} saved={merk.isSavedDest(d.id)} onSave={() => merk.toggleDest(d)} onOpen={() => setDest(d)} />
            ))}
          </div>
          <Dots count={inspo.length} index={inspoIndex} />
        </section>

        {/* ---------- Deine nächste Reise ---------- */}
        <section style={{ marginTop: 28 }}>
          <SectionHead title={hero && tripPhase(hero.project.start_date, hero.project.end_date) === "ongoing" ? "Gerade unterwegs" : "Deine nächste Reise"} action={hero ? <CountdownPill t={hero} onClick={() => router.push(`/projects/${hero.project.id}`)} /> : undefined} />
          {loadingTrips ? <div className="skeleton" style={{ height: 108, borderRadius: 24 }} /> : loadError ? (
            <div style={{ ...cardStyle, textAlign: "center" }}>
              <p style={{ fontSize: 15, color: STYLE.sub, margin: "0 0 14px" }}>{loadError}</p>
              <button onClick={reload} style={{ ...btnSecondary, margin: "0 auto" }}>Nochmal versuchen</button>
            </div>
          ) : hero ? <NextTripPanel t={hero} onClick={() => router.push(`/projects/${hero.project.id}`)} /> : (
            <button onClick={() => setShowNew(true)} className="lift" style={{ ...cardStyle, width: "100%", display: "flex", alignItems: "center", gap: 14, padding: 18, textAlign: "left", color: "var(--ink)" }}>
              <span style={{ display: "flex" }}><Spot name="koffer" size={56} /></span>
              <span style={{ flex: 1 }}>
                <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 800 }}>Noch keine Reise geplant</span>
                <span style={{ display: "block", fontSize: 14, color: "var(--muted)", marginTop: 3 }}>Wohin geht's als Nächstes? Leg deinen Urlaub an.</span>
              </span>
              <span style={{ width: 44, height: 44, borderRadius: "50%", background: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Plus size={22} color="var(--primary-t)" strokeWidth={2.6} /></span>
            </button>
          )}
        </section>

        {/* ---------- Meine Reisen ---------- */}
        <section style={{ marginTop: 28 }}>
          <SectionHead title="Meine Reisen" action={<AllLink onClick={() => router.push("/reisen")} />} />
          <div className="hscroll stagger" style={{ margin: "0 -20px", padding: "2px 20px 8px" }}>
            <button onClick={() => setShowNew(true)} className="lift" style={{ width: 132, height: 176, borderRadius: 24, border: "1.5px dashed var(--soft-b)", background: "color-mix(in srgb, var(--aqua) 7%, transparent)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, color: "var(--ink)", fontSize: 14.5, fontWeight: 700, flexShrink: 0 }}>
              <span style={{ width: 50, height: 50, borderRadius: "50%", background: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 18px color-mix(in srgb, var(--aqua) 40%, transparent)" }}><Plus size={26} color="var(--primary-t)" strokeWidth={2.6} /></span>
              Neue Reise
            </button>
            {upcoming.filter((t) => t.project.id !== hero?.project.id).map((t) => (
              <PhotoTile key={t.project.id} image={t.cover} title={t.project.name} sub={t.project.start_date ? fmtRange(t.project.start_date, t.project.end_date) : "Noch kein Termin"} width={132} height={176} onClick={() => router.push(`/projects/${t.project.id}`)} />
            ))}
            <button onClick={() => setShowJoin(true)} className="lift" style={{ width: 132, height: 176, borderRadius: 24, border: "1px solid var(--line)", background: "var(--card)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, color: "var(--ink)", fontSize: 14, fontWeight: 700, flexShrink: 0 }}>
              <UserPlus size={28} strokeWidth={1.8} />
              <span style={{ textAlign: "center", lineHeight: 1.25 }}>Mit Code<br />beitreten</span>
            </button>
          </div>
        </section>

        {/* ---------- Gemerkt ---------- */}
        <section style={{ marginTop: 28 }}>
          <SectionHead title="Gemerkt" action={merk.items.length > 0 ? <AllLink onClick={() => router.push("/merkliste")} /> : undefined} />
          {merk.loaded && merk.items.length === 0 ? (
            <button onClick={() => router.push("/entdecken")} className="lift" style={{ ...cardStyle, width: "100%", padding: 16, display: "flex", alignItems: "center", gap: 14, textAlign: "left", color: "var(--ink)" }}>
              <Spot name="favorit" size={46} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 800, fontSize: 15.5 }}>Noch nichts gemerkt</span>
                <span style={{ display: "block", fontSize: 13.5, color: "var(--muted)", marginTop: 3, lineHeight: 1.4 }}>Tippe in „Entdecken“ auf das Herz – oder speichere Tipps von Freunden in der Merkliste.</span>
              </span>
              <ChevronRight size={20} color="var(--faint)" />
            </button>
          ) : (
            <div className="hscroll stagger" style={{ margin: "0 -20px", padding: "2px 20px 8px" }}>
              {merk.items.slice(0, 8).map((m) => (
                <MerkCard key={m.id} m={m} width={150} height={180} onOpen={() => { const d = m.destId && DESTINATIONS.find((x) => x.id === m.destId); if (d) setDest(d); else router.push(`/merkliste?id=${m.id}`); }} />
              ))}
            </div>
          )}
        </section>

        <p style={{ textAlign: "center", fontFamily: FONT_SCRIPT, fontSize: 20, color: "var(--muted)", margin: "34px 0 0" }}>Good vibes. Great trips.</p>
      </main>

      <AppNav />

      <DestinationLayer dest={dest} place={place} onClosePlace={() => setPlace(null)} onClose={() => setDest(null)} merk={merk} trips={projects.filter((p) => tripStatus(p) !== "vergangen")} userId={user.id} onTripCreated={reload} />
      {(showNew || preset) && <NewProjectSheet preset={preset} userId={user.id} onClose={() => { setShowNew(false); setPreset(null); }} onCreated={(id) => router.push(`/projects/${id}`)} />}
      {showJoin && <JoinProjectSheet onClose={() => setShowJoin(false)} onJoined={(id) => (id ? router.push(`/projects/${id}`) : reload())} />}
      {toast && (
        <div role="status" className="fade-up" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(100px + env(safe-area-inset-bottom))", zIndex: 120, background: "var(--ink)", color: "var(--bg)", padding: "10px 16px", borderRadius: 99, fontSize: 14, fontWeight: 700, boxShadow: "var(--shadow-lg)", whiteSpace: "nowrap" }}>{toast}</div>
      )}
    </div>
  );
}

function CountdownPill({ t, onClick }: { t: TripInfo; onClick: () => void }) {
  const p = t.project;
  if (!p.start_date) return null;
  const phase = tripPhase(p.start_date, p.end_date);
  const d = daysUntil(p.start_date);
  const label = phase === "ongoing" ? `Tag ${daysBetween(p.start_date, new Date().toLocaleDateString("sv-SE")) + 1}` : d === 0 ? "Heute!" : d === 1 ? "Morgen!" : `In ${d} Tagen`;
  return (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 8, height: 40, padding: "0 12px 0 10px", borderRadius: 99, border: "1px solid color-mix(in srgb, var(--aqua) 45%, transparent)", background: "color-mix(in srgb, var(--aqua) 10%, transparent)", color: "var(--aqua)", fontSize: 13.5, fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0 }}>
      <span style={{ width: 26, height: 26, borderRadius: "50%", border: "1.5px solid currentColor", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 00-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" /></svg>
      </span>
      {label}
      <ChevronRight size={16} />
    </button>
  );
}

function NextTripPanel({ t, onClick }: { t: TripInfo; onClick: () => void }) {
  const p = t.project;
  const pct = t.prep.total ? Math.round((t.prep.done / t.prep.total) * 100) : 0;
  return (
    <div className="lift fade-up" role="link" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === "Enter") onClick(); }}
      style={{ display: "flex", alignItems: "stretch", minHeight: 108, overflow: "hidden", cursor: "pointer", borderRadius: 24, background: "var(--card)", border: "1px solid var(--line)", boxShadow: "var(--shadow-lg)" }}>
      <span style={{ width: "36%", flexShrink: 0, position: "relative", background: "var(--bg2)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={t.cover} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      </span>
      <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, padding: "12px 14px 12px 16px" }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18, lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
          {t.ziel && <span style={{ display: "block", fontSize: 13, color: "var(--muted)", marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.ziel}</span>}
          <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13.5, color: "var(--sub)", marginTop: 6, lineHeight: 1.3 }}>
            <CalendarDays size={16} style={{ flexShrink: 0 }} /> {p.start_date ? fmtRange(p.start_date, p.end_date) : "Noch kein Termin"}
          </span>
        </span>
        <ProgressRing pct={pct} size={70} label={`Reisevorbereitung ${pct} Prozent`} />
      </span>
    </div>
  );
}

// Kleines weißes Flugzeug (Draufsicht, zeigt nach oben – wird per rotate gedreht)
const PLANE_PATH = "M21 16v-2l-8-5V3.5C13 2.67 12.33 2 11.5 2S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z";

// Ladebildschirm: Flugzeug fliegt über eine gestrichelte Route
function PlaneLoader() {
  return (
    <div role="status" aria-label="Lädt" style={{ minHeight: "100vh", background: "linear-gradient(180deg, #0B1A26 0%, var(--bg) 100%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width="220" height="90" viewBox="0 0 220 90" aria-hidden style={{ overflow: "visible" }}>
        <path id="plane-route" d="M10 70C60 20 150 10 210 40" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="6 7" fill="none" strokeLinecap="round" className="route-dash" />
        <g>
          <path d={PLANE_PATH} fill="#FFFFFF" transform="translate(-12 -12) rotate(90 12 12)" />
          <animateMotion dur="2.4s" repeatCount="indefinite" rotate="auto" path="M10 70C60 20 150 10 210 40" />
        </g>
      </svg>
    </div>
  );
}
