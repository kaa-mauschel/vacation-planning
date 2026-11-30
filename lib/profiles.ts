"use client";

import { useEffect, useState } from "react";
import { supabase, STORAGE_BUCKET } from "./supabaseClient";

const NAME_CACHE_KEY = "urlaubsplaner-display-name";
const AVATAR_CACHE_KEY = "urlaubsplaner-avatar-url";

export type Profile = { id: string; display_name: string | null; avatar_url: string | null };

// Lokaler Schnellzugriff (damit z. B. die Begrüßung sofort da ist, ohne auf die
// Datenbank warten zu müssen) – die Datenbank (Tabelle "profiles") ist aber die
// eigentliche Quelle, damit andere Mitreisende Name/Bild sehen können.
export function getCachedName(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(NAME_CACHE_KEY) || "";
}
export function getCachedAvatar(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(AVATAR_CACHE_KEY) || "";
}

function setCache(name: string, avatarUrl: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(NAME_CACHE_KEY, name);
  window.localStorage.setItem(AVATAR_CACHE_KEY, avatarUrl);
  window.dispatchEvent(new Event("profile-changed"));
}

// Lädt das eigene Profil aus der Datenbank (legt beim ersten Mal keins an – das
// passiert erst, wenn wirklich ein Name gespeichert wird).
export async function loadMyProfile(userId: string): Promise<Profile | null> {
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (data) setCache(data.display_name || "", data.avatar_url || "");
  return data as Profile | null;
}

export async function saveMyName(userId: string, name: string) {
  const trimmed = name.trim();
  const { error } = await supabase.from("profiles").upsert({ id: userId, display_name: trimmed, updated_at: new Date().toISOString() });
  if (error) throw error;
  setCache(trimmed, getCachedAvatar());
}

// Lädt ein Bild in den "avatars"-Speicherbereich hoch (verkleinert es vorher im Browser
// auf max. 256x256, damit nichts Riesiges hochgeladen wird) und speichert die URL im Profil.
export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const resized = await resizeImage(file, 256);
  const path = `${userId}/avatar.jpg`;
  const { error: uploadError } = await supabase.storage.from(STORAGE_BUCKET).upload(path, resized, {
    upsert: true,
    contentType: "image/jpeg",
  });
  if (uploadError) throw uploadError;
  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  const url = `${data.publicUrl}?t=${Date.now()}`; // Cache-Buster, falls dasselbe Bild ersetzt wird
  const { error: profileErr } = await supabase.from("profiles").upsert({ id: userId, avatar_url: url, updated_at: new Date().toISOString() });
  if (profileErr) throw profileErr;
  setCache(getCachedName(), url);
  return url;
}

export function resizeImage(file: File, maxSize: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = () => {
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        if (!ctx) { reject(new Error("Canvas nicht verfügbar")); return; }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Konnte Bild nicht verarbeiten"))), "image/jpeg", 0.85);
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Holt Profile mehrerer Nutzer:innen auf einmal (z. B. für die Mitreisenden-Liste)
export async function loadProfiles(userIds: string[]): Promise<Record<string, Profile>> {
  if (userIds.length === 0) return {};
  const { data } = await supabase.from("profiles").select("*").in("id", userIds);
  const map: Record<string, Profile> = {};
  (data || []).forEach((p: any) => { map[p.id] = p; });
  return map;
}

export function useDisplayName(): string {
  const [name, setName] = useState("");
  useEffect(() => {
    setName(getCachedName());
    const handler = () => setName(getCachedName());
    window.addEventListener("profile-changed", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("profile-changed", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return name;
}

export function useMyAvatar(): string {
  const [avatar, setAvatar] = useState("");
  useEffect(() => {
    setAvatar(getCachedAvatar());
    const handler = () => setAvatar(getCachedAvatar());
    window.addEventListener("profile-changed", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("profile-changed", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return avatar;
}
