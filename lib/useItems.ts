"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { supabase, DB_SCHEMA } from "./supabaseClient";
import type { Item } from "./types";
import { cacheGet, cacheSet, itemsKey, sortItems, isNetworkError, enqueue, applyPending, newId, SYNCED_EVENT } from "./offline";

// Lädt alle Items einer Section eines Projekts und hält sie live synchron:
// Wenn ein Mitreisender etwas ändert, aktualisiert sich die Liste bei dir automatisch.
//
// Änderungen werden "optimistisch" angezeigt: Ein Häkchen oder ein neuer Eintrag ist
// sofort sichtbar, während im Hintergrund gespeichert wird.
//
// Offline: Die Liste wird auf dem Gerät gespeichert und sofort angezeigt. Ohne Netz
// werden Änderungen in einer Warteschlange gemerkt und später automatisch hochgeladen
// (siehe lib/offline.ts). Nur echte Fehler (z. B. fehlende Berechtigung) setzen `error`.
export function useItems(projectId: string, section: string) {
  const key = itemsKey(projectId, section);
  const [items, setItemsState] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Eindeutige ID pro Hook-Nutzung, damit zwei Komponenten, die gleichzeitig dieselbe
  // project/section abfragen, keine Kanalnamen-Kollision bei Supabase Realtime auslösen.
  const instanceId = useRef(Math.random().toString(36).slice(2));

  // Zustand + Gerätespeicher gemeinsam aktualisieren
  const setItems = useCallback((updater: (prev: Item[]) => Item[]) => {
    setItemsState((prev) => {
      const next = updater(prev);
      cacheSet(key, next);
      return next;
    });
  }, [key]);

  const reload = useCallback(async () => {
    const { data, error } = await supabase
      .from("items")
      .select("*")
      .eq("project_id", projectId)
      .eq("section", section)
      .order("position", { ascending: true })
      .order("created_at", { ascending: false });
    if (!error && data) {
      const merged = applyPending(data as Item[], projectId, section);
      setItemsState(merged);
      cacheSet(key, merged);
    }
    setLoading(false);
  }, [projectId, section, key]);

  useEffect(() => {
    // Sofort den gespeicherten Stand zeigen (auch ohne Netz), dann frisch laden
    const cached = cacheGet<Item[]>(key);
    if (cached) { setItemsState(applyPending(cached, projectId, section)); setLoading(false); }
    reload();

    const channel = supabase
      .channel(`items-${projectId}-${section}-${instanceId.current}`)
      .on(
        "postgres_changes",
        { event: "*", schema: DB_SCHEMA, table: "items", filter: `project_id=eq.${projectId}` },
        (payload) => {
          const row = (payload.new && (payload.new as Item).id ? payload.new : payload.old) as Item;
          // Bei DELETE liefert Supabase ohne "replica identity full" nur die id –
          // dann lieber neu laden, statt zu raten.
          if (row?.section && row.section !== section) return;
          reload();
        }
      )
      .subscribe();

    // Nach dem Abgleich offline gemachter Änderungen frisch laden
    const onSynced = () => reload();
    window.addEventListener(SYNCED_EVENT, onSynced);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener(SYNCED_EVENT, onSynced);
    };
  }, [projectId, section, reload, key]);

  const fail = async (message: string) => {
    setError(message);
    await reload();
  };

  const currentUserId = async () => {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? null;
  };

  const addItems = async (list: Record<string, any>[], position = 0) => {
    if (list.length === 0) return;
    const userId = await currentUserId();
    const now = new Date().toISOString();
    // ID schon hier vergeben: der Eintrag ist sofort "echt" – auch offline
    const rows: Item[] = list.map((data) => ({ id: newId(), project_id: projectId, section, data, position, created_by: userId, created_at: now, updated_at: now }));
    setItems((prev) => [...rows, ...prev]);
    const insertRows = rows.map(({ id, project_id, section: sec, data, position: pos, created_by }) => ({ id, project_id, section: sec, data, position: pos, created_by }));
    const { error } = await supabase.from("items").insert(insertRows);
    if (error && isNetworkError(error)) { enqueue({ kind: "insert", rows: insertRows }); setError(null); return; }
    if (error) return fail("Konnte nicht gespeichert werden. Bitte nochmal versuchen.");
    setError(null);
    await reload();
  };

  const addItem = (data: Record<string, any>, position = 0) => addItems([data], position);

  const updateItem = async (id: string, data: Record<string, any>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, data } : it)));
    const { error } = await supabase.from("items").update({ data }).eq("id", id);
    if (error && isNetworkError(error)) { enqueue({ kind: "update", rowId: id, data, project_id: projectId, section }); setError(null); return; }
    if (error) return fail("Änderung konnte nicht gespeichert werden.");
    setError(null);
  };

  const deleteItem = async (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    const { error } = await supabase.from("items").delete().eq("id", id);
    if (error && isNetworkError(error)) { enqueue({ kind: "delete", rowId: id, project_id: projectId, section }); setError(null); return; }
    if (error) return fail("Löschen hat nicht geklappt.");
    setError(null);
  };

  return { items, loading, error, addItem, addItems, updateItem, deleteItem, reload };
}

// Alle Listen mehrerer Reisen auf einmal aufs Gerät holen (für den Offline-Modus)
export async function prefetchTrips(projectIds: string[]) {
  if (!projectIds.length) return;
  const { data, error } = await supabase.from("items").select("*").in("project_id", projectIds);
  if (error || !data) return;
  const groups: Record<string, Item[]> = {};
  (data as Item[]).forEach((it) => { (groups[itemsKey(it.project_id, it.section)] ||= []).push(it); });
  Object.entries(groups).forEach(([k, list]) => cacheSet(k, sortItems(list)));
}
