"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useUser } from "@/lib/useUser";
import { STYLE, FONT_DISPLAY, FONT_SCRIPT, cardStyle, inputStyle, labelStyle, btnPrimary, btnSecondary, photoScrimBottom } from "@/lib/style";
import type { Project } from "@/lib/types";
import { Plus, UserPlus, ChevronRight, Search, X, CalendarDays } from "lucide-react";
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
    <div style={{ minHeight: "100vh", background: STYLE.paperDim, paddingBottom: 48 }}>
      <NamePrompt />

      {/* ---------- Emotionale Begrüßung über einem großen Foto ---------- */}
      <section style={{ position: "relative", minHeight: 430, overflow: "hidden" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={heroImage} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 45%" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(6,16,26,0.55) 0%, rgba(6,16,26,0.25) 40%, rgba(6,16,26,0.55) 75%, var(--bg) 100%)" }} />
        <div style={{ position: "relative", maxWidth: 720, margin: "0 auto", padding: "calc(16px + env(safe-area-inset-top)) 20px 0", color: "#FFFFFF" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="#FFFFFF" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 00-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" /></svg>
              <span style={{ fontFamily: FONT_SCRIPT, fontSize: 22 }}>Good Trips</span>
            </span>
            <span style={{ display: "flex", gap: 8 }}>
              <ThemeToggle onPhoto />
              <button
                onClick={() => router.push("/settings")}
                aria-label="Profil und Einstellungen"
                style={{ width: 44, height: 44, borderRadius: "50%", border: "2px solid rgba(255,255,255,0.85)", background: "var(--accent-soft)", padding: 0, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink)", fontWeight: 800, fontSize: 16 }}
              >
                {avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (displayName ? displayName.charAt(0).toUpperCase() : "?")}
              </button>
            </span>
          </div>

          <div className="fade-up" style={{ marginTop: 54 }}>
            <div style={{ fontFamily: FONT_SCRIPT, fontSize: 24, color: "#8BEFE4", textShadow: "0 1px 12px rgba(0,0,0,0.45)" }}>
              {timeGreeting()}{displayName ? `, ${displayName}` : ""}
            </div>
            <h1 style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 44, lineHeight: 1, letterSpacing: "-0.03em", margin: "6px 0 0", textShadow: "0 2px 18px rgba(0,0,0,0.3)" }}>
              Entdecke<br />die Welt
            </h1>
            <p style={{ fontSize: 15.5, fontWeight: 500, margin: "10px 0 0", opacity: 0.92 }}>Deine nächste Reise beginnt hier.</p>
          </div>

          {/* Suche */}
          <div style={{ position: "relative", marginTop: 22 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 10, height: 54, borderRadius: 27, padding: "0 8px 0 18px", background: "var(--glass)", border: "1px solid var(--glass-line)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)", boxShadow: "var(--shadow-lg)" }}>
              <Search size={19} color="var(--ink)" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Reise, Ort, Erlebnis…"
                aria-label="Reisen und gemerkte Orte durchsuchen"
                style={{ flex: 1, minWidth: 0, border: "none", background: "transparent", outline: "none", boxShadow: "none", fontSize: 15, color: "var(--ink)" }}
              />
              {query ? (
                <button onClick={() => setQuery("")} aria-label="Suche leeren" style={{ width: 38, height: 38, borderRadius: "50%", border: "none", background: "var(--chip)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink)" }}><X size={17} /></button>
              ) : (
                <span style={{ width: 38, height: 38, borderRadius: "50%", background: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--primary-t)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8z" /></svg>
                </span>
              )}
            </label>
            {searchHits && (
              <div className="fade-up" style={{ position: "absolute", left: 0, right: 0, top: 62, zIndex: 20, ...cardStyle, padding: 6, color: "var(--ink)" }}>
                {searchHits.length === 0 ? (
                  <div style={{ padding: 14, fontSize: 14, color: "var(--muted)" }}>Nichts gefunden – probier einen anderen Begriff.</div>
                ) : searchHits.map((h) => (
                  <button key={h.key} onClick={() => router.push(h.href)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: 10, border: "none", background: "none", borderRadius: 12, textAlign: "left" }}>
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
        </div>
      </section>

      <main style={{ maxWidth: 720, margin: "0 auto", padding: "0 20px" }}>
        {loadingProjects ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 20 }}>
            <div className="skeleton" style={{ height: 70 }} />
            <div className="skeleton" style={{ height: 240, borderRadius: 26 }} />
            <div className="skeleton" style={{ height: 80 }} />
          </div>
        ) : loadError ? (
          <div style={{ ...cardStyle, textAlign: "center", marginTop: 20 }}>
            <p style={{ fontSize: 15, color: STYLE.sub, margin: "0 0 14px" }}>{loadError}</p>
            <button onClick={() => { setLoadingProjects(true); loadProjects(); }} style={{ ...btnSecondary, margin: "0 auto" }}>Nochmal versuchen</button>
          </div>
        ) : projects.length === 0 ? (
          <EmptyState onNew={() => setShowNew(true)} onJoin={() => setShowJoin(true)} />
        ) : (
          <>
            {/* ---------- Reise-Highlights (Filter mit kleinen Illustrationen) ---------- */}
            <section style={{ marginTop: 18 }}>
              <SectionHead title="Reise-Highlights" />
              <div className="hscroll stagger" style={{ gap: 6, margin: "0 -20px", padding: "4px 20px 6px" }}>
                <HighlightChip active={category === "alle"} label="Alle" spot="koffer" onClick={() => setCategory("alle")} />
                {TRIP_CATEGORIES.map((c) => (
                  <HighlightChip key={c.id} active={category === c.id} label={c.label} spot={c.id} onClick={() => setCategory(category === c.id ? "alle" : c.id)} />
                ))}
              </div>
            </section>

            {/* ---------- Nächste Reise ---------- */}
            {hero && (category === "alle" || categoryOf(hero.emoji) === category) && (
              <section style={{ marginTop: 22 }}>
                <SectionHead title={tripPhase(hero.start_date, hero.end_date) === "ongoing" ? "Gerade unterwegs" : "Deine nächste Reise"} />
                <NextTripCard project={hero} image={coverOf(hero)} prep={prep} fav={favs.includes(hero.id)} onFav={() => toggleFav(hero.id)} onClick={() => open(hero)} />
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
            <section style={{ marginTop: 26 }}>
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

            {/* ---------- Erinnerungen ---------- */}
            {past.length > 0 && category === "alle" && (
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
  let big = "";
  let bigLabel = "";
  if (phase === "ongoing" && p.start_date) {
    big = String(daysBetween(p.start_date, todayISO()) + 1);
    bigLabel = total ? `Tag von ${total}` : "Reisetag";
  } else if (p.start_date) {
    const d = daysUntil(p.start_date);
    big = d === 0 ? "0" : String(d);
    bigLabel = d === 0 ? "Heute geht's los" : d === 1 ? "Tag noch" : "Tage noch";
  }
  const pct = prep && prep.total ? Math.round((prep.done / prep.total) * 100) : null;

  return (
    <div className="lift fade-up" role="link" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === "Enter") onClick(); }}
      style={{ position: "relative", height: 270, borderRadius: 28, overflow: "hidden", cursor: "pointer", boxShadow: "var(--shadow-lg)", background: "var(--bg2)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      <div style={{ position: "absolute", inset: 0, background: photoScrimBottom }} />
      <div style={{ position: "absolute", top: 14, left: 14, right: 14, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "rgba(255,255,255,0.92)", color: "#13212F", fontSize: 12, fontWeight: 800, padding: "6px 11px", borderRadius: 99 }}>
          <span aria-hidden>{p.emoji}</span> {phase === "ongoing" ? "Läuft gerade" : "Top geplant"}
        </span>
        <HeartButton active={fav} onToggle={onFav} label={fav ? "Nicht mehr merken" : "Reise merken"} onPhoto />
      </div>
      <div style={{ position: "absolute", left: 18, right: 18, bottom: 16, color: "#FFFFFF", display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 25, fontWeight: 800, lineHeight: 1.1, letterSpacing: "-0.02em" }}>{p.name}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, opacity: 0.9, marginTop: 6 }}>
            <CalendarDays size={14} /> {fmtRange(p.start_date, p.end_date)}{total ? ` · ${total} Tage` : ""}
          </div>
          {pct !== null && (
            <div style={{ marginTop: 10, maxWidth: 210 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700, opacity: 0.92 }}><span>Vorbereitung</span><span>{pct}%</span></div>
              <div style={{ height: 6, borderRadius: 6, background: "rgba(255,255,255,0.25)", marginTop: 5, overflow: "hidden" }}>
                <div style={{ width: `${pct}%`, height: "100%", borderRadius: 6, background: "var(--aqua)", transition: "width 0.8s ease" }} />
              </div>
            </div>
          )}
        </div>
        {big && (
          <div style={{ flexShrink: 0, textAlign: "center", background: "rgba(10,21,32,0.45)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 20, padding: "10px 14px", minWidth: 78 }}>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 30, fontWeight: 800, lineHeight: 1, color: "var(--accent)" }}>{big}</div>
            <div style={{ fontSize: 11.5, fontWeight: 700, marginTop: 4, opacity: 0.9 }}>{bigLabel}</div>
          </div>
        )}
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
