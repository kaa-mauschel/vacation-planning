"use client";

import { supabase } from "./supabaseClient";

// Einmalige Datenumzüge je Reise (gefahrlos mehrfach ausführbar):
// - "Umgebung" ist jetzt Teil von "Ausflüge & Aktivitäten"
// - "Tipps" sind jetzt Notizen unter "Buchungen & Infos"
export async function migrateTrip(projectId: string) {
  const flag = `up-migrated-2:${projectId}`;
  try { if (window.localStorage.getItem(flag)) return false; } catch {}
  if (!navigator.onLine) return false;
  let changed = false;
  const { data: umg, error: e1 } = await supabase.from("items").update({ section: "aktivitaet" }).eq("project_id", projectId).eq("section", "umgebung").select("id");
  if (e1) return false;
  if (umg?.length) changed = true;
  const { data: tipps, error: e2 } = await supabase.from("items").select("*").eq("project_id", projectId).eq("section", "tipp");
  if (e2) return false;
  if (tipps?.length) {
    const { error } = await supabase.from("items").insert(tipps.map((t: any, i: number) => ({
      project_id: projectId, section: "reiseinfo", position: 100 + i, created_by: t.created_by,
      data: { typ: "notiz", titel: t.data?.title || "Tipp", details: t.data?.text || "" },
    })));
    if (error) return false;
    await supabase.from("items").delete().in("id", tipps.map((t: any) => t.id));
    changed = true;
  }
  try { window.localStorage.setItem(flag, "1"); } catch {}
  return changed;
}
