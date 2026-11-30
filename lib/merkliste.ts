"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import { resizeImage } from "./profiles";
import { STORAGE_BUCKET } from "./supabaseClient";
import { DESTINATIONS, type Destination } from "./destinations";
import type { SpotName } from "@/components/Illustrations";

// Persönliche Merkliste – die eine Stelle für alles, was man sich merkt:
// Reiseziele (auch aus "Entdecken"), Strände, Restaurants, Unterkünfte, Ausflüge …
// Gespeichert im eigenen Konto (Supabase Auth user_metadata): auf allen Geräten
// gleich, nur für dich sichtbar, keine neue Tabelle nötig.
// Ein Eintrag kann per Knopfdruck in eine Reise übernommen werden.

export type MerkArt = "reiseziel" | "strand" | "natur" | "sehenswuerdigkeit" | "essen" | "unterkunft" | "aktivitaet" | "roadtrip";

export type Merk = {
  id: string;
  name: string;
  art: MerkArt;
  ort?: string;
  von?: string;          // empfohlen von
  notiz?: string;
  image?: string;
  destId?: string;       // verknüpftes Ziel aus dem Reiseführer
  sammlungen?: string[]; // eigene Sammlungen (IDs)
  created: string;
};

export type Sammlung = { id: string; name: string };

// Art -> Darstellung und Bereich in der Reise
export const MERK_ARTEN: { id: MerkArt; label: string; spot: SpotName; section: string; tab: string }[] = [
  { id: "reiseziel", label: "Reiseziele", spot: "karte", section: "mustdo", tab: "mustdo" },
  { id: "strand", label: "Strände", spot: "strand", section: "mustdo", tab: "mustdo" },
  { id: "natur", label: "Natur & Wasserfälle", spot: "natur", section: "umgebung", tab: "umgebung" },
  { id: "sehenswuerdigkeit", label: "Sehenswürdigkeiten", spot: "kultur", section: "mustdo", tab: "mustdo" },
  { id: "essen", label: "Restaurants & Cafés", spot: "essen", section: "essen", tab: "essen" },
  { id: "unterkunft", label: "Unterkünfte", spot: "unterkunft", section: "unterkunft", tab: "unterkuenfte" },
  { id: "aktivitaet", label: "Aktivitäten", spot: "ideen", section: "aktivitaet", tab: "aktivitaeten" },
  { id: "roadtrip", label: "Roadtrip-Routen", spot: "roadtrip", section: "mustdo", tab: "mustdo" },
];
export const artOf = (a: MerkArt) => MERK_ARTEN.find((x) => x.id === a) || MERK_ARTEN[0];

// Ältere Werte (erste Merkliste-Version) auf die neuen Arten abbilden
const ALT: Record<string, MerkArt> = { mustdo: "sehenswuerdigkeit", umgebung: "natur" };
const KAT_TO_ART: Record<string, MerkArt> = { strand: "strand", natur: "natur", stadt: "reiseziel", kultur: "sehenswuerdigkeit", roadtrip: "roadtrip", wellness: "reiseziel" };

const rid = () => Math.random().toString(36).slice(2, 10);

// Ein Ziel aus dem Reiseführer in eine Reise übernehmen: Highlights, Gerichte und Tipp
export async function addDestinationToTrip(d: Destination, projectId: string) {
  const { data: s } = await supabase.auth.getSession();
  const base = { project_id: projectId, position: 0, created_by: s.session?.user?.id ?? null };
  const { error } = await supabase.from("items").insert([
    ...d.highlights.map((h) => ({ ...base, section: h.art, data: { name: h.name, type: "", group: d.name, context: `${d.name}, ${d.land}`, note: h.info, rating: "" } })),
    ...d.essen.map((e) => ({ ...base, section: "essen", data: { name: e, type: "Typisch probieren", group: d.name, context: d.land, note: "", rating: "" } })),
    { ...base, section: "tipp", data: { title: `Tipp für ${d.name}`, text: d.tipp } },
  ]);
  if (error) throw error;
}

export function useMerkliste() {
  const [items, setItems] = useState<Merk[]>([]);
  const [sammlungen, setSammlungen] = useState<Sammlung[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      const meta = data.user?.user_metadata || {};
      let list: Merk[] = (Array.isArray(meta.merkliste) ? meta.merkliste : []).map((m: Merk) => ({ ...m, art: (ALT[m.art] || m.art) as MerkArt }));
      const sm: Sammlung[] = Array.isArray(meta.merkSammlungen) ? meta.merkSammlungen : [];
      // Einmalige Übernahme der früheren "Traumziele" in die Merkliste (keine doppelte Datenhaltung)
      if (Array.isArray(meta.traumziele) && meta.traumziele.length > 0) {
        const extra: Merk[] = meta.traumziele.map((t: any) => ({
          id: t.id || rid(), name: t.name, art: "reiseziel" as MerkArt, notiz: t.note, image: t.image,
          destId: DESTINATIONS.find((d) => d.name === t.name)?.id, created: t.created || new Date().toISOString(),
        }));
        list = [...extra.filter((e) => !list.some((m) => m.name === e.name)), ...list];
        await supabase.auth.updateUser({ data: { merkliste: list, traumziele: null } });
      }
      setItems(list);
      setSammlungen(sm);
      setLoaded(true);
    });
  }, []);

  const persist = async (next: Merk[]) => {
    setItems(next);
    const { error } = await supabase.auth.updateUser({ data: { merkliste: next } });
    if (error) throw error;
  };
  const persistSammlungen = async (next: Sammlung[]) => {
    setSammlungen(next);
    const { error } = await supabase.auth.updateUser({ data: { merkSammlungen: next } });
    if (error) throw error;
  };

  const add = (m: Omit<Merk, "id" | "created">) => persist([{ ...m, id: rid(), created: new Date().toISOString() }, ...items]);
  const update = (id: string, patch: Partial<Merk>) => persist(items.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const remove = (id: string) => persist(items.filter((m) => m.id !== id));

  // Reiseführer-Ziel merken / wieder entfernen (Herz)
  const isSavedDest = (destId: string) => items.some((m) => m.destId === destId);
  const toggleDest = (d: Destination) => {
    const existing = items.find((m) => m.destId === d.id);
    if (existing) return remove(existing.id);
    return add({ name: d.name, art: KAT_TO_ART[d.kategorie] || "reiseziel", ort: d.land, destId: d.id });
  };

  const addSammlung = async (name: string) => {
    const s = { id: rid(), name: name.trim() };
    await persistSammlungen([...sammlungen, s]);
    return s;
  };
  const removeSammlung = async (id: string) => {
    await persistSammlungen(sammlungen.filter((s) => s.id !== id));
    await persist(items.map((m) => ({ ...m, sammlungen: (m.sammlungen || []).filter((x) => x !== id) })));
  };

  // In eine Reise übernehmen und von der Merkliste entfernen
  const moveToTrip = async (m: Merk, projectId: string) => {
    const dest = m.destId ? DESTINATIONS.find((d) => d.id === m.destId) : undefined;
    if (dest) {
      await addDestinationToTrip(dest, projectId);
    } else {
      const { data: s } = await supabase.auth.getSession();
      const art = artOf(m.art);
      const note = [m.notiz, m.von ? `Empfohlen von ${m.von}` : ""].filter(Boolean).join(" · ");
      const data = art.section === "unterkunft"
        ? { station: m.ort || m.name, name: m.name, extras: note }
        : { name: m.name, type: art.label, group: m.ort || "Allgemein", context: m.ort || "", note, rating: "" };
      const { error } = await supabase.from("items").insert({ project_id: projectId, section: art.section, position: 0, created_by: s.session?.user?.id ?? null, data });
      if (error) throw error;
    }
    await remove(m.id);
  };

  const uploadImage = async (file: File): Promise<string> => {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user?.id;
    if (!userId) throw new Error("Nicht angemeldet");
    const blob = await resizeImage(file, 1400);
    const path = `${userId}/merk-${Date.now()}.jpg`;
    const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, blob, { upsert: true, contentType: "image/jpeg" });
    if (error) throw error;
    return supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl;
  };

  return { items, sammlungen, loaded, add, update, remove, isSavedDest, toggleDest, addSammlung, removeSammlung, moveToTrip, uploadImage };
}
