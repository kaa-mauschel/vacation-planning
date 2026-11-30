"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabaseClient";
import { useItems } from "./useItems";
import { loadProfiles, type Profile } from "./profiles";
import { cacheGet, cacheSet } from "./offline";
import { SECTIONS } from "./types";

// Eine Personenliste pro Reise – genutzt von Kosten, Packliste, Ausgleich & Co.
// Besteht aus
//  - Mitreisenden mit Konto (beigetreten per Einladungscode, Name aus dem Profil)
//  - weiteren Personen ohne Konto (z. B. Kinder), gespeichert im Bereich "person"
//    der Reise (dort liegen auch Farbe/Emoji je Person aus der Packliste).

export type TripPerson = { name: string; member: boolean; profile?: Profile; itemId?: string };

export function useTripPeople(projectId: string) {
  const { items, addItem, updateItem, deleteItem } = useItems(projectId, SECTIONS.PERSON);
  const [members, setMembers] = useState<Profile[]>(() => cacheGet<Profile[]>(`members:${projectId}`) || []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data, error } = await supabase.from("project_members").select("user_id").eq("project_id", projectId);
      if (error || !data) return; // offline: gespeicherten Stand behalten
      const ids = data.map((r: any) => r.user_id).filter(Boolean);
      const map = await loadProfiles(ids);
      const list = ids.map((id: string) => map[id] || { id, display_name: null, avatar_url: null });
      if (!alive) return;
      setMembers(list);
      cacheSet(`members:${projectId}`, list);
    })();
    return () => { alive = false; };
  }, [projectId]);

  const people = useMemo<TripPerson[]>(() => {
    const out: TripPerson[] = [];
    const seen = new Set<string>();
    members.forEach((m) => {
      const n = m.display_name?.trim();
      if (n && !seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); out.push({ name: n, member: true, profile: m }); }
    });
    items.forEach((it) => {
      const n = String(it.data.name || "").trim();
      if (!n || it.data.removed) return;
      const existing = out.find((p) => p.name.toLowerCase() === n.toLowerCase());
      if (existing) { existing.itemId = it.id; return; }
      seen.add(n.toLowerCase());
      out.push({ name: n, member: false, itemId: it.id });
    });
    return out.sort((a, b) => Number(b.member) - Number(a.member) || a.name.localeCompare(b.name, "de"));
  }, [members, items]);

  const addPerson = async (name: string) => {
    const n = name.trim();
    if (!n) return;
    const existing = items.find((it) => String(it.data.name || "").trim().toLowerCase() === n.toLowerCase());
    if (existing) { if (existing.data.removed) await updateItem(existing.id, { ...existing.data, removed: false }); return; }
    if (people.some((p) => p.name.toLowerCase() === n.toLowerCase())) return;
    await addItem({ name: n });
  };

  // Entfernen behält Farbe/Emoji (falls die Person wieder hinzugefügt wird)
  const removePerson = async (p: TripPerson) => {
    if (p.member || !p.itemId) return;
    const it = items.find((x) => x.id === p.itemId);
    if (!it) return;
    if (it.data.color || it.data.emoji) await updateItem(it.id, { ...it.data, removed: true });
    else await deleteItem(it.id);
  };

  return { people, names: people.map((p) => p.name), members, addPerson, removePerson };
}
