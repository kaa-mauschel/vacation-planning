"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/useUser";
import { STYLE, cardStyle } from "@/lib/style";
import { hasCentralKey } from "@/lib/aiSuggestions";
import { PASTEL_COLORS, getStoredHeaderColor, setStoredHeaderColor, getStoredApiKey, setStoredApiKey, useHeaderColor, getStoredTabOrder, setStoredTabOrder, DEFAULT_TAB_ORDER } from "@/lib/theme";
import { getCachedName, getCachedAvatar, saveMyName, uploadAvatar, loadMyProfile } from "@/lib/profiles";
import { useAppTheme, APP_THEMES } from "@/lib/appTheme";
import AppNav from "@/components/AppNav";
import { PageHero, pageBottom } from "@/components/ui";
import { TravelPrefs, AccountSection } from "@/components/ProfileExtras";
import { ArrowLeft, LogOut, Check, Key, ExternalLink, GripVertical, ListOrdered, User, Palette } from "lucide-react";

const TAB_LABELS: Record<string, string> = {
  uebersicht: "Übersicht",
  packliste: "Packliste",
  vorabreise: "Vor der Abreise",
  route: "Route",
  wetter: "Wetter",
  unterkuenfte: "Unterkünfte",
  kosten: "Kosten",
  essen: "Essen & Trinken",
  aktivitaeten: "Aktivitäten",
  umgebung: "Umgebung",
  mustdo: "Must-Dos",
  tipps: "Tipps",
  tagesplan: "Tagesplanung",
  reiseinfos: "Reiseinfos",
};

export default function SettingsPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const headerColor = useHeaderColor();
  const [appTheme, setAppTheme] = useAppTheme();
  const [selected, setSelected] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [centralKey, setCentralKey] = useState(false);
  const [savedHint, setSavedHint] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [nameSavedHint, setNameSavedHint] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [tabOrder, setTabOrder] = useState<string[]>(DEFAULT_TAB_ORDER);
  const dragIndexRef = useRef<number | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);

  useEffect(() => {
    setSelected(getStoredHeaderColor());
    setApiKey(getStoredApiKey());
    hasCentralKey().then(setCentralKey);
    setTabOrder(getStoredTabOrder());
    setDisplayName(getCachedName());
    setAvatarUrl(getCachedAvatar());
  }, []);

  useEffect(() => {
    if (!user) return;
    loadMyProfile(user.id).then((profile) => {
      if (profile?.display_name) setDisplayName(profile.display_name);
      if (profile?.avatar_url) setAvatarUrl(profile.avatar_url);
    });
  }, [user]);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const pickColor = (value: string) => {
    setSelected(value);
    setStoredHeaderColor(value);
  };

  const saveApiKey = () => {
    setStoredApiKey(apiKey.trim());
    setSavedHint(true);
    setTimeout(() => setSavedHint(false), 1800);
  };

  const handlePointerDown = (e: React.PointerEvent, index: number) => {
    e.preventDefault();
    dragIndexRef.current = index;
    setDraggingId(tabOrder[index]);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragIndexRef.current === null) return;
    const currentIndex = dragIndexRef.current;
    const pointerY = e.clientY;
    let targetIndex = currentIndex;
    for (let i = 0; i < tabOrder.length; i++) {
      const el = rowRefs.current[tabOrder[i]];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      if (pointerY < mid) { targetIndex = i; break; }
      targetIndex = i + 1;
    }
    targetIndex = Math.max(0, Math.min(tabOrder.length - 1, targetIndex));
    if (targetIndex !== currentIndex) {
      const next = [...tabOrder];
      const [moved] = next.splice(currentIndex, 1);
      next.splice(targetIndex, 0, moved);
      setTabOrder(next);
      dragIndexRef.current = targetIndex;
    }
  };

  const handlePointerUp = () => {
    if (dragIndexRef.current === null) return;
    dragIndexRef.current = null;
    setDraggingId(null);
    setStoredTabOrder(tabOrder);
  };

  if (loading || !user) return <div style={{ minHeight: "100vh", background: STYLE.paperDim }}><AppNav /></div>;

  return (
    <div style={{ minHeight: "100vh", background: STYLE.paperDim, paddingBottom: pageBottom }}>

      <PageHero image="/covers/bergtal.jpg" eyebrow="Dein Reiseprofil" title={displayName ? `Hallo ${displayName}` : "Profil"} sub={user.email || ""} height={240}
        action={
          <span style={{ width: 72, height: 72, borderRadius: "50%", border: "3px solid rgba(255,255,255,0.9)", overflow: "hidden", background: "#F2C9A8", display: "flex", alignItems: "center", justifyContent: "center", color: "#13212F", fontSize: 26, fontWeight: 800, flexShrink: 0, boxShadow: "0 6px 18px rgba(0,0,0,0.35)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {avatarUrl ? <img src={avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (displayName || "?").charAt(0).toUpperCase()}
          </span>
        } />

      <div style={{ padding: "20px 16px", maxWidth: 680, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={cardStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <User size={17} color={STYLE.ink} />
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 19 }}>Dein Profil</div>
          </div>
          <p style={{ fontSize: 13, color: "var(--sub)", margin: "6px 0 14px" }}>
            Damit dich die App persönlich begrüßen kann und deine Mitreisenden sehen, wer mitplant – inklusive Profilbild.
          </p>

          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
            <div style={{ position: "relative", flexShrink: 0 }}>
              {avatarUrl ? (
                <img src={avatarUrl} alt="Profilbild" style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover", border: "1px solid var(--line)" }} />
              ) : (
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: STYLE.paperDim, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <User size={26} color="var(--faint)" />
                </div>
              )}
              {avatarUploading && (
                <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "rgba(255,255,255,0.7)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 600 }}>
                  …
                </div>
              )}
            </div>
            <label style={{ padding: "9px 16px", borderRadius: 9, border: "1px solid var(--line)", fontSize: 13, fontWeight: 600, cursor: "pointer", color: STYLE.ink }}>
              Bild wählen
              <input
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file || !user) return;
                  setAvatarUploading(true);
                  setAvatarError("");
                  try {
                    const url = await uploadAvatar(user.id, file);
                    setAvatarUrl(url);
                  } catch (err: any) {
                    setAvatarError("Hochladen fehlgeschlagen: " + (err?.message || "unbekannter Fehler"));
                  }
                  setAvatarUploading(false);
                }}
              />
            </label>
          </div>
          {avatarError && <p style={{ fontSize: 12, color: STYLE.danger, marginBottom: 10 }}>{avatarError}</p>}

          <input
            type="text"
            placeholder="Dein Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--line)", fontSize: 14, marginBottom: 10 }}
          />
          <button
            onClick={async () => {
              if (!user) return;
              try { await saveMyName(user.id, displayName); } catch { window.alert("Name konnte nicht gespeichert werden. Bitte nochmal versuchen."); return; }
              setNameSavedHint(true);
              setTimeout(() => setNameSavedHint(false), 1800);
            }}
            style={{ padding: "10px 20px", borderRadius: 9, border: "none", background: "var(--primary)", color: "var(--primary-t)", fontSize: 13.5, fontWeight: 600 }}
          >
            {nameSavedHint ? "Gespeichert ✓" : "Speichern"}
          </button>
        </div>

        <TravelPrefs />

        <div style={cardStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <Palette size={17} color={STYLE.ink} />
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 19 }}>Darstellung</div>
          </div>
          <p style={{ fontSize: 13, color: "var(--sub)", margin: "6px 0 12px" }}>
            Deine Wahl wird gespeichert und gilt in der ganzen App.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {([
              { id: "dunkel", label: "Dunkel", bg: "#0A1520", card: "#12222F", ink: "#EEF4F6", accent: "#5FD6CB" },
              { id: "hell", label: "Hell", bg: "#F7F3EC", card: "#FFFDF9", ink: "#13212F", accent: "#0F5E66" },
            ] as const).map((t) => {
              const active = appTheme === t.id;
              return (
                <button key={t.id} onClick={() => setAppTheme(t.id)} aria-pressed={active} className="lift"
                  style={{ padding: 0, borderRadius: 18, overflow: "hidden", border: active ? "2px solid var(--aqua)" : "1px solid var(--line)", background: "var(--card)", textAlign: "left" }}>
                  <span aria-hidden style={{ display: "block", height: 96, background: t.bg, padding: 10, position: "relative" }}>
                    <span style={{ display: "block", height: 34, borderRadius: 10, background: "linear-gradient(135deg, #1B8C8C, #134B5F)" }} />
                    <span style={{ display: "flex", gap: 6, marginTop: 8 }}>
                      <span style={{ flex: 1, height: 28, borderRadius: 8, background: t.card }} />
                      <span style={{ flex: 1, height: 28, borderRadius: 8, background: t.card }} />
                    </span>
                    <span style={{ position: "absolute", right: 14, top: 18, width: 14, height: 14, borderRadius: "50%", background: t.accent }} />
                  </span>
                  <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", fontSize: 14.5, fontWeight: 800, color: "var(--ink)" }}>
                    {t.label}
                    <span style={{ width: 20, height: 20, borderRadius: "50%", border: active ? "6px solid var(--aqua)" : "2px solid var(--faint)", boxSizing: "border-box" }} />
                  </span>
                </button>
              );
            })}
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14, fontSize: 14, fontWeight: 600, color: "var(--sub)", cursor: "pointer" }}>
            <input type="checkbox" checked={appTheme === "auto"} onChange={(e) => setAppTheme(e.target.checked ? "auto" : "dunkel")} style={{ width: 20, height: 20, accentColor: "var(--aqua)" }} />
            Automatisch wie das Gerät (abends dunkel)
          </label>
        </div>

        <div style={cardStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <ListOrdered size={17} color={STYLE.ink} />
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 19 }}>Reihenfolge der Reiter</div>
          </div>
          <p style={{ fontSize: 13, color: "var(--sub)", margin: "6px 0 12px" }}>
            Am Griff-Symbol ziehen, um die Reihenfolge der Unterseiten innerhalb eines Bereichs (z. B. „Entdecken“) zu ändern – gilt auf diesem Gerät.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {tabOrder.map((id, index) => (
              <div
                key={id}
                ref={(el) => { rowRefs.current[id] = el; }}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{
                  display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 10,
                  background: draggingId === id ? "var(--bg2)" : STYLE.paperDim,
                  boxShadow: draggingId === id ? "0 4px 14px rgba(58,53,48,0.18)" : "none",
                  touchAction: "none",
                }}
              >
                <div onPointerDown={(e) => handlePointerDown(e, index)} style={{ cursor: "grab", color: "var(--faint)", touchAction: "none" }}>
                  <GripVertical size={16} />
                </div>
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>{index + 1}. {TAB_LABELS[id] || id}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 19, marginBottom: 4 }}>Farbe der Heute-Karte</div>
          <p style={{ fontSize: 13, color: "var(--sub)", marginBottom: 14 }}>
            Die Karte, die dich während der Reise jeden Morgen begrüßt. Gilt nur auf diesem Gerät.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
            {PASTEL_COLORS.map((c) => (
              <button
                key={c.id}
                onClick={() => pickColor(c.value)}
                style={{
                  aspectRatio: "1", borderRadius: 14, background: c.value, border: selected === c.value ? `3px solid ${STYLE.ink}` : "1px solid rgba(0,0,0,0.06)",
                  display: "flex", alignItems: "center", justifyContent: "center", position: "relative",
                }}
                title={c.label}
              >
                {selected === c.value && <Check size={20} color={STYLE.ink} />}
              </button>
            ))}
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <Key size={17} color={STYLE.ink} />
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 19 }}>KI-Vorschläge (optional)</div>
          </div>
          <p style={{ fontSize: 13, color: "var(--sub)", margin: "6px 0 12px", lineHeight: 1.6 }}>
            {centralKey
              ? "KI-Vorschläge bei Essen & Trinken, Aktivitäten und Must-Dos sind schon eingerichtet – du musst nichts eintragen. Einen eigenen Key brauchst du nicht."
              : "Trag hier deinen eigenen Anthropic-API-Key ein, um bei Essen & Trinken, Aktivitäten und Must-Dos automatisch Vorschläge für dein Reiseziel generieren zu lassen. Der Key wird auf deinem Gerät gespeichert und nur für diese Anfragen an unseren Server geschickt, nie gespeichert. Kosten trägst du über dein Anthropic-Konto."}
          </p>
          <a
            href="https://console.anthropic.com/settings/keys"
            target="_blank"
            rel="noopener noreferrer"
            style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12.5, color: STYLE.accent4, marginBottom: 12, textDecoration: "none" }}
          >
            API-Key erstellen <ExternalLink size={12} />
          </a>
          <input
            type="password"
            placeholder="sk-ant-..."
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--line)", fontSize: 14, marginBottom: 10, fontFamily: "monospace" }}
          />
          <button
            onClick={saveApiKey}
            style={{ padding: "10px 20px", borderRadius: 9, border: "none", background: "var(--primary)", color: "var(--primary-t)", fontSize: 13.5, fontWeight: 600 }}
          >
            {savedHint ? "Gespeichert ✓" : "Speichern"}
          </button>
        </div>

        <AccountSection email={user.email || ""} />
      </div>
      <AppNav />
    </div>
  );
}
