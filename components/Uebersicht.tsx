"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { useItems } from "@/lib/useItems";
import { STYLE, cardStyle } from "@/lib/style";
import { guessFlag, SECTIONS } from "@/lib/types";
import { MapPin, Sparkles, Home, Wallet, ChevronRight, Route as RouteIcon, StickyNote } from "lucide-react";
import { FONT_DISPLAY } from "@/lib/style";
import { useTripStops } from "@/lib/useTripStops";
import { todayISO } from "@/lib/dateUtils";
import HeuteCard from "./HeuteCard";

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
            setTab={setTab}
          />
        );
        return null;
      })()}

      <HubTiles
        setTab={setTab}
        routeCount={sortedRoute.length}
        stayCount={stays.length}
        stayNights={stays.reduce((sum, it) => sum + (nights(it.data.von, it.data.bis) || 0), 0)}
        kostenSumme={kostenItems.reduce((s, it) => s + (Number(it.data.betrag) || 0), 0)}
        ideenCount={ideenA.length + ideenM.length + ideenU.length}
      />

      {geoStays.length >= 2 && (
        <div style={cardStyle}>
          <SectionTitle icon={MapPin} text="Landkarte mit euren Stationen" />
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
          <SectionTitle icon={Home} text="Wo & wie lange" />
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
            {stays.map((it, i) => {
              const n = nights(it.data.von, it.data.bis);
              return (
                <div key={it.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 11px", background: STYLE.paperDim, borderRadius: 10 }}>
                  <span style={{
                    width: 20, height: 20, borderRadius: "50%", background: it.data.lat && it.data.lon ? STYLE.accent : "var(--faint)",
                    color: "#fff", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                    fontFamily: "inherit",
                  }}>
                    {i + 1}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                      {it.data.country ? guessFlag(it.data.country) : ""} {it.data.symbol || ""} {it.data.station}
                    </div>
                    {(it.data.von || it.data.bis) && (
                      <div style={{ fontFamily: "inherit", fontSize: 11.5, color: "var(--sub)", marginTop: 1 }}>
                        {fmtDate(it.data.von)}{it.data.von && it.data.bis ? " – " : ""}{fmtDate(it.data.bis)}
                        {n ? ` · ${n} ${n === 1 ? "Nacht" : "Nächte"}` : ""}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div style={cardStyle}>
        <SectionTitle icon={StickyNote} text="Gut zu wissen" />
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
    { tab: "route", icon: RouteIcon, color: "var(--c1)", title: "Route", value: routeCount > 0 ? String(routeCount) : "–", sub: routeCount === 1 ? "Etappe" : "Etappen" },
    { tab: "unterkuenfte", icon: Home, color: "var(--c3)", title: "Unterkünfte", value: stayCount > 0 ? String(stayCount) : "–", sub: stayNights > 0 ? `${stayNights} Nächte gebucht` : "noch keine" },
    { tab: "kosten", icon: Wallet, color: "var(--c2)", title: "Kosten", value: kostenSumme > 0 ? `${Math.round(kostenSumme).toLocaleString("de-DE")} €` : "–", sub: "bisher" },
    { tab: "aktivitaeten", icon: Sparkles, color: "var(--c4)", title: "Ideen", value: ideenCount > 0 ? String(ideenCount) : "–", sub: "gesammelt" },
  ];

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
      {tiles.map((t) => {
        const Icon = t.icon;
        return (
          <button
            key={t.tab}
            onClick={() => setTab?.(t.tab)}
            style={{ ...cardStyle, padding: 16, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10, textAlign: "left", minWidth: 0, width: "100%" }}
          >
            <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
              <span style={{ width: 34, height: 34, borderRadius: 10, background: `color-mix(in srgb, ${t.color} 16%, transparent)`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon size={18} color={t.color} />
              </span>
              <ChevronRight size={16} color="var(--faint)" />
            </span>
            <span style={{ minWidth: 0, width: "100%" }}>
              <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--muted)" }}>{t.title}</span>
              <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 600, lineHeight: 1.15, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.value}</span>
              <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.sub}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SectionTitle({ icon: Icon, text }: { icon: any; text: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <Icon size={18} color="var(--sub)" />
      <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 19 }}>{text}</span>
    </div>
  );
}

function ReadyCard({
  startDate, packDone, packTotal, todoDone, todoTotal, setTab,
}: {
  startDate: string; packDone: number; packTotal: number; todoDone: number; todoTotal: number; setTab?: (t: string) => void;
}) {
  const days = Math.round((new Date(startDate + "T00:00:00").getTime() - new Date(todayISO() + "T00:00:00").getTime()) / 86400000);
  const total = packTotal + todoTotal;
  const done = packDone + todoDone;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const r = 30, c = 2 * Math.PI * r;

  return (
    <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 18 }}>
      <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden style={{ flexShrink: 0 }}>
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--track)" strokeWidth="8" />
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--good)" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 38 38)" style={{ transition: "stroke-dashoffset 0.6s ease" }} />
        <text x="38" y="43" textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--ink)">{total ? `${pct}%` : "–"}</text>
      </svg>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 19, fontWeight: 600 }}>
          {total === 0 ? "Bereit machen" : pct === 100 ? "Alles startklar!" : "Reisevorbereitung"}
        </div>
        <div style={{ fontSize: 14, color: "var(--sub)", marginTop: 3, lineHeight: 1.45 }}>
          {total === 0
            ? <>Noch {days} Tage. Leg eine <LinkBtn onClick={() => setTab?.("packliste")}>Packliste</LinkBtn> an.</>
            : <>{packTotal > 0 && <LinkBtn onClick={() => setTab?.("packliste")}>{packDone}/{packTotal} gepackt</LinkBtn>}{packTotal > 0 && todoTotal > 0 && " · "}{todoTotal > 0 && <LinkBtn onClick={() => setTab?.("vorabreise")}>{todoDone}/{todoTotal} erledigt</LinkBtn>}</>}
        </div>
      </div>
    </div>
  );
}

function LinkBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ background: "none", border: "none", padding: 0, color: "var(--good)", fontWeight: 600, fontSize: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>
      {children}
    </button>
  );
}
