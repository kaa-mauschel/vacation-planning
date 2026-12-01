"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Destination } from "@/lib/destinations";
import type { Project } from "@/lib/types";
import { addDestinationToTrip, type useMerkliste } from "@/lib/merkliste";
import DestinationSheet from "./DestinationSheet";
import PlaceSheet from "./PlaceSheet";
import CompareSheet from "./CompareSheet";
import { getCompare, toggleCompare, trackView, COMPARE_EVENT } from "@/lib/signals";
import type { Place } from "@/lib/destInfo";
import { supabase } from "@/lib/supabaseClient";
import { NewProjectSheet, TripPickerSheet, type TripPreset } from "./TripSheets";

// Alle Aktionen rund um ein Reiseziel an einer Stelle – genutzt auf Start, Entdecken und Merkliste:
// Details · Merken · zu bestehender Reise hinzufügen · neue Reise daraus erstellen
export default function DestinationLayer({
  dest, onClose, merk, trips, userId, onTripCreated, place, onClosePlace,
}: {
  dest: Destination | null;
  place?: Place | null;
  onClosePlace?: () => void;
  onClose: () => void;
  merk: ReturnType<typeof useMerkliste>;
  trips: Project[];
  userId: string;
  onTripCreated?: () => void;
}) {
  const router = useRouter();
  const [picker, setPicker] = useState<Destination | null>(null);
  const [placePicker, setPlacePicker] = useState<Place | null>(null);
  const [preset, setPreset] = useState<TripPreset | null>(null);
  const [toast, setToast] = useState("");
  const [other, setOther] = useState<Destination | null>(null); // "Ähnliche Ziele" öffnet hier
  const shown = other || dest;
  const [compare, setCompare] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  useEffect(() => { setCompare(getCompare()); const h = () => setCompare(getCompare()); window.addEventListener(COMPARE_EVENT, h); return () => window.removeEventListener(COMPARE_EVENT, h); }, []);
  useEffect(() => { if (shown) trackView(shown.id); }, [shown]);
  const close = () => { setOther(null); onClose(); };

  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2600); };

  return (
    <>
      {shown && (
        <DestinationSheet
          key={shown.id}
          d={shown}
          saved={merk.isSavedDest(shown.id)}
          onToggleSave={async () => { const was = merk.isSavedDest(shown.id); await merk.toggleDest(shown); flash(was ? "Von der Merkliste entfernt" : "Auf die Merkliste gesetzt ♥"); }}
          onAddToTrip={() => { setPicker(shown); close(); }}
          onPlan={() => { setPreset({ title: shown.name, emoji: shown.emoji, destination: shown }); close(); }}
          onOpenOther={setOther}
          inCompare={compare.includes(shown.id)}
          onToggleCompare={() => toggleCompare(shown.id)}
          onClose={close}
        />
      )}
      {place && (
        <PlaceSheet place={place}
          saved={merk.items.some((m) => m.name === place.name && m.art === "reiseziel")}
          onSave={async () => { const ex = merk.items.find((m) => m.name === place.name && m.art === "reiseziel"); if (ex) { await merk.remove(ex.id); flash("Von der Merkliste entfernt"); } else { await merk.add({ name: place.name, art: "reiseziel", ort: place.land }); flash("Auf die Merkliste gesetzt ♥"); } }}
          onPlan={() => { setPreset({ title: place.name, emoji: "✈️" }); onClosePlace?.(); }}
          onAddToTrip={() => { setPlacePicker(place); onClosePlace?.(); }}
          onClose={() => onClosePlace?.()} />
      )}
      {placePicker && (
        <TripPickerSheet
          title={`${placePicker.name} zu Reise hinzufügen`}
          hint="Der Ort landet unter „Highlights → Sehenswert“ und erscheint auf der Karte."
          trips={trips}
          onPick={async (p) => {
            const { data: s } = await supabase.auth.getSession();
            await supabase.from("items").insert({ project_id: p.id, section: "mustdo", position: 0, created_by: s.session?.user?.id, data: { name: placePicker.name, type: "Ort", group: placePicker.land, context: `${placePicker.name}, ${placePicker.land}`, note: "", rating: "", lat: String(placePicker.lat), lon: String(placePicker.lon) } });
            flash(`Zu „${p.name}“ hinzugefügt`);
          }}
          onNew={() => setPreset({ title: placePicker.name, emoji: "✈️" })}
          onClose={() => setPlacePicker(null)}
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
      {compare.length > 0 && !shown && !place && !showCompare && (
        <button onClick={() => setShowCompare(true)} className="fade-up" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(98px + env(safe-area-inset-bottom))", zIndex: 60, height: 46, padding: "0 18px", borderRadius: 23, border: "none", background: "var(--primary)", color: "var(--primary-t)", fontSize: 14.5, fontWeight: 800, boxShadow: "var(--shadow-lg)", display: "flex", alignItems: "center", gap: 8, whiteSpace: "nowrap" }}>
          ⚖️ {compare.length} {compare.length === 1 ? "Ziel" : "Ziele"} vergleichen
        </button>
      )}
      {showCompare && <CompareSheet ids={compare} onRemove={(id) => toggleCompare(id)} onOpen={(d) => { setShowCompare(false); setOther(d); }} onClose={() => setShowCompare(false)} />}
      {toast && (
        <div role="status" className="fade-up" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(100px + env(safe-area-inset-bottom))", zIndex: 120, background: "var(--ink)", color: "var(--bg)", padding: "10px 16px", borderRadius: 99, fontSize: 14, fontWeight: 700, boxShadow: "var(--shadow-lg)", whiteSpace: "nowrap" }}>
          {toast}
        </div>
      )}
    </>
  );
}
