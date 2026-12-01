"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useAppPrefs, type Prefs } from "@/lib/prefs";
import { cardStyle, inputStyle, btnSecondary, FONT_DISPLAY } from "@/lib/style";
import { AUSSCHLUESSE, ERNAEHRUNG } from "@/lib/personalize";
import { geocode } from "@/lib/routing";
import Spot, { type SpotName } from "./Illustrations";
import { Plus, X, LogOut, KeyRound, ShieldCheck } from "lucide-react";

const ARTEN: { id: string; label: string; spot: SpotName }[] = [
  { id: "strand", label: "Strand", spot: "strand" }, { id: "natur", label: "Natur", spot: "natur" }, { id: "stadt", label: "Städte", spot: "stadt" },
  { id: "kultur", label: "Kultur", spot: "kultur" }, { id: "roadtrip", label: "Roadtrip", spot: "roadtrip" }, { id: "wellness", label: "Wellness", spot: "wellness" },
];
const INTERESSEN = [
  { id: "natur", label: "Natur" }, { id: "strand", label: "Baden" }, { id: "kultur", label: "Kultur" }, { id: "aktiv", label: "Aktiv & Sport" },
  { id: "kulinarik", label: "Kulinarik" }, { id: "wellness", label: "Erholung" }, { id: "abenteuer", label: "Abenteuer" }, { id: "roadtrip", label: "Unterwegs sein" },
];
const ZEITEN = [{ id: "fruehling", label: "Frühling" }, { id: "sommer", label: "Sommer" }, { id: "herbst", label: "Herbst" }, { id: "winter", label: "Winter" }];

function Title({ spot, children }: { spot: SpotName; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
      <Spot name={spot} size={34} />
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 19 }}>{children}</div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      style={{ height: 36, padding: "0 13px", borderRadius: 99, fontSize: 13.5, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 6, border: active ? "1px solid transparent" : "1px solid var(--line)", background: active ? "var(--primary)" : "var(--field)", color: active ? "var(--primary-t)" : "var(--ink)" }}>
      {children}
    </button>
  );
}

// Zusätzliche Profilbereiche: Mitreisende, Reisepräferenzen
export function TravelPrefs() {
  const { prefs, loaded, save } = useAppPrefs();
  const [name, setName] = useState("");
  const [hint, setHint] = useState("");
  const upd = async (next: Prefs) => { try { await save(next); setHint("Gespeichert ✓"); setTimeout(() => setHint(""), 1500); } catch { setHint("Speichern hat nicht geklappt"); } };
  const toggle = (key: "urlaubsarten" | "interessen" | "reisezeiten" | "ausschluesse" | "ernaehrung", id: string) => {
    const cur = prefs[key] || [];
    upd({ ...prefs, [key]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };
  if (!loaded) return <div className="skeleton" style={{ height: 200 }} />;
  const mit = prefs.mitreisende || [];

  return (
    <>
      <HeimatCard value={prefs.heimat} onSave={(heimat) => upd({ ...prefs, heimat })} />
      <div style={cardStyle}>
        <Title spot="familie">Mitreisende & Familie</Title>
        <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "6px 0 12px" }}>
          Wer ist oft mit dabei? Diese Personen kommen bei neuen Reisen automatisch in die Mitreisenden-Liste (Kosten, Packliste). In bestehenden Reisen übernimmst du sie unter „Mitreisende“.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 10 }}>
          {mit.map((n) => (
            <span key={n} style={{ display: "inline-flex", alignItems: "center", gap: 4, height: 36, padding: "0 6px 0 13px", borderRadius: 99, background: "var(--bg2)", fontSize: 14, fontWeight: 700 }}>
              {n}
              <button onClick={() => upd({ ...prefs, mitreisende: mit.filter((x) => x !== n) })} aria-label={`${n} entfernen`} style={{ width: 26, height: 26, borderRadius: "50%", border: "none", background: "transparent", color: "var(--muted)", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={14} /></button>
            </span>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); const n = name.trim(); if (n && !mit.includes(n)) upd({ ...prefs, mitreisende: [...mit, n] }); setName(""); }} style={{ display: "flex", gap: 8 }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, z. B. Lena" aria-label="Mitreisende hinzufügen" style={{ ...inputStyle, flex: 1 }} />
          <button type="submit" disabled={!name.trim()} style={{ ...btnSecondary, padding: "0 14px", opacity: name.trim() ? 1 : 0.5 }} aria-label="Hinzufügen"><Plus size={18} /></button>
        </form>
        <label style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14, fontSize: 14.5, fontWeight: 600, cursor: "pointer" }}>
          <input type="checkbox" checked={!!prefs.familie} onChange={(e) => upd({ ...prefs, familie: e.target.checked })} style={{ width: 20, height: 20, accentColor: "var(--aqua)" }} />
          Wir reisen meist mit Kindern
        </label>
      </div>

      <div style={cardStyle}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Title spot="karte">Reisepräferenzen</Title>
          {hint && <span style={{ fontSize: 13, fontWeight: 700, color: "var(--aqua)" }}>{hint}</span>}
        </div>
        <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "6px 0 14px" }}>Daraus entsteht in „Entdecken“ der Bereich „Passend für dich“.</p>

        <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", color: "var(--muted)", marginBottom: 7 }}>Bevorzugte Urlaubsarten</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 14 }}>
          {ARTEN.map((a) => <Chip key={a.id} active={(prefs.urlaubsarten || []).includes(a.id)} onClick={() => toggle("urlaubsarten", a.id)}><Spot name={a.spot} size={20} plain /> {a.label}</Chip>)}
        </div>

        <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", color: "var(--muted)", marginBottom: 7 }}>Interessen</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 14 }}>
          {INTERESSEN.map((i) => <Chip key={i.id} active={(prefs.interessen || []).includes(i.id)} onClick={() => toggle("interessen", i.id)}>{i.label}</Chip>)}
        </div>

        <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", color: "var(--muted)", marginBottom: 7 }}>Budget</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 14 }}>
          {[{ v: 1, l: "€ günstig" }, { v: 2, l: "€€ mittel" }, { v: 3, l: "€€€ gehoben" }].map((b) => <Chip key={b.v} active={prefs.budget === b.v} onClick={() => upd({ ...prefs, budget: prefs.budget === b.v ? 0 : b.v })}>{b.l}</Chip>)}
        </div>

        <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", color: "var(--muted)", marginBottom: 7 }}>Bevorzugte Reisezeiten</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
          {ZEITEN.map((z) => <Chip key={z.id} active={(prefs.reisezeiten || []).includes(z.id)} onClick={() => toggle("reisezeiten", z.id)}>{z.label}</Chip>)}
        </div>

        <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", color: "var(--muted)", margin: "14px 0 7px" }}>Lieber nicht</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
          {AUSSCHLUESSE.map((a) => <Chip key={a.id} active={(prefs.ausschluesse || []).includes(a.id)} onClick={() => toggle("ausschluesse", a.id)}>{a.label}</Chip>)}
        </div>

        <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", color: "var(--muted)", margin: "14px 0 7px" }}>Ernährung</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
          {ERNAEHRUNG.map((e) => <Chip key={e.id} active={(prefs.ernaehrung || []).includes(e.id)} onClick={() => toggle("ernaehrung", e.id)}>{e.label}</Chip>)}
        </div>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "12px 0 0", lineHeight: 1.5 }}>Fließt in „Für dich entdeckt“, „Passend für dich“, die KI-Vorschläge und die Packliste ein.</p>
      </div>
    </>
  );
}

// Konto & Datenschutz
export function AccountSection({ email }: { email: string }) {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  return (
    <div style={cardStyle}>
      <Title spot="reiseinfo">Konto & Datenschutz</Title>
      <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "6px 0 14px" }}>Angemeldet als <b>{email}</b></p>

      <form onSubmit={async (e) => {
        e.preventDefault();
        if (pw.length < 6) { setMsg("Mindestens 6 Zeichen"); return; }
        const { error } = await supabase.auth.updateUser({ password: pw });
        setMsg(error ? "Ändern hat nicht geklappt: " + error.message : "Passwort geändert ✓");
        if (!error) setPw("");
      }} style={{ display: "flex", gap: 8 }}>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Neues Passwort" aria-label="Neues Passwort" autoComplete="new-password" style={{ ...inputStyle, flex: 1 }} />
        <button type="submit" disabled={!pw} style={{ ...btnSecondary, padding: "0 14px", opacity: pw ? 1 : 0.5 }}><KeyRound size={17} /> Ändern</button>
      </form>
      {msg && <p style={{ fontSize: 13.5, color: msg.includes("✓") ? "var(--aqua)" : "var(--danger)", margin: "8px 0 0" }}>{msg}</p>}

      <div style={{ display: "flex", gap: 10, padding: 12, borderRadius: 16, background: "var(--bg2)", fontSize: 13.5, lineHeight: 1.5, margin: "16px 0" }}>
        <ShieldCheck size={18} color="var(--aqua)" style={{ flexShrink: 0, marginTop: 2 }} />
        <span>Deine Reisen sehen nur Personen, die du einlädst. Merkliste, Präferenzen und Mitreisende sind nur für dich sichtbar. Hochgeladene Fotos sind über ihren Link erreichbar.</span>
      </div>

      <button onClick={async () => { await supabase.auth.signOut(); router.replace("/login"); }}
        style={{ ...btnSecondary, width: "100%", color: "var(--danger)" }}>
        <LogOut size={18} /> Abmelden
      </button>
    </div>
  );
}

// Wohnort – Grundlage für Anreisezeiten und Kosten im Reiseführer
function HeimatCard({ value, onSave }: { value?: { name: string; lat: number; lon: number }; onSave: (v: { name: string; lat: number; lon: number } | undefined) => void }) {
  const [q, setQ] = useState(value?.name || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <div style={cardStyle}>
      <Title spot="unterkunft">Dein Wohnort</Title>
      <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "6px 0 12px" }}>Damit Anreisezeiten und Kosten im Reiseführer ab deinem Zuhause berechnet werden.</p>
      <form onSubmit={async (e) => {
        e.preventDefault(); setErr("");
        if (!q.trim()) { onSave(undefined); return; }
        setBusy(true);
        const g = await geocode(q.trim()).catch(() => null);
        setBusy(false);
        if (!g) { setErr("Ort nicht gefunden – probier z. B. „Leipzig“."); return; }
        const name = q.trim().split(",")[0];
        setQ(name);
        onSave({ name, lat: g.lat, lon: g.lon });
      }} style={{ display: "flex", gap: 8 }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="z. B. Leipzig" aria-label="Wohnort" style={{ flex: 1, height: 44, borderRadius: 12, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", padding: "0 12px", fontSize: 15 }} />
        <button type="submit" disabled={busy} style={{ height: 44, padding: "0 16px", borderRadius: 12, border: "none", background: "var(--primary)", color: "var(--primary-t)", fontWeight: 800, fontSize: 14 }}>{busy ? "…" : "Speichern"}</button>
      </form>
      {value && !err && <p style={{ fontSize: 12.5, color: "var(--aqua)", margin: "8px 0 0" }}>✓ Anreise wird ab {value.name} berechnet</p>}
      {err && <p role="alert" style={{ fontSize: 12.5, color: "var(--danger)", margin: "8px 0 0" }}>{err}</p>}
    </div>
  );
}
