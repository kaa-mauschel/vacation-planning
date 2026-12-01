"use client";

import { useState } from "react";
import Spot from "./Illustrations";
import dynamic from "next/dynamic";
import { useItems } from "@/lib/useItems";
import { useTripPeople } from "@/lib/useTripPeople";
import { rate, CURRENCIES, fmtMoney } from "@/lib/fx";
import { countryInfo } from "@/lib/countries";
import { todayISO } from "@/lib/dateUtils";
import Ausgleich, { personsOf } from "./Ausgleich";
import { STYLE, cardStyle } from "@/lib/style";
import { personStyle } from "@/lib/personStyle";
import { useCollapsed } from "@/lib/useCollapsed";
import { Plus, X, Pencil, Target, ChevronDown, ChevronUp } from "lucide-react";

const KostenChart = dynamic(() => import("./KostenChart"), { ssr: false, loading: () => <div style={{ height: 240 }} /> });

const KATEGORIEN = [
  { name: "Unterkunft", icon: "🏠" },
  { name: "Essen", icon: "🍽️" },
  { name: "Aktivität", icon: "🎢" },
  { name: "Tanken", icon: "⛽" },
  { name: "Transport", icon: "🚌" },
  { name: "Einkauf", icon: "🛒" },
  { name: "Sonstiges", icon: "📦" },
];
const iconFor = (kat: string) => KATEGORIEN.find((k) => k.name === kat)?.icon || "📦";

const EMPTY: { kategorie: string; betrag: string; ort: string; beschreibung: string; wer: string; datum: string; fuer: string[]; geplant: boolean; waehrung: string } = { kategorie: "", betrag: "", ort: "", beschreibung: "", wer: "", datum: "", fuer: [], geplant: false, waehrung: "EUR" };
const eur = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;

function fmtKurz(d: string) {
  if (!d) return "";
  return new Date(d + "T00:00:00").toLocaleDateString("de-DE", { day: "2-digit", month: "long" });
}

export default function Kosten({ projectId, startDate = null, endDate = null }: { projectId: string; startDate?: string | null; endDate?: string | null }) {
  const { items, loading, addItem, updateItem, deleteItem } = useItems(projectId, "kosten");
  const { items: unterkuenfte } = useItems(projectId, "unterkunft");
  const { items: routeItems } = useItems(projectId, "route");
  const [rates, setRates] = useState<Record<string, number | null>>({});
  // Währungen der Reiseländer zuerst anbieten
  const tripCurrencies = Array.from(new Set([...unterkuenfte.map((u) => u.data.country), ...routeItems.flatMap((r) => [r.data.toCountry, r.data.fromCountry])].map((c) => countryInfo(c)?.waehrung).filter((c): c is string => !!c && c !== "EUR")));
  const currencyList = ["EUR", ...tripCurrencies, ...CURRENCIES.filter((c) => c !== "EUR" && !tripCurrencies.includes(c))];
  const needRate = (code: string) => { if (code !== "EUR" && !(code in rates)) { setRates((r) => ({ ...r, [code]: null })); rate(code).then((v) => setRates((r) => ({ ...r, [code]: v }))); } };
  const { items: budgetItems, addItem: addBudget, updateItem: updateBudget } = useItems(projectId, "budget");
  const { people, names: tripNames } = useTripPeople(projectId);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState(EMPTY);
  const [filterOrt, setFilterOrt] = useState("");
  const [editingBudget, setEditingBudget] = useState(false);
  const { collapsed, toggle: toggleCollapsed } = useCollapsed(`collapsed-kosten-${projectId}`);
  const isCollapsed = (key: string, defaultCollapsed = false) =>
    key in collapsed ? collapsed[key] : defaultCollapsed;
  const [budgetInput, setBudgetInput] = useState("");
  const [katInput, setKatInput] = useState<Record<string, string>>({});
  const [fxErr, setFxErr] = useState("");

  if (loading) return <p style={{ color: "var(--muted)", fontSize: 14 }}>Lädt…</p>;

  const persons = personsOf(items, tripNames);
  // Für den Ausgleich zählen Mitreisende mit Konto immer mit, Personen ohne Konto (z. B. Kinder) nur, wenn sie bei Ausgaben vorkommen
  const ausgleichPersons = people.filter((p) => p.member).map((p) => p.name);
  // "Für wen": leer = für alle
  const FuerPicker = ({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) => persons.length < 2 ? null : (
    <div>
      <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 5 }}>Für wen?</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button type="button" onClick={() => onChange([])} style={{ padding: "6px 11px", borderRadius: 20, fontSize: 12.5, fontWeight: 700, border: !value.length ? "1.5px solid var(--aqua)" : "1px solid var(--line)", background: !value.length ? "var(--soft)" : "var(--field)", color: "var(--ink)" }}>Alle</button>
        {persons.map((n) => {
          const on = value.includes(n);
          return <button key={n} type="button" onClick={() => onChange(on ? value.filter((x) => x !== n) : [...value, n])} style={{ padding: "6px 11px", borderRadius: 20, fontSize: 12.5, fontWeight: 700, border: on ? "1.5px solid var(--aqua)" : "1px solid var(--line)", background: on ? "var(--soft)" : "var(--field)", color: "var(--ink)" }}>{on ? "✓ " : ""}{n}</button>;
        })}
      </div>
    </div>
  );

  const budgetItem = budgetItems[0];
  const budget = Number(budgetItem?.data?.betrag) || 0;
  const katBudget: Record<string, number> = budgetItem?.data?.kategorien || {};

  const orte = Array.from(new Set(unterkuenfte.map((it) => it.data.station).filter(Boolean)));
  const filteredItems = filterOrt ? items.filter((it) => it.data.ort === filterOrt) : items;
  // Bezahlt vs. geplant (geplante Ausgaben zählen fürs Budget, aber nicht für den Ausgleich)
  const sum = (list: typeof items) => list.reduce((s2, it) => s2 + (Number(it.data.betrag) || 0), 0);
  const paidItems = filteredItems.filter((it) => !it.data.geplant);
  const total = sum(paidItems);
  const planned = sum(filteredItems.filter((it) => it.data.geplant));
  const budgetPct = budget > 0 ? Math.min(100, (total / budget) * 100) : 0;
  const plannedPct = budget > 0 ? Math.min(100 - budgetPct, (planned / budget) * 100) : 0;

  const recent = [...items]
    .sort((a, b) => (b.data.datum || "").localeCompare(a.data.datum || "") || b.id.localeCompare(a.id))
    .slice(0, 8);

  const saveBudget = () => {
    const val = budgetInput.trim();
    const kategorien = Object.fromEntries(Object.entries(katInput).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, Number(v)]));
    if (budgetItem) updateBudget(budgetItem.id, { betrag: val, kategorien });
    else if (val || Object.keys(kategorien).length) addBudget({ betrag: val, kategorien });
    setEditingBudget(false);
  };

  // Fremdwährung: Originalbetrag + Kurs merken, gerechnet wird in Euro
  const toEuro = (f: typeof EMPTY) => {
    if (!f.waehrung || f.waehrung === "EUR") { const { waehrung: _w, ...rest } = f; void _w; return { ...rest, betragOrig: undefined, kurs: undefined }; }
    const k = rates[f.waehrung];
    const orig = Number(String(f.betrag).replace(",", "."));
    if (!k || !orig) return null;
    return { ...f, betragOrig: orig, kurs: k, betrag: String(Math.round((orig / k) * 100) / 100) };
  };
  const submit = () => {
    if (!form.kategorie.trim() || !form.betrag) return;
    const data = toEuro(form);
    if (!data) { setFxErr("Wechselkurs nicht verfügbar – bitte in Euro eintragen oder später nochmal."); return; }
    setFxErr("");
    addItem(Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)));
    setForm({ ...EMPTY, waehrung: form.waehrung });
  };

  const startEdit = (it: any) => {
    setEditingId(it.id);
    if (it.data.waehrung) needRate(it.data.waehrung);
    setEditForm({
      kategorie: it.data.kategorie || "", betrag: it.data.betrag || "", ort: it.data.ort || "",
      beschreibung: it.data.beschreibung || "", wer: it.data.wer || "", datum: it.data.datum || "", fuer: it.data.fuer || [], geplant: !!it.data.geplant,
      waehrung: it.data.waehrung || "EUR", ...(it.data.waehrung && it.data.waehrung !== "EUR" && it.data.betragOrig ? { betrag: String(it.data.betragOrig) } : {}),
    });
  };

  const saveEdit = (id: string) => {
    const data = toEuro(editForm);
    if (!data) { setFxErr("Wechselkurs nicht verfügbar."); return; }
    updateItem(id, Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)));
    setEditingId(null);
  };

  const byKategorie = KATEGORIEN.map((k) => k.name).filter((k) => filteredItems.some((it) => it.data.kategorie === k) || (!filterOrt && katBudget[k]))
    .concat(Array.from(new Set(filteredItems.map((it) => it.data.kategorie).filter((k) => !KATEGORIEN.some((kk) => kk.name === k)))));

  const CategoryPicker = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {KATEGORIEN.map((k) => (
        <button
          key={k.name}
          type="button"
          onClick={() => onChange(k.name)}
          style={{
            display: "flex", alignItems: "center", gap: 5,
            padding: "6px 11px", borderRadius: 20, fontSize: 12.5, fontWeight: 600,
            border: value === k.name ? `1.5px solid ${STYLE.accent}` : "1px solid var(--line)",
            background: value === k.name ? "var(--soft)" : "var(--field)", color: value === k.name ? STYLE.accent : STYLE.ink,
          }}
        >
          <span>{k.icon}</span> {k.name}
        </button>
      ))}
    </div>
  );

  // als Funktion (nicht als Komponente), damit das Eingabefeld beim Tippen den Fokus behält
  const amountInput = (f: typeof EMPTY, set: (v: typeof EMPTY) => void) => {
    const k = rates[f.waehrung];
    const num = Number(String(f.betrag).replace(",", "."));
    return (
      <div style={{ flex: 1.3, minWidth: 0 }}>
        <div style={{ display: "flex", gap: 4 }}>
          <input placeholder={f.waehrung === "EUR" ? "€" : f.waehrung} inputMode="decimal" value={f.betrag} onChange={(e) => set({ ...f, betrag: e.target.value })} style={{ ...inputStyle, flex: 1 }} />
          <select aria-label="Währung" value={f.waehrung} onChange={(e) => { needRate(e.target.value); set({ ...f, waehrung: e.target.value }); }} style={{ ...inputStyle, width: 74, flex: "none", padding: "9px 4px" }}>
            {currencyList.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {f.waehrung !== "EUR" && <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 3 }}>{k ? (num ? `≈ ${(num / k).toLocaleString("de-DE", { maximumFractionDigits: 2 })} € (1 € = ${k.toLocaleString("de-DE")} ${f.waehrung})` : `1 € = ${k.toLocaleString("de-DE")} ${f.waehrung}`) : k === null ? "Kurs wird geladen …" : ""}</div>}
      </div>
    );
  };

  const StatusPicker = ({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) => (
    <div style={{ display: "flex", gap: 6 }}>
      {[{ v: false, l: "✓ Bezahlt" }, { v: true, l: "🕓 Geplant / noch offen" }].map((o) => (
        <button key={String(o.v)} type="button" onClick={() => onChange(o.v)} style={{ flex: 1, padding: "7px 10px", borderRadius: 20, fontSize: 12.5, fontWeight: 700, border: value === o.v ? "1.5px solid var(--aqua)" : "1px solid var(--line)", background: value === o.v ? "var(--soft)" : "var(--field)", color: "var(--ink)" }}>{o.l}</button>
      ))}
    </div>
  );

  const OrtPicker = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <select value={value} onChange={(e) => onChange(e.target.value)} style={inputStyle}>
      <option value="">Ort (optional)</option>
      {orte.map((o) => <option key={o} value={o}>{o}</option>)}
      <option value="__custom__">Anderer Ort…</option>
    </select>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <span style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 17 }}>
              <Spot name="kosten" size={38} />
              {filterOrt ? `Kosten – ${filterOrt}` : "Gesamtkosten"}
            </span>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 32, fontWeight: 800, marginTop: 8 }}>
              {total.toLocaleString("de-DE", { minimumFractionDigits: total % 1 ? 2 : 0, maximumFractionDigits: 2 })} €
            </div>
            <p style={{ fontSize: 13, color: "var(--sub)", margin: "2px 0 0" }}>
              bezahlt{planned > 0 ? <> · <b style={{ color: "var(--ink)" }}>+ {eur(planned)}</b> geplant (gesamt {eur(total + planned)})</> : ""}
              {budget > 0 && !filterOrt && <> · {total + planned >= budget ? <b style={{ color: "var(--danger)" }}>Budget überschritten</b> : `noch ${eur(budget - total - planned)} frei von ${eur(budget)}`}</>}
            </p>
          </div>
        </div>

        {budget > 0 && !filterOrt && (
          <div style={{ height: 12, background: "var(--track, var(--track))", borderRadius: 99, marginTop: 14, overflow: "hidden" }}>
            <div style={{ display: "flex", height: "100%" }}>
              <div style={{ height: "100%", width: `${budgetPct}%`, background: `linear-gradient(90deg, ${STYLE.accent}, var(--good2, var(--good2)))`, transition: "width 0.3s" }} />
              <div style={{ height: "100%", width: `${plannedPct}%`, background: `repeating-linear-gradient(45deg, color-mix(in srgb, ${STYLE.accent} 55%, transparent) 0 6px, transparent 6px 10px)`, transition: "width 0.3s" }} />
            </div>
          </div>
        )}

        {editingBudget ? (
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", gap: 6 }}>
              <input placeholder="Gesamtbudget in €" type="number" value={budgetInput} onChange={(e) => setBudgetInput(e.target.value)} style={{ ...inputStyle, flex: 1 }} autoFocus />
              <button onClick={saveBudget} style={{ padding: "0 16px", borderRadius: 9, border: "none", background: "var(--primary)", color: "var(--primary-t)", fontSize: 12.5, fontWeight: 700 }}>OK</button>
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>Optional je Kategorie</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              {KATEGORIEN.map((k) => (
                <label key={k.name} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
                  <span style={{ width: 22 }}>{k.icon}</span>
                  <input type="number" placeholder={k.name} value={katInput[k.name] || ""} onChange={(e) => setKatInput({ ...katInput, [k.name]: e.target.value })} style={{ ...inputStyle, padding: "7px 9px" }} />
                </label>
              ))}
            </div>
          </div>
        ) : (
          <button
            onClick={() => { setBudgetInput(budget ? String(budget) : ""); setKatInput(Object.fromEntries(Object.entries(katBudget).map(([k, v]) => [k, String(v)]))); setEditingBudget(true); }}
            style={{ display: "flex", alignItems: "center", gap: 5, background: "none", border: "none", color: "var(--muted)", fontSize: 12, marginTop: 10, padding: 0 }}
          >
            <Target size={12} /> {budget > 0 ? "Budget ändern" : "Budget festlegen (optional)"}
          </button>
        )}

        {orte.length > 0 && (
          <select value={filterOrt} onChange={(e) => setFilterOrt(e.target.value)} style={{ ...inputStyle, marginTop: 12 }}>
            <option value="">Alle Unterkünfte</option>
            {orte.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        )}
      </div>

      {!filterOrt && total > 0 && (() => {
        // Kosten pro Person und Tag + Prognose bis Reiseende
        const persons = Math.max(1, people.length || personsOf(items, []).length);
        const today = todayISO();
        const days = (a: string, b: string) => Math.round((new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / 86400000) + 1;
        const tripDays = startDate && endDate ? days(startDate, endDate) : 0;
        const ongoing = startDate && endDate && today >= startDate && today <= endDate;
        const elapsed = ongoing ? days(startDate!, today) : tripDays;
        const paid = items.filter((it) => !it.data.geplant);
        const during = paid.filter((it) => it.data.datum && startDate && endDate && it.data.datum >= startDate && it.data.datum <= endDate);
        const duringSum = sum(during);
        const fixed = total - duringSum; // vorab bezahlt (Flüge, Hotels …)
        const perDay = elapsed ? duringSum / elapsed : 0;
        const forecast = ongoing ? fixed + planned + perDay * tripDays : total + planned;
        const ppd = tripDays ? (ongoing ? forecast : total + planned) / tripDays / persons : 0;
        const box = { padding: "10px 8px", borderRadius: 14, background: "var(--bg2)", textAlign: "center" } as const;
        return (
          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 10 }}>📈 Pro Person & Prognose</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
              <div style={box}><div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 17 }}>{eur((total + planned) / persons)}</div><div style={{ fontSize: 11.5, color: "var(--muted)", fontWeight: 700 }}>pro Person</div></div>
              <div style={box}><div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 17 }}>{ppd ? eur(ppd) : "–"}</div><div style={{ fontSize: 11.5, color: "var(--muted)", fontWeight: 700 }}>pro Person & Tag</div></div>
              <div style={box}><div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 17, color: budget && forecast > budget ? "var(--danger)" : "var(--ink)" }}>{eur(forecast)}</div><div style={{ fontSize: 11.5, color: "var(--muted)", fontWeight: 700 }}>{ongoing ? "Prognose gesamt" : "gesamt inkl. geplant"}</div></div>
            </div>
            <p style={{ fontSize: 12.5, color: "var(--sub)", margin: "10px 0 0", lineHeight: 1.45 }}>
              {ongoing
                ? <>Unterwegs gebt ihr bisher ca. <b>{eur(perDay)}</b> pro Tag aus. {budget ? (forecast > budget ? <>Bei diesem Tempo liegt ihr am Ende <b style={{ color: "var(--danger)" }}>{eur(forecast - budget)} über</b> dem Budget.</> : <>Bei diesem Tempo bleiben am Ende ca. <b>{eur(budget - forecast)}</b> vom Budget übrig.</>) : "Lege ein Budget fest, um zu sehen, ob ihr im Rahmen bleibt."}</>
                : `${persons} ${persons === 1 ? "Person" : "Personen"}${tripDays ? ` · ${tripDays} Tage` : ""}. Während der Reise rechnet die App hier eine Prognose aus euren Tagesausgaben.`}
            </p>
          </div>
        );
      })()}

      {items.length > 0 && orte.length > 0 && (
        <div style={cardStyle}>
          <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 10 }}>Kosten nach Unterkunft & Art</div>
          <KostenChart items={items} orte={orte} kategorien={KATEGORIEN.map((k) => k.name)} />
        </div>
      )}

      {recent.length > 0 && !filterOrt && (
        <div style={cardStyle}>
          <button
            onClick={() => toggleCollapsed("recent")}
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer" }}
          >
            <span style={{ fontWeight: 700, fontSize: 14.5 }}>🧾 Letzte Ausgaben</span>
            {isCollapsed("recent", true) ? <ChevronDown size={16} color="var(--muted)" /> : <ChevronUp size={16} color="var(--muted)" />}
          </button>
          {!isCollapsed("recent", true) && (
          <div style={{ marginTop: 4 }}>
            {recent.map((it) => (
              <div key={it.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 0", borderBottom: "1px solid var(--rowline, #F1EBDC)", fontSize: 14 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--stat, #F3EEDF)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>
                  {iconFor(it.data.kategorie)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{it.data.beschreibung || it.data.kategorie}</div>
                  {(it.data.wer || it.data.datum) && (
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>
                      {it.data.wer}{it.data.wer && it.data.datum ? " · " : ""}{fmtKurz(it.data.datum)}
                    </div>
                  )}
                </div>
                <b style={{ fontFamily: "var(--font-display)", fontSize: 15 }}>{Number(it.data.betrag).toLocaleString("de-DE")} €</b>
              </div>
            ))}
          </div>
          )}
        </div>
      )}

      {byKategorie.map((kat) => {
        const katItems = filteredItems.filter((it) => it.data.kategorie === kat);
        const katTotal = katItems.reduce((s2, it) => s2 + (Number(it.data.betrag) || 0), 0);
        const kb = !filterOrt ? katBudget[kat] || 0 : 0;
        return (
          <div key={kat} style={cardStyle}>
            <button
              onClick={() => toggleCollapsed(`kat-${kat}`)}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", marginBottom: isCollapsed(`kat-${kat}`) ? 0 : 8, background: "none", border: "none", padding: 0, cursor: "pointer" }}
            >
              <span style={{ fontWeight: 700, fontSize: 14.5 }}>{iconFor(kat)} {kat}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontFamily: "inherit", fontSize: 13, color: kb && katTotal > kb ? "var(--danger)" : "var(--sub)", fontWeight: kb && katTotal > kb ? 800 : 400 }}>{katTotal.toLocaleString("de-DE")} €{kb ? ` / ${kb.toLocaleString("de-DE")} €` : ""}</span>
                {isCollapsed(`kat-${kat}`) ? <ChevronDown size={15} color="var(--muted)" /> : <ChevronUp size={15} color="var(--muted)" />}
              </span>
            </button>
            {kb > 0 && (
              <div style={{ height: 6, background: "var(--track)", borderRadius: 99, overflow: "hidden", margin: "-2px 0 8px" }}>
                <div style={{ height: "100%", width: `${Math.min(100, (katTotal / kb) * 100)}%`, background: katTotal > kb ? "var(--danger)" : "var(--aqua)" }} />
              </div>
            )}
            {!isCollapsed(`kat-${kat}`) && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {katItems.map((it) => {
                if (editingId === it.id) {
                  return (
                    <div key={it.id} style={{ padding: "8px", background: STYLE.paperDim, borderRadius: 9, display: "flex", flexDirection: "column", gap: 6 }}>
                      <CategoryPicker value={editForm.kategorie} onChange={(v) => setEditForm({ ...editForm, kategorie: v })} />
                      <input placeholder="Beschreibung (z. B. Fähre nach Irland)" value={editForm.beschreibung} onChange={(e) => setEditForm({ ...editForm, beschreibung: e.target.value })} style={inputStyle} />
                      <div style={{ display: "flex", gap: 6 }}>
                        {amountInput(editForm, setEditForm)}
                        <input placeholder="Wer" list="kosten-personen" value={editForm.wer} onChange={(e) => setEditForm({ ...editForm, wer: e.target.value })} style={{ ...inputStyle, flex: 1 }} />
                      </div>
                      <StatusPicker value={editForm.geplant} onChange={(v) => setEditForm({ ...editForm, geplant: v })} />
                      <FuerPicker value={editForm.fuer} onChange={(v) => setEditForm({ ...editForm, fuer: v })} />
                      <div style={{ display: "flex", gap: 6 }}>
                        <input type="date" value={editForm.datum} onChange={(e) => setEditForm({ ...editForm, datum: e.target.value })} style={{ ...inputStyle, flex: 1 }} />
                        <OrtPicker value={editForm.ort} onChange={(v) => setEditForm({ ...editForm, ort: v })} />
                      </div>
                      {editForm.ort === "__custom__" && (
                        <input placeholder="Ort eingeben" value="" onChange={(e) => setEditForm({ ...editForm, ort: e.target.value })} style={inputStyle} />
                      )}
                      <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={() => setEditingId(null)} style={{ flex: 1, padding: "7px 0", borderRadius: 8, border: "1px solid var(--line)", background: "transparent", fontSize: 12.5 }}>Abbrechen</button>
                        <button onClick={() => saveEdit(it.id)} style={{ flex: 1, padding: "7px 0", borderRadius: 8, border: "none", background: STYLE.accent, color: "#fff", fontSize: 12.5, fontWeight: 600 }}>Speichern</button>
                      </div>
                    </div>
                  );
                }
                return (
                  <div key={it.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 13, flex: 1 }}>
                      {it.data.beschreibung || it.data.ort || <span style={{ color: "var(--faint)" }}>—</span>}
                      {it.data.wer && <span style={{ color: "var(--muted)" }}> · {it.data.wer}</span>}
                      {it.data.geplant && (
                        <button onClick={() => updateItem(it.id, { ...it.data, geplant: false, datum: it.data.datum || new Date().toISOString().slice(0, 10) })} title="Als bezahlt markieren"
                          style={{ marginLeft: 6, padding: "1px 8px", borderRadius: 99, border: "1px dashed var(--soft-b)", background: "transparent", color: "var(--sub)", fontSize: 11.5, fontWeight: 700 }}>geplant · ✓ bezahlt</button>
                      )}
                    </span>
                    <span style={{ fontFamily: "inherit", fontSize: 13.5, fontWeight: 600, textAlign: "right" }}>{Number(it.data.betrag).toLocaleString("de-DE")} €{it.data.waehrung && it.data.waehrung !== "EUR" && it.data.betragOrig ? <span style={{ display: "block", fontSize: 11, color: "var(--muted)", fontWeight: 500 }}>{fmtMoney(Number(it.data.betragOrig), it.data.waehrung)}</span> : null}</span>
                    <button onClick={() => startEdit(it)} style={{ background: "none", border: "none", color: "var(--muted)" }}><Pencil size={14} /></button>
                    <button onClick={() => deleteItem(it.id)} style={{ background: "none", border: "none", color: "var(--faint)" }}><X size={15} /></button>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        );
      })}

      <Ausgleich projectId={projectId} kosten={items.filter((it) => !it.data.geplant)} extraPersons={ausgleichPersons} />

      <div style={cardStyle}>
        <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 4 }}>➕ Ausgabe eintragen</div>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 10px" }}>Schon bezahlt oder noch geplant (z. B. Hotel vor Ort)?</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <CategoryPicker value={form.kategorie} onChange={(v) => setForm({ ...form, kategorie: v })} />
          <input placeholder="Beschreibung (z. B. Fähre nach Irland)" value={form.beschreibung} onChange={(e) => setForm({ ...form, beschreibung: e.target.value })} style={inputStyle} />
          <div style={{ display: "flex", gap: 8 }}>
            {amountInput(form, setForm)}
            <input placeholder="Wer hat bezahlt?" list="kosten-personen" value={form.wer} onChange={(e) => setForm({ ...form, wer: e.target.value })} style={{ ...inputStyle, flex: 1 }} />
            <datalist id="kosten-personen">{persons.map((n) => <option key={n} value={n} />)}</datalist>
          </div>
          <StatusPicker value={form.geplant} onChange={(v) => setForm({ ...form, geplant: v })} />
          <FuerPicker value={form.fuer} onChange={(v) => setForm({ ...form, fuer: v })} />
          <div style={{ display: "flex", gap: 8 }}>
            <input type="date" value={form.datum} onChange={(e) => setForm({ ...form, datum: e.target.value })} style={{ ...inputStyle, flex: 1 }} />
            <div style={{ flex: 1 }}><OrtPicker value={form.ort} onChange={(v) => setForm({ ...form, ort: v })} /></div>
          </div>
          {form.ort === "__custom__" && (
            <input placeholder="Ort eingeben" value="" onChange={(e) => setForm({ ...form, ort: e.target.value })} style={inputStyle} />
          )}
          {fxErr && <p role="alert" style={{ color: "var(--danger)", fontSize: 12.5, margin: 0 }}>{fxErr}</p>}
          <button onClick={submit} style={{ padding: "10px 0", borderRadius: 9, border: "none", background: "var(--primary)", color: "var(--primary-t)", fontSize: 13.5, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <Plus size={14} /> Speichern
          </button>
        </div>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  padding: "9px 11px",
  borderRadius: 9,
  border: "1px solid var(--line)",
  fontSize: 13.5,
  fontFamily: "inherit",
  minWidth: 0,
  width: "100%",
};
