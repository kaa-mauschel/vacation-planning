"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useUser } from "@/lib/useUser";
import { STYLE, FONT_DISPLAY, FONT_SCRIPT, cardStyle, inputStyle, labelStyle, btnPrimary, btnSecondary, photoScrimBottom } from "@/lib/style";
import type { Project } from "@/lib/types";
import { Plus, UserPlus, ChevronRight, Search, X, CalendarDays, Home, Compass, Map as MapIcon, Heart, Menu, ArrowRight } from "lucide-react";
import FloatingNav from "@/components/FloatingNav";
import { Leaf } from "lucide-react";
import { useDreams, DREAM_CATEGORIES, type Dream } from "@/lib/dreams";
import DreamSheet from "@/components/DreamSheet";
import MerkSheet from "@/components/MerkSheet";
import { useMerkliste, MERK_ARTEN, type Merk } from "@/lib/merkliste";

import { DESTINATIONS, searchDestinations, type Destination } from "@/lib/destinations";
import DestinationSheet, { DEST_TINTS, Flag } from "@/components/DestinationSheet";

// Vorbelegung für "Neue Reise" (z. B. aus einem Traumziel oder dem Reiseführer)
type TripPreset = { title: string; emoji: string; image?: string; dreamId?: string; destination?: Destination };
import NamePrompt from "@/components/NamePrompt";
import Sheet from "@/components/Sheet";
import TripForm from "@/components/TripForm";
import ThemeToggle from "@/components/ThemeToggle";
import Spot, { TRIP_CATEGORIES, categoryOf, type SpotName } from "@/components/Illustrations";
import HeartButton from "@/components/HeartButton";
import { todayISO } from "@/lib/dateUtils";
import { useDisplayName, useMyAvatar } from "@/lib/profiles";
import { timeGreeting } from "@/lib/greeting";
import { useCovers, defaultCover } from "@/lib/covers";
import { useFavoriteTrips } from "@/lib/favorites";
import { TRIP_EMOJIS, fmtRange, daysBetween, tripPhase, daysUntil } from "@/lib/trip";

const IDEA_SECTIONS: Record<string, { tab: string; spot: SpotName; label: string }> = {
  aktivitaet: { tab: "aktivitaeten", spot: "ideen", label: "Aktivität" },
  mustdo: { tab: "mustdo", spot: "mustdo", label: "Must-Do" },
  essen: { tab: "essen", spot: "essen", label: "Essen" },
  umgebung: { tab: "umgebung", spot: "umgebung", label: "Umgebung" },
};

const CATEGORY_TILES: { id: SpotName; label: string }[] = [
  { id: "strand", label: "Strände" },
  { id: "natur", label: "Natur" },
  { id: "stadt", label: "Städte" },
  { id: "kultur", label: "Kultur" },
  { id: "wellness", label: "Wellness" },
];

type FavIdea = { id: string; project_id: string; section: string; data: any };

export default function ProjectsPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const displayName = useDisplayName();
  const avatar = useMyAvatar();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [category, setCategory] = useState<SpotName | "alle">("alle");
  const [query, setQuery] = useState("");
  const [favIdeas, setFavIdeas] = useState<FavIdea[]>([]);
  // Orte aus allen eigenen Reisen (Etappen + Unterkünfte) – für die Suche
  const [places, setPlaces] = useState<{ project_id: string; section: string; data: any }[]>([]);
  const [prep, setPrep] = useState<{ done: number; total: number } | null>(null);
  const { favs, toggle: toggleFav } = useFavoriteTrips();
  const [view, setView] = useState<"home" | "saved" | "entdecken">("home");
  const [preset, setPreset] = useState<TripPreset | null>(null);
  const dreams = useDreams();
  const [dreamEdit, setDreamEdit] = useState<Dream | "new" | null>(null);
  const [dreamPrefill, setDreamPrefill] = useState("");
  const merk = useMerkliste();
  const [destOpen, setDestOpen] = useState<Destination | null>(null);
  const [merkEdit, setMerkEdit] = useState<Merk | "new" | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const loadProjects = async () => {
    const { data, error } = await supabase.from("projects").select("*").order("created_at", { ascending: false });
    if (error) {
      setLoadError("Deine Reisen konnten nicht geladen werden. Prüfe deine Internetverbindung.");
      setLoadingProjects(false);
      return;
    }
    setLoadError("");
    const list = (data as Project[]) || [];
    list.sort((a, b) => {
      if (a.start_date && b.start_date) return a.start_date.localeCompare(b.start_date);
      if (a.start_date) return -1;
      if (b.start_date) return 1;
      return b.created_at.localeCompare(a.created_at);
    });
    setProjects(list);
    setLoadingProjects(false);
  };

  useEffect(() => {
    if (!user) return;
    loadProjects();
    // Gemerkte Ideen (Herz) aus allen eigenen Reisen
    supabase
      .from("items")
      .select("id, project_id, section, data")
      .in("section", Object.keys(IDEA_SECTIONS))
      .eq("data->>favorite", "true")
      .limit(20)
      .then(({ data }) => setFavIdeas((data as FavIdea[]) || []));
    supabase
      .from("items")
      .select("project_id, section, data")
      .in("section", ["route", "unterkunft"])
      .limit(500)
      .then(({ data }) => setPlaces(data || []));
  }, [user]);

  const covers = useCovers(projects.map((p) => p.id));
  const upcoming = projects.filter((p) => tripPhase(p.start_date, p.end_date) !== "past");
  const past = projects.filter((p) => tripPhase(p.start_date, p.end_date) === "past").reverse();
  // Hervorgehoben wird die Reise, die gerade läuft – sonst die nächste mit Datum
  const hero = upcoming.find((p) => tripPhase(p.start_date, p.end_date) === "ongoing") || upcoming.find((p) => p.start_date);
  const coverOf = (p: Project) => covers[p.id] || defaultCover(p.emoji);

  // Vorbereitungs-Fortschritt der nächsten Reise (Packliste + Vor der Abreise)
  useEffect(() => {
    if (!hero) return;
    supabase
      .from("items")
      .select("data")
      .eq("project_id", hero.id)
      .in("section", ["packliste", "vorabreise"])
      .then(({ data }) => {
        const rows = data || [];
        setPrep({ done: rows.filter((r: any) => r.data?.checked).length, total: rows.length });
      });
  }, [hero?.id]);

  const visibleTrips = useMemo(() => {
    const list = upcoming.filter((p) => p.id !== hero?.id && (category === "alle" || categoryOf(p.emoji) === category));
    return list.sort((a, b) => Number(favs.includes(b.id)) - Number(favs.includes(a.id)));
  }, [upcoming, hero?.id, category, favs]);

  type Hit = { key: string; title: string; sub: string; spot: SpotName; onSelect: () => void };
  const searchHits = useMemo((): Hit[] | null => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const has = (v: unknown) => typeof v === "string" && v.toLowerCase().includes(q);
    const hits: Hit[] = [];
    // Aus dem eingebauten Reiseführer (z. B. "Portugal" -> Lissabon, Algarve)
    searchDestinations(q).slice(0, 3).forEach((d) => hits.push({ key: "r" + d.id, title: d.name, sub: `Reiseführer · ${d.land}`, spot: d.kategorie, onSelect: () => { setQuery(""); setDestOpen(d); } }));
    projects.filter((p) => has(p.name)).forEach((p) => hits.push({ key: "p" + p.id, title: p.name, sub: p.start_date ? `Reise · ${fmtRange(p.start_date, p.end_date)}` : "Reise", spot: categoryOf(p.emoji), onSelect: () => router.push(`/projects/${p.id}`) }));
    // Orte in deinen Reisen (z. B. "Hyères" in "Sommer in Südfrankreich")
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
    merk.items.filter((m) => has(m.name) || has(m.ort)).forEach((m) => hits.push({ key: "m" + m.id, title: m.name, sub: `Merkliste${m.ort ? " · " + m.ort : ""}`, spot: MERK_ARTEN.find((a) => a.id === m.art)?.spot || "ideen", onSelect: () => { setQuery(""); setMerkEdit(m); } }));
    dreams.dreams.filter((d) => has(d.name) || has(d.note)).forEach((d) => hits.push({ key: "d" + d.id, title: d.name, sub: "Traumziel", spot: d.category, onSelect: () => { setQuery(""); setDreamEdit(d); } }));
    favIdeas.filter((it) => has(it.data?.name)).forEach((it) => hits.push({ key: "i" + it.id, title: it.data.name, sub: `Favorit in „${projects.find((p) => p.id === it.project_id)?.name || ""}“`, spot: IDEA_SECTIONS[it.section]?.spot || "ideen", onSelect: () => router.push(`/projects/${it.project_id}?tab=${IDEA_SECTIONS[it.section]?.tab || "uebersicht"}`) }));
    return hits.slice(0, 7);
  }, [query, projects, favIdeas, places, dreams.dreams, merk.items]);
  const searchTerm = query.trim();
  const searchTermNice = searchTerm.charAt(0).toUpperCase() + searchTerm.slice(1);

  if (loading || !user) {
    return <div style={{ minHeight: "100vh", background: STYLE.paperDim }} />;
  }

  const open = (p: Project) => router.push(`/projects/${p.id}`);
  // Festes, großes Urlaubsfoto für "Explore the World" (das Titelbild der nächsten Reise erscheint darunter in der Reisekarte)
  const heroImage = "/covers/wasserfall-see.jpg";

  return (
    <div style={{ minHeight: "100vh", background: STYLE.paperDim, paddingBottom: "calc(120px + env(safe-area-inset-bottom))" }}>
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
              <g transform="translate(82 22) rotate(-10)"><path d="M12 0l-18-6-2 2 10 5-8 2-3-2-2 1 3 3-2 3 2 1 3-2 8 1-9 6 2 2 18-7z" fill="#FFFFFF" /></g>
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
              {/* Für neue Ziele: direkt merken oder planen */}
              <div style={{ borderTop: searchHits.length ? "1px solid var(--line)" : "none", marginTop: searchHits.length ? 4 : 0, paddingTop: 4 }}>
                <button onClick={() => { setDreamPrefill(searchTermNice); setDreamEdit("new"); setQuery(""); }} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: 10, border: "none", background: "none", borderRadius: 12, textAlign: "left", color: "var(--ink)" }}>
                  <span style={{ width: 38, height: 38, borderRadius: "50%", background: "#FFD8B0", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="#3A2412" aria-hidden="true"><path d="M12 2l3 7 7 .6-5.3 4.7L18.2 22 12 18l-6.2 4 1.5-7.7L2 9.6 9 9z" /></svg>
                  </span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>„{searchTermNice}“ als Traumziel merken</span>
                    <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>Auf deine Wunschliste setzen</span>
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

        {/* Kategorien: kleine Illustrationen in Kacheln (filtern "Meine Reisen") */}
        <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 8, marginTop: 18 }}>
          {CATEGORY_TILES.map((c) => {
            const active = category === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setCategory(active ? "alle" : c.id)}
                aria-pressed={active}
                className="lift"
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "12px 2px 10px", borderRadius: 22, minWidth: 0,
                  background: active ? "color-mix(in srgb, var(--aqua) 18%, var(--card))" : "var(--card)",
                  border: active ? "1.5px solid var(--aqua)" : "1px solid var(--line)",
                  boxShadow: active ? "0 0 20px color-mix(in srgb, var(--aqua) 35%, transparent)" : "var(--shadow)",
                  color: "var(--ink)", fontSize: 12.5, fontWeight: 700,
                }}
              >
                {c.id === "wellness" ? (
                  <svg aria-hidden width="40" height="40" viewBox="0 0 48 48" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinejoin="round"><path d="M24 39s-14-8.5-14-19a7.5 7.5 0 0114-3.8A7.5 7.5 0 0138 20c0 10.5-14 19-14 19z" /></svg>
                ) : (
                  <Spot name={c.id} size={40} plain />
                )}
                <span style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <main style={{ maxWidth: 720, margin: "0 auto", padding: "0 20px" }}>
        {loadingProjects ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 10 }}>
            <div className="skeleton" style={{ height: 250, borderRadius: 26 }} />
            <div className="skeleton" style={{ height: 80 }} />
          </div>
        ) : loadError ? (
          <div style={{ ...cardStyle, textAlign: "center", marginTop: 10 }}>
            <p style={{ fontSize: 15, color: STYLE.sub, margin: "0 0 14px" }}>{loadError}</p>
            <button onClick={() => { setLoadingProjects(true); loadProjects(); }} style={{ ...btnSecondary, margin: "0 auto" }}>Nochmal versuchen</button>
          </div>
        ) : projects.length === 0 ? (
          <EmptyState onNew={() => setShowNew(true)} onJoin={() => setShowJoin(true)} />
        ) : (
          <>
            {/* ---------- Traumziele (Wunschliste) ---------- */}
            {view === "home" && category === "alle" && (
              <section style={{ marginTop: 28 }}>
                <SectionHead
                  title="Deine Traumziele"
                  action={
                    <button onClick={() => setDreamEdit("new")} style={{ border: "none", background: "none", padding: "6px 0", color: "var(--aqua)", fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                      <Plus size={17} strokeWidth={2.6} /> Hinzufügen
                    </button>
                  }
                />
                <DreamCarousel
                  dreams={dreams.dreams}
                  loaded={dreams.loaded}
                  onAdd={() => setDreamEdit("new")}
                  onEdit={(d) => setDreamEdit(d)}
                  onPlan={(d) => setPreset({ title: d.name, emoji: DREAM_CATEGORIES.find((c) => c.id === d.category)?.emoji || "🧳", image: d.image, dreamId: d.id })}
                />
              </section>
            )}

            {/* ---------- Beliebte Reiseziele (eingebauter Reiseführer) ---------- */}
            {view === "home" && (
              <section style={{ marginTop: 26 }}>
                <SectionHead title={category === "alle" ? "Beliebte Reiseziele" : `${CATEGORY_TILES.find((c) => c.id === category)?.label} entdecken`} action={<AllLink onClick={() => { setView("entdecken"); window.scrollTo({ top: 420, behavior: "smooth" }); }} />} />
                <DestinationRow items={category === "alle" ? DESTINATIONS : DESTINATIONS.filter((d) => d.kategorie === category)} onOpen={setDestOpen} />
              </section>
            )}

            {/* ---------- Deine nächste Reise ---------- */}
            {view === "home" && hero && (category === "alle" || categoryOf(hero.emoji) === category) && (
              <section style={{ marginTop: 24 }}>
                <SectionHead title={tripPhase(hero.start_date, hero.end_date) === "ongoing" ? "Gerade unterwegs" : "Deine nächste Reise"} action={<CountdownPill project={hero} onClick={() => open(hero)} />} />
                <NextTripPanel project={hero} image={coverOf(hero)} prep={prep} onClick={() => open(hero)} />
              </section>
            )}

            {/* ---------- Entdecken: der ganze Reiseführer ---------- */}
            {view === "entdecken" && (
              <section style={{ marginTop: 26 }}>
                <ExploreGuide category={category} onCategory={setCategory} onOpen={setDestOpen} />
              </section>
            )}

            {view === "saved" && (
              <section style={{ marginTop: 8 }}>
                <SectionHead title="Gespeichert" icon={<Spot name="favorit" size={28} />} />
                {merk.items.length === 0 && favs.length === 0 && (
                  <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 14, padding: 16 }}>
                    <Spot name="favorit" size={46} />
                    <span style={{ fontSize: 14.5, color: "var(--sub)", lineHeight: 1.45 }}>Tippe auf das Herz einer Reise oder setz Empfehlungen auf deine Merkliste – dann findest du sie hier.</span>
                  </div>
                )}
                {merk.items.length > 0 && (
                  <div style={{ marginBottom: 14 }}>
                    <MerkRow items={merk.items} loaded onAdd={() => setMerkEdit("new")} onOpen={(m) => setMerkEdit(m)} />
                  </div>
                )}
                {projects.some((p) => favs.includes(p.id)) && (
                  <div className="hscroll" style={{ margin: "0 -20px", padding: "2px 20px 8px" }}>
                    {projects.filter((p) => favs.includes(p.id)).map((p) => (
                      <TripCard key={p.id} project={p} image={coverOf(p)} fav onFav={() => toggleFav(p.id)} onClick={() => open(p)} />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ---------- Meine Reisen ---------- */}
            {view === "home" && (
            <section id="meine-reisen" style={{ marginTop: 26, scrollMarginTop: 20 }}>
              <SectionHead title="Meine Reisen" action={<AllLink onClick={() => document.getElementById("meine-reisen")?.scrollIntoView({ behavior: "smooth" })} />} />
              <div className="hscroll stagger" style={{ margin: "0 -20px", padding: "2px 20px 8px" }}>
                {visibleTrips.map((p) => (
                  <TripCard key={p.id} project={p} image={coverOf(p)} fav={favs.includes(p.id)} onFav={() => toggleFav(p.id)} onClick={() => open(p)} />
                ))}
                <button onClick={() => setShowNew(true)} className="lift" style={{ width: 132, height: 176, borderRadius: 24, border: "1px solid var(--line)", background: "var(--card)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, color: "var(--ink)", fontSize: 14.5, fontWeight: 600 }}>
                  <Plus size={34} color="var(--ink)" strokeWidth={1.8} />
                  Neue Reise
                </button>
                <button onClick={() => setShowJoin(true)} className="lift" style={{ width: 132, height: 176, borderRadius: 24, border: "1px solid var(--line)", background: "var(--card)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, color: "var(--ink)", fontSize: 14.5, fontWeight: 800 }}>
                  <UserPlus size={30} color="var(--ink)" strokeWidth={1.8} />
                  <span style={{ textAlign: "center", lineHeight: 1.25, fontWeight: 600 }}>Mit Code<br />beitreten</span>
                </button>
              </div>
              {visibleTrips.length === 0 && category !== "alle" && (
                <p style={{ fontSize: 13.5, color: "var(--muted)", margin: "4px 0 0" }}>Noch keine weitere Reise in dieser Kategorie.</p>
              )}
            </section>
            )}

            {/* ---------- Merkliste (Empfehlungen ohne Reise) ---------- */}
            {view === "home" && category === "alle" && (
              <section style={{ marginTop: 26 }}>
                <SectionHead
                  title="Merkliste"
                  action={
                    <button onClick={() => setMerkEdit("new")} style={{ border: "none", background: "none", padding: "6px 0", color: "var(--aqua)", fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                      <Plus size={17} strokeWidth={2.6} /> Hinzufügen
                    </button>
                  }
                />
                <MerkRow items={merk.items} loaded={merk.loaded} onAdd={() => setMerkEdit("new")} onOpen={(m) => setMerkEdit(m)} />
              </section>
            )}

            {/* ---------- Erinnerungen ---------- */}
            {view === "home" && past.length > 0 && category === "alle" && (
              <section style={{ marginTop: 26 }}>
                <SectionHead title="Erinnerungen" icon={<Spot name="erinnerung" size={26} />} />
                <div className="hscroll" style={{ margin: "0 -20px", padding: "2px 20px 8px" }}>
                  {past.map((p) => (
                    <button key={p.id} onClick={() => open(p)} className="lift" style={{ position: "relative", width: 150, height: 190, borderRadius: 22, overflow: "hidden", border: "none", padding: 0, textAlign: "left", background: "var(--bg2)" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={coverOf(p)} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                      <span style={{ position: "absolute", inset: 0, background: photoScrimBottom }} />
                      <span style={{ position: "absolute", left: 12, right: 12, bottom: 12, color: "#FFFFFF" }}>
                        <span style={{ display: "block", fontWeight: 800, fontSize: 15, lineHeight: 1.2 }}>{p.name}</span>
                        <span style={{ display: "block", fontSize: 12, opacity: 0.85, marginTop: 2 }}>{p.start_date ? new Date(p.start_date + "T00:00:00").toLocaleDateString("de-DE", { month: "long", year: "numeric" }) : ""}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <p style={{ textAlign: "center", fontFamily: FONT_SCRIPT, fontSize: 20, color: "var(--muted)", margin: "34px 0 0" }}>Good vibes. Great trips.</p>
          </>
        )}
      </main>

      {/* ---------- Schwebende Navigation ---------- */}
      <FloatingNav
        label="Hauptnavigation"
        items={[
          { id: "home", label: "Home", icon: Home, active: view === "home", onClick: () => { setView("home"); window.scrollTo({ top: 0, behavior: "smooth" }); } },
          { id: "entdecken", label: "Entdecken", icon: Compass, active: view === "entdecken", onClick: () => { setView("entdecken"); setCategory("alle"); window.scrollTo({ top: 420, behavior: "smooth" }); } },
          { id: "karte", label: "Karte", icon: MapIcon, active: false, onClick: () => (hero ? router.push(`/projects/${hero.id}?tab=route`) : setShowNew(true)) },
          { id: "saved", label: "Gespeichert", icon: Heart, active: view === "saved", onClick: () => { setView("saved"); setCategory("alle"); window.scrollTo({ top: 420, behavior: "smooth" }); } },
          { id: "mehr", label: "Mehr", icon: Menu, active: false, onClick: () => router.push("/settings") },
        ]}
      />

      {(showNew || preset) && (
        <NewProjectSheet
          preset={preset}
          onClose={() => { setShowNew(false); setPreset(null); }}
          onCreated={async (id) => {
            if (preset?.dreamId) { try { await dreams.update(preset.dreamId, { planned: true }); } catch {} }
            router.push(`/projects/${id}`);
          }}
          userId={user.id}
        />
      )}
      {destOpen && (
        <DestinationSheet
          d={destOpen}
          onClose={() => setDestOpen(null)}
          onPlan={() => { setPreset({ title: destOpen.name, emoji: destOpen.emoji, destination: destOpen }); setDestOpen(null); }}
          onDream={async () => {
            const d = destOpen;
            setDestOpen(null);
            if (!dreams.dreams.some((x) => x.name === d.name)) { try { await dreams.add({ name: d.name, category: d.kategorie, note: d.land }); } catch {} }
            window.scrollTo({ top: 520, behavior: "smooth" });
          }}
        />
      )}
      {merkEdit && (
        <MerkSheet
          initial={merkEdit === "new" ? undefined : merkEdit}
          trips={[...upcoming, ...past]}
          onSave={async (m) => { if (merkEdit === "new") await merk.add(m); else await merk.update(merkEdit.id, m); }}
          onDelete={merkEdit === "new" ? undefined : async () => { await merk.remove(merkEdit.id); }}
          onMove={merkEdit === "new" ? undefined : async (pid, m) => { await merk.moveToTrip({ ...merkEdit, ...m }, pid); router.push(`/projects/${pid}?tab=${MERK_ARTEN.find((a) => a.id === m.art)?.tab || "uebersicht"}`); }}
          onClose={() => setMerkEdit(null)}
        />
      )}
      {dreamEdit && (
        <DreamSheet
          initial={dreamEdit === "new" ? undefined : dreamEdit}
          prefillName={dreamEdit === "new" ? dreamPrefill : undefined}
          onUpload={dreams.uploadImage}
          onSave={async (d) => { if (dreamEdit === "new") await dreams.add(d); else await dreams.update(dreamEdit.id, d); }}
          onDelete={dreamEdit === "new" ? undefined : async () => { await dreams.remove(dreamEdit.id); }}
          onClose={() => { setDreamEdit(null); setDreamPrefill(""); }}
        />
      )}
      {showJoin && <JoinProjectSheet onClose={() => setShowJoin(false)} onJoined={(id) => (id ? router.push(`/projects/${id}`) : loadProjects())} />}
    </div>
  );
}

function AllLink({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ border: "none", background: "none", padding: "6px 0", color: "var(--aqua)", fontSize: 14, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
      Alle anzeigen <ArrowRight size={16} />
    </button>
  );
}

function CountdownPill({ project: p, onClick }: { project: Project; onClick: () => void }) {
  if (!p.start_date) return null;
  const phase = tripPhase(p.start_date, p.end_date);
  const d = daysUntil(p.start_date);
  const label = phase === "ongoing" ? "Läuft gerade" : d === 0 ? "Heute!" : d === 1 ? "Morgen!" : `In ${d} Tagen`;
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

function SectionHead({ title, action, icon }: { title: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
      <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 21, fontWeight: 800, margin: 0, display: "flex", alignItems: "center", gap: 8, whiteSpace: "nowrap", letterSpacing: "-0.02em" }}>{title}{icon}</h2>
      {action}
    </div>
  );
}

function HighlightChip({ label, spot, active, onClick }: { label: string; spot: SpotName; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 7, width: 76, padding: "6px 0", border: "none", background: "none", color: active ? "var(--ink)" : "var(--sub)", fontSize: 12.5, fontWeight: active ? 800 : 600 }}
    >
      <span style={{ transform: active ? "translateY(-2px)" : "none", transition: "transform 0.2s ease", display: "flex" }}>
        <Spot name={spot} size={56} ring={active} />
      </span>
      {label}
    </button>
  );
}

function NextTripPanel({ project: p, image, prep, onClick }: { project: Project; image: string; prep: { done: number; total: number } | null; onClick: () => void }) {
  const pct = prep && prep.total ? Math.round((prep.done / prep.total) * 100) : 0;
  const r = 30, c = 2 * Math.PI * r;
  return (
    <div className="lift fade-up" role="link" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === "Enter") onClick(); }}
      style={{ display: "flex", alignItems: "stretch", minHeight: 108, overflow: "hidden", cursor: "pointer", borderRadius: 24, background: "var(--card)", border: "1px solid var(--line)", boxShadow: "var(--shadow-lg)" }}>
      <span style={{ width: "36%", flexShrink: 0, position: "relative", background: "var(--bg2)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      </span>
      <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, padding: "12px 14px 12px 16px" }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18, lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13.5, color: "var(--sub)", marginTop: 8, lineHeight: 1.3 }}>
            <CalendarDays size={16} style={{ flexShrink: 0 }} /> {p.start_date ? fmtRange(p.start_date, p.end_date) : "Noch kein Termin"}
          </span>
        </span>
        <svg width="72" height="72" viewBox="0 0 72 72" role="img" aria-label={`Reisevorbereitung ${pct} Prozent`} style={{ flexShrink: 0 }}>
          <circle cx="36" cy="36" r={r} fill="none" stroke="var(--track)" strokeWidth="6" />
          <circle cx="36" cy="36" r={r} fill="none" stroke="var(--aqua)" strokeWidth="6" strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 36 36)" style={{ transition: "stroke-dashoffset 0.8s ease" }} />
          <text x="36" y="41" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--ink)">{pct}%</text>
        </svg>
      </span>
    </div>
  );
}

// Große Fotokarte im Magazin-Stil (Empfehlungen, Gespeichertes)
function PhotoTile({ image, title, sub, badge, fav, onFav, onClick, width = 150, height = 200, compact = false }: { image: string; title: string; sub: string; badge?: string; fav: boolean; onFav: () => void; onClick: () => void; width?: number | string; height?: number; compact?: boolean }) {
  return (
    <div className="lift" role="link" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === "Enter") onClick(); }}
      style={{ position: "relative", width, height, borderRadius: 24, overflow: "hidden", cursor: "pointer", background: "var(--bg2)", boxShadow: "var(--shadow)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      <span style={{ position: "absolute", inset: 0, background: photoScrimBottom }} />
      <span style={{ position: "absolute", top: 10, left: 10, right: 10, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 6 }}>
        {badge && !compact ? <span style={{ background: "#FFD8B0", color: "#3A2412", fontSize: 11.5, fontWeight: 800, padding: "5px 9px", borderRadius: 99, whiteSpace: "nowrap" }}>{badge}</span> : <span />}
        <HeartButton active={fav} onToggle={onFav} label={fav ? "Nicht mehr merken" : "Merken"} onPhoto size={36} />
      </span>
      <span style={{ position: "absolute", left: 12, right: 12, bottom: 12, color: "#FFFFFF" }}>
        <span style={{ display: "block", fontWeight: 800, fontSize: compact ? 13.5 : 15, lineHeight: 1.2 }}>{title}</span>
        <span style={{ display: "block", fontSize: compact ? 11.5 : 12, opacity: 0.88, marginTop: 3 }}>{compact && badge ? badge : sub}</span>
      </span>
    </div>
  );
}

function TripCard({ project: p, image, fav, onFav, onClick }: { project: Project; image: string; fav: boolean; onFav: () => void; onClick: () => void }) {
  const phase = tripPhase(p.start_date, p.end_date);
  const d = phase === "upcoming" && p.start_date ? daysUntil(p.start_date) : null;
  const badge = phase === "ongoing" ? "Läuft gerade" : d !== null ? (d === 0 ? "Heute!" : d === 1 ? "Morgen!" : `in ${d} Tagen`) : undefined;
  return <PhotoTile image={image} title={p.name} sub={p.start_date ? fmtRange(p.start_date, p.end_date) : "Noch kein Termin"} badge={badge} fav={fav} onFav={onFav} onClick={onClick} width={132} height={176} compact />;
}

// Traumziele: große Karten zum Wischen (Foto oder Illustration), mit Punkten darunter
const DREAM_TINTS: Record<string, string> = {
  strand: "linear-gradient(150deg, #1B8C8C 0%, #0F4C5C 100%)",
  natur: "linear-gradient(150deg, #2F7D6B 0%, #133F45 100%)",
  stadt: "linear-gradient(150deg, #4A5F8C 0%, #1D2B4A 100%)",
  kultur: "linear-gradient(150deg, #6F5FA8 0%, #2B2550 100%)",
  roadtrip: "linear-gradient(150deg, #C2683F 0%, #4A2A20 100%)",
  wellness: "linear-gradient(150deg, #B85A7A 0%, #4A2236 100%)",
};

function DreamCarousel({ dreams, loaded, onAdd, onEdit, onPlan }: { dreams: Dream[]; loaded: boolean; onAdd: () => void; onEdit: (d: Dream) => void; onPlan: (d: Dream) => void }) {
  const [index, setIndex] = useState(0);
  if (!loaded) return <div className="skeleton" style={{ height: 230, borderRadius: 26 }} />;

  if (dreams.length === 0) {
    return (
      <button onClick={onAdd} className="lift fade-up" style={{ position: "relative", width: "100%", height: 210, borderRadius: 26, overflow: "hidden", border: "1px solid var(--line)", background: "linear-gradient(150deg, var(--card2), var(--card))", padding: 0, textAlign: "left", color: "var(--ink)", boxShadow: "var(--shadow)" }}>
        <svg aria-hidden width="100%" height="100%" viewBox="0 0 360 210" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0, opacity: 0.5 }}>
          <path d="M20 180C90 120 160 170 230 90S330 40 350 20" stroke="var(--aqua)" strokeWidth="2.5" strokeDasharray="6 9" fill="none" className="route-dash" />
        </svg>
        <span style={{ position: "absolute", right: 18, top: 18, display: "flex", gap: 6 }}>
          <Spot name="strand" size={44} /><Spot name="natur" size={44} /><Spot name="stadt" size={44} />
        </span>
        <span style={{ position: "absolute", left: 20, right: 20, bottom: 20 }}>
          <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em" }}>Wohin träumst du dich?</span>
          <span style={{ display: "block", fontSize: 14, color: "var(--sub)", marginTop: 6, lineHeight: 1.45 }}>Sammle Orte, die du unbedingt noch sehen willst – mit Foto oder einfach als Idee.</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 12, padding: "9px 14px", borderRadius: 99, background: "var(--primary)", color: "var(--primary-t)", fontSize: 14, fontWeight: 800 }}>
            <Plus size={16} strokeWidth={2.8} /> Erstes Traumziel
          </span>
        </span>
      </button>
    );
  }

  return (
    <div>
      <div
        className="hscroll"
        onScroll={(e) => {
          const el = e.currentTarget;
          const card = el.firstElementChild as HTMLElement | null;
          if (card) setIndex(Math.round(el.scrollLeft / (card.offsetWidth + 12)));
        }}
        style={{ margin: "0 -20px", padding: "2px 20px 6px", scrollPaddingLeft: 20 }}
      >
        {dreams.map((d) => {
          const cat = DREAM_CATEGORIES.find((c) => c.id === d.category);
          return (
            <div key={d.id} className="lift" role="link" tabIndex={0} onClick={() => onEdit(d)} onKeyDown={(e) => { if (e.key === "Enter") onEdit(d); }}
              style={{ position: "relative", width: "min(88vw, 600px)", height: 230, borderRadius: 26, overflow: "hidden", cursor: "pointer", background: d.image ? "var(--bg2)" : DREAM_TINTS[d.category] || DREAM_TINTS.strand, boxShadow: "var(--shadow-lg)" }}>
              {d.image ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={d.image} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                  <span style={{ position: "absolute", inset: 0, background: photoScrimBottom }} />
                </>
              ) : (
                <span aria-hidden className="floaty" style={{ position: "absolute", right: 22, top: 40, display: "flex" }}>
                  <Spot name={d.category} size={104} />
                </span>
              )}
              <span style={{ position: "absolute", top: 14, left: 14, display: "flex", gap: 6 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#FFD8B0", color: "#3A2412", fontSize: 12.5, fontWeight: 800, padding: "6px 11px", borderRadius: 99 }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="#3A2412" aria-hidden="true"><path d="M12 2l3 7 7 .6-5.3 4.7L18.2 22 12 18l-6.2 4 1.5-7.7L2 9.6 9 9z" /></svg>
                  {d.planned ? "Geplant" : "Traumziel"}
                </span>
              </span>
              <span style={{ position: "absolute", left: 18, right: 18, bottom: 16, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, color: "#FFFFFF" }}>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontSize: 23, fontWeight: 800, lineHeight: 1.1, letterSpacing: "-0.02em", maxWidth: d.image ? "100%" : "62%" }}>{d.name}</span>
                  <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13.5, fontWeight: 600, opacity: 0.92, marginTop: 8 }}>
                    <Leaf size={15} /> {cat?.label}{d.note ? ` · ${d.note}` : ""}
                  </span>
                </span>
                <button onClick={(e) => { e.stopPropagation(); onPlan(d); }} aria-label={`${d.name} als Reise planen`} title="Als Reise planen"
                  style={{ width: 46, height: 46, borderRadius: "50%", border: "none", background: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "0 4px 14px rgba(0,0,0,0.25)" }}>
                  <ArrowRight size={21} color="#13212F" strokeWidth={2.4} />
                </button>
              </span>
            </div>
          );
        })}
        <button onClick={onAdd} className="lift" style={{ width: 150, height: 230, borderRadius: 26, border: "1.5px dashed var(--soft-b)", background: "transparent", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, color: "var(--ink)", fontSize: 14.5, fontWeight: 700 }}>
          <Plus size={32} strokeWidth={1.8} /> Traumziel
        </button>
      </div>
      <div style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 8 }} aria-hidden>
        {[...dreams, null].map((d, n) => (
          <span key={d?.id || "add"} style={{ width: n === index ? 20 : 7, height: 7, borderRadius: 7, background: n === index ? "var(--aqua)" : "var(--faint)", transition: "all 0.25s ease" }} />
        ))}
      </div>
    </div>
  );
}

// Entdecken-Ansicht: alle Ziele des Reiseführers als Raster, filterbar nach Art und Region
function ExploreGuide({ category, onCategory, onOpen }: { category: SpotName | "alle"; onCategory: (c: SpotName | "alle") => void; onOpen: (d: Destination) => void }) {
  const [region, setRegion] = useState<"alle" | "Europa" | "Weltweit">("alle");
  const arten: { id: SpotName | "alle"; label: string }[] = [
    { id: "alle", label: "Alle" }, { id: "strand", label: "Strand" }, { id: "natur", label: "Natur" }, { id: "stadt", label: "Städte" },
    { id: "kultur", label: "Kultur" }, { id: "wellness", label: "Wellness" },
  ];
  const list = DESTINATIONS.filter((d) => (category === "alle" || d.kategorie === category) && (region === "alle" || d.region === region));
  const chip = (active: boolean): React.CSSProperties => ({
    flexShrink: 0, height: 38, padding: "0 14px", borderRadius: 99, fontSize: 14, fontWeight: 700,
    border: active ? "1px solid transparent" : "1px solid var(--line)", background: active ? "var(--primary)" : "var(--card)", color: active ? "var(--primary-t)" : "var(--ink)",
  });
  return (
    <div>
      <SectionHead title="Neue Ziele entdecken" icon={<Spot name="karte" size={28} />} />
      <p style={{ fontSize: 14.5, color: "var(--sub)", margin: "-4px 0 14px", lineHeight: 1.45 }}>Lass dich inspirieren – tippe ein Ziel an für Highlights, beste Reisezeit und Tipps.</p>
      <div className="hscroll" style={{ gap: 8, margin: "0 -20px 10px", padding: "0 20px" }}>
        {arten.map((a) => <button key={a.id} onClick={() => onCategory(a.id)} aria-pressed={category === a.id} style={chip(category === a.id)}>{a.label}</button>)}
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {(["alle", "Europa", "Weltweit"] as const).map((r) => (
          <button key={r} onClick={() => setRegion(r)} aria-pressed={region === r}
            style={{ height: 34, padding: "0 12px", borderRadius: 99, fontSize: 13, fontWeight: 700, border: "none", background: region === r ? "color-mix(in srgb, var(--aqua) 18%, transparent)" : "transparent", color: region === r ? "var(--aqua)" : "var(--muted)" }}>
            {r === "alle" ? "Überall" : r}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p style={{ fontSize: 14, color: "var(--muted)" }}>Keine Ziele für diese Auswahl.</p>
      ) : (
        <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12 }}>
          {list.map((d) => (
            <button key={d.id} onClick={() => onOpen(d)} className="lift"
              style={{ position: "relative", height: 200, borderRadius: 22, overflow: "hidden", border: "none", padding: 0, textAlign: "left", color: "#FFFFFF", background: DEST_TINTS[d.kategorie] || DEST_TINTS.strand, boxShadow: "var(--shadow)" }}>
              <span style={{ position: "absolute", top: 12, left: 12 }}><Flag iso2={d.iso2} size={22} /></span>
              <span aria-hidden style={{ position: "absolute", right: 10, top: 28, display: "flex" }}><Spot name={d.kategorie} size={68} /></span>
              <span style={{ position: "absolute", left: 14, right: 12, bottom: 14 }}>
                <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 16.5, lineHeight: 1.15 }}>{d.name}</span>
                <span style={{ display: "block", fontSize: 12.5, opacity: 0.88, marginTop: 3 }}>{d.land}</span>
                <span style={{ display: "block", fontSize: 11.5, fontWeight: 700, opacity: 0.85, marginTop: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>☀ {d.reisezeit}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Reiseziele aus dem Reiseführer: illustrierte Karten zum Wischen
function DestinationRow({ items, onOpen }: { items: Destination[]; onOpen: (d: Destination) => void }) {
  if (items.length === 0) return <p style={{ fontSize: 14, color: "var(--muted)", margin: 0 }}>Noch keine Ziele in dieser Kategorie.</p>;
  return (
    <div className="hscroll" style={{ margin: "0 -20px", padding: "2px 20px 8px" }}>
      {items.map((d) => (
        <button key={d.id} onClick={() => onOpen(d)} className="lift"
          style={{ position: "relative", width: 168, height: 214, borderRadius: 24, overflow: "hidden", border: "none", padding: 0, textAlign: "left", color: "#FFFFFF", background: DEST_TINTS[d.kategorie] || DEST_TINTS.strand, boxShadow: "var(--shadow)" }}>
          <svg aria-hidden width="168" height="214" viewBox="0 0 168 214" style={{ position: "absolute", inset: 0, opacity: 0.25 }}>
            <path d="M-10 170C40 120 90 160 180 80" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="5 8" fill="none" />
          </svg>
          <span style={{ position: "absolute", top: 12, left: 12 }}><Flag iso2={d.iso2} size={24} /></span>
          <span aria-hidden style={{ position: "absolute", right: 10, top: 34, display: "flex" }}><Spot name={d.kategorie} size={78} /></span>
          <span style={{ position: "absolute", left: 14, right: 12, bottom: 14 }}>
            <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 17, lineHeight: 1.15 }}>{d.name}</span>
            <span style={{ display: "block", fontSize: 12.5, opacity: 0.88, marginTop: 3 }}>{d.land}</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 8, fontSize: 11.5, fontWeight: 700, background: "rgba(255,255,255,0.18)", padding: "4px 8px", borderRadius: 99, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              <CalendarDays size={12} style={{ flexShrink: 0 }} /> {d.reisezeit}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

// Merkliste: kompakte Karten zum Wischen
function MerkRow({ items, loaded, onAdd, onOpen }: { items: Merk[]; loaded: boolean; onAdd: () => void; onOpen: (m: Merk) => void }) {
  if (!loaded) return <div className="skeleton" style={{ height: 120 }} />;
  if (items.length === 0) {
    return (
      <button onClick={onAdd} className="lift" style={{ ...cardStyle, width: "100%", padding: 16, display: "flex", alignItems: "center", gap: 14, textAlign: "left", color: "var(--ink)" }}>
        <Spot name="tipps" size={48} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontWeight: 800, fontSize: 15.5 }}>Tipps von Freunden?</span>
          <span style={{ display: "block", fontSize: 13.5, color: "var(--muted)", marginTop: 3, lineHeight: 1.4 }}>Merk dir Restaurants, Orte oder Ausflüge – und übernimm sie später in eine Reise.</span>
        </span>
        <Plus size={22} color="var(--aqua)" />
      </button>
    );
  }
  return (
    <div className="hscroll stagger" style={{ margin: "0 -20px", padding: "2px 20px 8px" }}>
      {items.map((m) => {
        const art = MERK_ARTEN.find((a) => a.id === m.art);
        return (
          <button key={m.id} onClick={() => onOpen(m)} className="lift" style={{ ...cardStyle, width: 210, padding: 14, textAlign: "left", display: "flex", flexDirection: "column", gap: 10, color: "var(--ink)" }}>
            <span style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "100%" }}>
              <Spot name={art?.spot || "ideen"} size={42} />
              <span style={{ fontSize: 11.5, fontWeight: 800, padding: "4px 8px", borderRadius: 99, background: "var(--accent-soft)", color: "var(--accent)" }}>{art?.label}</span>
            </span>
            <span style={{ minWidth: 0, width: "100%" }}>
              <span style={{ display: "block", fontWeight: 800, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</span>
              <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {[m.ort, m.von ? `von ${m.von}` : ""].filter(Boolean).join(" · ") || "Noch keinem Ort zugeordnet"}
              </span>
            </span>
          </button>
        );
      })}
      <button onClick={onAdd} className="lift" style={{ width: 120, borderRadius: 22, border: "1.5px dashed var(--soft-b)", background: "transparent", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, color: "var(--ink)", fontSize: 13.5, fontWeight: 700 }}>
        <Plus size={26} strokeWidth={1.8} /> Merken
      </button>
    </div>
  );
}

function EmptyState({ onNew, onJoin }: { onNew: () => void; onJoin: () => void }) {
  return (
    <div className="fade-up" style={{ ...cardStyle, textAlign: "center", padding: "32px 24px", marginTop: 20 }}>
      <div style={{ display: "flex", justifyContent: "center", gap: 8 }}>
        <Spot name="strand" size={52} /><Spot name="natur" size={52} /><Spot name="stadt" size={52} />
      </div>
      <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 800, margin: "18px 0 6px" }}>Wohin geht's als Nächstes?</h2>
      <p style={{ fontSize: 15, color: STYLE.sub, margin: "0 0 22px", lineHeight: 1.5 }}>
        Leg deine erste Reise an – oder tritt mit einem Code der Reise von jemand anderem bei.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <button onClick={onNew} style={btnPrimary}><Plus size={18} /> Erste Reise anlegen</button>
        <button onClick={onJoin} style={btnSecondary}><UserPlus size={18} /> Mit Code beitreten</button>
      </div>
    </div>
  );
}

function NewProjectSheet({ onClose, onCreated, userId, preset }: { onClose: () => void; onCreated: (id: string) => void | Promise<void>; userId: string; preset?: TripPreset | null }) {
  return (
    <Sheet onClose={onClose} title={preset ? "Traumziel planen" : "Neue Reise"}>
      {preset?.destination && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: 16, background: "var(--bg2)", marginBottom: 16 }}>
          <Spot name={preset.destination.kategorie} size={44} />
          <span style={{ fontSize: 13.5, color: "var(--sub)", lineHeight: 1.4 }}>
            {preset.destination.highlights.length} Highlights, {preset.destination.essen.length} typische Gerichte und ein Tipp aus dem Reiseführer werden in die Reise übernommen.
          </span>
        </div>
      )}
      {preset?.image && (
        <div style={{ position: "relative", height: 120, borderRadius: 18, overflow: "hidden", marginBottom: 16 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preset.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          <span style={{ position: "absolute", inset: 0, background: photoScrimBottom }} />
          <span style={{ position: "absolute", left: 14, bottom: 10, color: "#FFFFFF", fontSize: 13, fontWeight: 700 }}>Titelbild wird übernommen</span>
        </div>
      )}
      <TripForm
        initial={{ name: preset?.title || "", emoji: preset?.emoji || TRIP_EMOJIS[0], startDate: "", endDate: "" }}
        submitLabel="Reise anlegen"
        savingLabel="Wird angelegt…"
        onSubmit={async (v) => {
          const { data, error } = await supabase
            .from("projects")
            .insert({ name: v.name, emoji: v.emoji, created_by: userId, start_date: v.startDate || null, end_date: v.endDate || null })
            .select("id")
            .single();
          if (error) return `Fehler beim Speichern: ${error.message}`;
          const id = (data as { id: string }).id;
          if (preset?.destination) {
            const d = preset.destination;
            const base = { project_id: id, position: 0, created_by: userId };
            await supabase.from("items").insert([
              ...d.highlights.map((h) => ({ ...base, section: h.art, data: { name: h.name, type: "", group: d.name, context: `${d.name}, ${d.land}`, note: h.info, rating: "" } })),
              ...d.essen.map((e) => ({ ...base, section: "essen", data: { name: e, type: "Typisch probieren", group: d.name, context: d.land, note: "", rating: "" } })),
              { ...base, section: "tipp", data: { title: `Tipp für ${d.name}`, text: d.tipp } },
            ]);
          }
          if (preset?.image) {
            // Foto des Traumziels als Titelbild übernehmen (gleicher Mechanismus wie "Titelbild wählen")
            await supabase.from("items").insert({ project_id: id, section: "cover", data: { url: preset.image }, position: 0, created_by: userId });
          }
          await onCreated(id);
          return null;
        }}
      />
    </Sheet>
  );
}

function JoinProjectSheet({ onClose, onJoined }: { onClose: () => void; onJoined: (id: string | null) => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setSaving(true);
    setError("");
    const { data, error } = await supabase.rpc("join_project_by_code", { code: code.trim().toLowerCase() });
    setSaving(false);
    if (error) {
      setError("Code nicht gefunden. Bitte nochmal prüfen.");
      return;
    }
    onClose();
    onJoined((data as string) || null);
  };

  return (
    <Sheet onClose={onClose} title="Einer Reise beitreten">
      <form onSubmit={handleJoin}>
        <p style={{ fontSize: 15, color: STYLE.sub, margin: "0 0 16px", lineHeight: 1.5 }}>
          Gib den Einladungscode ein, den dir jemand aus der Reisegruppe geschickt hat.
        </p>
        <label htmlFor="join-code" style={labelStyle}>Einladungscode</label>
        <input
          id="join-code"
          autoFocus
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="z. B. a1b2c3d4"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          style={{ ...inputStyle, fontSize: 20, letterSpacing: 3, textAlign: "center", fontWeight: 600, marginBottom: 12 }}
        />
        {error && <div role="alert" style={{ color: STYLE.danger, fontSize: 14, marginBottom: 12 }}>{error}</div>}
        <button type="submit" disabled={saving || !code.trim()} style={{ ...btnPrimary, width: "100%", opacity: saving || !code.trim() ? 0.5 : 1 }}>
          {saving ? "Trete bei…" : "Beitreten"}
        </button>
      </form>
    </Sheet>
  );
}
