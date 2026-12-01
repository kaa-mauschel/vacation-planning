"use client";

import { useEffect, useState } from "react";
import { countryInfo, type CountryInfo } from "@/lib/countries";
import { cacheGet, cacheSet } from "@/lib/offline";
import { cardStyle, FONT_DISPLAY } from "@/lib/style";
import { Flag } from "./DestinationSheet";
import { Phone, Clock, Plug, Coins, HandCoins, Languages, ChevronDown } from "lucide-react";

// Länder-Infopaket für alle Länder der Reise: Notruf, Ortszeit, Währung mit
// Umrechner (EZB-Kurs), Steckdose, Trinkgeld und ein paar Sätze.

async function rate(code: string): Promise<number | null> {
  const k = `fx:${code}`;
  const hit = cacheGet<{ t: number; r: number }>(k);
  if (hit && Date.now() - hit.t < 12 * 3600e3) return hit.r;
  try {
    const res = await fetch(`https://api.frankfurter.app/latest?from=EUR&to=${code}`);
    const j = await res.json();
    const r = j?.rates?.[code];
    if (r) { cacheSet(k, { t: Date.now(), r }); return r; }
  } catch {}
  return hit?.r ?? null; // offline: letzter bekannter Kurs
}

function timeIn(tz: string) {
  const now = new Date();
  const local = now.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: tz });
  const offset = (d: Date, z?: string) => { const s = d.toLocaleString("en-US", { timeZone: z }); return new Date(s).getTime(); };
  const diff = Math.round((offset(now, tz) - offset(now)) / 3600e3);
  return { local, diff };
}

function Country({ c }: { c: CountryInfo }) {
  const [fx, setFx] = useState<number | null>(null);
  const [eurIn, setEurIn] = useState("10");
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => { if (c.waehrung !== "EUR") rate(c.waehrung).then(setFx); }, [c.waehrung]);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t); }, []);
  const t = timeIn(c.tz);
  const row = { display: "flex", alignItems: "flex-start", gap: 10, fontSize: 14, lineHeight: 1.4 } as const;
  return (
    <div style={{ padding: 14, borderRadius: 16, background: "var(--bg2)", display: "flex", flexDirection: "column", gap: 9 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 16 }}><Flag iso2={c.iso2} /> {c.name}</div>
      <div style={row}><Phone size={16} color="var(--danger)" style={{ marginTop: 2 }} /><span><b>Notruf <a href={`tel:${c.notruf}`} style={{ color: "var(--danger)" }}>{c.notruf}</a></b>{c.extra ? ` · ${c.extra}` : ""}</span></div>
      <div style={row}><Clock size={16} color="var(--aqua)" style={{ marginTop: 2 }} /><span>Ortszeit <b>{t.local}</b>{t.diff ? ` (${t.diff > 0 ? "+" : ""}${t.diff} Std. zu dir)` : " (wie bei dir)"}</span></div>
      <div style={row}><Coins size={16} color="var(--gold)" style={{ marginTop: 2 }} />
        {c.waehrung === "EUR" ? <span>Euro</span> : (
          <span style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            {c.waehrung}{fx ? <> · <input aria-label="Betrag in Euro" inputMode="decimal" value={eurIn} onChange={(e) => setEurIn(e.target.value)} style={{ width: 64, height: 28, borderRadius: 8, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", padding: "0 6px", fontSize: 14 }} /> € = <b>{(Number(eurIn.replace(",", ".")) * fx || 0).toLocaleString("de-DE", { maximumFractionDigits: c.waehrung === "JPY" || c.waehrung === "IDR" || c.waehrung === "HUF" || c.waehrung === "ISK" ? 0 : 2 })} {c.waehrung}</b></> : " · Kurs gerade nicht verfügbar"}
          </span>
        )}
      </div>
      <div style={row}><Plug size={16} color="var(--muted)" style={{ marginTop: 2 }} /><span>Steckdose: {c.stecker}</span></div>
      <div style={row}><HandCoins size={16} color="var(--muted)" style={{ marginTop: 2 }} /><span>Trinkgeld: {c.trinkgeld}</span></div>
      <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ ...row, border: "none", background: "none", padding: 0, color: "var(--aqua)", fontWeight: 700, textAlign: "left" }}>
        <Languages size={16} style={{ marginTop: 2 }} /> Wichtige Sätze ({c.sprache}) <ChevronDown size={15} style={{ marginTop: 2, transform: open ? "rotate(180deg)" : "none" }} />
      </button>
      {open && (
        <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 12px", fontSize: 13.5, marginLeft: 26 }}>
          {c.saetze.map(([de, x]) => <span key={de} style={{ display: "contents" }}><span style={{ color: "var(--muted)" }}>{de}</span><b>{x}</b></span>)}
        </div>
      )}
    </div>
  );
}

export default function CountryInfoCard({ countries }: { countries: string[] }) {
  const infos = Array.from(new Map(countries.map((n) => countryInfo(n)).filter(Boolean).map((c) => [c!.iso2, c!])).values());
  if (!infos.length) return null;
  return (
    <section style={{ ...cardStyle, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontWeight: 800, fontSize: 16 }}>🌍 Länderinfos</div>
      {infos.map((c) => <Country key={c.iso2} c={c} />)}
      <p style={{ fontSize: 11.5, color: "var(--muted)", margin: 0 }}>Wechselkurs: Europäische Zentralbank (tagesaktuell). Angaben ohne Gewähr.</p>
    </section>
  );
}
