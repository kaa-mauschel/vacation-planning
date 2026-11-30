import { describe, expect, it } from "vitest";
import { computeBalances, personsOf, settle } from "@/components/Ausgleich";
import type { Item } from "@/lib/types";

const item = (data: Record<string, any>, section = "kosten"): Item =>
  ({ id: Math.random().toString(36), project_id: "p", section, data, position: 0, created_by: null, created_at: "", updated_at: "" }) as Item;

describe("Kostenausgleich", () => {
  const kosten = [
    item({ betrag: 300, wer: "Kathi" }),
    item({ betrag: 60, wer: "Tom", fuer: ["Tom", "Lena"] }),
    item({ betrag: 90, wer: "Lena" }),
    item({ betrag: 20 }), // ohne Zahler – zählt nicht
  ];

  it("sammelt alle Personen", () => {
    expect(personsOf(kosten, ["Max"])).toEqual(["Kathi", "Lena", "Max", "Tom"]);
  });

  it("Salden ergeben in Summe null", () => {
    const persons = personsOf(kosten);
    const { bal } = computeBalances(kosten, [], persons);
    const sum = Object.values(bal).reduce((a, b) => a + b, 0);
    expect(Math.abs(sum)).toBeLessThan(0.001);
    expect(bal.Kathi).toBeCloseTo(170); // 300 bezahlt, Anteil 100 + 30
  });

  it("schlägt wenige Überweisungen vor, die alles ausgleichen", () => {
    const persons = personsOf(kosten);
    const { bal } = computeBalances(kosten, [], persons);
    const plan = settle(bal);
    expect(plan.length).toBeLessThanOrEqual(persons.length - 1);
    const after = { ...bal };
    plan.forEach((p) => { after[p.von] += p.betrag; after[p.an] -= p.betrag; });
    Object.values(after).forEach((v) => expect(Math.abs(v)).toBeLessThan(0.02));
  });

  it("berücksichtigt bereits beglichene Beträge", () => {
    const persons = personsOf(kosten);
    const { bal } = computeBalances(kosten, [], persons);
    const zahlungen = settle(bal).map((p) => item(p, "ausgleich"));
    expect(settle(computeBalances(kosten, zahlungen, persons).bal)).toEqual([]);
  });
});
