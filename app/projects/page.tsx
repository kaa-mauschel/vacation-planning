"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useUser } from "@/lib/useUser";
import { STYLE, FONT_DISPLAY, FONT_SCRIPT, cardStyle, inputStyle, labelStyle, btnPrimary, btnSecondary, photoScrimBottom } from "@/lib/style";
import type { Project } from "@/lib/types";
import { Plus, UserPlus, ChevronRight, Search, X, CalendarDays, Home, Compass, Map as MapIcon, Heart, Menu, ArrowRight } from "lucide-react";
import FloatingNav from "@/components/FloatingNav";
import { Clock, Leaf } from "lucide-react";
import { INSPIRATIONS, useFavoriteInspirations, type Inspiration } from "@/lib/inspiration";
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
  const [prep, setPrep] = useState<{ done: number; total: number } | null>(null);
  const { favs, toggle: toggleFav } = useFavoriteTrips();
  const [view, setView] = useState<"home" | "saved">("home");
  const [preset, setPreset] = useState<Inspiration | null>(null);
  const { favs: inspoFavs, toggle: toggleInspo } = useFavoriteInspirations();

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

  const searchHits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const trips = projects.filter((p) => p.name.toLowerCase().includes(q)).map((p) => ({ key: p.id, title: p.name, sub: p.start_date ? fmtRange(p.start_date, p.end_date) : "Reise", href: `/projects/${p.id}`, spot: categoryOf(p.emoji) }));
    const ideas = favIdeas.filter((it) => (it.data?.name || "").toLowerCase().includes(q)).map((it) => ({ key: it.id, title: it.data.name, sub: `Gemerkt · ${projects.find((p) => p.id === it.project_id)?.name || ""}`, href: `/projects/${it.project_id}?tab=${IDEA_SECTIONS[it.section]?.tab || "uebersicht"}`, spot: IDEA_SECTIONS[it.section]?.spot || "ideen" }));
    return [...trips, ...ideas].slice(0, 6);
  }, [query, projects, favIdeas]);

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
              {searchHits.length === 0 ? (
                <div style={{ padding: 14, fontSize: 14, color: "var(--muted)" }}>Nichts gefunden – probier einen anderen Begriff.</div>
              ) : searchHits.map((h) => (
                <button key={h.key} onClick={() => router.push(h.href)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: 10, border: "none", background: "none", borderRadius: 12, textAlign: "left", color: "var(--ink)" }}>
                  <Spot name={h.spot} size={38} />
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ display: "block", fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.title}</span>
                    <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>{h.sub}</span>
                  </span>
                  <ChevronRight size={17} color="var(--faint)" />
                </button>
              ))}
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
            {/* ---------- Für dich entdeckt (Inspirations-Karussell) ---------- */}
            {view === "home" && category === "alle" && (
              <section style={{ marginTop: 28 }}>
                <SectionHead title="Für dich entdeckt" action={<AllLink onClick={() => setView("saved")} />} />
                <InspoCarousel favs={inspoFavs} onFav={toggleInspo} onOpen={(i) => setPreset(i)} />
              </section>
            )}

            {/* ---------- Deine nächste Reise ---------- */}
            {view === "home" && hero && (category === "alle" || categoryOf(hero.emoji) === category) && (
              <section style={{ marginTop: 24 }}>
                <SectionHead title={tripPhase(hero.start_date, hero.end_date) === "ongoing" ? "Gerade unterwegs" : "Deine nächste Reise"} action={<CountdownPill project={hero} onClick={() => open(hero)} />} />
                <NextTripPanel project={hero} image={coverOf(hero)} prep={prep} onClick={() => open(hero)} />
              </section>
            )}

            {view === "saved" && (
              <section style={{ marginTop: 8 }}>
                <SectionHead title="Gespeichert" icon={<Spot name="favorit" size={28} />} />
                {favIdeas.length === 0 && favs.length === 0 && inspoFavs.length === 0 && (
                  <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 14, padding: 16 }}>
                    <Spot name="favorit" size={46} />
                    <span style={{ fontSize: 14.5, color: "var(--sub)", lineHeight: 1.45 }}>Tippe auf ein Herz – bei einer Reise, einer Idee oder einer Empfehlung –, dann findest du sie hier wieder.</span>
                  </div>
                )}
                {(projects.some((p) => favs.includes(p.id)) || inspoFavs.length > 0) && (
                  <div className="hscroll" style={{ margin: "0 -20px", padding: "2px 20px 8px" }}>
                    {projects.filter((p) => favs.includes(p.id)).map((p) => (
                      <TripCard key={p.id} project={p} image={coverOf(p)} fav onFav={() => toggleFav(p.id)} onClick={() => open(p)} />
                    ))}
                    {INSPIRATIONS.filter((i) => inspoFavs.includes(i.id)).map((i) => (
                      <PhotoTile key={i.id} image={i.image} title={i.title} sub={i.meta} badge={i.label} fav onFav={() => toggleInspo(i.id)} onClick={() => setPreset(i)} />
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

            {/* ---------- Gemerkt (Herz) ---------- */}
            {favIdeas.length > 0 && category === "alle" && view === "home" && (
              <section style={{ marginTop: 26 }}>
                <SectionHead title="Gemerkt" icon={<span className="floaty" style={{ display: "inline-flex" }}><svg width="17" height="17" viewBox="0 0 24 24" fill="var(--heart)" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" /></svg></span>} />
                <div className="hscroll" style={{ margin: "0 -20px", padding: "2px 20px 8px" }}>
                  {favIdeas.map((it) => {
                    const meta = IDEA_SECTIONS[it.section];
                    const trip = projects.find((p) => p.id === it.project_id);
                    return (
                      <button key={it.id} onClick={() => router.push(`/projects/${it.project_id}?tab=${meta?.tab || "uebersicht"}`)} className="lift" style={{ ...cardStyle, width: 200, padding: 14, textAlign: "left", display: "flex", flexDirection: "column", gap: 10 }}>
                        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "100%" }}>
                          <Spot name={meta?.spot || "ideen"} size={42} />
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="var(--heart)" aria-label="Gemerkt" role="img"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" /></svg>
                        </span>
                        <span style={{ minWidth: 0, width: "100%" }}>
                          <span style={{ display: "block", fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.data?.name}</span>
                          <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{meta?.label} · {trip?.name}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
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
          { id: "entdecken", label: "Entdecken", icon: Compass, active: false, onClick: () => (hero ? router.push(`/projects/${hero.id}?tab=mustdo`) : setShowNew(true)) },
          { id: "karte", label: "Karte", icon: MapIcon, active: false, onClick: () => (hero ? router.push(`/projects/${hero.id}?tab=route`) : setShowNew(true)) },
          { id: "saved", label: "Gespeichert", icon: Heart, active: view === "saved", onClick: () => { setView("saved"); setCategory("alle"); window.scrollTo({ top: 420, behavior: "smooth" }); } },
          { id: "mehr", label: "Mehr", icon: Menu, active: false, onClick: () => router.push("/settings") },
        ]}
      />

      {(showNew || preset) && <NewProjectSheet preset={preset} onClose={() => { setShowNew(false); setPreset(null); }} onCreated={(id) => router.push(`/projects/${id}`)} userId={user.id} />}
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

// "Für dich entdeckt": große Fotokarten zum Wischen, mit Punkten darunter
function InspoCarousel({ favs, onFav, onOpen }: { favs: string[]; onFav: (id: string) => void; onOpen: (i: Inspiration) => void }) {
  const [index, setIndex] = useState(0);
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
        {INSPIRATIONS.map((i) => (
          <div key={i.id} className="lift" role="link" tabIndex={0} onClick={() => onOpen(i)} onKeyDown={(e) => { if (e.key === "Enter") onOpen(i); }}
            style={{ position: "relative", width: "min(88vw, 600px)", height: 230, borderRadius: 26, overflow: "hidden", cursor: "pointer", background: "var(--bg2)", boxShadow: "var(--shadow-lg)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.image} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
            <span style={{ position: "absolute", inset: 0, background: photoScrimBottom }} />
            <span style={{ position: "absolute", top: 14, left: 14, right: 14, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#FFD8B0", color: "#3A2412", fontSize: 12.5, fontWeight: 800, padding: "6px 11px", borderRadius: 99 }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="#3A2412" aria-hidden="true"><path d="M12 2l3 7 7 .6-5.3 4.7L18.2 22 12 18l-6.2 4 1.5-7.7L2 9.6 9 9z" /></svg>
                {i.label}
              </span>
              <HeartButton active={favs.includes(i.id)} onToggle={() => onFav(i.id)} label={favs.includes(i.id) ? "Nicht mehr merken" : "Empfehlung merken"} onPhoto size={42} />
            </span>
            <span style={{ position: "absolute", left: 18, right: 18, bottom: 16, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, color: "#FFFFFF" }}>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontSize: 23, fontWeight: 800, lineHeight: 1.1, letterSpacing: "-0.02em" }}>{i.title}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13.5, fontWeight: 600, opacity: 0.92, marginTop: 8 }}>
                  <Clock size={15} /> {i.meta.split(" · ")[0]} <span aria-hidden>·</span> <Leaf size={15} /> {i.meta.split(" · ")[1]}
                </span>
              </span>
              <span aria-hidden style={{ width: 46, height: 46, borderRadius: "50%", background: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "0 4px 14px rgba(0,0,0,0.25)" }}>
                <ArrowRight size={21} color="#13212F" strokeWidth={2.4} />
              </span>
            </span>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 8 }} aria-hidden>
        {INSPIRATIONS.map((i, n) => (
          <span key={i.id} style={{ width: n === index ? 20 : 7, height: 7, borderRadius: 7, background: n === index ? "var(--aqua)" : "var(--faint)", transition: "all 0.25s ease" }} />
        ))}
      </div>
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

function NewProjectSheet({ onClose, onCreated, userId, preset }: { onClose: () => void; onCreated: (id: string) => void; userId: string; preset?: Inspiration | null }) {
  return (
    <Sheet onClose={onClose} title={preset ? "Reise aus Empfehlung" : "Neue Reise"}>
      {preset && (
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
          if (preset) {
            // Titelbild der Empfehlung übernehmen (gleicher Mechanismus wie "Titelbild wählen")
            await supabase.from("items").insert({ project_id: id, section: "cover", data: { url: preset.image }, position: 0, created_by: userId });
          }
          onCreated(id);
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
