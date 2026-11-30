"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import type { Project } from "./types";
import { defaultCover } from "./covers";
import { tripPhase } from "./trip";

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
      setError("Deine Reisen konnten nicht geladen werden. Prüfe deine Internetverbindung.");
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
    setTrips(projects.map((p) => ({
      project: p,
      cover: extra[p.id]?.cover || defaultCover(p.emoji),
      prep: { done: extra[p.id]?.done || 0, total: extra[p.id]?.total || 0 },
      ziel: extra[p.id]?.ziel || "",
    })));
    setError("");
    setLoading(false);
  }, []);

  useEffect(() => { if (enabled) load(); }, [enabled, load]);

  return { trips, loading, error, reload: load };
}
