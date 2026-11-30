"use client";

import { useEffect, useState } from "react";

// Persönliche Lieblingsreisen (Herz auf der Startseite) – pro Gerät gespeichert,
// damit jede:r Mitreisende eigene Favoriten hat, ohne die anderen zu beeinflussen.
const KEY = "urlaubsplaner-fav-trips";

function read(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useFavoriteTrips() {
  const [favs, setFavs] = useState<string[]>([]);
  useEffect(() => { setFavs(read()); }, []);
  const toggle = (id: string) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };
  return { favs, toggle };
}
