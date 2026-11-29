"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useUser } from "@/lib/useUser";
import { STYLE, FONT_DISPLAY, cardStyle, inputStyle, labelStyle, btnPrimary, btnSecondary, eyebrow } from "@/lib/style";
import type { Project } from "@/lib/types";
import { Plus, UserPlus, ChevronDown, ChevronRight, Settings } from "lucide-react";
import NamePrompt from "@/components/NamePrompt";
import Sheet from "@/components/Sheet";
import TripForm from "@/components/TripForm";
import { todayISO } from "@/lib/dateUtils";
import { useDisplayName, useMyAvatar } from "@/lib/profiles";
import { timeGreeting } from "@/lib/greeting";
import { TRIP_EMOJIS, tripTint, ON_TINT, fmtRange, daysBetween, tripPhase, daysUntil } from "@/lib/trip";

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
  const [showPast, setShowPast] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const loadProjects = async () => {
    const { data, error } = await supabase.from("projects").select("*").order("created_at", { ascending: false });
    if (error) {
      setLoadError("Deine Urlaube konnten nicht geladen werden. Prüfe deine Internetverbindung.");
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
    if (user) loadProjects();
  }, [user]);

  if (loading || !user) {
    return <div style={{ minHeight: "100vh", background: STYLE.paperDim }} />;
  }

  const upcoming = projects.filter((p) => tripPhase(p.start_date, p.end_date) !== "past");
  const past = projects.filter((p) => tripPhase(p.start_date, p.end_date) === "past").reverse();
  // Hervorgehoben wird die Reise, die gerade läuft – sonst die nächste mit Datum
  const hero = upcoming.find((p) => tripPhase(p.start_date, p.end_date) === "ongoing") || upcoming.find((p) => p.start_date);
  const others = upcoming.filter((p) => p.id !== hero?.id);
  const open = (p: Project) => router.push(`/projects/${p.id}`);

  return (
    <div style={{ minHeight: "100vh", background: STYLE.paperDim }}>
      <NamePrompt />

      <div style={{ maxWidth: 640, margin: "0 auto", padding: "calc(20px + env(safe-area-inset-top)) 20px 48px" }}>
        {/* Kopfzeile: Begrüßung + Profil */}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 24 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14, color: STYLE.muted, fontWeight: 500 }}>
              {timeGreeting()}{displayName ? `, ${displayName}` : ""}
            </div>
            <h1 style={{ fontFamily: FONT_DISPLAY, fontSize: 32, fontWeight: 600, margin: "2px 0 0", lineHeight: 1.1 }}>Deine Reisen</h1>
          </div>
          <button
            onClick={() => router.push("/settings")}
            aria-label="Einstellungen & Profil"
            style={{ width: 44, height: 44, borderRadius: "50%", border: `1px solid ${STYLE.hairline}`, background: STYLE.paper, padding: 0, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "var(--shadow)" }}
          >
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : displayName ? (
              <span style={{ fontWeight: 700, fontSize: 16 }}>{displayName.charAt(0).toUpperCase()}</span>
            ) : (
              <Settings size={19} color="var(--sub)" />
            )}
          </button>
        </header>

        {loadingProjects ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="skeleton" style={{ height: 210, borderRadius: 24 }} />
            <div className="skeleton" style={{ height: 76 }} />
            <div className="skeleton" style={{ height: 76 }} />
          </div>
        ) : loadError ? (
          <div style={{ ...cardStyle, textAlign: "center" }}>
            <p style={{ fontSize: 15, color: STYLE.sub, margin: "0 0 14px" }}>{loadError}</p>
            <button onClick={() => { setLoadingProjects(true); loadProjects(); }} style={{ ...btnSecondary, margin: "0 auto" }}>Nochmal versuchen</button>
          </div>
        ) : projects.length === 0 ? (
          <EmptyState onNew={() => setShowNew(true)} onJoin={() => setShowJoin(true)} />
        ) : (
          <>
            {hero && <HeroTrip project={hero} onClick={() => open(hero)} />}

            <div style={{ display: "flex", gap: 10, margin: hero ? "16px 0 28px" : "0 0 28px" }}>
              <button onClick={() => setShowNew(true)} style={{ ...btnPrimary, flex: 1 }}>
                <Plus size={18} /> Neue Reise
              </button>
              <button onClick={() => setShowJoin(true)} style={{ ...btnSecondary, flex: 1 }}>
                <UserPlus size={18} /> Beitreten
              </button>
            </div>

            {others.length > 0 && (
              <section>
                <div style={{ ...eyebrow, marginBottom: 10 }}>{hero ? "Weitere Reisen" : "Geplante Reisen"}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {others.map((p) => <TripRow key={p.id} project={p} onClick={() => open(p)} />)}
                </div>
              </section>
            )}

            {past.length > 0 && (
              <section style={{ marginTop: 28 }}>
                <button
                  onClick={() => setShowPast(!showPast)}
                  aria-expanded={showPast}
                  style={{ ...eyebrow, display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", padding: "4px 0" }}
                >
                  Erinnerungen ({past.length})
                  <ChevronDown size={15} style={{ transform: showPast ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
                </button>
                {showPast && (
                  <div className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
                    {past.map((p) => <TripRow key={p.id} project={p} onClick={() => open(p)} muted />)}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>

      {showNew && <NewProjectSheet onClose={() => setShowNew(false)} onCreated={(id) => router.push(`/projects/${id}`)} userId={user.id} />}
      {showJoin && <JoinProjectSheet onClose={() => setShowJoin(false)} onJoined={(id) => (id ? router.push(`/projects/${id}`) : loadProjects())} />}
    </div>
  );
}

function HeroTrip({ project: p, onClick }: { project: Project; onClick: () => void }) {
  const tint = tripTint(p.emoji);
  const phase = tripPhase(p.start_date, p.end_date);
  const total = p.start_date && p.end_date ? daysBetween(p.start_date, p.end_date) + 1 : null;
  let big = "";
  let bigLabel = "";
  if (phase === "ongoing" && p.start_date) {
    const day = daysBetween(p.start_date, todayISO()) + 1;
    big = `Tag ${day}`;
    bigLabel = total ? `von ${total}` : "";
  } else if (p.start_date) {
    const d = daysUntil(p.start_date);
    big = d === 0 ? "Heute" : d === 1 ? "Morgen" : String(d);
    bigLabel = d > 1 ? "Tage bis zur Abreise" : "geht's los";
  }

  return (
    <button
      onClick={onClick}
      className="fade-up"
      style={{
        width: "100%", textAlign: "left", border: "none", borderRadius: 24, padding: 0, overflow: "hidden",
        background: `linear-gradient(150deg, ${tint.bg} 0%, ${tint.strong} 100%)`, color: ON_TINT,
        boxShadow: "var(--shadow-lg)", position: "relative",
      }}
    >
      {/* großes, angeschnittenes Symbol als Bildmotiv */}
      <span aria-hidden style={{ position: "absolute", right: -10, top: -6, fontSize: 112, opacity: 0.95, lineHeight: 1, filter: "saturate(0.9)" }}>{p.emoji}</span>
      <div style={{ position: "relative", padding: "20px 22px 22px" }}>
        <span style={{ display: "inline-block", fontSize: 11.5, fontWeight: 700, letterSpacing: 0.8, textTransform: "uppercase", background: "rgba(255,255,255,0.6)", padding: "5px 10px", borderRadius: 99 }}>
          {phase === "ongoing" ? "Gerade unterwegs" : "Nächste Reise"}
        </span>
        <div style={{ marginTop: 28 }}>
          {big && (
            <div>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 56, fontWeight: 600, lineHeight: 1, letterSpacing: "-0.02em" }}>{big}</div>
              <div style={{ fontSize: 14, fontWeight: 600, opacity: 0.75, marginTop: 4 }}>{bigLabel}</div>
            </div>
          )}
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 600, marginTop: 12, lineHeight: 1.2, maxWidth: "85%" }}>{p.name}</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
            <span style={{ fontSize: 14, opacity: 0.75, fontWeight: 500 }}>
              {fmtRange(p.start_date, p.end_date)}{total ? ` · ${total} Tage` : ""}
            </span>
            <span style={{ width: 34, height: 34, borderRadius: "50%", background: ON_TINT, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <ChevronRight size={18} />
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}

function TripRow({ project: p, onClick, muted }: { project: Project; onClick: () => void; muted?: boolean }) {
  const tint = tripTint(p.emoji);
  const phase = tripPhase(p.start_date, p.end_date);
  const d = phase === "upcoming" && p.start_date ? daysUntil(p.start_date) : null;
  return (
    <button
      onClick={onClick}
      style={{ ...cardStyle, padding: 12, display: "flex", alignItems: "center", gap: 14, textAlign: "left", width: "100%", opacity: muted ? 0.8 : 1 }}
    >
      <span style={{ width: 52, height: 52, borderRadius: 14, background: tint.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, flexShrink: 0, filter: muted ? "grayscale(0.4)" : "none" }}>
        {p.emoji}
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 600, fontSize: 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
        <span style={{ display: "block", fontSize: 13.5, color: STYLE.muted, marginTop: 2 }}>
          {p.start_date ? fmtRange(p.start_date, p.end_date) : "Noch kein Termin"}
        </span>
      </span>
      {phase === "ongoing" && <Pill bg="var(--accent-soft)" color="var(--accent)">Läuft</Pill>}
      {d !== null && <Pill bg="var(--soft)" color="var(--good)">{d === 0 ? "Heute" : d === 1 ? "Morgen" : `${d} T.`}</Pill>}
      <ChevronRight size={18} color="var(--faint)" style={{ flexShrink: 0 }} />
    </button>
  );
}

function Pill({ children, bg, color }: { children: React.ReactNode; bg: string; color: string }) {
  return <span style={{ fontSize: 12.5, fontWeight: 700, padding: "5px 10px", borderRadius: 99, background: bg, color, flexShrink: 0 }}>{children}</span>;
}

function EmptyState({ onNew, onJoin }: { onNew: () => void; onJoin: () => void }) {
  return (
    <div className="fade-up" style={{ ...cardStyle, textAlign: "center", padding: "36px 24px" }}>
      <div style={{ fontSize: 56, lineHeight: 1 }}>🧳</div>
      <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 24, margin: "16px 0 6px" }}>Wohin geht's als Nächstes?</h2>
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
