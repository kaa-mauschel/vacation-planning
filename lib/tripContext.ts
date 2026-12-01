"use client";

import { supabase } from "./supabaseClient";
import { cacheGet, itemsKey } from "./offline";
import { loadUserData } from "./userData";
import { prefsForAi } from "./personalize";
import type { Item, Project } from "./types";

// Fasst eine Reise kompakt als Text zusammen – Grundlage für den KI-Assistenten.
const SECTIONS = ["unterkunft", "route", "mustdo", "aktivitaet", "essen", "tagesplan", "reiseinfo", "kosten", "person", "packliste"];

export async function loadTripItems(projectId: string): Promise<Item[]> {
  const { data, error } = await supabase.from("items").select("*").eq("project_id", projectId).in("section", SECTIONS);
  if (!error && data) return data as Item[];
  return SECTIONS.flatMap((s) => cacheGet<Item[]>(itemsKey(projectId, s)) || []);
}

export async function buildTripContext(project: Project, items: Item[]): Promise<string> {
  const by = (s: string) => items.filter((i) => i.section === s);
  const prefs = (await loadUserData().catch(() => null))?.praeferenzen || {};
  const L: string[] = [];
  L.push(`Reise: ${project.name}${project.start_date ? ` (${project.start_date} bis ${project.end_date || "?"})` : " (noch ohne Termin)"}`);
  const people = by("person").map((p) => p.data.name).filter(Boolean);
  if (people.length) L.push(`Mitreisende ohne Konto: ${people.join(", ")}`);
  const v = prefsForAi(prefs);
  if (v) L.push(`Vorlieben: ${v}`);
  const stays = by("unterkunft");
  if (stays.length) L.push("Unterkünfte:\n" + stays.map((s) => `- ${s.data.station}${s.data.name ? ` (${s.data.name})` : ""}: ${s.data.von || "?"} bis ${s.data.bis || "?"}${s.data.verpflegung ? `, ${s.data.verpflegung}` : ""}`).join("\n"));
  const route = by("route").sort((a, b) => a.position - b.position);
  if (route.length) L.push("Route:\n" + route.map((r) => `- ${r.data.date || ""} ${r.data.from} → ${r.data.to} ${r.data.km || ""} ${r.data.h || ""}`.trim()).join("\n"));
  const hl = (s: string, label: string) => {
    const list = by(s);
    if (list.length) L.push(`${label}:\n` + list.map((i) => `- ${i.data.name}${i.data.group ? ` (${i.data.group})` : ""}${i.data.favorite ? " ♥" : ""}${i.data.done ? " ✓ erledigt" : ""}${i.data.note ? ` – ${String(i.data.note).slice(0, 80)}` : ""}`).join("\n"));
  };
  hl("mustdo", "Sehenswert");
  hl("aktivitaet", "Ausflüge & Aktivitäten");
  hl("essen", "Essen & Trinken");
  const all = [...by("mustdo"), ...by("aktivitaet"), ...by("essen")];
  const plan = by("tagesplan").sort((a, b) => `${a.data.date}${String(a.data.order ?? 99).padStart(3, "0")}${a.data.time || ""}`.localeCompare(`${b.data.date}${String(b.data.order ?? 99).padStart(3, "0")}${b.data.time || ""}`));
  if (plan.length) L.push("Tagesplan:\n" + plan.map((p) => `- ${p.data.date} ${p.data.time || ""} ${all.find((x) => x.id === p.data.ref?.id)?.data.name || p.data.title || p.data.note || ""}`.replace(/\s+/g, " ")).join("\n"));
  const infos = by("reiseinfo").filter((i) => i.data.datum);
  if (infos.length) L.push("Buchungen:\n" + infos.map((i) => `- ${i.data.typ}: ${i.data.titel || `${i.data.von || ""} → ${i.data.nach || ""}`} am ${i.data.datum} ${i.data.zeit || ""}`).join("\n"));
  const kosten = by("kosten");
  if (kosten.length) L.push(`Kosten bisher: ${Math.round(kosten.filter((k) => !k.data.geplant).reduce((s, k) => s + (Number(k.data.betrag) || 0), 0))} € bezahlt, ${Math.round(kosten.filter((k) => k.data.geplant).reduce((s, k) => s + (Number(k.data.betrag) || 0), 0))} € geplant`);
  const pack = by("packliste");
  if (pack.length) L.push(`Packliste: ${pack.filter((p) => p.data.checked).length}/${pack.length} gepackt`);
  return L.join("\n\n");
}
