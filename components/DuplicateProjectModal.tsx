"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useUser } from "@/lib/useUser";
import { STYLE } from "@/lib/style";
import { X, Copy } from "lucide-react";

const EMOJIS = ["🧳", "🏔️", "🏖️", "🚐", "🌍", "⛺", "🚢", "🎒", "🚗", "✈️"];

// Schlägt einen neuen Namen vor, indem eine im Namen enthaltene Jahreszahl um 1 erhöht
// wird (z. B. "Sommerurlaub 2026" -> "Sommerurlaub 2027"). Ohne Jahreszahl bleibt der
// Name unverändert (der Nutzer kann ihn ja noch anpassen).
function suggestName(name: string): string {
  const match = name.match(/\b(20\d{2})\b/);
  if (!match) return name;
  const nextYear = String(Number(match[1]) + 1);
  return name.replace(match[1], nextYear);
}

export default function DuplicateProjectModal({ sourceProject, onClose }: { sourceProject: any; onClose: () => void }) {
  const router = useRouter();
  const { user } = useUser();
  const [name, setName] = useState(suggestName(sourceProject.name));
  const [emoji, setEmoji] = useState(sourceProject.emoji || EMOJIS[0]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleCreate = async () => {
    if (!name.trim() || !user) return;
    setSaving(true);
    setError("");

    const { error: insertError } = await supabase
      .from("projects")
      .insert({ name: name.trim(), emoji, created_by: user.id, start_date: startDate || null, end_date: endDate || null });

    if (insertError) {
      setSaving(false);
      setError(`Fehler beim Anlegen: ${insertError.message}`);
      return;
    }

    // Neu angelegtes Projekt wiederfinden (INSERT gibt wegen RLS keine Zeile zurück)
    const { data: created, error: fetchError } = await supabase
      .from("projects")
      .select("*")
      .eq("created_by", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (fetchError || !created) {
      setSaving(false);
      setError("Projekt wurde angelegt, konnte aber nicht wiedergefunden werden.");
      return;
    }

    // Die automatisch angelegten Standard-Packliste/Vor-der-Abreise-Einträge des neuen
    // Projekts entfernen, damit wir stattdessen die Einträge des Quell-Urlaubs kopieren.
    const { error: delErr } = await supabase.from("items").delete().eq("project_id", created.id).in("section", ["packliste", "vorabreise"]);
    if (delErr) console.warn("Standard-Einträge konnten nicht entfernt werden", delErr);

    // Packliste + Vor der Abreise aus dem Quell-Urlaub holen und als frische Kopie
    // (Häkchen zurückgesetzt) ins neue Projekt einfügen.
    const { data: sourceItems } = await supabase
      .from("items")
      .select("section, data, position")
      .eq("project_id", sourceProject.id)
      .in("section", ["packliste", "vorabreise"]);

    if (sourceItems && sourceItems.length > 0) {
      const copies = sourceItems.map((it: any) => ({
        project_id: created.id,
        section: it.section,
        position: it.position,
        data: { ...it.data, checked: false },
      }));
      const { error: copyErr } = await supabase.from("items").insert(copies);
      if (copyErr) {
        setSaving(false);
        setError(`Die Reise wurde angelegt, aber die Listen konnten nicht kopiert werden: ${copyErr.message}`);
        return;
      }
    }

    setSaving(false);
    onClose();
    router.push(`/projects/${created.id}`);
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(58,53,48,0.45)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 60 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: STYLE.paper, borderRadius: "20px 20px 0 0", padding: 22, width: "100%", maxWidth: 420, boxSizing: "border-box", maxHeight: "85vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18 }}>
            <Copy size={17} /> Als Vorlage nutzen
          </span>
          <button onClick={onClose} style={{ background: "none", border: "none" }}><X size={20} color="var(--muted)" /></button>
        </div>
        <p style={{ fontSize: 13, color: "var(--sub)", margin: "0 0 16px" }}>
          Legt einen neuen Urlaub an und übernimmt Packliste & Vor der Abreise aus "{sourceProject.name}" (Häkchen werden zurückgesetzt).
          Route, Unterkünfte, Kosten & Co. starten frisch.
        </p>

        <label style={{ fontSize: 13, fontWeight: 600 }}>Name des neuen Urlaubs</label>
        <input
          autoFocus
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--line)", fontSize: 14, marginTop: 6, marginBottom: 14 }}
        />

        <label style={{ fontSize: 13, fontWeight: 600 }}>Zeitraum (optional)</label>
        <div style={{ display: "flex", gap: 8, marginTop: 6, marginBottom: 14 }}>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ flex: 1, padding: "10px 12px", borderRadius: 10, border: "1px solid var(--line)", fontSize: 13.5 }} />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={{ flex: 1, padding: "10px 12px", borderRadius: 10, border: "1px solid var(--line)", fontSize: 13.5 }} />
        </div>

        <label style={{ fontSize: 13, fontWeight: 600 }}>Symbol</label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6, marginBottom: 18 }}>
          {EMOJIS.map((e) => (
            <button
              key={e}
              onClick={() => setEmoji(e)}
              style={{ fontSize: 20, width: 42, height: 42, borderRadius: 10, border: emoji === e ? `2px solid ${STYLE.accent}` : "1px solid var(--line)", background: emoji === e ? "var(--soft)" : "var(--field)" }}
            >
              {e}
            </button>
          ))}
        </div>

        {error && <p style={{ fontSize: 12.5, color: STYLE.danger, marginBottom: 10 }}>{error}</p>}

        <button
          onClick={handleCreate}
          disabled={saving || !name.trim()}
          style={{ width: "100%", padding: "13px 0", borderRadius: 12, border: "none", background: "var(--primary)", color: "var(--primary-t)", fontSize: 14.5, fontWeight: 600, opacity: saving || !name.trim() ? 0.6 : 1 }}
        >
          {saving ? "Wird angelegt…" : "Neuen Urlaub anlegen"}
        </button>
      </div>
    </div>
  );
}
