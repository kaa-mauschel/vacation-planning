"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/useUser";
import { useAppPrefs } from "@/lib/prefs";
import { useProjects, tripStatus } from "@/lib/useProjects";
import { supabase } from "@/lib/supabaseClient";
import { DESTINATIONS } from "@/lib/destinations";
import { toIso2, countryName, flagEmoji, allCountries, weltStats, STATUS_COLOR, STATUS_LABEL, type Welt, type WeltEntry, type WeltStatus } from "@/lib/welt";
import AppNav from "@/components/AppNav";
import Sheet from "@/components/Sheet";
import Spot from "@/components/Illustrations";
import { STYLE, cardStyle, btnPrimary, inputStyle, labelStyle, FONT_DISPLAY } from "@/lib/style";
import { mainPad, pageBottom } from "@/components/ui";
import { ChevronLeft, Search } from "lucide-react";

const WorldMap = dynamic(() => import("@/components/WorldMap"), { ssr: false, loading: () => <div className="skeleton" style={{ height: 220, borderRadius: 20 }} /> });

// Meine Welt: Länder als besucht, ♥ geliebt oder „will ich hin“ markieren.
// Fließt in alle Empfehlungen und den KI-Assistenten ein.
export default function WeltPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const { prefs, loaded, save } = useAppPrefs();
  const { trips } = useProjects(!!user);
  const [pick, setPick] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [imported, setImported] = useState(0);
  const did = useRef(false);
  const welt: Welt = useMemo(() => prefs.welt || {}, [prefs.welt]);

  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [loading, user, router]);

  // Länder aus vergangenen Reisen automatisch als „besucht“ übernehmen (einmal pro Besuch der Seite)
  useEffect(() => {
    if (!loaded || did.current) return;
    const past = trips.filter((t) => tripStatus(t.project) === "vergangen");
    if (!past.length) return;
    did.current = true;
    (async () => {
      const ids = past.map((t) => t.project.id);
      const { data } = await supabase.from("items").select("project_id, data").in("project_id", ids).in("section", ["unterkunft", "route"]);
      const found: Record<string, number> = {};
      (data || []).forEach((r: any) => {
        const year = Number((past.find((t) => t.project.id === r.project_id)?.project.end_date || "").slice(0, 4)) || undefined;
        [r.data?.country, r.data?.toCountry, r.data?.fromCountry].map(toIso2).filter(Boolean).forEach((iso) => { if (!found[iso] || (year && year > found[iso])) found[iso] = year || 0; });
      });
      const next: Welt = { ...welt };
      let n = 0;
      Object.entries(found).forEach(([iso, year]) => {
        if (!next[iso]) { next[iso] = { status: "besucht", ...(year ? { jahr: year } : {}), auto: true }; n++; }
        else if (year && next[iso].status !== "will" && (!next[iso].jahr || year > next[iso].jahr!)) next[iso] = { ...next[iso], jahr: year };
      });
      if (n) { await save({ ...prefs, welt: next }); setImported(n); }
    })().catch(() => {});
  }, [loaded, trips, welt, prefs, save]);

  const setEntry = async (iso: string, e: WeltEntry | null) => {
    const next = { ...welt };
    if (e) next[iso] = e; else delete next[iso];
    await save({ ...prefs, welt: next });
  };

  const stats = weltStats(welt);
  const all = useMemo(() => allCountries(), []);
  const hits = q.trim().length >= 2 ? all.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : [];
  const group = (st: WeltStatus) => Object.entries(welt).filter(([, e]) => e.status === st).sort((a, b) => countryName(a[0]).localeCompare(countryName(b[0]), "de"));

  if (loading || !user) return <div style={{ minHeight: "100vh", background: STYLE.paperDim }}><AppNav /></div>;

  return (
    <div style={{ minHeight: "100vh", background: STYLE.paperDim, paddingBottom: pageBottom }}>
      <main style={{ ...mainPad, paddingTop: "calc(16px + env(safe-area-inset-top))" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <button onClick={() => router.push("/reisen")} aria-label="Zurück zu Meine Reisen" style={{ width: 42, height: 42, borderRadius: "50%", border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center" }}><ChevronLeft size={20} /></button>
          <h1 style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 28, margin: 0 }}>Meine Welt</h1>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginBottom: 12 }}>
          {[{ v: stats.besucht, l: `Länder · ${stats.prozent} %`, c: STATUS_COLOR.besucht }, { v: stats.herzen, l: "mit Herz", c: STATUS_COLOR.liebe }, { v: stats.will, l: "Wunschziele", c: STATUS_COLOR.will }].map((s) => (
            <div key={s.l} style={{ ...cardStyle, padding: "12px 8px", textAlign: "center" }}>
              <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 24, color: s.c }}>{s.v}</div>
              <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>{s.l}</div>
            </div>
          ))}
        </div>

        <WorldMap welt={welt} onPick={setPick} />
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12.5, color: "var(--sub)", margin: "8px 2px 0" }}>
          {(Object.keys(STATUS_LABEL) as WeltStatus[]).map((st) => <span key={st} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 5, background: STATUS_COLOR[st] }} /> {STATUS_LABEL[st]}</span>)}
          <span style={{ color: "var(--muted)" }}>Land antippen zum Markieren</span>
        </div>
        {imported > 0 && <p style={{ fontSize: 13, color: "var(--aqua)", margin: "10px 2px 0" }}>✓ {imported} {imported === 1 ? "Land" : "Länder"} aus deinen vergangenen Reisen übernommen – vergib jetzt deine Herzen.</p>}

        <div style={{ position: "relative", marginTop: 16 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, height: 48, borderRadius: 24, padding: "0 16px", background: "var(--card)", border: "1px solid var(--line)" }}>
            <Search size={17} color="var(--muted)" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Land suchen (auch kleine wie Malta)" aria-label="Land suchen" style={{ flex: 1, border: "none", background: "transparent", color: "var(--ink)", fontSize: 15, outline: "none" }} />
          </label>
          {hits.length > 0 && (
            <div style={{ ...cardStyle, padding: 6, marginTop: 6 }}>
              {hits.map((c) => (
                <button key={c.iso2} onClick={() => { setPick(c.iso2); setQ(""); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: 10, border: "none", background: "none", color: "var(--ink)", fontSize: 15, textAlign: "left" }}>
                  <span style={{ fontSize: 20 }}>{flagEmoji(c.iso2)}</span> {c.name}
                  {welt[c.iso2] && <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 800, color: STATUS_COLOR[welt[c.iso2].status] }}>{STATUS_LABEL[welt[c.iso2].status]}</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        {(["liebe", "besucht", "will"] as WeltStatus[]).map((st) => {
          const list = group(st);
          if (!list.length) return null;
          return (
            <section key={st} style={{ marginTop: 18 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--muted)", marginBottom: 8 }}>{STATUS_LABEL[st]} ({list.length})</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {list.map(([iso, e]) => (
                  <button key={iso} onClick={() => setPick(iso)} style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 36, padding: "0 12px", borderRadius: 99, border: `1px solid color-mix(in srgb, ${STATUS_COLOR[st]} 50%, transparent)`, background: `color-mix(in srgb, ${STATUS_COLOR[st]} 14%, var(--card))`, color: "var(--ink)", fontSize: 13.5, fontWeight: 700 }}>
                    {flagEmoji(iso)} {countryName(iso)}{e.jahr ? <span style={{ color: "var(--muted)", fontWeight: 600 }}>· {e.jahr}</span> : null}{e.wieder === "nein" ? " 👎" : ""}
                  </button>
                ))}
              </div>
            </section>
          );
        })}

        {!Object.keys(welt).length && (
          <div style={{ ...cardStyle, display: "flex", gap: 12, alignItems: "center", marginTop: 18 }}>
            <Spot name="karte" size={46} />
            <span style={{ fontSize: 14, color: "var(--sub)", lineHeight: 1.5 }}>Tippe auf der Karte die Länder an, in denen du schon warst. Mit ♥ zeigst du, was du besonders liebst – dann schlägt dir die App dort und Ähnliches öfter vor, auch „Mal wieder?“.</span>
          </div>
        )}
      </main>

      {pick && <CountrySheet iso={pick} entry={welt[pick]} onSave={(e) => setEntry(pick, e)} onClose={() => setPick(null)} />}
      <AppNav />
    </div>
  );
}

function CountrySheet({ iso, entry, onSave, onClose }: { iso: string; entry?: WeltEntry; onSave: (e: WeltEntry | null) => Promise<void>; onClose: () => void }) {
  const [st, setSt] = useState<WeltStatus | null>(entry?.status || null);
  const [jahr, setJahr] = useState(entry?.jahr ? String(entry.jahr) : "");
  const [wieder, setWieder] = useState<WeltEntry["wieder"]>(entry?.wieder);
  const ziele = DESTINATIONS.filter((d) => d.iso2 === iso);
  const chip = (on: boolean, color?: string) => ({ height: 42, padding: "0 14px", borderRadius: 99, border: on ? "1px solid transparent" : "1px solid var(--line)", background: on ? (color || "var(--primary)") : "var(--field)", color: on ? "#0B1A26" : "var(--ink)", fontSize: 14, fontWeight: 800 }) as const;
  return (
    <Sheet title={`${flagEmoji(iso)} ${countryName(iso)}`} onClose={onClose}>
      <span style={labelStyle}>Status</span>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        {(["besucht", "liebe", "will"] as WeltStatus[]).map((s) => <button key={s} onClick={() => setSt(st === s ? null : s)} aria-pressed={st === s} style={chip(st === s, STATUS_COLOR[s])}>{STATUS_LABEL[s]}</button>)}
      </div>
      {(st === "besucht" || st === "liebe") && (
        <>
          <label htmlFor="w-j" style={labelStyle}>Zuletzt dort (Jahr, optional)</label>
          <input id="w-j" inputMode="numeric" value={jahr} onChange={(e) => setJahr(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="z. B. 2019" style={{ ...inputStyle, marginBottom: 16, maxWidth: 160 }} />
          <span style={labelStyle}>Würdest du wieder hinfahren?</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
            {([["gern", "Gern wieder 😍"], ["vielleicht", "Vielleicht"], ["nein", "Eher nicht"]] as const).map(([v, l]) => <button key={v} onClick={() => setWieder(wieder === v ? undefined : v)} aria-pressed={wieder === v} style={chip(wieder === v)}>{l}</button>)}
          </div>
        </>
      )}
      {ziele.length > 0 && <p style={{ fontSize: 13, color: "var(--sub)", margin: "0 0 16px" }}>Im Reiseführer: {ziele.map((d) => d.name).join(", ")}</p>}
      <button onClick={async () => { const y = Number(jahr); await onSave(st ? { status: st, ...(y > 1900 && (st !== "will") ? { jahr: y } : {}), ...(wieder && st !== "will" ? { wieder } : {}) } : null); onClose(); }} style={{ ...btnPrimary, width: "100%" }}>
        {st ? "Speichern" : entry ? "Markierung entfernen" : "Schließen"}
      </button>
    </Sheet>
  );
}
