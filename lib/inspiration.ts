"use client";

import { useEffect, useState } from "react";
import type { SpotName } from "@/components/Illustrations";

// Inspirationen für "Für dich entdeckt". Sie sind fest hinterlegt (keine Datenbank nötig)
// und nutzen die mitgelieferten Fotos. Ein Tipp auf den Pfeil legt daraus direkt eine
// neue Reise an – mit passendem Namen, Symbol und Titelbild.
export type Inspiration = {
  id: string;
  title: string;
  meta: string;
  label: "Top Tipp" | "Beliebt" | "Geheimtipp";
  image: string;
  emoji: string;
  spot: SpotName;
};

export const INSPIRATIONS: Inspiration[] = [
  { id: "plitvice", title: "Wasserfälle der Plitvicer Seen", meta: "3 Tage · Natur & Wandern", label: "Top Tipp", image: "/covers/wasserfall-see.jpg", emoji: "🎒", spot: "natur" },
  { id: "blaues-auge", title: "Das Blaue Auge in Albanien", meta: "2 Tage · Natur & Abenteuer", label: "Geheimtipp", image: "/covers/blaues-auge.jpg", emoji: "🚐", spot: "roadtrip" },
  { id: "sup", title: "Mit dem SUP durch glasklare Buchten", meta: "7 Tage · Strand & Aktiv", label: "Beliebt", image: "/covers/sup-bucht.jpg", emoji: "🏝️", spot: "strand" },
  { id: "buchten", title: "Türkise Buchten am Mittelmeer", meta: "7 Tage · Strand & Entspannung", label: "Beliebt", image: "/covers/bucht.jpg", emoji: "🏖️", spot: "strand" },
  { id: "pyrenaeen", title: "Wandern in den Pyrenäen", meta: "6 Tage · Natur & Berge", label: "Top Tipp", image: "/covers/bergtal.jpg", emoji: "🏔️", spot: "natur" },
  { id: "elsass", title: "Fachwerk & Genuss im Elsass", meta: "3 Tage · Stadt & Kultur", label: "Geheimtipp", image: "/covers/altstadt.jpg", emoji: "🏛️", spot: "kultur" },
];

const KEY = "urlaubsplaner-fav-inspo";

// Gemerkte Inspirationen (Herz) – pro Gerät
export function useFavoriteInspirations() {
  const [favs, setFavs] = useState<string[]>([]);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      setFavs(Array.isArray(parsed) ? parsed : []);
    } catch {}
  }, []);
  const toggle = (id: string) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };
  return { favs, toggle };
}
