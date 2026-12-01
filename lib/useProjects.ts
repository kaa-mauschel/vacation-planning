"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import type { Project } from "./types";
import { defaultCover } from "./covers";
import { tripPhase } from "./trip";
import { cacheGet, cacheSet, itemsKey } from "./offline";
import { prefetchDocuments, type DocFile } from "./documents";
import type { Item } from "./types";
import { prefetchTrips } from "./useItems";

let prefetched = false;

// Alle eigenen Reisen inkl. Titelbild, Vorbereitungs-Fortschritt und Hauptziel –
// gemeinsam genutzt von Start, Meine Reisen, Merkliste und Entdecken.
export type TripInfo = {
  project: Project;
  cover: string;
  prep: { done: number; total: number };
  ziel: string; // erster Ort aus Unterkünften/Route
};

export type TripStatus = "geplant" | "planung" | "vergangen";

// Geplant = Termin steht (bevorstehend oder läuft) · In Planung = noch ohne Termin · Vergangen
export function tripStatus(p: Project): TripStatus {
  const ph = tripPhase(p.start_date, p.end_date);
  if (ph === "past") return "vergangen";
  if (ph === "none") return "planung";
  return "geplant";
}

export function useProjects(enabled: boolean) {
  const [trips, setTrips] = useState<TripInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("projects").select("*").order("created_at", { ascending: false });
    if (error) {
      // Ohne Netz: zuletzt gespeicherten Stand zeigen
      const cached = cacheGet<TripInfo[]>("trips");
      if (cached) { setTrips(cached); setError(""); }
      else setError("Deine Reisen konnten nicht geladen werden. Prüfe deine Internetverbindung.");
      setLoading(false);
      return;
    }
    const projects = (data as Project[]) || [];
    projects.sort((a, b) => {
      if (a.start_date && b.start_date) return a.start_date.localeCompare(b.start_date);
      if (a.start_date) return -1;
      if (b.start_date) return 1;
      return b.created_at.localeCompare(a.created_at);
    });
    const ids = projects.map((p) => p.id);
    const extra: Record<string, { cover?: string; done: number; total: number; ziel?: string }> = {};
    ids.forEach((id) => { extra[id] = { done: 0, total: 0 }; });
    if (ids.length) {
      const { data: rows } = await supabase
        .from("items")
        .select("project_id, section, data, position")
        .in("project_id", ids)
        .in("section", ["cover", "packliste", "vorabreise", "unterkunft", "route"]);
      (rows || []).forEach((r: any) => {
        const e = extra[r.project_id];
        if (!e) return;
        if (r.section === "cover" && r.data?.url) e.cover = r.data.url;
        if (r.section === "packliste" || r.section === "vorabreise") { e.total++; if (r.data?.checked) e.done++; }
        if (r.section === "unterkunft" && !e.ziel && r.data?.station) e.ziel = r.data.station;
        if (r.section === "route" && !e.ziel && r.data?.to) e.ziel = r.data.to;
      });
    }
    const result = projects.map((p) => ({
      project: p,
      cover: extra[p.id]?.cover || defaultCover(p.emoji),
      prep: { done: extra[p.id]?.done || 0, total: extra[p.id]?.total || 0 },
      ziel: extra[p.id]?.ziel || "",
    }));
    setTrips(result);
    cacheSet("trips", result);
    projects.forEach((p) => cacheSet(`project:${p.id}`, p));
    setError("");
    setLoading(false);
    // Einmal pro Sitzung: alle anstehenden Reisen komplett aufs Gerät holen (Offline-Modus)
    if (!prefetched) {
      prefetched = true;
      const upcoming = projects.filter((p) => tripPhase(p.start_date, p.end_date) !== "past").map((p) => p.id);
      prefetchTrips(upcoming)
        .then(() => {
          // Angehängte Tickets & Dokumente anstehender Reisen ebenfalls aufs Gerät holen
          const files = upcoming.flatMap((id) => [
            ...(cacheGet<Item[]>(itemsKey(id, "reiseinfo")) || []).flatMap((it) => (it.data?.dateien || []) as DocFile[]),
            ...(cacheGet<Item[]>(itemsKey(id, "journal")) || []).flatMap((it) => (it.data?.fotos || []) as DocFile[]).slice(0, 30),
          ]);
          return prefetchDocuments(files);
        })
        .catch(() => {});
      // Seiten der Reisen vorwärmen, damit sie auch ohne Netz starten
      if (typeof navigator !== "undefined" && navigator.serviceWorker?.controller) {
        upcoming.forEach((id) => { fetch(`/projects/${id}`, { credentials: "same-origin" }).catch(() => {}); });
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    // gespeicherten Stand sofort zeigen, dann frisch laden
    const cached = cacheGet<TripInfo[]>("trips");
    if (cached) { setTrips(cached); setLoading(false); }
    load();
  }, [enabled, load]);

  return { trips, loading, error, reload: load };
}
