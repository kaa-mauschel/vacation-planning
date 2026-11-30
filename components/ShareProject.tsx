"use client";

import { useState } from "react";
import { useTripPeople } from "@/lib/useTripPeople";
import { useAppPrefs } from "@/lib/prefs";
import { inputStyle, labelStyle } from "@/lib/style";
import Sheet from "./Sheet";
import { Copy, Check, X, User as UserIcon, Plus, BadgeCheck } from "lucide-react";

// Mitreisende einer Reise: wer per Code beigetreten ist + weitere Personen ohne
// Konto (z. B. Kinder). Diese eine Liste nutzen Kosten, Packliste & Ausgleich.
export default function ShareProject({ inviteCode, projectId, onClose }: { inviteCode: string; projectId: string; onClose: () => void }) {
  const { people, addPerson, removePerson } = useTripPeople(projectId);
  const { prefs } = useAppPrefs();
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);
  const vorschlaege = (prefs.mitreisende || []).filter((n) => !people.some((p) => p.name.toLowerCase() === n.toLowerCase()));

  const copy = async () => {
    try {
      if (navigator.share) await navigator.share({ text: `Plan unsere Reise mit! Code in der Urlaubsplaner-App unter „Beitreten“ eingeben: ${inviteCode}` });
      else { await navigator.clipboard.writeText(inviteCode); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    } catch {}
  };

  return (
    <Sheet title="Mitreisende" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {people.length === 0 && <p style={{ fontSize: 14, color: "var(--muted)", margin: 0 }}>Noch niemand eingetragen.</p>}
        {people.map((p) => (
          <div key={p.name} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 14, background: "var(--bg2)" }}>
            {p.profile?.avatar_url ? (
              <img src={p.profile.avatar_url} alt="" style={{ width: 34, height: 34, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />
            ) : (
              <span style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--chip)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><UserIcon size={16} color="var(--muted)" /></span>
            )}
            <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 15 }}>{p.name}</span>
            {p.member ? (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 700, color: "var(--aqua)" }}><BadgeCheck size={14} /> mit Konto</span>
            ) : (
              <button onClick={() => removePerson(p)} aria-label={`${p.name} entfernen`} style={{ width: 30, height: 30, border: "none", background: "none", color: "var(--muted)", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={16} /></button>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); addPerson(name); setName(""); }} style={{ marginTop: 14 }}>
        <label htmlFor="tp-name" style={labelStyle}>Person ohne Konto hinzufügen (z. B. Kinder)</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input id="tp-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" style={{ ...inputStyle, flex: 1 }} />
          <button type="submit" disabled={!name.trim()} aria-label="Hinzufügen" style={{ width: 46, borderRadius: 12, border: "none", background: "var(--primary)", color: "var(--primary-t)", display: "flex", alignItems: "center", justifyContent: "center", opacity: name.trim() ? 1 : 0.5 }}><Plus size={20} /></button>
        </div>
      </form>
      {vorschlaege.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10, alignItems: "center" }}>
          <span style={{ fontSize: 12.5, color: "var(--muted)" }}>Aus deinem Profil:</span>
          {vorschlaege.map((n) => (
            <button key={n} onClick={() => addPerson(n)} style={{ height: 30, padding: "0 12px", borderRadius: 99, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 13, fontWeight: 700 }}>+ {n}</button>
          ))}
        </div>
      )}

      <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
        <span style={labelStyle}>Mit Konto mitplanen</span>
        <p style={{ fontSize: 13.5, color: "var(--sub)", margin: "0 0 10px", lineHeight: 1.5 }}>Teile diesen Code. Wer ihn unter „Beitreten“ eingibt, sieht und bearbeitet die Reise mit dir – live.</p>
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: "var(--bg2)", borderRadius: 14, padding: "12px 14px" }}>
          <span style={{ fontSize: 20, fontWeight: 800, flex: 1, letterSpacing: 1.5 }}>{inviteCode}</span>
          <button onClick={copy} style={{ background: "var(--primary)", border: "none", color: "var(--primary-t)", borderRadius: 99, padding: "8px 14px", display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 700 }}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Kopiert" : "Teilen"}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
