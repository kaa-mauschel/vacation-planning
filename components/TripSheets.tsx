"use client";

import { useState } from "react";
import { loadUserData } from "@/lib/userData";
import { supabase } from "@/lib/supabaseClient";
import { STYLE, inputStyle, labelStyle, btnPrimary, btnSecondary, photoScrimBottom } from "@/lib/style";
import type { Project } from "@/lib/types";
import type { Destination } from "@/lib/destinations";
import { TRIP_EMOJIS, fmtRange } from "@/lib/trip";
import Sheet from "./Sheet";
import TripForm from "./TripForm";
import Spot from "./Illustrations";
import { ChevronRight } from "lucide-react";
import { addDestinationToTrip } from "@/lib/merkliste";

// Vorbelegung für "Neue Reise" (z. B. aus dem Reiseführer oder der Merkliste)
export type TripPreset = { title: string; emoji: string; image?: string; destination?: Destination };

// Reise auswählen (z. B. um ein gemerktes Ziel einer bestehenden Reise hinzuzufügen)
export function TripPickerSheet({ title, hint, trips, onPick, onNew, onClose }: { title: string; hint?: string; trips: Project[]; onPick: (p: Project) => Promise<void>; onNew?: () => void; onClose: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  return (
    <Sheet title={title} onClose={onClose}>
      {hint && <p style={{ fontSize: 14, color: "var(--muted)", margin: "-6px 0 14px", lineHeight: 1.45 }}>{hint}</p>}
      {trips.length === 0 && <p style={{ fontSize: 14.5, color: "var(--sub)" }}>Du hast noch keine Reise.</p>}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {trips.map((p) => (
          <button key={p.id} disabled={!!busy} onClick={async () => { setBusy(p.id); setError(""); try { await onPick(p); onClose(); } catch (e: any) { setError("Das hat nicht geklappt: " + (e?.message || "")); setBusy(null); } }}
            style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: 16, border: "1px solid var(--line)", background: "var(--card)", textAlign: "left", color: "var(--ink)", opacity: busy && busy !== p.id ? 0.5 : 1 }}>
            <span style={{ fontSize: 24 }} aria-hidden>{p.emoji}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>{p.name}</span>
              <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>{p.start_date ? fmtRange(p.start_date, p.end_date) : "Noch kein Termin"}</span>
            </span>
            {busy === p.id ? <span style={{ fontSize: 13, color: "var(--muted)" }}>…</span> : <ChevronRight size={18} color="var(--faint)" />}
          </button>
        ))}
      </div>
      {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 14, marginTop: 10 }}>{error}</p>}
      {onNew && <button onClick={() => { onClose(); onNew(); }} style={{ ...btnSecondary, width: "100%", marginTop: 14 }}>+ Neue Reise anlegen</button>}
    </Sheet>
  );
}

export function NewProjectSheet({ onClose, onCreated, userId, preset }: { onClose: () => void; onCreated: (id: string) => void | Promise<void>; userId: string; preset?: TripPreset | null }) {
  return (
    <Sheet onClose={onClose} title={preset ? `Reise planen: ${preset.title}` : "Neue Reise"}>
      {preset?.destination && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: 16, background: "var(--bg2)", marginBottom: 16 }}>
          <Spot name={preset.destination.kategorie} size={44} />
          <span style={{ fontSize: 13.5, color: "var(--sub)", lineHeight: 1.4 }}>
            {preset.destination.highlights.length} Highlights, {preset.destination.essen.length} typische Gerichte und ein Tipp aus dem Reiseführer werden in die Reise übernommen.
          </span>
        </div>
      )}
      {preset?.image && (
        <div style={{ position: "relative", height: 120, borderRadius: 18, overflow: "hidden", marginBottom: 16 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preset.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          <span style={{ position: "absolute", inset: 0, background: photoScrimBottom }} />
          <span style={{ position: "absolute", left: 14, bottom: 10, color: "#FFFFFF", fontSize: 13, fontWeight: 700 }}>Titelbild wird übernommen</span>
        </div>
      )}
      <TripForm
        initial={{ name: preset?.title || "", emoji: preset?.emoji || TRIP_EMOJIS[0], startDate: "", endDate: "" }}
        submitLabel="Reise anlegen"
        savingLabel="Wird angelegt…"
        onSubmit={async (v) => {
          const { data, error } = await supabase
            .from("projects")
            .insert({ name: v.name, emoji: v.emoji, created_by: userId, start_date: v.startDate || null, end_date: v.endDate || null })
            .select("id")
            .single();
          if (error) return `Fehler beim Speichern: ${error.message}`;
          const id = (data as { id: string }).id;
          if (preset?.destination) await addDestinationToTrip(preset.destination, id);
          if (preset?.image) {
            // Foto des Traumziels als Titelbild übernehmen (gleicher Mechanismus wie "Titelbild wählen")
            const { error: coverErr } = await supabase.from("items").insert({ project_id: id, section: "cover", data: { url: preset.image }, position: 0, created_by: userId });
            if (coverErr) console.warn("Titelbild konnte nicht übernommen werden", coverErr);
          }
          // Standard-Mitreisende aus dem Profil gleich in die neue Reise übernehmen
          const mit: string[] = ((await loadUserData().catch(() => null))?.praeferenzen?.mitreisende || []).filter((n: string) => n?.trim());
          if (mit.length) await supabase.from("items").insert(mit.map((name, i) => ({ project_id: id, section: "person", data: { name }, position: i, created_by: userId })));
          await onCreated(id);
          return null;
        }}
      />
    </Sheet>
  );
}

export function JoinProjectSheet({ onClose, onJoined }: { onClose: () => void; onJoined: (id: string | null) => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setSaving(true);
    setError("");
    const { data, error } = await supabase.rpc("join_project_by_code", { code: code.trim().toLowerCase() });
    setSaving(false);
    if (error) {
      setError("Code nicht gefunden. Bitte nochmal prüfen.");
      return;
    }
    onClose();
    onJoined((data as string) || null);
  };

  return (
    <Sheet onClose={onClose} title="Einer Reise beitreten">
      <form onSubmit={handleJoin}>
        <p style={{ fontSize: 15, color: STYLE.sub, margin: "0 0 16px", lineHeight: 1.5 }}>
          Gib den Einladungscode ein, den dir jemand aus der Reisegruppe geschickt hat.
        </p>
        <label htmlFor="join-code" style={labelStyle}>Einladungscode</label>
        <input
          id="join-code"
          autoFocus
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="z. B. a1b2c3d4"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          style={{ ...inputStyle, fontSize: 20, letterSpacing: 3, textAlign: "center", fontWeight: 600, marginBottom: 12 }}
        />
        {error && <div role="alert" style={{ color: STYLE.danger, fontSize: 14, marginBottom: 12 }}>{error}</div>}
        <button type="submit" disabled={saving || !code.trim()} style={{ ...btnPrimary, width: "100%", opacity: saving || !code.trim() ? 0.5 : 1 }}>
          {saving ? "Trete bei…" : "Beitreten"}
        </button>
      </form>
    </Sheet>
  );
}
