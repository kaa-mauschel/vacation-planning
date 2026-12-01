"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useUser } from "@/lib/useUser";
import { STYLE, FONT_DISPLAY, glassBtn } from "@/lib/style";
import { useCover } from "@/lib/covers";
import { cacheGet, cacheSet, isNetworkError, SYNCED_EVENT } from "@/lib/offline";
import { migrateTrip } from "@/lib/migrations";
import CoverPicker from "@/components/CoverPicker";
import ThemeToggle from "@/components/ThemeToggle";
import FloatingNav from "@/components/FloatingNav";
import DayPlan from "@/components/DayPlan";
import Reiseinfos from "@/components/Reiseinfos";
import Spot, { type SpotName } from "@/components/Illustrations";
import { useTabOrder } from "@/lib/theme";
import { SECTIONS } from "@/lib/types";
import { useItems } from "@/lib/useItems";
import type { Project } from "@/lib/types";
import { tripTint, ON_TINT, fmtRange, tripPhase, countdownLabel, daysBetween } from "@/lib/trip";
import { todayISO } from "@/lib/dateUtils";
import Uebersicht from "@/components/Uebersicht";
import GenericChecklist from "@/components/GenericChecklist";
import GenericCardList from "@/components/GenericCardList";
import RouteTab from "@/components/RouteTab";
import Unterkuenfte from "@/components/Unterkuenfte";
import Kosten from "@/components/Kosten";
import dynamic from "next/dynamic";
const TripMap = dynamic(() => import("@/components/TripMap"), { ssr: false, loading: () => <div className="skeleton" style={{ height: 420, borderRadius: 20 }} /> });
import WeatherTab from "@/components/WeatherTab";
import DuplicateProjectModal from "@/components/DuplicateProjectModal";
import ShareProject from "@/components/ShareProject";
import Sheet from "@/components/Sheet";
import TripForm from "@/components/TripForm";
import RemoveTripSheet from "@/components/RemoveTripSheet";
import TripAssistant from "@/components/TripAssistant";
import Nearby from "@/components/Nearby";
import Journal from "@/components/Journal";
import HiddenGems from "@/components/HiddenGems";
import {
  Camera, Image as ImageIcon, ChevronLeft, LayoutGrid, Map as MapIcon, Backpack, Compass, Wallet, UserPlus, MoreHorizontal, Pencil, Copy, Users, Trash2, LogOut, Sparkles,
} from "lucide-react";

// Alle Unterseiten eines Urlaubs …
const TABS: Record<string, string> = {
  uebersicht: "Übersicht",
  journal: "Journal",
  route: "Route",
  karte: "Karte",
  tagesplan: "Tagesplanung",
  unterkuenfte: "Unterkünfte",
  wetter: "Wetter",
  packliste: "Packliste",
  vorabreise: "Vor der Abreise",
  mustdo: "Sehenswürdigkeiten",
  aktivitaeten: "Ausflüge & Aktivitäten",
  essen: "Essen & Trinken",
  nahe: "In der Nähe",
  gems: "Geheimtipps",
  reiseinfos: "Buchungen",
  kosten: "Kosten",
};

// Kleine Illustration je Unterseite
const TAB_SPOTS: Record<string, SpotName> = {
  uebersicht: "koffer", journal: "tipps", route: "route", unterkuenfte: "unterkunft", wetter: "wetter",
  packliste: "packen", vorabreise: "vorabreise", mustdo: "mustdo", aktivitaeten: "ideen",
  essen: "essen", kosten: "kosten", karte: "karte", nahe: "karte", gems: "natur",
  tagesplan: "tagesplan", reiseinfos: "reiseinfo",
};

// … gebündelt in fünf Bereiche für die untere Navigationsleiste (statt 12 Reiter
// in einer seitlich scrollenden Leiste, bei der die meisten unsichtbar waren).
// Eigene Navigation des Reisebereichs (getrennt von der allgemeinen App-Navigation)
const GROUPS = [
  { id: "home", label: "Übersicht", icon: LayoutGrid, tabs: ["uebersicht", "journal"] },
  { id: "planung", label: "Planung", icon: MapIcon, tabs: ["karte", "tagesplan", "route", "wetter"] },
  { id: "highlights", label: "Highlights", icon: Compass, tabs: ["mustdo", "aktivitaeten", "essen", "gems", "nahe"] },
  { id: "packen", label: "Packen", icon: Backpack, tabs: ["packliste", "vorabreise"] },
  { id: "infos", label: "Buchungen", icon: Wallet, tabs: ["reiseinfos", "unterkuenfte", "kosten"] },
];
const groupOf = (tab: string) => GROUPS.find((g) => g.tabs.includes(tab)) || GROUPS[0];

export default function ProjectPage() {
  const params = useParams();
  const projectId = params?.id as string;
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userLoading && !user) router.replace("/login");
  }, [userLoading, user, router]);

  const loadProject = useCallback(async () => {
    const { data, error } = await supabase.from("projects").select("*").eq("id", projectId).single();
    if (error || !data) {
      // Ohne Netz: zuletzt gespeicherte Reise zeigen statt rauszuwerfen
      const cached = cacheGet<Project>(`project:${projectId}`);
      if (cached && (isNetworkError(error) || !navigator.onLine)) { setProject(cached); setLoading(false); return; }
      router.replace("/projects");
      return;
    }
    setProject(data as Project);
    cacheSet(`project:${projectId}`, data);
    setLoading(false);
  }, [projectId, router]);

  useEffect(() => {
    if (!projectId) return;
    // gespeicherte Reise sofort zeigen (auch offline), dann frisch laden
    const cached = cacheGet<Project>(`project:${projectId}`);
    if (cached) { setProject(cached); setLoading(false); }
    loadProject();
  }, [projectId, loadProject]);

  if (loading || !project) {
    return (
      <div style={{ minHeight: "100vh", background: STYLE.paperDim, padding: "calc(20px + env(safe-area-inset-top)) 20px" }}>
        <div className="skeleton" style={{ height: 150, borderRadius: 24, maxWidth: 720, margin: "0 auto 16px" }} />
        <div className="skeleton" style={{ height: 90, maxWidth: 720, margin: "0 auto 12px" }} />
        <div className="skeleton" style={{ height: 90, maxWidth: 720, margin: "0 auto" }} />
      </div>
    );
  }

  return <ProjectPageInner project={project} loadProject={loadProject} />;
}

function ProjectPageInner({ project, loadProject }: { project: Project; loadProject: () => void }) {
  const router = useRouter();
  const tabOrder = useTabOrder();
  const [tab, setTabState] = useState("uebersicht");
  const [showShare, setShowShare] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showDuplicate, setShowDuplicate] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showCover, setShowCover] = useState(false);
  const [showRemove, setShowRemove] = useState(false);
  const [showAssistant, setShowAssistant] = useState(false);
  const { user } = useUser();
  const isOwner = !!user && user.id === project.created_by;
  const cover = useCover(project.id, project.emoji);
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const { items: routeItems } = useItems(project.id, SECTIONS.ROUTE);

  // Aktiven Reiter in der URL merken (?tab=…), damit Neuladen / Zurück-Taste dort bleibt
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("tab");
    const fromUrl = raw === "tipps" ? "reiseinfos" : raw === "umgebung" ? "aktivitaeten" : raw;
    if (fromUrl && TABS[fromUrl]) setTabState(fromUrl);
  }, []);
  // Einmalige Umzüge alter Bereiche (Umgebung, Tipps) – danach Seite frisch laden
  useEffect(() => { migrateTrip(project.id).then((changed) => { if (changed) window.dispatchEvent(new Event(SYNCED_EVENT)); }).catch(() => {}); }, [project.id]);
  const setTab = (t: string) => {
    setTabState(t);
    const url = new URL(window.location.href);
    if (t === "uebersicht") url.searchParams.delete("tab");
    else url.searchParams.set("tab", t);
    window.history.replaceState(null, "", url.toString());
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    supabase
      .from("project_members")
      .select("*", { count: "exact", head: true })
      .eq("project_id", project.id)
      .then(({ count }) => setMemberCount(count ?? null));
  }, [project.id]);

  const group = groupOf(tab);
  // Reihenfolge innerhalb eines Bereichs folgt der persönlichen Reiter-Reihenfolge aus den Einstellungen
  const subTabs = [...group.tabs].sort((a, b) => tabOrder.indexOf(a) - tabOrder.indexOf(b));
  const firstTabOf = (g: (typeof GROUPS)[number]) => {
    const sorted = [...g.tabs].sort((a, b) => tabOrder.indexOf(a) - tabOrder.indexOf(b));
    return sorted[0];
  };

  const routeContext = routeItems
    .slice()
    .sort((a, b) => (a.data.date || "").localeCompare(b.data.date || ""))
    .map((it) => it.data.to)
    .filter(Boolean)
    .join(" -> ") || [routeItems[0]?.data.from].filter(Boolean).join("");

  const tint = tripTint(project.emoji);
  // Auf Unterseiten wird der Kopf kompakter, damit mehr Platz für Inhalte bleibt
  const compact = tab !== "uebersicht";
  const phase = tripPhase(project.start_date, project.end_date);
  let statusText = "";
  if (phase === "upcoming" && project.start_date) statusText = countdownLabel(project.start_date);
  if (phase === "ongoing" && project.start_date) statusText = `Tag ${daysBetween(project.start_date, todayISO()) + 1} – gute Reise!`;
  if (phase === "past") statusText = "Vorbei – schön war's";

  return (
    <div style={{ minHeight: "100vh", background: STYLE.paperDim, paddingBottom: "calc(100px + env(safe-area-inset-bottom))" }}>
      {/* Kopfbereich: Titelbild der Reise */}
      <header style={{ position: "relative", overflow: "hidden", color: "#FFFFFF", minHeight: compact ? 190 : 330, transition: "min-height 0.35s ease", background: "var(--bg2)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cover.url} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 50%" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(6,16,26,0.55) 0%, rgba(6,16,26,0.1) 35%, rgba(6,16,26,0.35) 65%, rgba(6,16,26,0.75) 100%)" }} />
        <div style={{ maxWidth: 720, margin: "0 auto", position: "relative", padding: `calc(12px + env(safe-area-inset-top)) 16px ${compact ? 40 : 50}px` }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <button onClick={() => router.push("/reisen")} aria-label="Zurück zu Meine Reisen" style={glassBtn}>
              <ChevronLeft size={22} />
            </button>
            <div style={{ display: "flex", gap: 8, position: "relative" }}>
              <button onClick={() => setShowShare(true)} style={{ ...glassBtn, width: "auto", borderRadius: 99, padding: "0 14px", gap: 6, fontSize: 14, fontWeight: 700 }}>
                {memberCount !== null && memberCount > 1 ? <><Users size={16} /> {memberCount}</> : <><UserPlus size={16} /> Einladen</>}
              </button>
              <ThemeToggle onPhoto />
              <button onClick={() => setShowMenu(!showMenu)} aria-label="Weitere Aktionen" aria-expanded={showMenu} style={glassBtn}>
                <MoreHorizontal size={20} />
              </button>
              {showMenu && (
                <>
                  <div onClick={() => setShowMenu(false)} style={{ position: "fixed", inset: 0, zIndex: 40 }} />
                  <div className="fade-up" style={{ position: "absolute", right: 0, top: 52, zIndex: 41, background: "var(--card)", color: "var(--ink)", borderRadius: 18, boxShadow: "var(--shadow-lg)", border: "1px solid var(--line)", minWidth: 240, overflow: "hidden" }}>
                    <MenuItem icon={ImageIcon} label="Titelbild ändern" onClick={() => { setShowMenu(false); setShowCover(true); }} />
                    <MenuItem icon={Pencil} label="Reise bearbeiten" onClick={() => { setShowMenu(false); setShowEdit(true); }} />
                    <MenuItem icon={UserPlus} label="Mitreisende" onClick={() => { setShowMenu(false); setShowShare(true); }} />
                    <MenuItem icon={Copy} label="Als Vorlage kopieren" onClick={() => { setShowMenu(false); setShowDuplicate(true); }} />
                    <MenuItem icon={isOwner ? Trash2 : LogOut} label={isOwner ? "Reise löschen" : "Reise verlassen"} danger onClick={() => { setShowMenu(false); setShowRemove(true); }} />
                  </div>
                </>
              )}
            </div>
          </div>
          <div style={{ paddingTop: compact ? 30 : 92, transition: "padding 0.35s ease" }}>
            {statusText && !compact && (
              <span className="fade-up" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 800, background: "rgba(255,255,255,0.92)", color: "#13212F", padding: "6px 11px", borderRadius: 99, marginBottom: 10 }}>
                <span aria-hidden>{project.emoji}</span> {statusText}
              </span>
            )}
            <h1 style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: compact ? 24 : 34, margin: 0, lineHeight: 1.05, letterSpacing: "-0.03em", textShadow: "0 2px 16px rgba(0,0,0,0.35)", color: "#FFFFFF" }}>{project.name}</h1>
            <div style={{ fontSize: 14, fontWeight: 600, marginTop: 6, color: "rgba(255,255,255,0.92)" }}>
              {project.start_date ? fmtRange(project.start_date, project.end_date) : "Noch kein Termin"}
            </div>
          </div>
          {!compact && (
            <button onClick={() => setShowCover(true)} aria-label="Titelbild ändern" style={{ ...glassBtn, position: "absolute", right: 16, bottom: 50, width: 40, height: 40 }}>
              <Camera size={18} />
            </button>
          )}
        </div>
      </header>

      {/* Inhaltsfläche schiebt sich mit runden Ecken über das Titelbild */}
      <div style={{ position: "relative", marginTop: -26, borderRadius: "26px 26px 0 0", background: "var(--bg)", paddingTop: 6 }}>
      {/* Unter-Reiter des aktuellen Bereichs */}
      {subTabs.length > 1 && (
        <nav aria-label={`${group.label} – Unterseiten`} style={{ position: "sticky", top: 0, zIndex: 20, borderRadius: "26px 26px 0 0", background: "var(--nav-bg)", backdropFilter: "saturate(1.8) blur(14px)", WebkitBackdropFilter: "saturate(1.8) blur(14px)" }}>
          <div style={{ maxWidth: 720, margin: "0 auto", display: "flex", gap: 6, overflowX: "auto", padding: "10px 16px" }}>
            {subTabs.map((t) => {
              const active = tab === t;
              return (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  aria-current={active ? "page" : undefined}
                  style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 7, padding: "5px 14px 5px 5px", borderRadius: 99, border: active ? "1px solid transparent" : `1px solid ${STYLE.hairline}`, background: active ? "var(--primary)" : "var(--card)", color: active ? "var(--primary-t)" : STYLE.ink, fontSize: 14, fontWeight: 700, transition: "background 0.2s ease, color 0.2s ease" }}
                >
                  <Spot name={TAB_SPOTS[t]} size={28} />
                  {TABS[t]}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <main key={tab} className="fade-up" style={{ padding: subTabs.length > 1 ? "12px 16px 20px" : "16px 16px 20px", maxWidth: 720, margin: "0 auto" }}>
        {tab === "uebersicht" && <Uebersicht projectId={project.id} startDate={project.start_date} endDate={project.end_date} setTab={setTab} />}
        {tab === "packliste" && <GenericChecklist projectId={project.id} section={SECTIONS.PACKLISTE} />}
        {tab === "vorabreise" && <GenericChecklist projectId={project.id} section={SECTIONS.VORABREISE} />}
        {tab === "route" && <RouteTab projectId={project.id} />}
        {tab === "journal" && <Journal projectId={project.id} startDate={project.start_date} endDate={project.end_date} />}
        {tab === "gems" && <HiddenGems projectId={project.id} projectName={project.name} routeContext={routeContext} />}
        {tab === "nahe" && <Nearby projectId={project.id} startDate={project.start_date} endDate={project.end_date} />}
        {tab === "karte" && <TripMap projectId={project.id} startDate={project.start_date} endDate={project.end_date} />}
        {tab === "wetter" && <WeatherTab projectId={project.id} />}
        {tab === "unterkuenfte" && <Unterkuenfte projectId={project.id} />}
        {tab === "kosten" && <Kosten projectId={project.id} startDate={project.start_date} endDate={project.end_date} />}
        {tab === "essen" && (
          <GenericCardList projectId={project.id} section={SECTIONS.ESSEN} groupLabel="Ort/Station" extraFieldLabel="Adresse/Kontext für Maps" aiKind="essen" projectName={project.name} routeContext={routeContext} />
        )}
        {tab === "aktivitaeten" && (
          <GenericCardList projectId={project.id} section={SECTIONS.AKTIVITAET} groupLabel="Ort/Kategorie (z. B. Freibäder)" extraFieldLabel="Adresse/Kontext für Maps" aiKind="aktivitaet" projectName={project.name} routeContext={routeContext} />
        )}
        {tab === "mustdo" && (
          <GenericCardList projectId={project.id} section={SECTIONS.MUSTDO} groupLabel="Region" extraFieldLabel="Adresse/Kontext für Maps" aiKind="mustdo" projectName={project.name} routeContext={routeContext} />
        )}
        {tab === "tagesplan" && <DayPlan projectId={project.id} startDate={project.start_date} endDate={project.end_date} />}
        {tab === "reiseinfos" && <Reiseinfos projectId={project.id} />}
      </main>
      </div>

      {/* Schwebende Navigationsleiste – dieselbe wie auf der Startseite */}
      <FloatingNav
        label="Bereiche der Reise"
        items={GROUPS.map((g) => ({
          id: g.id,
          label: g.label,
          icon: g.icon,
          active: g.id === group.id,
          onClick: () => setTab(g.id === group.id ? tab : firstTabOf(g)),
        }))}
      />

      {showShare && <ShareProject inviteCode={project.invite_code} projectId={project.id} onClose={() => setShowShare(false)} />}
      {showEdit && (
        <Sheet title="Reise bearbeiten" onClose={() => setShowEdit(false)}>
          <TripForm
            initial={{ name: project.name, emoji: project.emoji, startDate: project.start_date || "", endDate: project.end_date || "" }}
            submitLabel="Speichern"
            savingLabel="Wird gespeichert…"
            onSubmit={async (v) => {
              const { error } = await supabase
                .from("projects")
                .update({ name: v.name, emoji: v.emoji, start_date: v.startDate || null, end_date: v.endDate || null })
                .eq("id", project.id);
              if (error) return error.message;
              loadProject();
              setShowEdit(false);
              return null;
            }}
          />
        </Sheet>
      )}
      {showCover && <CoverPicker current={cover.url} onPick={cover.setCover} onUpload={cover.uploadCover} onClose={() => setShowCover(false)} />}
      {/* KI-Reiseassistent */}
      <button onClick={() => setShowAssistant(true)} aria-label="Reiseassistent öffnen" className="lift"
        style={{ position: "fixed", right: 16, bottom: "calc(98px + env(safe-area-inset-bottom))", zIndex: 49, width: 54, height: 54, borderRadius: "50%", border: "2px solid rgba(255,255,255,0.35)", background: "linear-gradient(135deg, #5FD6CB, #7C5CFA)", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "var(--shadow-lg)" }}>
        <Sparkles size={23} />
      </button>
      <TripAssistant project={project} open={showAssistant} onClose={() => setShowAssistant(false)} />
      {showRemove && <RemoveTripSheet project={project} isOwner={isOwner} onClose={() => setShowRemove(false)} />}
      {showDuplicate && <DuplicateProjectModal sourceProject={project} onClose={() => setShowDuplicate(false)} />}
    </div>
  );
}

function MenuItem({ icon: Icon, label, onClick, danger }: { icon: any; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "14px 16px", border: "none", background: "none", fontSize: 15, fontWeight: 600, textAlign: "left", borderBottom: danger ? "none" : "1px solid var(--rowline)", color: danger ? "var(--danger)" : "var(--ink)" }}>
      <Icon size={18} color={danger ? "var(--danger)" : "var(--sub)"} /> {label}
    </button>
  );
}
