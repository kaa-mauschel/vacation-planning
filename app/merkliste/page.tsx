"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@/lib/useUser";
import { STYLE, FONT_DISPLAY, cardStyle } from "@/lib/style";
import { Plus, X } from "lucide-react";
import Spot from "@/components/Illustrations";
import AppNav from "@/components/AppNav";
import MerkCard from "@/components/MerkCard";
import MerkSheet from "@/components/MerkSheet";
import DestinationLayer from "@/components/DestinationLayer";
import { PageHero, mainPad, pageBottom } from "@/components/ui";
import { useProjects, tripStatus } from "@/lib/useProjects";
import { useMerkliste, MERK_ARTEN, artOf, type Merk, type MerkArt } from "@/lib/merkliste";
import { DESTINATIONS, type Destination } from "@/lib/destinations";

export default function MerklistePage() {
  return <Suspense fallback={<div style={{ minHeight: "100vh", background: "var(--bg)" }} />}><Merkliste /></Suspense>;
}

function Merkliste() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, loading } = useUser();
  const { trips, reload } = useProjects(!!user);
  const merk = useMerkliste();
  const [art, setArt] = useState<MerkArt | "">("");
  const [sammlung, setSammlung] = useState("");
  const [edit, setEdit] = useState<Merk | "new" | null>(null);
  const [dest, setDest] = useState<Destination | null>(null);
  const [toast, setToast] = useState("");
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2600); };

  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [loading, user, router]);
  // Direkt einen Eintrag öffnen (z. B. aus der Suche auf dem Dashboard)
  useEffect(() => {
    const id = params.get("id");
    if (id && merk.loaded) { const m = merk.items.find((x) => x.id === id); if (m) setEdit(m); }
  }, [params, merk.loaded, merk.items]);

  if (loading || !user) return <div style={{ minHeight: "100vh", background: STYLE.paperDim }}><AppNav /></div>;

  const activeTrips = trips.map((t) => t.project).filter((p) => tripStatus(p) !== "vergangen");
  const list = merk.items.filter((m) => (!art || m.art === art) && (!sammlung || (m.sammlungen || []).includes(sammlung)));
  const countArt = (a: MerkArt) => merk.items.filter((m) => m.art === a).length;

  return (
    <div style={{ minHeight: "100vh", background: STYLE.paperDim, paddingBottom: pageBottom }}>
      <PageHero
        image="/covers/blaues-auge.jpg"
        eyebrow="Irgendwann…"
        title="Deine Merkliste"
        sub="Alles, was du irgendwann entdecken möchtest."
        action={
          <button onClick={() => setEdit("new")} style={{ height: 46, padding: "0 16px", borderRadius: 99, border: "none", background: "#5FD6CB", color: "#06222A", fontSize: 14.5, fontWeight: 800, display: "flex", alignItems: "center", gap: 6, boxShadow: "0 6px 18px rgba(95,214,203,0.45)", flexShrink: 0 }}>
            <Plus size={18} strokeWidth={2.8} /> Merken
          </button>
        }
      />

      <main style={{ ...mainPad, marginTop: -6 }}>
        {/* Kategorien */}
        <div className="hscroll" style={{ gap: 8, margin: "0 -20px", padding: "0 20px 4px" }}>
          <FilterChip active={!art} onClick={() => setArt("")}>Alle <Count n={merk.items.length} /></FilterChip>
          {MERK_ARTEN.filter((a) => countArt(a.id) > 0 || art === a.id).map((a) => (
            <FilterChip key={a.id} active={art === a.id} onClick={() => setArt(art === a.id ? "" : a.id)}>
              <Spot name={a.spot} size={22} /> {a.label} <Count n={countArt(a.id)} />
            </FilterChip>
          ))}
        </div>

        {/* Eigene Sammlungen */}
        <section style={{ marginTop: 20 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 19, fontWeight: 800, margin: 0 }}>Sammlungen</h2>
            <button onClick={async () => { const n = window.prompt("Name der neuen Sammlung (z. B. „Irgendwann nach Norwegen“)"); if (n && n.trim()) { try { await merk.addSammlung(n); flash("Sammlung angelegt"); } catch {} } }}
              style={{ border: "none", background: "none", color: "var(--aqua)", fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 5 }}>
              <Plus size={16} strokeWidth={2.6} /> Neue Sammlung
            </button>
          </div>
          {merk.sammlungen.length === 0 ? (
            <p style={{ fontSize: 14, color: "var(--muted)", margin: 0 }}>Bündle Ideen, z. B. „Traumstrände“, „Weihnachtsideen“ oder „Ausflüge für den Familienurlaub“.</p>
          ) : (
            <div className="hscroll" style={{ margin: "0 -20px", padding: "0 20px 4px" }}>
              {merk.sammlungen.map((s) => {
                const n = merk.items.filter((m) => (m.sammlungen || []).includes(s.id)).length;
                const active = sammlung === s.id;
                return (
                  <div key={s.id} style={{ position: "relative", flexShrink: 0 }}>
                    <button onClick={() => setSammlung(active ? "" : s.id)} aria-pressed={active} className="lift"
                      style={{ ...cardStyle, padding: "12px 34px 12px 14px", minWidth: 150, textAlign: "left", color: "var(--ink)", border: active ? "2px solid var(--aqua)" : "1px solid var(--line)" }}>
                      <span style={{ display: "block", fontWeight: 800, fontSize: 15 }}>{s.name}</span>
                      <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>{n} {n === 1 ? "Eintrag" : "Einträge"}</span>
                    </button>
                    <button onClick={() => { if (window.confirm(`Sammlung „${s.name}“ löschen? Die Einträge bleiben auf der Merkliste.`)) { merk.removeSammlung(s.id); if (active) setSammlung(""); } }}
                      aria-label={`Sammlung ${s.name} löschen`} style={{ position: "absolute", top: 6, right: 6, width: 28, height: 28, borderRadius: "50%", border: "none", background: "transparent", color: "var(--muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <X size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Gespeicherte Inhalte */}
        <section style={{ marginTop: 24 }}>
          {!merk.loaded ? (
            <div className="skeleton" style={{ height: 200 }} />
          ) : list.length === 0 ? (
            <div style={{ ...cardStyle, textAlign: "center", padding: "28px 20px" }}>
              <div style={{ display: "flex", justifyContent: "center", gap: 8 }}><Spot name="favorit" size={50} /><Spot name="strand" size={50} /><Spot name="essen" size={50} /></div>
              <h3 style={{ fontFamily: FONT_DISPLAY, fontSize: 19, fontWeight: 800, margin: "14px 0 6px" }}>{merk.items.length ? "Hier ist noch nichts" : "Deine Merkliste ist leer"}</h3>
              <p style={{ fontSize: 14.5, color: "var(--sub)", margin: "0 0 16px", lineHeight: 1.5 }}>Tippe in „Entdecken“ auf das Herz oder speichere Tipps von Freunden hier.</p>
              <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                <button onClick={() => router.push("/entdecken")} style={{ height: 44, padding: "0 16px", borderRadius: 14, border: "none", background: "var(--primary)", color: "var(--primary-t)", fontSize: 14.5, fontWeight: 800 }}>Ziele entdecken</button>
                <button onClick={() => setEdit("new")} style={{ height: 44, padding: "0 16px", borderRadius: 14, border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", fontSize: 14.5, fontWeight: 700 }}>Tipp merken</button>
              </div>
            </div>
          ) : (
            <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12 }}>
              {list.map((m) => (
                <MerkCard key={m.id} m={m} width="100%" height={210} onOpen={() => setEdit(m)}
                  onRemove={async () => { await merk.remove(m.id); flash(`„${m.name}“ entfernt`); }} />
              ))}
            </div>
          )}
        </section>
      </main>

      <AppNav />

      {edit && (
        <MerkSheet
          initial={edit === "new" ? undefined : edit}
          trips={activeTrips}
          sammlungen={merk.sammlungen}
          onAddSammlung={merk.addSammlung}
          onUpload={merk.uploadImage}
          onSave={async (m) => { if (edit === "new") await merk.add({ ...m, sammlungen: m.sammlungen?.length ? m.sammlungen : sammlung ? [sammlung] : [] }); else await merk.update(edit.id, m); }}
          onDelete={edit === "new" ? undefined : async () => { await merk.remove(edit.id); }}
          onMove={edit === "new" ? undefined : async (pid, m) => {
            await merk.moveToTrip({ ...edit, ...m }, pid);
            router.push(`/projects/${pid}?tab=${artOf(m.art).tab}`);
          }}
          onShowDest={edit !== "new" && edit.destId ? () => { const d = DESTINATIONS.find((x) => x.id === (edit as Merk).destId); setEdit(null); if (d) setDest(d); } : undefined}
          onClose={() => setEdit(null)}
        />
      )}
      <DestinationLayer dest={dest} onClose={() => setDest(null)} merk={merk} trips={activeTrips} userId={user.id} onTripCreated={reload} />
      {toast && (
        <div role="status" className="fade-up" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(100px + env(safe-area-inset-bottom))", zIndex: 120, background: "var(--ink)", color: "var(--bg)", padding: "10px 16px", borderRadius: 99, fontSize: 14, fontWeight: 700, boxShadow: "var(--shadow-lg)", whiteSpace: "nowrap" }}>{toast}</div>
      )}
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active}
      style={{ height: 40, padding: "0 13px 0 9px", borderRadius: 99, fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 7, border: active ? "1px solid transparent" : "1px solid var(--line)", background: active ? "var(--primary)" : "var(--card)", color: active ? "var(--primary-t)" : "var(--ink)", flexShrink: 0, whiteSpace: "nowrap" }}>
      {children}
    </button>
  );
}

function Count({ n }: { n: number }) {
  return <span style={{ fontSize: 12, fontWeight: 800, padding: "1px 7px", borderRadius: 99, background: "rgba(127,127,127,0.18)" }}>{n}</span>;
}
