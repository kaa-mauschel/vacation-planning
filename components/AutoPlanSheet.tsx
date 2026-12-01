"use client";

import { useMemo, useState } from "react";
import type { Item } from "@/lib/types";
import { SECTIONS } from "@/lib/types";
import type { DayWeather } from "@/lib/weather";
import { distanceKm } from "@/lib/geo";
import { btnPrimary, labelStyle } from "@/lib/style";
import Sheet from "./Sheet";
import { Umbrella, Heart } from "lucide-react";

// Automatische Tagesplanung aus euren Highlights:
// - Favoriten und gut bewertete Einträge zuerst
// - jeder Ort kommt an einen Tag, an dem ihr in der Nähe übernachtet
// - Regentage bekommen bevorzugt Ideen für drinnen
// - Reihenfolge je Tag geografisch sinnvoll (immer der nächstgelegene Punkt)

type PoolEntry = { it: Item; section: string };
export type PlanRow = { date: string; it: Item; section: string; order: number; time?: string };

const INDOOR = /museum|museo|musée|therme|spa\b|wellness|aquarium|kirche|kathedrale|basilika|dom\b|markt|halle|galerie|ausstellung|schloss|palast|palace|burg|indoor|kino|theater|kloster|höhle|grotte/i;
const RAINY = (code: number) => (code >= 51 && code <= 67) || (code >= 80 && code <= 99);
const pt = (it?: Item) => (it?.data.lat && it?.data.lon ? ([parseFloat(it.data.lat), parseFloat(it.data.lon)] as [number, number]) : null);
const fmtDay = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" });

export function buildPlan(opts: { days: string[]; stays: Item[]; pool: PoolEntry[]; planned: Item[]; wx: Record<string, DayWeather>; perDay: number; dinner: boolean; onlyEmpty: boolean }): PlanRow[] {
  const { days, stays, pool, planned, wx, perDay, dinner, onlyEmpty } = opts;
  const used = new Set(planned.map((p) => p.data.ref?.id).filter(Boolean));
  const score = (e: PoolEntry) => (e.it.data.favorite ? 10 : 0) + (Number(e.it.data.myRating || e.it.data.rating) || 0) + (e.section === SECTIONS.MUSTDO ? 1 : 0) + (e.it.data.votes ? Object.values(e.it.data.votes).filter((v) => v === "up").length : 0);
  const free = pool.filter((e) => !used.has(e.it.id) && !e.it.data.done).sort((a, b) => score(b) - score(a));
  const sights = free.filter((e) => e.section !== SECTIONS.ESSEN);
  const food = free.filter((e) => e.section === SECTIONS.ESSEN);
  const stayFor = (d: string) => stays.find((s) => s.data.von && s.data.bis && d >= s.data.von && d < s.data.bis);
  const targetDays = days.filter((d) => !onlyEmpty || !planned.some((p) => p.data.date === d));
  const out: PlanRow[] = [];
  const taken = new Set<string>();

  // Passt ein Ort zu einem Tag? Verknüpfte Unterkunft oder in der Nähe (< 60 km) der Unterkunft
  const fits = (e: PoolEntry, d: string) => {
    const stay = stayFor(d);
    if (!stay) return true;
    if (e.it.data.unterkunftId) return e.it.data.unterkunftId === stay.id;
    const a = pt(e.it), b = pt(stay);
    return !a || !b || distanceKm(a, b) < 60;
  };

  for (const d of targetDays) {
    const rainy = wx[d]?.isForecast && RAINY(wx[d].code);
    const existing = planned.filter((p) => p.data.date === d).length;
    const slots = Math.max(0, perDay - existing);
    let cands = sights.filter((e) => !taken.has(e.it.id) && fits(e, d));
    if (rainy) cands = [...cands.filter((e) => INDOOR.test(`${e.it.data.name} ${e.it.data.type} ${e.it.data.note}`)), ...cands.filter((e) => !INDOOR.test(`${e.it.data.name} ${e.it.data.type} ${e.it.data.note}`))];
    let chosen = cands.slice(0, slots);
    // geografisch sortieren: ab Unterkunft immer zum nächsten Punkt
    let cur = pt(stayFor(d));
    if (cur) {
      const rest = [...chosen]; chosen = [];
      while (rest.length) {
        rest.sort((a, b) => { const pa = pt(a.it), pb = pt(b.it); return (pa ? distanceKm(cur!, pa) : 999) - (pb ? distanceKm(cur!, pb) : 999); });
        const nxt = rest.shift()!; chosen.push(nxt); cur = pt(nxt.it) || cur;
      }
    }
    const times = ["10:00", "14:00", "16:30"];
    chosen.forEach((e, i) => { taken.add(e.it.id); out.push({ date: d, it: e.it, section: e.section, order: existing + i, time: times[i] }); });
    if (dinner) {
      const f = food.find((e) => !taken.has(e.it.id) && fits(e, d));
      if (f) { taken.add(f.it.id); out.push({ date: d, it: f.it, section: f.section, order: existing + chosen.length, time: "19:00" }); }
    }
  }
  return out;
}

export default function AutoPlanSheet({ days, stays, pool, planned, wx, onApply, onClose }: { days: string[]; stays: Item[]; pool: PoolEntry[]; planned: Item[]; wx: Record<string, DayWeather>; onApply: (plan: PlanRow[]) => Promise<void>; onClose: () => void }) {
  const [perDay, setPerDay] = useState(2);
  const [dinner, setDinner] = useState(true);
  const [onlyEmpty, setOnlyEmpty] = useState(true);
  const [busy, setBusy] = useState(false);
  const plan = useMemo(() => buildPlan({ days, stays, pool, planned, wx, perDay, dinner, onlyEmpty }), [days, stays, pool, planned, wx, perDay, dinner, onlyEmpty]);
  const byDay = days.map((d) => ({ d, rows: plan.filter((p) => p.date === d) })).filter((x) => x.rows.length);
  const chip = (on: boolean) => ({ height: 36, padding: "0 14px", borderRadius: 99, border: on ? "1px solid transparent" : "1px solid var(--line)", background: on ? "var(--primary)" : "var(--field)", color: on ? "var(--primary-t)" : "var(--ink)", fontSize: 13.5, fontWeight: 700 }) as const;

  return (
    <Sheet title="Tage automatisch planen" onClose={onClose}>
      <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "-6px 0 14px", lineHeight: 1.5 }}>Aus euren Highlights: Favoriten zuerst, passend zur Unterkunft des Tages, kurze Wege – und bei Regen lieber drinnen.</p>
      <span style={labelStyle}>Programmpunkte pro Tag</span>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>{[1, 2, 3].map((n) => <button key={n} onClick={() => setPerDay(n)} style={chip(perDay === n)}>{n}</button>)}</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        <button onClick={() => setDinner(!dinner)} style={chip(dinner)}>🍴 Abendessen einplanen</button>
        <button onClick={() => setOnlyEmpty(!onlyEmpty)} style={chip(onlyEmpty)}>Nur leere Tage</button>
      </div>
      {byDay.length === 0 ? (
        <p style={{ fontSize: 14, color: "var(--muted)" }}>Keine freien Highlights mehr für diese Tage. Sammle mehr unter „Highlights“ oder schalte „Nur leere Tage“ aus.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
          {byDay.map(({ d, rows }) => (
            <div key={d} style={{ padding: 12, borderRadius: 14, background: "var(--bg2)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 800, fontSize: 14 }}>{fmtDay(d)} {wx[d]?.isForecast && RAINY(wx[d].code) && <Umbrella size={14} color="#3E8FE0" />}</div>
              {rows.map((r) => (
                <div key={r.it.id} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, marginTop: 4 }}>
                  <span style={{ color: "var(--aqua)", fontWeight: 800, width: 44 }}>{r.time}</span>
                  <span style={{ flex: 1 }}>{r.it.data.name}</span>
                  {r.it.data.favorite && <Heart size={12} fill="var(--heart)" color="var(--heart)" />}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      <button disabled={!plan.length || busy} onClick={async () => { setBusy(true); await onApply(plan); onClose(); }} style={{ ...btnPrimary, width: "100%", opacity: plan.length && !busy ? 1 : 0.5 }}>
        {busy ? "Wird eingeplant…" : `${plan.length} Punkte übernehmen`}
      </button>
    </Sheet>
  );
}
