"use client";

import { useState } from "react";
import { STYLE, inputStyle, labelStyle, btnPrimary } from "@/lib/style";
import { TRIP_EMOJIS, tripTint } from "@/lib/trip";

// Formular für "Neue Reise" und "Reise bearbeiten" (vorher zweimal fast identisch vorhanden).
export default function TripForm({
  initial, submitLabel, savingLabel, onSubmit,
}: {
  initial: { name: string; emoji: string; startDate: string; endDate: string };
  submitLabel: string;
  savingLabel: string;
  onSubmit: (v: { name: string; emoji: string; startDate: string; endDate: string }) => Promise<string | null>;
}) {
  const [name, setName] = useState(initial.name);
  const [emoji, setEmoji] = useState(initial.emoji);
  const [startDate, setStartDate] = useState(initial.startDate);
  const [endDate, setEndDate] = useState(initial.endDate);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dateError = startDate && endDate && endDate < startDate ? "Das Enddatum liegt vor dem Startdatum." : "";
  const tint = tripTint(emoji);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || dateError) return;
    setSaving(true);
    setError("");
    const err = await onSubmit({ name: name.trim(), emoji, startDate, endDate });
    setSaving(false);
    if (err) setError(err);
  };

  return (
    <form onSubmit={submit}>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-end", marginBottom: 18 }}>
        <span style={{ width: 56, height: 56, borderRadius: 16, background: tint.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, flexShrink: 0 }}>{emoji}</span>
        <div style={{ flex: 1 }}>
          <label htmlFor="trip-name" style={labelStyle}>Name der Reise</label>
          <input id="trip-name" autoFocus placeholder="z. B. Sommer in Südfrankreich" value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} />
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 6 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <label htmlFor="trip-start" style={labelStyle}>Abreise</label>
          <input id="trip-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={inputStyle} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <label htmlFor="trip-end" style={labelStyle}>Rückkehr</label>
          <input id="trip-end" type="date" min={startDate || undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)} style={inputStyle} />
        </div>
      </div>
      <p style={{ fontSize: 13, color: dateError ? STYLE.danger : STYLE.muted, margin: "0 0 18px" }}>
        {dateError || "Optional – für Countdown und Tagesübersicht."}
      </p>

      <span style={labelStyle}>Symbol</span>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 6, marginBottom: 22 }}>
        {TRIP_EMOJIS.map((e) => (
          <button
            key={e}
            type="button"
            aria-label={`Symbol ${e}`}
            aria-pressed={emoji === e}
            onClick={() => setEmoji(e)}
            style={{ fontSize: 22, aspectRatio: "1", borderRadius: 12, border: emoji === e ? "2px solid var(--ink)" : "1px solid var(--line)", background: emoji === e ? tripTint(e).bg : "var(--field)", padding: 0 }}
          >
            {e}
          </button>
        ))}
      </div>

      {error && <div role="alert" style={{ color: STYLE.danger, fontSize: 14, marginBottom: 12, background: "var(--danger-soft)", borderRadius: 10, padding: "10px 12px" }}>{error}</div>}
      <button type="submit" disabled={saving || !name.trim() || !!dateError} style={{ ...btnPrimary, width: "100%", opacity: saving || !name.trim() || dateError ? 0.5 : 1 }}>
        {saving ? savingLabel : submitLabel}
      </button>
    </form>
  );
}

