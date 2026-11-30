"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Destination } from "@/lib/destinations";
import type { Project } from "@/lib/types";
import { addDestinationToTrip, type useMerkliste } from "@/lib/merkliste";
import DestinationSheet from "./DestinationSheet";
import { NewProjectSheet, TripPickerSheet, type TripPreset } from "./TripSheets";

// Alle Aktionen rund um ein Reiseziel an einer Stelle – genutzt auf Start, Entdecken und Merkliste:
// Details · Merken · zu bestehender Reise hinzufügen · neue Reise daraus erstellen
export default function DestinationLayer({
  dest, onClose, merk, trips, userId, onTripCreated,
}: {
  dest: Destination | null;
  onClose: () => void;
  merk: ReturnType<typeof useMerkliste>;
  trips: Project[];
  userId: string;
  onTripCreated?: () => void;
}) {
  const router = useRouter();
  const [picker, setPicker] = useState<Destination | null>(null);
  const [preset, setPreset] = useState<TripPreset | null>(null);
  const [toast, setToast] = useState("");

  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2600); };

  return (
    <>
      {dest && (
        <DestinationSheet
          d={dest}
          saved={merk.isSavedDest(dest.id)}
          onToggleSave={async () => { const was = merk.isSavedDest(dest.id); await merk.toggleDest(dest); flash(was ? "Von der Merkliste entfernt" : "Auf die Merkliste gesetzt ♥"); }}
          onAddToTrip={() => { setPicker(dest); onClose(); }}
          onPlan={() => { setPreset({ title: dest.name, emoji: dest.emoji, destination: dest }); onClose(); }}
          onClose={onClose}
        />
      )}
      {picker && (
        <TripPickerSheet
          title={`${picker.name} zu Reise hinzufügen`}
          hint="Highlights, typische Gerichte und der Tipp landen in der gewählten Reise unter „Highlights“."
          trips={trips}
          onPick={async (p) => { await addDestinationToTrip(picker, p.id); flash(`Zu „${p.name}“ hinzugefügt`); }}
          onNew={() => setPreset({ title: picker.name, emoji: picker.emoji, destination: picker })}
          onClose={() => setPicker(null)}
        />
      )}
      {preset && (
        <NewProjectSheet
          preset={preset}
          userId={userId}
          onClose={() => setPreset(null)}
          onCreated={(id) => { onTripCreated?.(); router.push(`/projects/${id}`); }}
        />
      )}
      {toast && (
        <div role="status" className="fade-up" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(100px + env(safe-area-inset-bottom))", zIndex: 120, background: "var(--ink)", color: "var(--bg)", padding: "10px 16px", borderRadius: 99, fontSize: 14, fontWeight: 700, boxShadow: "var(--shadow-lg)", whiteSpace: "nowrap" }}>
          {toast}
        </div>
      )}
    </>
  );
}
