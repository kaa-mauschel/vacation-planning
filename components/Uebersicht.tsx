"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { upcomingBookings, dueDeadlines, infoTitle, type Info } from "./Reiseinfos";
import { useItems } from "@/lib/useItems";
import { STYLE, cardStyle } from "@/lib/style";
import { guessFlag, SECTIONS } from "@/lib/types";
import { MapPin, Sparkles, Home, Wallet, ChevronRight, Route as RouteIcon, StickyNote } from "lucide-react";
import { FONT_DISPLAY } from "@/lib/style";
import { useTripStops } from "@/lib/useTripStops";
import { todayISO } from "@/lib/dateUtils";
import HeuteCard from "./HeuteCard";
import WeatherWidget from "./WeatherWidget";
import Spot, { type SpotName } from "./Illustrations";

// Leaflet greift auf window/document zu und darf nicht auf dem Server gerendert werden.
const RealMap = dynamic(() => import("./RealMap"), {
  ssr: false,
  loading: () => <div style={{ height: 340, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted)", fontSize: 13 }}>Karte wird geladen…</div>,
});

function nights(von: string, bis: string): number | null {
  if (!von || !bis) return null;
  const a = new Date(von + "T00:00:00").getTime();
  const b = new Date(bis + "T00:00:00").getTime();
  const n = Math.round((b - a) / (1000 * 60 * 60 * 24));
  return n > 0 ? n : null;
}

function fmtDate(d: string) {
  if (!d) return "";
  return new Date(d + "T00:00:00").toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export default function Uebersicht({ projectId, startDate, endDate, setTab }: { projectId: string; startDate: string | null; endDate: string | null; setTab?: (tab: string) => void }) {
  const { items: notizItems, addItem: addNotiz, updateItem: updateNotiz } = useItems(projectId, SECTIONS.NOTIZ);
  const { items: packlisteItems } = useItems(projectId, SECTIONS.PACKLISTE);
  const { items: vorabItems } = useItems(projectId, SECTIONS.VORABREISE);
  const { items: kostenItems } = useItems(projectId, SECTIONS.KOSTEN);
  const { items: ideenA } = useItems(projectId, SECTIONS.AKTIVITAET);
  const { items: ideenM } = useItems(projectId, SECTIONS.MUSTDO);
  const { items: ideenU } = useItems(projectId, SECTIONS.UMGEBUNG);
  const { items: ideenE } = useItems(projectId, SECTIONS.ESSEN);
  const { items: infoItems } = useItems(projectId, "reiseinfo");
  // Favoriten (Herz) dieser Reise – sie bleiben hier in der Reise
  const favoriten = [
    ...ideenM.map((it) => ({ it, tab: "mustdo", spot: "mustdo" as SpotName })),
    ...ideenA.map((it) => ({ it, tab: "aktivitaeten", spot: "ideen" as SpotName })),
    ...ideenE.map((it) => ({ it, tab: "essen", spot: "essen" as SpotName })),
    ...ideenU.map((it) => ({ it, tab: "umgebung", spot: "umgebung" as SpotName })),
  ].filter(({ it }) => it.data.favorite);
  const { stops: geoStaysAll, stays, sortedRoute, loading: stopsLoading } = useTripStops(projectId);
  const geoStays = geoStaysAll.filter((s) => s.lat && s.lon);

  const notiz = notizItems[0];
  const [notizText, setNotizText] = useState("");

  useEffect(() => {
    setNotizText(notiz?.data?.text || "");
  }, [notiz?.data?.text]);

  const saveNotiz = () => {
    if (notiz) {
      if (notizText !== notiz.data.text) updateNotiz(notiz.id, { text: notizText });
    } else if (notizText.trim()) {
      addNotiz({ text: notizText });
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {(() => {
        const today = todayISO();
        const isOngoing = startDate && today >= startDate && (!endDate || today <= endDate);
        if (isOngoing) return <HeuteCard projectId={projectId} />;
        if (startDate && today < startDate) return (
          <ReadyCard
            startDate={startDate}
            packDone={packlisteItems.filter((it) => it.data.checked).length}
            packTotal={packlisteItems.length}
            todoDone={vorabItems.filter((it) => it.data.checked).length}
            todoTotal={vorabItems.length}
            nextTodo={vorabItems.find((it) => !it.data.checked && it.data.text && it.data.text !== "Erster Punkt…")?.data.text || ""}
            setTab={setTab}
          />
        );
        return null;
      })()}

      {/* Auf einen Blick: Reisetage, Stopps, Wetter */}
      {(() => {
        const tage = startDate && endDate ? Math.round((new Date(endDate + "T00:00:00").getTime() - new Date(startDate + "T00:00:00").getTime()) / 86400000) + 1 : null;
        const wx = geoStays.find((st) => st.arrival) || geoStays[0];
        return (
          <div style={{ ...cardStyle, padding: 14, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", textAlign: "center" }}>
            <div><div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 800 }}>{tage ?? "–"}</div><div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>Reisetage</div></div>
            <div style={{ borderLeft: "1px solid var(--line)", borderRight: "1px solid var(--line)" }}><div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 800 }}>{geoStaysAll.length || stays.length || "–"}</div><div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>Stopps</div></div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3 }}>
              {wx && (wx.arrival || startDate) ? <WeatherWidget lat={wx.lat} lon={wx.lon} startDate={(wx.arrival || startDate)!} endDate={wx.departure || undefined} /> : <span style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 800 }}>–</span>}
              <button onClick={() => setTab?.("wetter")} style={{ border: "none", background: "none", padding: 0, fontSize: 12, color: "var(--aqua)", fontWeight: 700 }}>Wetter</button>
            </div>
          </div>
        );
      })()}

      <NextBookingCard items={infoItems} onOpen={() => setTab?.("reiseinfos")} />

      <HubTiles
        setTab={setTab}
        routeCount={sortedRoute.length}
        stayCount={stays.length}
        stayNights={stays.reduce((sum, it) => sum + (nights(it.data.von, it.data.bis) || 0), 0)}
        kostenSumme={kostenItems.reduce((s, it) => s + (Number(it.data.betrag) || 0), 0)}
        ideenCount={ideenA.length + ideenM.length + ideenU.length + ideenE.length}
      />

      {favoriten.length > 0 && (
        <div style={{ ...cardStyle, padding: "16px 0 14px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px" }}>
            <SectionTitle spot="favorit" text="Eure Favoriten" />
            <button onClick={() => setTab?.(favoriten[0].tab)} style={{ border: "none", background: "none", color: "var(--aqua)", fontSize: 13.5, fontWeight: 700, whiteSpace: "nowrap" }}>Alle {favoriten.length} ›</button>
          </div>
          {/* kompakt: kleine Kacheln zum Wischen statt langer Liste */}
          <div className="hscroll" style={{ gap: 10, padding: "12px 16px 2px", scrollPaddingInline: 16 }}>
            {favoriten.slice(0, 10).map(({ it, tab, spot }) => (
              <button key={it.id} onClick={() => setTab?.(tab)} className="lift"
                style={{ width: 140, flexShrink: 0, padding: 12, borderRadius: 18, border: "1px solid var(--line)", background: "var(--card2)", textAlign: "left", color: "var(--ink)", display: "flex", flexDirection: "column", gap: 8 }}>
                <span style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <Spot name={spot} size={34} />
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="var(--heart)" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" /></svg>
                </span>
                <span style={{ fontWeight: 700, fontSize: 13.5, lineHeight: 1.25, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", minHeight: 34 }}>{it.data.name}</span>
              </button>
            ))}
            {favoriten.length > 10 && (
              <button onClick={() => setTab?.(favoriten[0].tab)} style={{ width: 100, flexShrink: 0, borderRadius: 18, border: "1.5px dashed var(--soft-b)", background: "transparent", color: "var(--aqua)", fontSize: 13.5, fontWeight: 800 }}>
                +{favoriten.length - 10} weitere
              </button>
            )}
          </div>
        </div>
      )}

      {geoStays.length >= 2 && (
        <div style={cardStyle}>
          <SectionTitle spot="karte" text="Eure Route auf der Karte" />
          <div style={{ marginTop: 10, borderRadius: 12, overflow: "hidden", background: STYLE.paperDim }}>
            <RealMap stops={geoStays} accentColor={STYLE.accent} />
          </div>
          <p style={{ fontSize: 12, color: "var(--muted)", margin: "8px 0 0" }}>
            Große Punkte = Unterkünfte (Aufenthaltsdauer), kleine Punkte = Zwischenstopps auf der Fahrt.
            Details zur Route findest du im Tab "Route".
          </p>
        </div>
      )}
      {geoStays.length < 2 && (stays.length > 0 || sortedRoute.length > 0) && (
        <div style={{ ...cardStyle, fontSize: 13, color: "var(--muted)" }}>
          Trage bei mindestens 2 Unterkünften oder Route-Etappen Koordinaten ein (Button "Koordinaten finden" bzw. "berechnen"), um hier eine Landkarte zu sehen.
        </div>
      )}
      {stays.length === 0 && sortedRoute.length === 0 && !stopsLoading && (
        <div style={{ ...cardStyle, fontSize: 13, color: "var(--muted)" }}>
          Noch keine Unterkünfte oder Route-Etappen eingetragen – dann erscheinen hier Karte und Aufenthaltsdauer.
        </div>
      )}

      {stays.length > 0 && (
        <div style={cardStyle}>
          <SectionTitle spot="unterkunft" text="Wo & wie lange" />
          <div style={{ display: "flex", flexDirection: "column", marginTop: 14 }}>
            {(() => {
              const longestId = stays.reduce<{ id: string; n: number } | null>((best, it) => {
                const n = nights(it.data.von, it.data.bis) || 0;
                return !best || n > best.n ? { id: it.id, n } : best;
              }, null)?.id;
              return stays.map((it, i) => {
                const n = nights(it.data.von, it.data.bis);
                const isLongest = stays.length > 1 && it.id === longestId && !!n;
                return (
                  <div key={it.id} style={{ display: "flex", alignItems: "stretch", gap: 12 }}>
                    <span style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 44, flexShrink: 0 }}>
                      <Spot name={symbolSpot(it.data.symbol)} size={44} />
                      {i < stays.length - 1 && <span style={{ flex: 1, width: 2, minHeight: 10, margin: "4px 0", background: "repeating-linear-gradient(180deg, var(--soft-b) 0 4px, transparent 4px 8px)" }} />}
                    </span>
                    <div style={{ flex: 1, minWidth: 0, padding: "4px 0 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 15.5, fontWeight: 800 }}>{it.data.country ? guessFlag(it.data.country) : ""} {it.data.station}</span>
                        {isLongest && <span style={{ fontSize: 11.5, fontWeight: 800, padding: "3px 8px", borderRadius: 99, background: "var(--accent-soft)", color: "var(--accent)" }}>✨ längster Stopp</span>}
                      </div>
                      {(it.data.von || it.data.bis) && (
                        <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>
                          {fmtDate(it.data.von)}{it.data.von && it.data.bis ? " – " : ""}{fmtDate(it.data.bis)}
                          {n ? ` · ${n} ${n === 1 ? "Nacht" : "Nächte"}` : ""}
                        </div>
                      )}
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      )}

      <div style={cardStyle}>
        <SectionTitle spot="tipps" text="Gut zu wissen" />
        <p style={{ fontSize: 13.5, color: "var(--muted)", margin: "6px 0 12px" }}>
          Notizen für alle Mitreisenden – wird automatisch gespeichert.
        </p>
        <textarea
          value={notizText}
          onChange={(e) => setNotizText(e.target.value)}
          onBlur={saveNotiz}
          placeholder="z. B. Wir sind mit den Müllers unterwegs (Kinder 4 & 7 Jahre), ab dem 10.8. nur noch zu dritt…"
          rows={5}
          style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: "1px solid var(--noteline)", background: "var(--notebg)", fontSize: 15, lineHeight: 1.5, resize: "vertical", fontFamily: "inherit" }}
        />
      </div>
    </div>
  );
}

function HubTiles({
  setTab, routeCount, stayCount, stayNights, kostenSumme, ideenCount,
}: {
  setTab?: (tab: string) => void;
  routeCount: number; stayCount: number; stayNights: number; kostenSumme: number; ideenCount: number;
}) {
  const tiles = [
    { tab: "route", spot: "route" as SpotName, title: "Route", value: routeCount > 0 ? String(routeCount) : "–", sub: routeCount === 1 ? "Etappe" : "Etappen" },
    { tab: "unterkuenfte", spot: "unterkunft" as SpotName, title: "Unterkünfte", value: stayCount > 0 ? String(stayCount) : "–", sub: stayNights > 0 ? `${stayNights} Nächte gebucht` : "noch keine" },
    { tab: "kosten", spot: "kosten" as SpotName, title: "Kosten", value: kostenSumme > 0 ? `${Math.round(kostenSumme).toLocaleString("de-DE")} €` : "–", sub: "bisher" },
    { tab: "aktivitaeten", spot: "ideen" as SpotName, title: "Ideen", value: ideenCount > 0 ? String(ideenCount) : "–", sub: "gesammelt" },
  ];

  return (
    <div className="stagger" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
      {tiles.map((t) => {
        return (
          <button
            key={t.tab}
            onClick={() => setTab?.(t.tab)}
            className="lift"
            style={{ ...cardStyle, padding: 16, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10, textAlign: "left", minWidth: 0, width: "100%" }}
          >
            <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
              <Spot name={t.spot} size={44} />
              <ChevronRight size={16} color="var(--faint)" />
            </span>
            <span style={{ minWidth: 0, width: "100%" }}>
              <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--muted)" }}>{t.title}</span>
              <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 800, lineHeight: 1.15, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.value}</span>
              <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.sub}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Kategorie-Illustration passend zum gewählten Orts-Symbol
function symbolSpot(symbol?: string): SpotName {
  const m: Record<string, SpotName> = { "🏔️": "natur", "🌊": "strand", "🏙️": "stadt", "🍷": "essen", "🌲": "umgebung", "🏛️": "kultur", "⛷️": "ski", "🏰": "kultur", "🛑": "route", "🧑‍🤝‍🧑": "wellness", "🛏️": "unterkunft", "🏃": "mustdo" };
  return (symbol && m[symbol]) || "unterkunft";
}

function SectionTitle({ spot, text }: { spot: SpotName; text: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <Spot name={spot} size={34} />
      <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18 }}>{text}</span>
    </div>
  );
}

function ReadyCard({
  startDate, packDone, packTotal, todoDone, todoTotal, nextTodo, setTab,
}: {
  startDate: string; packDone: number; packTotal: number; todoDone: number; todoTotal: number; nextTodo: string; setTab?: (t: string) => void;
}) {
  const days = Math.round((new Date(startDate + "T00:00:00").getTime() - new Date(todayISO() + "T00:00:00").getTime()) / 86400000);
  const total = packTotal + todoTotal;
  const done = packDone + todoDone;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const r = 27, c = 2 * Math.PI * r;

  return (
    <div className="fade-up" style={{ borderRadius: "var(--r-lg)", padding: 18, color: "#FFFFFF", background: "linear-gradient(135deg, #0F5E66 0%, #134B5F 55%, #1B3550 100%)", boxShadow: "var(--shadow-lg)", position: "relative", overflow: "hidden" }}>
      <svg aria-hidden width="180" height="120" viewBox="0 0 180 120" style={{ position: "absolute", right: -20, top: -10, opacity: 0.18 }}>
        <path d="M10 100C40 60 70 90 100 50S160 20 175 10" stroke="#FFFFFF" strokeWidth="2.5" strokeDasharray="6 7" fill="none" className="route-dash" />
        <circle cx="175" cy="10" r="6" fill="#FFFFFF" />
      </svg>
      <div style={{ display: "flex", alignItems: "center", gap: 16, position: "relative" }}>
        <div style={{ textAlign: "center", flexShrink: 0, minWidth: 64 }}>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 40, fontWeight: 800, lineHeight: 1, color: "#FFC98F" }}>{days}</div>
          <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.85, marginTop: 3 }}>{days === 1 ? "Tag noch" : "Tage noch"}</div>
        </div>
        <div style={{ width: 1, alignSelf: "stretch", background: "rgba(255,255,255,0.2)" }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", opacity: 0.75 }}>
            {total === 0 ? "Bereit machen" : pct === 100 ? "Alles startklar" : "Nächster Schritt"}
          </div>
          <div style={{ fontSize: 16, fontWeight: 800, marginTop: 3, lineHeight: 1.3 }}>
            {total === 0 ? "Packliste anlegen" : pct === 100 ? "Ihr könnt los! 🎉" : nextTodo || "Weiter packen"}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
            <button onClick={() => setTab?.("packliste")} style={{ fontSize: 12.5, fontWeight: 700, padding: "5px 10px", borderRadius: 99, border: "none", background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>🎒 {packDone}/{packTotal}</button>
            <button onClick={() => setTab?.("vorabreise")} style={{ fontSize: 12.5, fontWeight: 700, padding: "5px 10px", borderRadius: 99, border: "none", background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>✅ {todoDone}/{todoTotal}</button>
          </div>
        </div>
        <svg width="66" height="66" viewBox="0 0 66 66" role="img" aria-label={`${pct} Prozent vorbereitet`} style={{ flexShrink: 0 }}>
          <circle cx="33" cy="33" r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="7" />
          <circle cx="33" cy="33" r={r} fill="none" stroke="#5FD6CB" strokeWidth="7" strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 33 33)" style={{ transition: "stroke-dashoffset 0.8s ease" }} />
          <text x="33" y="38" textAnchor="middle" fontSize="14" fontWeight="800" fill="#FFFFFF">{total ? `${pct}%` : "–"}</text>
        </svg>
      </div>
    </div>
  );
}

function LinkBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ background: "none", border: "none", padding: 0, color: "var(--aqua)", fontWeight: 700, fontSize: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>
      {children}
    </button>
  );
}

// Nächste Buchung + fällige Fristen (Storno, Check-in) als kompakte Karte
function NextBookingCard({ items, onOpen }: { items: any[]; onOpen: () => void }) {
  const next = upcomingBookings(items)[0];
  const fristen = dueDeadlines(items);
  if (!next && fristen.length === 0) return null;
  const d = next?.data as Info | undefined;
  const days = d?.datum ? Math.round((new Date(d.datum + "T00:00:00").getTime() - new Date(todayISO() + "T00:00:00").getTime()) / 86400000) : null;
  return (
    <button onClick={onOpen} className="lift" style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: 8, textAlign: "left", color: "var(--ink)", width: "100%" }}>
      {d && (
        <span style={{ display: "flex", alignItems: "center", gap: 12, width: "100%" }}>
          <Spot name="reiseinfo" size={40} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--muted)" }}>Nächste Buchung</span>
            <span style={{ display: "block", fontWeight: 800, fontSize: 15.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{infoTitle(d)}</span>
            <span style={{ display: "block", fontSize: 13, color: "var(--sub)" }}>
              {new Date(d.datum + "T00:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" })}{d.zeit ? ` · ${d.zeit}` : ""}{d.nummer ? ` · ${d.nummer}` : ""}
            </span>
          </span>
          <span style={{ fontSize: 13, fontWeight: 800, color: days !== null && days <= 1 ? "var(--accent)" : "var(--aqua)", flexShrink: 0 }}>{days === 0 ? "heute" : days === 1 ? "morgen" : `in ${days} T.`}</span>
        </span>
      )}
      {fristen.slice(0, 2).map((f) => (
        <span key={f.it.id + f.label} style={{ fontSize: 13, color: "var(--accent)", fontWeight: 700 }}>⏰ {infoTitle(f.it.data as Info)}: {f.label}</span>
      ))}
    </button>
  );
}
