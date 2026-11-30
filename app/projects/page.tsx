"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useUser } from "@/lib/useUser";
import { STYLE, FONT_DISPLAY, FONT_SCRIPT, cardStyle, inputStyle, labelStyle, btnPrimary, btnSecondary, photoScrimBottom } from "@/lib/style";
import type { Project } from "@/lib/types";
import { Plus, UserPlus, ChevronRight, Search, X, CalendarDays, Home, Compass, Map as MapIcon, Bookmark, Menu } from "lucide-react";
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
  { id: "natur", label: "Natur" },
  { id: "stadt", label: "Städte" },
  { id: "strand", label: "Strände" },
  { id: "roadtrip", label: "Abenteuer" },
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
  const heroImage = hero ? coverOf(hero) : "/covers/bucht.jpg";

  return (
    <div style={{ minHeight: "100vh", background: STYLE.paperDim, paddingBottom: "calc(110px + env(safe-area-inset-bottom))" }}>
      <NamePrompt />

      {/* ---------- "Explore the World": großes Foto mit Headline, Suche und Kategorien ---------- */}
      <section style={{ position: "relative", overflow: "hidden", color: "#FFFFFF" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={heroImage} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 40%" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(6,16,26,0.45) 0%, rgba(6,16,26,0.15) 28%, rgba(6,16,26,0.45) 55%, rgba(10,21,32,0.9) 86%, var(--bg) 100%)" }} />
        <div style={{ position: "relative", maxWidth: 720, margin: "0 auto", padding: "calc(16px + env(safe-area-inset-top)) 20px 34px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="#FFFFFF" role="img" aria-label="Good Trips" style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.35))", transform: "rotate(-12deg)" }}><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 00-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" /></svg>
            <span style={{ display: "flex", gap: 8 }}>
              <ThemeToggle onPhoto />
              <button
                onClick={() => router.push("/settings")}
                aria-label="Profil und Einstellungen"
                style={{ width: 48, height: 48, borderRadius: "50%", border: "2px solid rgba(255,255,255,0.9)", background: "#F2C9A8", padding: 0, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", color: "#13212F", fontWeight: 800, fontSize: 17, boxShadow: "0 4px 14px rgba(0,0,0,0.3)" }}
              >
                {avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (displayName ? displayName.charAt(0).toUpperCase() : "?")}
              </button>
            </span>
          </div>

          <div className="fade-up" style={{ marginTop: 70 }}>
            {displayName && (
              <div style={{ fontFamily: FONT_SCRIPT, fontSize: 22, color: "#8BEFE4", textShadow: "0 1px 12px rgba(0,0,0,0.45)", marginBottom: 2 }}>
                {timeGreeting()}, {displayName}
              </div>
            )}
            <h1 style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 50, lineHeight: 0.98, letterSpacing: "-0.035em", margin: 0, textShadow: "0 2px 22px rgba(0,0,0,0.35)" }}>
              Explore<br />the World
            </h1>
            <p style={{ fontSize: 16, fontWeight: 500, margin: "12px 0 0", opacity: 0.92, textShadow: "0 1px 10px rgba(0,0,0,0.35)" }}>Deine nächste Reise beginnt hier.</p>
          </div>

          {/* Suche (Glas) */}
          <div style={{ position: "relative", marginTop: 26 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 12, height: 58, borderRadius: 29, padding: "0 8px 0 20px", background: "rgba(255,255,255,0.16)", border: "1px solid rgba(255,255,255,0.22)", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", boxShadow: "0 10px 30px rgba(0,0,0,0.25)" }}>
              <Search size={20} color="#FFFFFF" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Wohin möchtest du reisen?"
                aria-label="Reisen und gemerkte Orte durchsuchen"
                className="on-photo-input"
                style={{ flex: 1, minWidth: 0, border: "none", background: "transparent", outline: "none", boxShadow: "none", fontSize: 15.5, color: "#FFFFFF" }}
              />
              {query ? (
                <button onClick={() => setQuery("")} aria-label="Suche leeren" style={{ width: 42, height: 42, borderRadius: "50%", border: "none", background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", color: "#FFFFFF" }}><X size={18} /></button>
              ) : (
                <span style={{ width: 42, height: 42, borderRadius: "50%", background: "rgba(255,255,255,0.88)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="#13212F" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8z" /></svg>
                </span>
              )}
            </label>
            {searchHits && (
              <div className="fade-up" style={{ position: "absolute", left: 0, right: 0, top: 66, zIndex: 20, ...cardStyle, padding: 6, color: "var(--ink)" }}>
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

          {/* Kategorien als Glas-Kacheln (filtern "Meine Reisen") */}
          <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10, marginTop: 22 }}>
            {CATEGORY_TILES.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setCategory(active ? "alle" : c.id)}
                  aria-pressed={active}
                  className="lift"
                  style={{
                    display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "14px 4px 12px", borderRadius: 22,
                    background: active ? "rgba(95,214,203,0.22)" : "rgba(255,255,255,0.1)",
                    border: active ? "1.5px solid #5FD6CB" : "1px solid rgba(255,255,255,0.16)",
                    boxShadow: active ? "0 0 22px rgba(95,214,203,0.35)" : "none",
                    backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)",
                    color: "#FFFFFF", fontSize: 13, fontWeight: 700,
                  }}
                >
                  <Spot name={c.id} size={40} />
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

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
            {/* ---------- Für dich entdeckt: die nächste Reise ---------- */}
            {view === "home" && hero && (category === "alle" || categoryOf(hero.emoji) === category) && (
              <section style={{ marginTop: 6 }}>
                <SectionHead
                  title={tripPhase(hero.start_date, hero.end_date) === "ongoing" ? "Gerade unterwegs" : "Für dich entdeckt"}
                  action={<a href="#meine-reisen" style={{ fontSize: 13.5, fontWeight: 600, color: "var(--sub)", textDecoration: "none", display: "flex", alignItems: "center", gap: 4 }}>Alle anzeigen <ChevronRight size={15} /></a>}
                />
                <NextTripCard project={hero} image={coverOf(hero)} prep={prep} fav={favs.includes(hero.id)} onFav={() => toggleFav(hero.id)} onClick={() => open(hero)} />
              </section>
            )}

            {view === "saved" && (
              <section style={{ marginTop: 6 }}>
                <SectionHead title="Gespeichert" icon={<Spot name="favorit" size={28} />} />
                {favIdeas.length === 0 && favs.length === 0 && (
                  <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 14, padding: 16 }}>
                    <Spot name="favorit" size={46} />
                    <span style={{ fontSize: 14.5, color: "var(--sub)", lineHeight: 1.45 }}>Tippe auf ein Herz – bei einer Reise oder einer Idee –, dann findest du sie hier wieder.</span>
                  </div>
                )}
                {projects.filter((p) => favs.includes(p.id)).length > 0 && (
                  <div className="stagger" style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 6 }}>
                    {projects.filter((p) => favs.includes(p.id)).map((p) => (
                      <TripRow key={p.id} project={p} image={coverOf(p)} fav onFav={() => toggleFav(p.id)} onClick={() => open(p)} />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ---------- Gemerkt (Herz) ---------- */}
            {favIdeas.length > 0 && category === "alle" && (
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

            {/* ---------- Meine Reisen ---------- */}
            {view === "home" && (
            <section id="meine-reisen" style={{ marginTop: 26, scrollMarginTop: 20 }}>
              <SectionHead
                title="Meine Reisen"
                action={
                  <span style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => setShowJoin(true)} style={{ height: 36, padding: "0 12px", borderRadius: 99, border: "1px solid var(--line)", background: "var(--card)", fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", gap: 6, color: "var(--ink)" }}><UserPlus size={15} /> Code</button>
                    <button onClick={() => setShowNew(true)} style={{ height: 36, padding: "0 14px", borderRadius: 99, border: "none", background: "var(--primary)", color: "var(--primary-t)", fontSize: 13, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}><Plus size={15} strokeWidth={2.6} /> Neu</button>
                  </span>
                }
              />
              {visibleTrips.length === 0 ? (
                <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 14, padding: 16 }}>
                  <Spot name={category === "alle" ? "koffer" : (category as SpotName)} size={46} />
                  <span style={{ fontSize: 14.5, color: "var(--sub)", lineHeight: 1.45 }}>
                    {category === "alle" ? "Keine weiteren Reisen geplant – Zeit für eine neue Idee?" : "Noch keine Reise in dieser Kategorie."}
                  </span>
                </div>
              ) : (
                <div className="stagger" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {visibleTrips.map((p) => (
                    <TripRow key={p.id} project={p} image={coverOf(p)} fav={favs.includes(p.id)} onFav={() => toggleFav(p.id)} onClick={() => open(p)} />
                  ))}
                </div>
              )}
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

      {/* ---------- Untere Navigation ---------- */}
      <nav aria-label="Hauptnavigation" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 30, background: "var(--nav-bg)", backdropFilter: "saturate(1.8) blur(18px)", WebkitBackdropFilter: "saturate(1.8) blur(18px)", borderTop: "1px solid var(--line)", borderRadius: "26px 26px 0 0", boxShadow: "0 -8px 24px rgba(0,0,0,0.12)", paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div style={{ maxWidth: 560, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", padding: "8px 4px 6px" }}>
          {([
            { id: "home", label: "Home", icon: Home, onClick: () => { setView("home"); window.scrollTo({ top: 0, behavior: "smooth" }); } },
            { id: "entdecken", label: "Entdecken", icon: Compass, onClick: () => (hero ? router.push(`/projects/${hero.id}?tab=mustdo`) : setShowNew(true)) },
            { id: "karte", label: "Karte", icon: MapIcon, onClick: () => (hero ? router.push(`/projects/${hero.id}?tab=route`) : setShowNew(true)) },
            { id: "saved", label: "Gespeichert", icon: Bookmark, onClick: () => { setView("saved"); setCategory("alle"); window.scrollTo({ top: 380, behavior: "smooth" }); } },
            { id: "mehr", label: "Mehr", icon: Menu, onClick: () => router.push("/settings") },
          ] as const).map((n) => {
            const Icon = n.icon;
            const active = n.id === view;
            return (
              <button key={n.id} onClick={n.onClick} aria-current={active ? "page" : undefined}
                style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "4px 0", border: "none", background: "none", color: active ? "var(--aqua)" : "var(--muted)", fontSize: 11.5, fontWeight: active ? 800 : 500 }}>
                <span style={{ width: 46, height: 46, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: active ? "color-mix(in srgb, var(--aqua) 18%, transparent)" : "transparent", boxShadow: active ? "0 0 20px color-mix(in srgb, var(--aqua) 45%, transparent)" : "none", transition: "all 0.25s ease" }}>
                  <Icon size={22} strokeWidth={active ? 2.4 : 1.8} fill={active && n.id === "home" ? "currentColor" : "none"} />
                </span>
                {n.label}
              </button>
            );
          })}
        </div>
      </nav>

      {showNew && <NewProjectSheet onClose={() => setShowNew(false)} onCreated={(id) => router.push(`/projects/${id}`)} userId={user.id} />}
      {showJoin && <JoinProjectSheet onClose={() => setShowJoin(false)} onJoined={(id) => (id ? router.push(`/projects/${id}`) : loadProjects())} />}
    </div>
  );
}

function SectionHead({ title, action, icon }: { title: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
      <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 19, fontWeight: 800, margin: 0, display: "flex", alignItems: "center", gap: 8, whiteSpace: "nowrap" }}>{title}{icon}</h2>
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

function NextTripCard({ project: p, image, prep, fav, onFav, onClick }: { project: Project; image: string; prep: { done: number; total: number } | null; fav: boolean; onFav: () => void; onClick: () => void }) {
  const phase = tripPhase(p.start_date, p.end_date);
  const total = p.start_date && p.end_date ? daysBetween(p.start_date, p.end_date) + 1 : null;
  let chip = "Nächste Reise";
  if (phase === "ongoing" && p.start_date) chip = `Tag ${daysBetween(p.start_date, todayISO()) + 1}${total ? ` von ${total}` : ""}`;
  else if (p.start_date) {
    const d = daysUntil(p.start_date);
    chip = d === 0 ? "Heute geht's los!" : d === 1 ? "Morgen geht's los!" : `Noch ${d} Tage`;
  }
  const pct = prep && prep.total ? Math.round((prep.done / prep.total) * 100) : null;
  const catLabel = CATEGORY_TILES.find((c) => c.id === categoryOf(p.emoji))?.label;

  return (
    <div className="lift fade-up" role="link" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === "Enter") onClick(); }}
      style={{ position: "relative", height: 250, borderRadius: 26, overflow: "hidden", cursor: "pointer", boxShadow: "var(--shadow-lg)", background: "var(--bg2)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      <div style={{ position: "absolute", inset: 0, background: photoScrimBottom }} />
      <div style={{ position: "absolute", top: 14, left: 14, right: 14, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#FFD8B0", color: "#3A2412", fontSize: 13, fontWeight: 800, padding: "7px 12px", borderRadius: 99 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#3A2412" aria-hidden="true"><path d="M12 2l3 7 7 .6-5.3 4.7L18.2 22 12 18l-6.2 4 1.5-7.7L2 9.6 9 9z" /></svg>
          {chip}
        </span>
        <HeartButton active={fav} onToggle={onFav} label={fav ? "Nicht mehr merken" : "Reise merken"} onPhoto size={44} />
      </div>
      <div style={{ position: "absolute", left: 18, right: 18, bottom: 16, color: "#FFFFFF" }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: 800, lineHeight: 1.08, letterSpacing: "-0.02em", maxWidth: "85%" }}>{p.name}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, fontWeight: 600, opacity: 0.92, marginTop: 8, flexWrap: "wrap" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><CalendarDays size={15} /> {total ? `${total} Tage` : fmtRange(p.start_date, p.end_date)}</span>
          {catLabel && <><span aria-hidden>·</span><span>{catLabel}</span></>}
          {pct !== null && <><span aria-hidden>·</span><span>{pct} % vorbereitet</span></>}
        </div>
      </div>
    </div>
  );
}

function TripRow({ project: p, image, fav, onFav, onClick }: { project: Project; image: string; fav: boolean; onFav: () => void; onClick: () => void }) {
  const phase = tripPhase(p.start_date, p.end_date);
  const d = phase === "upcoming" && p.start_date ? daysUntil(p.start_date) : null;
  return (
    <div className="lift" role="link" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === "Enter") onClick(); }}
      style={{ ...cardStyle, padding: 10, display: "flex", alignItems: "center", gap: 14, cursor: "pointer" }}>
      <span style={{ position: "relative", width: 64, height: 64, borderRadius: 16, overflow: "hidden", flexShrink: 0, background: "var(--bg2)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        <span aria-hidden style={{ position: "absolute", right: 3, bottom: 3, fontSize: 15, lineHeight: 1, filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.4))" }}>{p.emoji}</span>
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 800, fontSize: 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
        <span style={{ display: "block", fontSize: 13.5, color: STYLE.muted, marginTop: 3 }}>{p.start_date ? fmtRange(p.start_date, p.end_date) : "Noch kein Termin"}</span>
        {(d !== null || phase === "ongoing") && (
          <span style={{ display: "inline-block", marginTop: 6, fontSize: 12, fontWeight: 800, padding: "3px 9px", borderRadius: 99, background: phase === "ongoing" ? "var(--accent-soft)" : "var(--soft)", color: phase === "ongoing" ? "var(--accent)" : "var(--aqua)" }}>
            {phase === "ongoing" ? "Läuft gerade" : d === 0 ? "Heute!" : d === 1 ? "Morgen!" : `in ${d} Tagen`}
          </span>
        )}
      </span>
      <HeartButton active={fav} onToggle={onFav} label={fav ? "Nicht mehr merken" : "Reise merken"} />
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

function NewProjectSheet({ onClose, onCreated, userId }: { onClose: () => void; onCreated: (id: string) => void; userId: string }) {
  return (
    <Sheet onClose={onClose} title="Neue Reise">
      <TripForm
        initial={{ name: "", emoji: TRIP_EMOJIS[0], startDate: "", endDate: "" }}
        submitLabel="Reise anlegen"
        savingLabel="Wird angelegt…"
        onSubmit={async (v) => {
          const { data, error } = await supabase
            .from("projects")
            .insert({ name: v.name, emoji: v.emoji, created_by: userId, start_date: v.startDate || null, end_date: v.endDate || null })
            .select("id")
            .single();
          if (error) return `Fehler beim Speichern: ${error.message}`;
          onCreated((data as { id: string }).id);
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
