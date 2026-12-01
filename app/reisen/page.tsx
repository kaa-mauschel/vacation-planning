"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/useUser";
import { STYLE, FONT_DISPLAY, cardStyle, btnSecondary } from "@/lib/style";
import { Plus, UserPlus, CalendarDays, MapPin } from "lucide-react";
import Spot from "@/components/Illustrations";
import AppNav from "@/components/AppNav";
import { NewProjectSheet, JoinProjectSheet } from "@/components/TripSheets";
import { PageHero, mainPad, pageBottom } from "@/components/ui";
import dynamic from "next/dynamic";
import { useAppPrefs } from "@/lib/prefs";
import { weltStats } from "@/lib/welt";
const WorldMapPreview = dynamic(() => import("@/components/WorldMap"), { ssr: false, loading: () => <div className="skeleton" style={{ height: 160, borderRadius: 20 }} /> });
import { useProjects, tripStatus, type TripInfo, type TripStatus } from "@/lib/useProjects";
import { fmtRange, daysBetween, daysUntil, tripPhase } from "@/lib/trip";
import { photoScrimBottom } from "@/lib/style";

const FILTERS: { id: TripStatus | "alle"; label: string }[] = [
  { id: "alle", label: "Alle" },
  { id: "geplant", label: "Geplant" },
  { id: "planung", label: "In Planung" },
  { id: "vergangen", label: "Vergangen" },
];

export default function ReisenPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const { trips, loading: loadingTrips, error, reload } = useProjects(!!user);
  const [filter, setFilter] = useState<TripStatus | "alle">("alle");
  const [showNew, setShowNew] = useState(false);
  const [showJoin, setShowJoin] = useState(false);

  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [loading, user, router]);
  if (loading || !user) return <div style={{ minHeight: "100vh", background: STYLE.paperDim }}><AppNav /></div>;

  const count = (s: TripStatus | "alle") => (s === "alle" ? trips.length : trips.filter((t) => tripStatus(t.project) === s).length);
  const shown = (filter === "alle" ? trips : trips.filter((t) => tripStatus(t.project) === filter));
  // Vergangene zuletzt, neueste zuerst
  const ordered = [...shown.filter((t) => tripStatus(t.project) !== "vergangen"), ...shown.filter((t) => tripStatus(t.project) === "vergangen").reverse()];

  return (
    <div style={{ minHeight: "100vh", background: STYLE.paperDim, paddingBottom: pageBottom }}>
      <PageHero
        image="/covers/holzsteg.jpg"
        eyebrow="Deine Reisebibliothek"
        title="Meine Reisen"
        sub="Alle deine Abenteuer an einem Ort."
        action={
          <button onClick={() => setShowNew(true)} style={{ height: 46, padding: "0 16px", borderRadius: 99, border: "none", background: "#5FD6CB", color: "#06222A", fontSize: 14.5, fontWeight: 800, display: "flex", alignItems: "center", gap: 6, boxShadow: "0 6px 18px rgba(95,214,203,0.45)", flexShrink: 0 }}>
            <Plus size={18} strokeWidth={2.8} /> Neue Reise
          </button>
        }
      />

      <main style={{ ...mainPad, marginTop: 12 }}>
        <MeineWeltCard onOpen={() => router.push("/welt")} />
        <div className="hscroll" style={{ gap: 8, margin: "0 -20px", padding: "0 20px 4px" }} role="tablist">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button key={f.id} role="tab" aria-selected={active} onClick={() => setFilter(f.id)}
                style={{ height: 40, padding: "0 15px", borderRadius: 99, fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 7, border: active ? "1px solid transparent" : "1px solid var(--line)", background: active ? "var(--primary)" : "var(--card)", color: active ? "var(--primary-t)" : "var(--ink)" }}>
                {f.label}
                <span style={{ fontSize: 12, fontWeight: 800, padding: "1px 7px", borderRadius: 99, background: active ? "rgba(0,0,0,0.12)" : "var(--chip)" }}>{count(f.id)}</span>
              </button>
            );
          })}
        </div>

        {loadingTrips ? (
          <div style={{ display: "grid", gap: 14, marginTop: 18 }}>
            <div className="skeleton" style={{ height: 230, borderRadius: 26 }} />
            <div className="skeleton" style={{ height: 230, borderRadius: 26 }} />
          </div>
        ) : error ? (
          <div style={{ ...cardStyle, textAlign: "center", marginTop: 18 }}>
            <p style={{ fontSize: 15, color: STYLE.sub, margin: "0 0 14px" }}>{error}</p>
            <button onClick={reload} style={{ ...btnSecondary, margin: "0 auto" }}>Nochmal versuchen</button>
          </div>
        ) : (
          <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14, marginTop: 18 }}>
            {ordered.map((t) => <TripLibraryCard key={t.project.id} t={t} onClick={() => router.push(`/projects/${t.project.id}`)} />)}
            <button onClick={() => setShowNew(true)} className="lift" style={{ minHeight: 230, borderRadius: 26, border: "1.5px dashed var(--soft-b)", background: "color-mix(in srgb, var(--aqua) 6%, transparent)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, color: "var(--ink)", fontSize: 16, fontWeight: 800 }}>
              <span style={{ width: 58, height: 58, borderRadius: "50%", background: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 18px color-mix(in srgb, var(--aqua) 40%, transparent)" }}><Plus size={28} color="var(--primary-t)" strokeWidth={2.6} /></span>
              Neue Reise
              <span style={{ fontSize: 13.5, fontWeight: 500, color: "var(--muted)" }}>z. B. „Weihnachten 2026“</span>
            </button>
            <button onClick={() => setShowJoin(true)} className="lift" style={{ minHeight: 100, borderRadius: 26, border: "1px solid var(--line)", background: "var(--card)", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, color: "var(--ink)", fontSize: 15, fontWeight: 700 }}>
              <UserPlus size={20} /> Einer Reise mit Code beitreten
            </button>
          </div>
        )}
        {!loadingTrips && !error && ordered.length === 0 && filter !== "alle" && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 14, color: "var(--muted)", fontSize: 14.5 }}>
            <Spot name="koffer" size={40} />
            {filter === "vergangen" ? "Noch keine vergangenen Reisen." : filter === "planung" ? "Keine Reisen ohne Termin – alles schon terminiert." : "Keine Reise mit Termin."}
          </div>
        )}
      </main>

      <AppNav />
      {showNew && <NewProjectSheet userId={user.id} onClose={() => setShowNew(false)} onCreated={(id) => router.push(`/projects/${id}`)} />}
      {showJoin && <JoinProjectSheet onClose={() => setShowJoin(false)} onJoined={(id) => (id ? router.push(`/projects/${id}`) : reload())} />}
    </div>
  );
}

function TripLibraryCard({ t, onClick }: { t: TripInfo; onClick: () => void }) {
  const p = t.project;
  const status = tripStatus(p);
  const phase = tripPhase(p.start_date, p.end_date);
  const days = p.start_date && p.end_date ? daysBetween(p.start_date, p.end_date) + 1 : null;
  const pct = t.prep.total ? Math.round((t.prep.done / t.prep.total) * 100) : null;
  const d = p.start_date ? daysUntil(p.start_date) : null;
  const badge = phase === "ongoing" ? "Läuft gerade" : status === "vergangen" ? "Vergangen" : status === "planung" ? "In Planung" : d === 0 ? "Heute!" : d === 1 ? "Morgen!" : `In ${d} Tagen`;
  const badgeStyle = status === "vergangen"
    ? { background: "rgba(10,21,32,0.5)", color: "#FFFFFF" }
    : status === "planung" ? { background: "rgba(255,255,255,0.92)", color: "#13212F" } : { background: "#FFD8B0", color: "#3A2412" };
  return (
    <div className="lift" role="link" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === "Enter") onClick(); }}
      style={{ position: "relative", height: 230, borderRadius: 26, overflow: "hidden", cursor: "pointer", background: "var(--bg2)", boxShadow: "var(--shadow-lg)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={t.cover} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: status === "vergangen" ? "saturate(0.75)" : "none" }} />
      <span style={{ position: "absolute", inset: 0, background: photoScrimBottom }} />
      <span style={{ position: "absolute", top: 14, left: 14, right: 14, display: "flex", justifyContent: "space-between" }}>
        <span style={{ ...badgeStyle, fontSize: 12.5, fontWeight: 800, padding: "6px 11px", borderRadius: 99, backdropFilter: "blur(8px)" }}>{badge}</span>
        <span aria-hidden style={{ fontSize: 22, filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.4))" }}>{p.emoji}</span>
      </span>
      <span style={{ position: "absolute", left: 16, right: 16, bottom: 14, color: "#FFFFFF", display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
        <span style={{ minWidth: 0 }}>
          <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 800, lineHeight: 1.1, letterSpacing: "-0.02em" }}>{p.name}</span>
          {t.ziel && <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 13, opacity: 0.92, marginTop: 5 }}><MapPin size={14} /> {t.ziel}</span>}
          <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 13, opacity: 0.92, marginTop: 3 }}>
            <CalendarDays size={14} /> {p.start_date ? fmtRange(p.start_date, p.end_date) : "Noch kein Termin"}{days ? ` · ${days} Tage` : ""}
          </span>
        </span>
        {pct !== null && status !== "vergangen" && (
          <span style={{ flexShrink: 0, textAlign: "center", background: "rgba(10,21,32,0.45)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 16, padding: "8px 10px", minWidth: 64 }}>
            <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontSize: 19, fontWeight: 800, color: "#5FD6CB" }}>{pct}%</span>
            <span style={{ display: "block", fontSize: 10.5, fontWeight: 700, opacity: 0.9 }}>bereit</span>
          </span>
        )}
      </span>
    </div>
  );
}

// Einstieg „Meine Welt“: Mini-Weltkarte mit Zahlen
function MeineWeltCard({ onOpen }: { onOpen: () => void }) {
  const { prefs } = useAppPrefs();
  const st = weltStats(prefs.welt, prefs.weltRegionen);
  return (
    <button onClick={onOpen} className="lift" style={{ ...cardStyle, width: "100%", padding: 14, marginBottom: 16, textAlign: "left", color: "var(--ink)", display: "block" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18 }}>🌍 Meine Welt</span>
        <span style={{ fontSize: 13, color: "var(--aqua)", fontWeight: 800 }}>{st.besucht ? `${st.besucht} Länder · ${st.herzen} ♥` : "Länder eintragen"} ›</span>
      </div>
      <div style={{ pointerEvents: "none" }}><WorldMapPreview welt={prefs.welt || {}} regionen={prefs.weltRegionen || {}} onPick={() => {}} compact /></div>
    </button>
  );
}
