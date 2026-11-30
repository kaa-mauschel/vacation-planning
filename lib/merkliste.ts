"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import type { SpotName } from "@/components/Illustrations";

// Persönliche Merkliste: Empfehlungen, die (noch) zu keiner Reise gehören –
// z. B. ein Restaurant-Tipp von Freunden. Wie die Traumziele im eigenen Konto
// gespeichert (user_metadata), also auf allen Geräten gleich, nur für dich sichtbar.
// Später lässt sich ein Eintrag per Knopfdruck in eine Reise übernehmen.

export type Merk = {
  id: string;
  name: string;
  art: MerkArt;
  ort?: string;
  von?: string;   // empfohlen von
  notiz?: string;
  created: string;
};

export type MerkArt = "essen" | "aktivitaet" | "mustdo" | "umgebung";

// Art -> Bereich in der Reise (gleiche Abschnitte wie in "Entdecken")
export const MERK_ARTEN: { id: MerkArt; label: string; spot: SpotName; tab: string }[] = [
  { id: "essen", label: "Essen & Trinken", spot: "essen", tab: "essen" },
  { id: "aktivitaet", label: "Aktivität", spot: "ideen", tab: "aktivitaeten" },
  { id: "mustdo", label: "Must-Do", spot: "mustdo", tab: "mustdo" },
  { id: "umgebung", label: "Ort / Umgebung", spot: "umgebung", tab: "umgebung" },
];

export function useMerkliste() {
  const [items, setItems] = useState<Merk[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const list = data.user?.user_metadata?.merkliste;
      setItems(Array.isArray(list) ? list : []);
      setLoaded(true);
    });
  }, []);

  const persist = async (next: Merk[]) => {
    setItems(next);
    const { error } = await supabase.auth.updateUser({ data: { merkliste: next } });
    if (error) throw error;
  };

  const add = (m: Omit<Merk, "id" | "created">) =>
    persist([{ ...m, id: Math.random().toString(36).slice(2, 10), created: new Date().toISOString() }, ...items]);
  const update = (id: string, patch: Partial<Merk>) => persist(items.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const remove = (id: string) => persist(items.filter((m) => m.id !== id));

  // In eine Reise übernehmen: legt den Eintrag im passenden Bereich der Reise an
  // (gleiches Format wie dort von Hand angelegte Einträge) und entfernt ihn von der Merkliste.
  const moveToTrip = async (m: Merk, projectId: string) => {
    const { data: s } = await supabase.auth.getSession();
    const note = [m.notiz, m.von ? `Empfohlen von ${m.von}` : ""].filter(Boolean).join(" · ");
    const { error } = await supabase.from("items").insert({
      project_id: projectId,
      section: m.art,
      position: 0,
      created_by: s.session?.user?.id ?? null,
      data: { name: m.name, type: "", group: m.ort || "Allgemein", context: m.ort || "", note, rating: "" },
    });
    if (error) throw error;
    await remove(m.id);
  };

  return { items, loaded, add, update, remove, moveToTrip };
}
