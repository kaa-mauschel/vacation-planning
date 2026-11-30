"use client";

// Gemeinsame Bausteine der Hauptseiten (Start, Entdecken, Meine Reisen, Merkliste, Profil)

import type { CSSProperties, ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { FONT_DISPLAY, FONT_SCRIPT, photoScrimBottom } from "@/lib/style";
import ThemeToggle from "./ThemeToggle";
import HeartButton from "./HeartButton";
import Spot from "./Illustrations";
import { Flag, DEST_TINTS } from "./DestinationSheet";
import { metaOf, type Destination } from "@/lib/destinations";

export function SectionHead({ title, action, icon }: { title: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
      <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 21, fontWeight: 800, margin: 0, display: "flex", alignItems: "center", gap: 8, whiteSpace: "nowrap", letterSpacing: "-0.02em" }}>{title}{icon}</h2>
      {action}
    </div>
  );
}

export function AllLink({ onClick, label = "Alle anzeigen" }: { onClick: () => void; label?: string }) {
  return (
    <button onClick={onClick} style={{ border: "none", background: "none", padding: "6px 0", color: "var(--aqua)", fontSize: 14, fontWeight: 600, display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
      {label} <ArrowRight size={16} />
    </button>
  );
}

// Kopfbereich der Hauptseiten: Foto mit Verlauf, Headline und optionaler Aktion
export function PageHero({ image, eyebrow, title, sub, action, children, height = 270 }: { image: string; eyebrow?: string; title: string; sub: string; action?: ReactNode; children?: ReactNode; height?: number }) {
  return (
    <section style={{ position: "relative", overflow: "hidden", color: "#FFFFFF", minHeight: height }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 45%" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(6,16,26,0.45) 0%, rgba(6,16,26,0.25) 40%, rgba(6,16,26,0.55) 75%, var(--bg) 100%)" }} />
      <div style={{ position: "relative", maxWidth: 720, margin: "0 auto", padding: "calc(14px + env(safe-area-inset-top)) 20px 28px" }}>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <ThemeToggle onPhoto />
        </div>
        <div className="fade-up" style={{ marginTop: 36, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            {eyebrow && <div style={{ fontFamily: FONT_SCRIPT, fontSize: 21, color: "#8BEFE4", textShadow: "0 1px 10px rgba(0,0,0,0.45)" }}>{eyebrow}</div>}
            <h1 style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 36, lineHeight: 1.02, letterSpacing: "-0.03em", margin: "2px 0 0", textShadow: "0 2px 18px rgba(0,0,0,0.35)" }}>{title}</h1>
            <p style={{ fontSize: 15.5, fontWeight: 500, margin: "8px 0 0", opacity: 0.92, textShadow: "0 1px 8px rgba(0,0,0,0.4)" }}>{sub}</p>
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}

export function ProgressRing({ pct, size = 64, stroke = 6, label }: { pct: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2 - 1, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label || `${pct} Prozent`} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--aqua)" strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dashoffset 0.8s ease" }} />
      <text x={size / 2} y={size / 2 + size * 0.07} textAnchor="middle" fontSize={size * 0.22} fontWeight="700" fill="var(--ink)">{pct}%</text>
    </svg>
  );
}

// Fotokarte mit Text auf dem Bild (Reisen, gemerkte Orte)
export function PhotoTile({ image, title, sub, badge, fav, onFav, onClick, width = 150, height = 200, style }: { image: string; title: string; sub: string; badge?: string; fav?: boolean; onFav?: () => void; onClick: () => void; width?: number | string; height?: number; style?: CSSProperties }) {
  return (
    <div className="lift" role="link" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === "Enter") onClick(); }}
      style={{ position: "relative", width, height, borderRadius: 24, overflow: "hidden", cursor: "pointer", background: "var(--bg2)", boxShadow: "var(--shadow)", flexShrink: 0, ...style }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      <span style={{ position: "absolute", inset: 0, background: photoScrimBottom }} />
      <span style={{ position: "absolute", top: 10, left: 10, right: 10, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 6 }}>
        {badge ? <span style={{ background: "#FFD8B0", color: "#3A2412", fontSize: 11.5, fontWeight: 800, padding: "5px 9px", borderRadius: 99, whiteSpace: "nowrap" }}>{badge}</span> : <span />}
        {onFav && <HeartButton active={!!fav} onToggle={onFav} label={fav ? "Nicht mehr merken" : "Merken"} onPhoto size={36} />}
      </span>
      <span style={{ position: "absolute", left: 12, right: 12, bottom: 12, color: "#FFFFFF" }}>
        <span style={{ display: "block", fontWeight: 800, fontSize: 15, lineHeight: 1.2 }}>{title}</span>
        <span style={{ display: "block", fontSize: 12, opacity: 0.88, marginTop: 3 }}>{sub}</span>
      </span>
    </div>
  );
}

// Karte eines Reiseziels aus dem Reiseführer (Illustration statt Foto)
export function DestCard({ d, saved, onSave, onOpen, width = 168, height = 214, big = false, badge }: { d: Destination; saved: boolean; onSave: () => void; onOpen: () => void; width?: number | string; height?: number; big?: boolean; badge?: string }) {
  const m = metaOf(d);
  const label = badge || m.label;
  return (
    <div className="lift" role="link" tabIndex={0} onClick={onOpen} onKeyDown={(e) => { if (e.key === "Enter") onOpen(); }}
      style={{ position: "relative", width, height, borderRadius: big ? 26 : 22, overflow: "hidden", cursor: "pointer", color: "#FFFFFF", background: DEST_TINTS[d.kategorie] || DEST_TINTS.strand, boxShadow: big ? "var(--shadow-lg)" : "var(--shadow)", flexShrink: 0 }}>
      <svg aria-hidden width="100%" height="100%" viewBox="0 0 200 220" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, opacity: 0.22 }}>
        <path d="M-10 180C50 120 110 170 210 70" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="5 8" fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      <span style={{ position: "absolute", top: 12, left: 12, right: 10, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
          <Flag iso2={d.iso2} size={22} />
          {label && <span style={{ background: "#FFD8B0", color: "#3A2412", fontSize: big ? 12.5 : 11, fontWeight: 800, padding: big ? "5px 10px" : "4px 8px", borderRadius: 99, whiteSpace: "nowrap" }}>★ {label}</span>}
        </span>
        <HeartButton active={saved} onToggle={onSave} label={saved ? "Von der Merkliste entfernen" : "Auf die Merkliste"} onPhoto size={big ? 42 : 34} />
      </span>
      <span aria-hidden className={big ? "floaty" : undefined} style={{ position: "absolute", right: big ? 22 : 10, top: big ? 58 : 50, display: "flex" }}><Spot name={d.kategorie} size={big ? 104 : 70} /></span>
      <span style={{ position: "absolute", left: 14, right: big ? 16 : 12, bottom: 14, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 10 }}>
        <span style={{ minWidth: 0 }}>
          <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: big ? 23 : 16.5, lineHeight: 1.12, letterSpacing: "-0.02em" }}>{d.name}</span>
          <span style={{ display: "block", fontSize: big ? 13.5 : 12.5, opacity: 0.9, marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{big ? `${d.land} · ☀ ${d.reisezeit}` : d.land}</span>
        </span>
        {big && (
          <span aria-hidden style={{ width: 44, height: 44, borderRadius: "50%", background: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "0 4px 14px rgba(0,0,0,0.25)" }}>
            <ArrowRight size={20} color="#13212F" strokeWidth={2.4} />
          </span>
        )}
      </span>
    </div>
  );
}

// Punkte unter einem Karussell
export function Dots({ count, index }: { count: number; index: number }) {
  return (
    <div style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 8 }} aria-hidden>
      {Array.from({ length: count }).map((_, n) => (
        <span key={n} style={{ width: n === index ? 20 : 7, height: 7, borderRadius: 7, background: n === index ? "var(--aqua)" : "var(--faint)", transition: "all 0.25s ease" }} />
      ))}
    </div>
  );
}

export const mainPad = { maxWidth: 720, margin: "0 auto", padding: "0 20px" } as const;
export const pageBottom = "calc(100px + env(safe-area-inset-bottom))";
