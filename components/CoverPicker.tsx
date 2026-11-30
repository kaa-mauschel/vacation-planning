"use client";

import { useState } from "react";
import Sheet from "./Sheet";
import { PRESET_COVERS } from "@/lib/covers";
import { btnPrimary } from "@/lib/style";
import { Check, ImagePlus, Loader2 } from "lucide-react";

// Auswahl des Titelbilds: eigene Fotos hochladen oder eines der Vorschlagsbilder nehmen
export default function CoverPicker({
  current, onPick, onUpload, onClose,
}: {
  current: string;
  onPick: (url: string) => Promise<void> | void;
  onUpload: (file: File) => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <Sheet title="Titelbild wählen" onClose={onClose}>
      <label style={{ ...btnPrimary, width: "100%", cursor: "pointer", marginBottom: 18, opacity: busy ? 0.6 : 1 }}>
        {busy ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
        {busy ? "Wird hochgeladen…" : "Eigenes Foto hochladen"}
        <input
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setBusy(true);
            setError("");
            try {
              await onUpload(file);
              onClose();
            } catch (err: any) {
              setError("Hochladen hat nicht geklappt: " + (err?.message || "unbekannter Fehler"));
            }
            setBusy(false);
          }}
        />
      </label>
      {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 14, margin: "-6px 0 14px" }}>{error}</p>}

      <div style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)", marginBottom: 10 }}>Oder eins von diesen</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
        {PRESET_COVERS.map((c) => {
          const active = current === c.src;
          return (
            <button
              key={c.id}
              onClick={async () => { await onPick(c.src); onClose(); }}
              aria-label={c.label}
              aria-pressed={active}
              className="lift"
              style={{ position: "relative", aspectRatio: "3 / 4", borderRadius: 16, overflow: "hidden", padding: 0, border: active ? "3px solid var(--aqua)" : "1px solid var(--line)", background: "var(--bg2)" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              {active && (
                <span style={{ position: "absolute", top: 6, right: 6, width: 24, height: 24, borderRadius: "50%", background: "var(--aqua)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Check size={15} color="var(--primary-t)" strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
