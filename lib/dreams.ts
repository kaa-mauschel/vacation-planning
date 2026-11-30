"use client";

import { useEffect, useState } from "react";
import { supabase, STORAGE_BUCKET } from "./supabaseClient";
import { resizeImage } from "./profiles";
import type { SpotName } from "@/components/Illustrations";

// "Traumziele": eine persönliche Wunschliste mit Orten, die man noch bereisen möchte.
// Gespeichert wird sie in den Benutzerdaten des eigenen Kontos (Supabase Auth,
// user_metadata). Dadurch ist sie auf allen Geräten gleich und es braucht keine
// neue Tabelle. Fotos landen im selben Speicher wie Profil- und Titelbilder.

export type Dream = {
  id: string;
  name: string;
  note?: string;
  category: SpotName;
  image?: string;
  planned?: boolean; // wurde schon eine Reise daraus angelegt?
  created: string;
};

export const DREAM_CATEGORIES: { id: SpotName; label: string; emoji: string }[] = [
  { id: "strand", label: "Strand", emoji: "🏝️" },
  { id: "natur", label: "Natur", emoji: "🏔️" },
  { id: "stadt", label: "Stadt", emoji: "🏙️" },
  { id: "kultur", label: "Kultur", emoji: "🏛️" },
  { id: "roadtrip", label: "Abenteuer", emoji: "🚐" },
  { id: "wellness", label: "Wellness", emoji: "🧘" },
];

export function useDreams() {
  const [dreams, setDreams] = useState<Dream[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const list = data.user?.user_metadata?.traumziele;
      setDreams(Array.isArray(list) ? list : []);
      setLoaded(true);
    });
  }, []);

  const persist = async (next: Dream[]) => {
    setDreams(next);
    const { error } = await supabase.auth.updateUser({ data: { traumziele: next } });
    if (error) throw error;
  };

  const add = (d: Omit<Dream, "id" | "created">) =>
    persist([{ ...d, id: Math.random().toString(36).slice(2, 10), created: new Date().toISOString() }, ...dreams]);
  const update = (id: string, patch: Partial<Dream>) => persist(dreams.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const remove = (id: string) => persist(dreams.filter((d) => d.id !== id));

  const uploadImage = async (file: File): Promise<string> => {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user?.id;
    if (!userId) throw new Error("Nicht angemeldet");
    const blob = await resizeImage(file, 1400);
    const path = `${userId}/traumziel-${Date.now()}.jpg`;
    const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, blob, { upsert: true, contentType: "image/jpeg" });
    if (error) throw error;
    return supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl;
  };

  return { dreams, loaded, add, update, remove, uploadImage };
}
