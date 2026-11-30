"use client";

import { useEffect, useState } from "react";
import { supabase, STORAGE_BUCKET } from "./supabaseClient";
import { useItems } from "./useItems";
import { resizeImage } from "./profiles";
import { categoryOf } from "@/components/Illustrations";

// Titelbilder für Reisen.
// Gespeichert wird das gewählte Bild als Eintrag im Bereich "cover" der Reise
// (gleiche Tabelle wie alle anderen Inhalte) – dafür ist keine Datenbank-Änderung nötig.
// Eigene Fotos landen im vorhandenen Speicher "avatars" im Ordner der Person.

export const COVER_SECTION = "cover";

export const PRESET_COVERS = [
  { id: "wasserfall-see", label: "Wasserfälle am See", src: "/covers/wasserfall-see.jpg", thumb: "/covers/wasserfall-see-sm.jpg" },
  { id: "blaues-auge", label: "Türkiser Fluss", src: "/covers/blaues-auge.jpg", thumb: "/covers/blaues-auge-sm.jpg" },
  { id: "sup-bucht", label: "Glasklare Bucht", src: "/covers/sup-bucht.jpg", thumb: "/covers/sup-bucht-sm.jpg" },
  { id: "holzsteg", label: "Holzsteg über Seen", src: "/covers/holzsteg.jpg", thumb: "/covers/holzsteg-sm.jpg" },
  { id: "bucht", label: "Mittelmeer-Bucht", src: "/covers/bucht.jpg", thumb: "/covers/bucht-sm.jpg" },
  { id: "bergtal", label: "Bergtal", src: "/covers/bergtal.jpg", thumb: "/covers/bergtal-sm.jpg" },
  { id: "altstadt", label: "Altstadt am Kanal", src: "/covers/altstadt.jpg", thumb: "/covers/altstadt-sm.jpg" },
  { id: "see", label: "See im Frühling", src: "/covers/see.jpg", thumb: "/covers/see-sm.jpg" },
  { id: "gebirgsbach", label: "Gebirgsbach", src: "/covers/gebirgsbach.jpg", thumb: "/covers/gebirgsbach-sm.jpg" },
  { id: "wasserfall", label: "Wasserfall", src: "/covers/wasserfall.jpg", thumb: "/covers/wasserfall-sm.jpg" },
];

// Passendes Standardbild, solange noch kein eigenes Titelbild gewählt wurde
export function defaultCover(emoji: string): string {
  const cat = categoryOf(emoji);
  if (cat === "strand") return "/covers/bucht.jpg";
  if (cat === "natur") return "/covers/bergtal.jpg";
  if (cat === "stadt") return "/covers/altstadt.jpg";
  if (cat === "roadtrip") return "/covers/wasserfall.jpg";
  if (cat === "kultur") return "/covers/altstadt.jpg";
  if (cat === "wellness") return "/covers/see.jpg";
  return "/covers/gebirgsbach.jpg";
}

export function useCover(projectId: string, emoji: string) {
  const { items, addItem, updateItem } = useItems(projectId, COVER_SECTION);
  const current = items[0];
  const url: string = current?.data?.url || defaultCover(emoji);

  const setCover = async (newUrl: string) => {
    if (current) await updateItem(current.id, { ...current.data, url: newUrl });
    else await addItem({ url: newUrl });
  };

  const uploadCover = async (file: File) => {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user?.id;
    if (!userId) throw new Error("Nicht angemeldet");
    const blob = await resizeImage(file, 1600);
    const path = `${userId}/cover-${projectId}-${Date.now()}.jpg`;
    const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, blob, { upsert: true, contentType: "image/jpeg" });
    if (error) throw error;
    const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    await setCover(pub.publicUrl);
  };

  return { url, isCustom: !!current, setCover, uploadCover };
}

// Titelbilder mehrerer Reisen auf einmal (für die Startseite)
export function useCovers(projectIds: string[]) {
  const [covers, setCovers] = useState<Record<string, string>>({});
  const key = projectIds.join(",");
  useEffect(() => {
    if (projectIds.length === 0) return;
    supabase
      .from("items")
      .select("project_id, data")
      .eq("section", COVER_SECTION)
      .in("project_id", projectIds)
      .then(({ data }) => {
        const map: Record<string, string> = {};
        (data || []).forEach((row: any) => { if (row.data?.url) map[row.project_id] = row.data.url; });
        setCovers(map);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return covers;
}
