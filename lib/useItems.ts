"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { supabase, DB_SCHEMA } from "./supabaseClient";
import type { Item } from "./types";

// Lädt alle Items einer Section eines Projekts und hält sie live synchron:
// Wenn ein Mitreisender etwas ändert, aktualisiert sich die Liste bei dir automatisch.
//
// Änderungen werden "optimistisch" angezeigt: Ein Häkchen oder ein neuer Eintrag ist
// sofort sichtbar, während im Hintergrund gespeichert wird. Schlägt das Speichern fehl,
// wird der Stand vom Server neu geladen und `error` gesetzt.
export function useItems(projectId: string, section: string) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Eindeutige ID pro Hook-Nutzung, damit zwei Komponenten, die gleichzeitig dieselbe
  // project/section abfragen, keine Kanalnamen-Kollision bei Supabase Realtime auslösen.
  const instanceId = useRef(Math.random().toString(36).slice(2));

  const reload = useCallback(async () => {
    const { data, error } = await supabase
      .from("items")
      .select("*")
      .eq("project_id", projectId)
      .eq("section", section)
      .order("position", { ascending: true })
      .order("created_at", { ascending: false });
    if (!error && data) setItems(data as Item[]);
    setLoading(false);
  }, [projectId, section]);

  useEffect(() => {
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

    return () => {
      supabase.removeChannel(channel);
    };
  }, [projectId, section, reload]);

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
    const rows = list.map((data) => ({ project_id: projectId, section, data, position, created_by: userId }));
    // Sofort anzeigen (temporäre IDs), dann mit echten Server-Daten ersetzen
    const temp: Item[] = rows.map((r, i) => ({ ...r, id: `tmp-${Date.now()}-${i}`, created_at: now, updated_at: now }));
    setItems((prev) => [...temp, ...prev]);
    const { error } = await supabase.from("items").insert(rows);
    if (error) return fail("Konnte nicht gespeichert werden. Bitte nochmal versuchen.");
    setError(null);
    await reload();
  };

  const addItem = (data: Record<string, any>, position = 0) => addItems([data], position);

  const updateItem = async (id: string, data: Record<string, any>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, data } : it)));
    const { error } = await supabase.from("items").update({ data }).eq("id", id);
    if (error) return fail("Änderung konnte nicht gespeichert werden.");
    setError(null);
  };

  const deleteItem = async (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    const { error } = await supabase.from("items").delete().eq("id", id);
    if (error) return fail("Löschen hat nicht geklappt.");
    setError(null);
  };

  return { items, loading, error, addItem, addItems, updateItem, deleteItem, reload };
}
