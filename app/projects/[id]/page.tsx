"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useUser } from "@/lib/useUser";
import { STYLE, FONT_DISPLAY, iconBtn } from "@/lib/style";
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
import Tipps from "@/components/Tipps";
import WeatherTab from "@/components/WeatherTab";
import DuplicateProjectModal from "@/components/DuplicateProjectModal";
import ShareProject from "@/components/ShareProject";
import Sheet from "@/components/Sheet";
import TripForm from "@/components/TripForm";
import {
  ChevronLeft, LayoutGrid, Map as MapIcon, Backpack, Compass, Wallet, UserPlus, MoreHorizontal, Pencil, Copy, Users,
} from "lucide-react";

// Alle Unterseiten eines Urlaubs …
const TABS: Record<string, string> = {
  uebersicht: "Übersicht",
  route: "Route",
  unterkuenfte: "Unterkünfte",
  wetter: "Wetter",
  packliste: "Packliste",
  vorabreise: "Vor der Abreise",
  mustdo: "Must-Dos",
  aktivitaeten: "Aktivitäten",
  essen: "Essen & Trinken",
  umgebung: "Umgebung",
  tipps: "Tipps",
  kosten: "Kosten",
};

// … gebündelt in fünf Bereiche für die untere Navigationsleiste (statt 12 Reiter
// in einer seitlich scrollenden Leiste, bei der die meisten unsichtbar waren).
const GROUPS = [
  { id: "home", label: "Übersicht", icon: LayoutGrid, tabs: ["uebersicht"] },
  { id: "reise", label: "Reise", icon: MapIcon, tabs: ["route", "unterkuenfte", "wetter"] },
  { id: "packen", label: "Packen", icon: Backpack, tabs: ["packliste", "vorabreise"] },
  { id: "entdecken", label: "Entdecken", icon: Compass, tabs: ["mustdo", "aktivitaeten", "essen", "umgebung", "tipps"] },
  { id: "kosten", label: "Kosten", icon: Wallet, tabs: ["kosten"] },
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
      router.replace("/projects");
      return;
    }
    setProject(data as Project);
    setLoading(false);
  }, [projectId, router]);

  useEffect(() => {
    if (projectId) loadProject();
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
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const { items: routeItems } = useItems(project.id, SECTIONS.ROUTE);

  // Aktiven Reiter in der URL merken (?tab=…), damit Neuladen / Zurück-Taste dort bleibt
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("tab");
    if (fromUrl && TABS[fromUrl]) setTabState(fromUrl);
  }, []);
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
    <div style={{ minHeight: "100vh", background: STYLE.paperDim, paddingBottom: "calc(96px + env(safe-area-inset-bottom))" }}>
      {/* Kopfbereich mit der Farbe der Reise */}
      <header style={{ background: `linear-gradient(160deg, ${tint.bg}, ${tint.strong})`, color: ON_TINT, padding: `calc(10px + env(safe-area-inset-top)) 12px ${compact ? 14 : 22}px`, position: "relative", overflow: "hidden" }}>
        <span aria-hidden style={{ position: "absolute", right: -14, bottom: compact ? -18 : -26, fontSize: compact ? 76 : 120, opacity: 0.85, lineHeight: 1 }}>{project.emoji}</span>
        <div style={{ maxWidth: 720, margin: "0 auto", position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <button onClick={() => router.push("/projects")} aria-label="Zurück zu deinen Reisen" style={{ ...iconBtn, color: ON_TINT, background: "rgba(255,255,255,0.55)", borderRadius: "50%" }}>
              <ChevronLeft size={22} />
            </button>
            <div style={{ display: "flex", gap: 8, position: "relative" }}>
              <button onClick={() => setShowShare(true)} style={{ height: 40, padding: "0 14px", borderRadius: 99, border: "none", background: "rgba(255,255,255,0.55)", color: ON_TINT, display: "flex", alignItems: "center", gap: 6, fontSize: 14, fontWeight: 600 }}>
                {memberCount !== null && memberCount > 1 ? <><Users size={16} /> {memberCount}</> : <><UserPlus size={16} /> Einladen</>}
              </button>
              <button onClick={() => setShowMenu(!showMenu)} aria-label="Weitere Aktionen" aria-expanded={showMenu} style={{ ...iconBtn, color: ON_TINT, background: "rgba(255,255,255,0.55)", borderRadius: "50%" }}>
                <MoreHorizontal size={20} />
              </button>
              {showMenu && (
                <>
                  <div onClick={() => setShowMenu(false)} style={{ position: "fixed", inset: 0, zIndex: 40 }} />
                  <div className="fade-up" style={{ position: "absolute", right: 0, top: 48, zIndex: 41, background: "var(--card)", color: "var(--ink)", borderRadius: 16, boxShadow: "var(--shadow-lg)", border: "1px solid var(--line)", minWidth: 230, overflow: "hidden" }}>
                    <MenuItem icon={Pencil} label="Reise bearbeiten" onClick={() => { setShowMenu(false); setShowEdit(true); }} />
                    <MenuItem icon={UserPlus} label="Mitreisende einladen" onClick={() => { setShowMenu(false); setShowShare(true); }} />
                    <MenuItem icon={Copy} label="Als Vorlage kopieren" onClick={() => { setShowMenu(false); setShowDuplicate(true); }} />
                  </div>
                </>
              )}
            </div>
          </div>
          <div style={{ padding: compact ? "10px 6px 0" : "18px 6px 0", maxWidth: "78%" }}>
            <h1 style={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: compact ? 22 : 30, margin: 0, lineHeight: 1.1 }}>{project.name}</h1>
            <div style={{ fontSize: compact ? 13.5 : 14.5, fontWeight: 500, opacity: 0.8, marginTop: compact ? 3 : 6 }}>
              {project.start_date ? fmtRange(project.start_date, project.end_date) : "Noch kein Termin"}
            </div>
            {statusText && !compact && (
              <span style={{ display: "inline-block", marginTop: 10, fontSize: 13, fontWeight: 700, background: ON_TINT, color: "#fff", padding: "5px 11px", borderRadius: 99 }}>{statusText}</span>
            )}
          </div>
        </div>
      </header>

      {/* Unter-Reiter des aktuellen Bereichs */}
      {subTabs.length > 1 && (
        <nav aria-label={`${group.label} – Unterseiten`} style={{ position: "sticky", top: 0, zIndex: 20, background: "var(--nav-bg)", backdropFilter: "saturate(1.8) blur(14px)", WebkitBackdropFilter: "saturate(1.8) blur(14px)", borderBottom: `1px solid ${STYLE.hairline}` }}>
          <div style={{ maxWidth: 720, margin: "0 auto", display: "flex", gap: 6, overflowX: "auto", padding: "10px 16px" }}>
            {subTabs.map((t) => {
              const active = tab === t;
              return (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  aria-current={active ? "page" : undefined}
                  style={{ flexShrink: 0, padding: "8px 14px", borderRadius: 99, border: active ? "1px solid transparent" : `1px solid ${STYLE.hairline}`, background: active ? "var(--primary)" : "var(--card)", color: active ? "var(--primary-t)" : STYLE.ink, fontSize: 14, fontWeight: 600 }}
                >
                  {TABS[t]}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <main key={tab} className="fade-up" style={{ padding: "20px 16px", maxWidth: 720, margin: "0 auto" }}>
        {tab === "uebersicht" && <Uebersicht projectId={project.id} startDate={project.start_date} endDate={project.end_date} setTab={setTab} />}
        {tab === "packliste" && <GenericChecklist projectId={project.id} section={SECTIONS.PACKLISTE} />}
        {tab === "vorabreise" && <GenericChecklist projectId={project.id} section={SECTIONS.VORABREISE} />}
        {tab === "route" && <RouteTab projectId={project.id} />}
        {tab === "wetter" && <WeatherTab projectId={project.id} />}
        {tab === "unterkuenfte" && <Unterkuenfte projectId={project.id} />}
        {tab === "kosten" && <Kosten projectId={project.id} />}
        {tab === "essen" && (
          <GenericCardList projectId={project.id} section={SECTIONS.ESSEN} groupLabel="Ort/Station" extraFieldLabel="Adresse/Kontext für Maps" aiKind="essen" projectName={project.name} routeContext={routeContext} />
        )}
        {tab === "aktivitaeten" && (
          <GenericCardList projectId={project.id} section={SECTIONS.AKTIVITAET} groupLabel="Ort/Kategorie (z. B. Freibäder)" extraFieldLabel="Adresse/Kontext für Maps" aiKind="aktivitaet" projectName={project.name} routeContext={routeContext} />
        )}
        {tab === "umgebung" && (
          <GenericCardList projectId={project.id} section={SECTIONS.UMGEBUNG} groupLabel="Region" extraFieldLabel="Adresse/Kontext für Maps" />
        )}
        {tab === "mustdo" && (
          <GenericCardList projectId={project.id} section={SECTIONS.MUSTDO} groupLabel="Region" extraFieldLabel="Adresse/Kontext für Maps" aiKind="mustdo" projectName={project.name} routeContext={routeContext} />
        )}
        {tab === "tipps" && <Tipps projectId={project.id} />}
      </main>

      {/* Untere Navigationsleiste – mit dem Daumen erreichbar, wie in nativen Apps */}
      <nav aria-label="Bereiche" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 30, background: "var(--nav-bg)", backdropFilter: "saturate(1.8) blur(16px)", WebkitBackdropFilter: "saturate(1.8) blur(16px)", borderTop: `1px solid ${STYLE.hairline}`, paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div style={{ maxWidth: 560, margin: "0 auto", display: "grid", gridTemplateColumns: `repeat(${GROUPS.length}, 1fr)` }}>
          {GROUPS.map((g) => {
            const Icon = g.icon;
            const active = g.id === group.id;
            return (
              <button
                key={g.id}
                onClick={() => setTab(active ? tab : firstTabOf(g))}
                aria-current={active ? "page" : undefined}
                style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "9px 0 8px", border: "none", background: "none", color: active ? "var(--ink)" : "var(--muted)", fontSize: 11.5, fontWeight: active ? 700 : 500 }}
              >
                <span style={{ width: 54, height: 30, borderRadius: 99, display: "flex", alignItems: "center", justifyContent: "center", background: active ? "var(--soft)" : "transparent", transition: "background 0.2s" }}>
                  <Icon size={21} strokeWidth={active ? 2.3 : 1.8} color={active ? "var(--good)" : "currentColor"} />
                </span>
                {g.label}
              </button>
            );
          })}
        </div>
      </nav>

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
      {showDuplicate && <DuplicateProjectModal sourceProject={project} onClose={() => setShowDuplicate(false)} />}
    </div>
  );
}

function MenuItem({ icon: Icon, label, onClick }: { icon: any; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "14px 16px", border: "none", background: "none", fontSize: 15, fontWeight: 500, textAlign: "left", borderBottom: "1px solid var(--rowline)" }}>
      <Icon size={18} color="var(--sub)" /> {label}
    </button>
  );
}
