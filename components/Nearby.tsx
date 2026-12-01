"use client";

import { useEffect, useMemo, useState } from "react";
import { useItems } from "@/lib/useItems";
import { SECTIONS } from "@/lib/types";
import { loadNearby, isOpenNow, NEAR_CATS, cuisineLabel, type NearCat, type NearPlace } from "@/lib/nearby";
import { useAppPrefs } from "@/lib/prefs";
import { distanceKm } from "@/lib/geo";
import { todayISO } from "@/lib/dateUtils";
import { cardStyle, btnPrimary, FONT_DISPLAY } from "@/lib/style";
import Spot from "./Illustrations";
import { MapPin, Navigation, Plus, Check, Shuffle, Loader2, Umbrella } from "lucide-react";

// „In der Nähe“: Orte rund um den aktuellen Standort oder eine Unterkunft –
// eure eigenen Highlights zuerst, dann Entdeckungen aus OpenStreetMap.
// Filter: Entfernung, Kategorie, kostenlos, familienfreundlich, jetzt geöffnet, bei Regen.

const SECTION_FOR: Record<NearCat, string> = { essen: SECTIONS.ESSEN, sehenswert: SECTIONS.MUSTDO, aussicht: SECTIONS.AKTIVITAET, strand: SECTIONS.AKTIVITAET, baden: SECTIONS.AKTIVITAET, familie: SECTIONS.AKTIVITAET };

export default function Nearby({ projectId, startDate, endDate }: { projectId: string; startDate: string | null; endDate: string | null }) {
  const { items: stays } = useItems(projectId, SECTIONS.UNTERKUNFT);
  const mustdo = useItems(projectId, SECTIONS.MUSTDO);
  const akt = useItems(projectId, SECTIONS.AKTIVITAET);
  const essen = useItems(projectId, SECTIONS.ESSEN);
  const plan = useItems(projectId, SECTIONS.TAGESPLAN);
  const lists: Record<string, ReturnType<typeof useItems>> = { [SECTIONS.MUSTDO]: mustdo, [SECTIONS.AKTIVITAET]: akt, [SECTIONS.ESSEN]: essen };
  const today = todayISO();
  const geoStays = stays.filter((s) => s.data.lat && s.data.lon);
  const currentStay = geoStays.find((s) => s.data.von <= today && today < s.data.bis) || geoStays[0];

  const [center, setCenter] = useState<{ lat: number; lon: number; label: string } | null>(null);
  const [radius, setRadius] = useState(5);
  const [cats, setCats] = useState<NearCat[]>([]);
  const [flags, setFlags] = useState({ free: false, family: false, open: false, rain: false });
  const [food, setFood] = useState({ veg: false, vegan: false, breakfast: false, cuisine: "" });
  const { prefs } = useAppPrefs();
  useEffect(() => {
    if (prefs.ernaehrung?.includes("vegan")) setFood((x) => ({ ...x, vegan: true }));
    else if (prefs.ernaehrung?.includes("vegetarisch")) setFood((x) => ({ ...x, veg: true }));
  }, [prefs.ernaehrung]);
  const [places, setPlaces] = useState<NearPlace[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [locErr, setLocErr] = useState("");
  const [added, setAdded] = useState<string[]>([]);
  const [surprise, setSurprise] = useState<NearPlace | null>(null);

  useEffect(() => {
    if (!center && currentStay) setCenter({ lat: parseFloat(currentStay.data.lat), lon: parseFloat(currentStay.data.lon), label: currentStay.data.station });
  }, [center, currentStay]);

  useEffect(() => {
    if (!center) return;
    let alive = true;
    setLoading(true); setPlaces(null); setSurprise(null);
    loadNearby(center.lat, center.lon, radius).then((p) => { if (alive) { setPlaces(p); setLoading(false); } });
    return () => { alive = false; };
  }, [center, radius]);

  const useMyLocation = () => {
    setLocErr("");
    navigator.geolocation?.getCurrentPosition(
      (p) => setCenter({ lat: p.coords.latitude, lon: p.coords.longitude, label: "Mein Standort" }),
      () => setLocErr("Standort nicht verfügbar – bitte erlauben oder eine Unterkunft wählen."),
      { timeout: 10000, maximumAge: 120000 }
    );
  };

  const foodActive = cats.length === 0 || cats.includes("essen");
  const filtered = useMemo(() => (places || []).filter((p) =>
    (!cats.length || cats.includes(p.cat)) && (!flags.free || p.free) && (!flags.family || p.family) && (!flags.rain || p.indoor) && (!flags.open || isOpenNow(p.hours) === true) &&
    (p.cat !== "essen" || ((!food.veg || p.veg) && (!food.vegan || p.vegan) && (!food.breakfast || p.breakfast) && (!food.cuisine || p.cuisine?.includes(food.cuisine))))
  ), [places, cats, flags, food]);
  const topCuisines = useMemo(() => {
    const c: Record<string, number> = {};
    (places || []).forEach((p) => p.cuisine?.forEach((x) => { if (!["vegetarian", "vegan", "breakfast"].includes(x)) c[x] = (c[x] || 0) + 1; }));
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k);
  }, [places]);

  const mine = center ? [...mustdo.items, ...akt.items, ...essen.items]
    .filter((it) => it.data.lat && it.data.lon && !it.data.done)
    .map((it) => ({ it, km: distanceKm([center.lat, center.lon], [parseFloat(it.data.lat), parseFloat(it.data.lon)]) }))
    .filter((x) => x.km <= radius).sort((a, b) => a.km - b.km) : [];

  const knownNames = new Set([...mustdo.items, ...akt.items, ...essen.items].map((it) => String(it.data.name).toLowerCase()));
  const inTrip = startDate && endDate && today >= startDate && today <= endDate;

  const save = async (p: NearPlace, planToday: boolean) => {
    const section = SECTION_FOR[p.cat];
    const list = lists[section];
    const existing = list.items.find((x) => String(x.data.name).toLowerCase() === p.name.toLowerCase());
    let id = existing?.id;
    if (!existing) {
      await list.addItem({ name: p.name, type: p.sub, group: center?.label || "", context: "", note: p.hours ? `Öffnungszeiten: ${p.hours}` : "", rating: "", lat: String(p.lat), lon: String(p.lon), ...(p.website ? { link: p.website } : {}) });
      id = undefined;
    }
    if (planToday) {
      // frisch angelegten Eintrag über den Namen finden (die Liste lädt nach dem Speichern neu)
      const ref = id || list.items.find((x) => String(x.data.name).toLowerCase() === p.name.toLowerCase())?.id;
      await plan.addItem({ date: today, title: p.name, ort: center?.label || "", ...(ref ? { ref: { section, id: ref } } : {}), order: plan.items.filter((x) => x.data.date === today).length });
    }
    setAdded((a) => [...a, p.id + (planToday ? ":plan" : "")]);
  };

  const fmtKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0).replace(".", ",")} km`);
  const chip = (on: boolean) => ({ flexShrink: 0, height: 34, padding: "0 12px", borderRadius: 99, border: on ? "1px solid transparent" : "1px solid var(--line)", background: on ? "var(--primary)" : "var(--card)", color: on ? "var(--primary-t)" : "var(--ink)", fontSize: 13, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 5 }) as const;

  const PlaceCard = ({ p, highlight }: { p: NearPlace; highlight?: boolean }) => {
    const open = isOpenNow(p.hours);
    const known = knownNames.has(p.name.toLowerCase()) || added.includes(p.id);
    return (
      <div style={{ ...cardStyle, padding: 12, display: "flex", gap: 12, alignItems: "flex-start", border: highlight ? "2px solid var(--aqua)" : cardStyle.border }}>
        <span style={{ fontSize: 24, lineHeight: 1 }}>{NEAR_CATS.find((c) => c.id === p.cat)?.emoji}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontWeight: 800, fontSize: 15 }}>{p.name}</span>
          <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>
            {p.sub} · {fmtKm(p.km)}{p.vegan ? " · 🥗 vegan" : p.veg ? " · 🌱 vegetarisch" : ""}{p.free ? " · kostenlos" : ""}{open === true ? " · " : ""}{open === true && <b style={{ color: "var(--aqua)" }}>geöffnet</b>}{open === false && <> · <span style={{ color: "var(--danger)" }}>geschlossen</span></>}
          </span>
          <span style={{ display: "flex", gap: 12, marginTop: 8, flexWrap: "wrap" }}>
            <button onClick={() => save(p, false)} disabled={known} style={{ border: "none", background: "none", padding: 0, color: known ? "var(--muted)" : "var(--aqua)", fontSize: 13, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 4 }}>{known ? <><Check size={14} /> in der Reise</> : <><Plus size={14} /> Merken</>}</button>
            {inTrip && <button onClick={() => save(p, true)} disabled={added.includes(p.id + ":plan")} style={{ border: "none", background: "none", padding: 0, color: "var(--aqua)", fontSize: 13, fontWeight: 800 }}>{added.includes(p.id + ":plan") ? "✓ heute geplant" : "Heute einplanen"}</button>}
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`} target="_blank" rel="noopener noreferrer" style={{ color: "var(--aqua)", fontSize: 13, fontWeight: 800, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}><Navigation size={13} /> Hin</a>
          </span>
        </span>
      </div>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 12 }}>
        <Spot name="karte" size={44} />
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18 }}>In der Nähe</span>
          <span style={{ display: "block", fontSize: 13.5, color: "var(--muted)", marginTop: 2 }}>{center ? `Rund um ${center.label}` : "Wähle deinen Standort oder eine Unterkunft"}</span>
        </span>
      </div>

      <div className="hscroll" style={{ gap: 8, margin: "0 -16px", padding: "0 16px" }}>
        <button onClick={useMyLocation} style={chip(center?.label === "Mein Standort")}><MapPin size={14} /> Mein Standort</button>
        {geoStays.map((s) => <button key={s.id} onClick={() => setCenter({ lat: parseFloat(s.data.lat), lon: parseFloat(s.data.lon), label: s.data.station })} style={chip(center?.label === s.data.station)}>{s.data.station}</button>)}
      </div>
      {locErr && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, margin: 0 }}>{locErr}</p>}

      <div className="hscroll" style={{ gap: 8, margin: "0 -16px", padding: "0 16px" }}>
        {[1, 3, 5, 10, 25].map((r) => <button key={r} onClick={() => setRadius(r)} style={chip(radius === r)}>{r} km</button>)}
      </div>
      <div className="hscroll" style={{ gap: 8, margin: "0 -16px", padding: "0 16px" }}>
        {NEAR_CATS.map((c) => <button key={c.id} onClick={() => setCats(cats.includes(c.id) ? cats.filter((x) => x !== c.id) : [...cats, c.id])} style={chip(cats.includes(c.id))}>{c.emoji} {c.label}</button>)}
      </div>
      <div className="hscroll" style={{ gap: 8, margin: "0 -16px", padding: "0 16px" }}>
        <button onClick={() => setFlags({ ...flags, open: !flags.open })} style={chip(flags.open)}>Jetzt geöffnet</button>
        <button onClick={() => setFlags({ ...flags, free: !flags.free })} style={chip(flags.free)}>Kostenlos</button>
        <button onClick={() => setFlags({ ...flags, family: !flags.family })} style={chip(flags.family)}>Familienfreundlich</button>
        <button onClick={() => setFlags({ ...flags, rain: !flags.rain })} style={chip(flags.rain)}><Umbrella size={13} /> Bei Regen</button>
      </div>

      {foodActive && places && places.some((p) => p.cat === "essen") && (
        <div className="hscroll" style={{ gap: 8, margin: "0 -16px", padding: "0 16px" }}>
          <button onClick={() => setFood({ ...food, veg: !food.veg })} style={chip(food.veg)}>🌱 Vegetarisch</button>
          <button onClick={() => setFood({ ...food, vegan: !food.vegan })} style={chip(food.vegan)}>🥗 Vegan</button>
          <button onClick={() => setFood({ ...food, breakfast: !food.breakfast })} style={chip(food.breakfast)}>☕ Frühstück</button>
          {topCuisines.map((c) => <button key={c} onClick={() => setFood({ ...food, cuisine: food.cuisine === c ? "" : c })} style={chip(food.cuisine === c)}>{cuisineLabel(c)}</button>)}
        </div>
      )}
      {(food.veg || food.vegan) && foodActive && <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>Hinweis: gezeigt werden nur Lokale, bei denen vegetarisch/vegan in OpenStreetMap eingetragen ist.</p>}

      {center && (filtered.length > 0 || mine.length > 0) && (
        <button onClick={() => { const pool = filtered.slice(0, 20); setSurprise(pool[Math.floor(Math.random() * pool.length)] || null); }} style={{ ...btnPrimary, width: "100%", background: "linear-gradient(135deg, #5FD6CB, #7C5CFA)", color: "#fff" }}>
          <Shuffle size={17} /> Überrasch uns – spontane Idee
        </button>
      )}
      {surprise && <PlaceCard p={surprise} highlight />}

      {mine.length > 0 && (
        <>
          <div style={{ fontSize: 12.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--muted)", marginTop: 4 }}>Eure Highlights in der Nähe</div>
          {mine.map(({ it, km }) => (
            <div key={it.id} style={{ ...cardStyle, padding: 12, display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 800, fontSize: 15 }}>{it.data.favorite ? "♥ " : ""}{it.data.name}</span>
                <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>{it.data.type || it.data.group} · {fmtKm(km)}</span>
              </span>
              <a href={`https://www.google.com/maps/dir/?api=1&destination=${it.data.lat},${it.data.lon}`} target="_blank" rel="noopener noreferrer" aria-label="Route" style={{ width: 38, height: 38, borderRadius: "50%", background: "var(--bg2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--aqua)" }}><Navigation size={16} /></a>
            </div>
          ))}
        </>
      )}

      {loading && <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--muted)", fontSize: 14 }}><Loader2 size={16} className="animate-spin" /> Suche Orte in der Umgebung …</div>}
      {places && (
        <>
          <div style={{ fontSize: 12.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--muted)", marginTop: 4 }}>Entdeckungen ({filtered.length})</div>
          {filtered.length === 0 && <p style={{ fontSize: 14, color: "var(--muted)", margin: 0 }}>Nichts gefunden – vergrößere den Umkreis oder entferne Filter.</p>}
          {filtered.slice(0, 60).map((p) => <PlaceCard key={p.id} p={p} />)}
          <p style={{ fontSize: 11.5, color: "var(--muted)", margin: 0 }}>Daten: © OpenStreetMap-Mitwirkende. Öffnungszeiten ohne Gewähr.</p>
        </>
      )}
      {!center && !geoStays.length && <p style={{ fontSize: 14, color: "var(--muted)" }}>Tipp: Mit „Mein Standort“ geht’s sofort los – oder trag Unterkünfte ein.</p>}
    </div>
  );
}
