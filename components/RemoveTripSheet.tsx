"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import type { Project } from "@/lib/types";
import { forgetTrip } from "@/lib/offline";
import { removeTripDocuments } from "@/lib/documents";
import { btnSecondary } from "@/lib/style";
import Sheet from "./Sheet";
import { Trash2, LogOut, AlertTriangle } from "lucide-react";

// Reise löschen (nur wer sie angelegt hat) oder verlassen (Mitreisende).
export default function RemoveTripSheet({ project, isOwner, onClose }: { project: Project; isOwner: boolean; onClose: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const needsTyping = isOwner;
  const ready = !needsTyping || confirmText.trim().toLowerCase() === "löschen";

  const run = async () => {
    setBusy(true);
    setError("");
    if (isOwner) {
      await removeTripDocuments(project.id).catch(() => {});
      const { error } = await supabase.from("projects").delete().eq("id", project.id);
      if (error) { setBusy(false); setError(navigator.onLine ? "Die Reise konnte nicht gelöscht werden." : "Zum Löschen brauchst du eine Internetverbindung."); return; }
    } else {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      const { error, count } = await supabase.from("project_members").delete({ count: "exact" }).eq("project_id", project.id).eq("user_id", uid || "");
      if (error || count === 0) {
        setBusy(false);
        setError(!navigator.onLine ? "Zum Verlassen brauchst du eine Internetverbindung." : "Verlassen ist noch nicht freigeschaltet – bitte das SQL-Update (supabase/2026-12-dokumente.sql) ausführen.");
        return;
      }
    }
    forgetTrip(project.id);
    router.replace("/reisen");
  };

  return (
    <Sheet title={isOwner ? "Reise löschen" : "Reise verlassen"} onClose={onClose}>
      <div style={{ display: "flex", gap: 12, padding: 14, borderRadius: 16, background: "var(--danger-soft)", color: "var(--ink)", fontSize: 14.5, lineHeight: 1.5 }}>
        <AlertTriangle size={20} color="var(--danger)" style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          {isOwner ? (
            <><b>„{project.name}“</b> wird mit allen Listen, Kosten, Buchungen und Dokumenten endgültig gelöscht – auch für alle Mitreisenden. Das lässt sich nicht rückgängig machen.</>
          ) : (
            <>Du verlässt <b>„{project.name}“</b>. Die Reise bleibt für die anderen erhalten. Mit dem Einladungscode kannst du später wieder beitreten.</>
          )}
        </span>
      </div>
      {needsTyping && (
        <label style={{ display: "block", marginTop: 14, fontSize: 14, color: "var(--sub)" }}>
          Zur Sicherheit <b style={{ color: "var(--ink)" }}>löschen</b> eintippen:
          <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoCapitalize="off" autoComplete="off"
            style={{ display: "block", width: "100%", marginTop: 6, height: 46, borderRadius: 12, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", padding: "0 14px", fontSize: 16 }} />
        </label>
      )}
      {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 14, margin: "12px 0 0" }}>{error}</p>}
      <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
        <button onClick={onClose} style={{ ...btnSecondary, flex: 1 }}>Abbrechen</button>
        <button onClick={run} disabled={!ready || busy}
          style={{ flex: 1, height: 50, borderRadius: 99, border: "none", background: "var(--danger)", color: "#FFFFFF", fontSize: 15, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, opacity: !ready || busy ? 0.5 : 1 }}>
          {isOwner ? <Trash2 size={18} /> : <LogOut size={18} />} {busy ? "Einen Moment…" : isOwner ? "Löschen" : "Verlassen"}
        </button>
      </div>
    </Sheet>
  );
}
