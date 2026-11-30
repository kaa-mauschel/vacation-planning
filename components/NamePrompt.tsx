"use client";

import { useState, useEffect } from "react";
import { useUser } from "@/lib/useUser";
import { getCachedName, loadMyProfile, saveMyName } from "@/lib/profiles";
import { STYLE } from "@/lib/style";
import { User } from "lucide-react";

// Erscheint einmalig, solange für diesen Account noch kein Name hinterlegt ist –
// danach begrüßt dich die App persönlich und deine Mitreisenden sehen deinen Namen.
export default function NamePrompt() {
  const { user } = useUser();
  const [checked, setChecked] = useState(false);
  const [hasName, setHasName] = useState(true); // optimistisch, bis geprüft
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    const cached = getCachedName();
    if (cached) { setHasName(true); setChecked(true); return; }
    loadMyProfile(user.id).then((profile) => {
      setHasName(!!profile?.display_name);
      setChecked(true);
    });
  }, [user]);

  if (!user || !checked || hasName) return null;

  const save = async () => {
    if (!value.trim()) return;
    setSaving(true);
    try {
      await saveMyName(user.id, value.trim());
      setHasName(true);
    } catch {
      window.alert("Name konnte nicht gespeichert werden. Bitte nochmal versuchen.");
    }
    setSaving(false);
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(58,53,48,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }}>
      <div style={{ background: STYLE.paper, borderRadius: 20, padding: 26, width: "100%", maxWidth: 380, textAlign: "center" }}>
        <div style={{ width: 48, height: 48, borderRadius: "50%", background: STYLE.paperDim, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
          <User size={22} color={STYLE.accent} />
        </div>
        <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 19 }}>Wie sollen wir dich nennen?</div>
        <p style={{ fontSize: 13, color: "var(--sub)", marginTop: 6, marginBottom: 16 }}>
          Damit dich die App persönlich begrüßen kann und deine Mitreisenden sehen, wer mitplant.
          Ein Profilbild kannst du danach in den Einstellungen ergänzen.
        </p>
        <input
          autoFocus
          type="text"
          placeholder="Dein Name"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") save(); }}
          style={{ width: "100%", padding: "11px 14px", borderRadius: 10, border: "1px solid var(--line)", fontSize: 15, textAlign: "center", boxSizing: "border-box" }}
        />
        <button
          onClick={save}
          disabled={!value.trim() || saving}
          style={{ width: "100%", padding: "12px 0", borderRadius: 10, border: "none", background: "var(--primary)", color: "var(--primary-t)", fontSize: 14.5, fontWeight: 600, marginTop: 14, opacity: value.trim() && !saving ? 1 : 0.5 }}
        >
          {saving ? "Speichert…" : "Los geht's"}
        </button>
      </div>
    </div>
  );
}
