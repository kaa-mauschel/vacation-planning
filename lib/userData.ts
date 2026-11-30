"use client";

import { supabase } from "./supabaseClient";
import { cacheGet, cacheSet, isNetworkError } from "./offline";

// Persönliche Daten (Merkliste, Sammlungen, Präferenzen) – an genau einer Stelle.
//
// Bevorzugt in der Tabelle "user_data" (siehe supabase/2026-12-user-data.sql).
// Solange es die Tabelle noch nicht gibt, wird wie bisher in den Kontodaten
// (user_metadata) gespeichert, damit die App ohne Unterbrechung weiterläuft.
// Gibt es die Tabelle, werden vorhandene Kontodaten einmalig dorthin übernommen
// und aus dem Login-Token entfernt.

export type UserData = { merkliste: any[]; sammlungen: any[]; praeferenzen: Record<string, any> };
type Field = keyof UserData;

let cache: Promise<{ data: UserData; useTable: boolean; userId: string | null }> | null = null;

const META_KEYS: Record<Field, string> = { merkliste: "merkliste", sammlungen: "merkSammlungen", praeferenzen: "praeferenzen" };

async function loadOnce() {
  // getSession liest lokal (funktioniert auch offline); getUser holt aktuelle Kontodaten
  const { data: sess } = await supabase.auth.getSession();
  const { data: u, error: userErr } = await supabase.auth.getUser();
  const user = u.user || sess.session?.user || null;
  if (userErr && isNetworkError(userErr)) {
    const cached = cacheGet<UserData>("userdata");
    if (cached) return { data: cached, useTable: true, userId: user?.id || null };
  }
  const meta = user?.user_metadata || {};
  const fromMeta: UserData = {
    merkliste: Array.isArray(meta.merkliste) ? meta.merkliste : [],
    sammlungen: Array.isArray(meta.merkSammlungen) ? meta.merkSammlungen : [],
    praeferenzen: meta.praeferenzen && typeof meta.praeferenzen === "object" ? meta.praeferenzen : {},
  };
  // frühere "Traumziele" an die Merkliste anhängen (falls noch vorhanden)
  const traum = Array.isArray(meta.traumziele) ? meta.traumziele : [];
  if (!user) return { data: fromMeta, useTable: false, userId: null };

  const { data: row, error } = await supabase.from("user_data").select("merkliste, sammlungen, praeferenzen").eq("user_id", user.id).maybeSingle();
  if (error) {
    // Tabelle (noch) nicht vorhanden -> wie bisher mit Kontodaten arbeiten
    return { data: { ...fromMeta, merkliste: [...fromMeta.merkliste, ...traum.map((t: any) => ({ __traum: true, ...t }))] }, useTable: false, userId: user.id };
  }
  if (row) { cacheSet("userdata", row); return { data: row as UserData, useTable: true, userId: user.id }; }

  // Erste Nutzung der Tabelle: vorhandene Kontodaten übernehmen …
  const initial: UserData = { ...fromMeta, merkliste: [...fromMeta.merkliste, ...traum.map((t: any) => ({ __traum: true, ...t }))] };
  const { error: insErr } = await supabase.from("user_data").insert({ user_id: user.id, ...initial });
  if (insErr) return { data: initial, useTable: false, userId: user.id };
  // … und aus dem Login-Token entfernen (macht jede Anfrage wieder klein)
  if (meta.merkliste || meta.merkSammlungen || meta.praeferenzen || meta.traumziele) {
    await supabase.auth.updateUser({ data: { merkliste: null, merkSammlungen: null, praeferenzen: null, traumziele: null } });
  }
  return { data: initial, useTable: true, userId: user.id };
}

export function loadUserData() {
  if (!cache) cache = loadOnce();
  return cache.then((c) => c.data);
}

// Nach Ab-/Anmelden neu laden
supabase.auth.onAuthStateChange((event) => { if (event === "SIGNED_IN" || event === "SIGNED_OUT") cache = null; });

export async function saveUserField<F extends Field>(field: F, value: UserData[F]) {
  if (!cache) cache = loadOnce();
  const c = await cache;
  c.data = { ...c.data, [field]: value };
  cacheSet("userdata", c.data);
  if (c.useTable && c.userId) {
    const { error } = await supabase.from("user_data").update({ [field]: value, updated_at: new Date().toISOString() }).eq("user_id", c.userId);
    if (error) throw error;
  } else {
    const { error } = await supabase.auth.updateUser({ data: { [META_KEYS[field]]: value, ...(field === "merkliste" ? { traumziele: null } : {}) } });
    if (error) throw error;
  }
}
