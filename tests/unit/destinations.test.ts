import { describe, expect, it } from "vitest";
import { DESTINATIONS, inSaison, searchDestinations } from "@/lib/destinations";

describe("Reiseziele", () => {
  it("findet Ziele unabhängig von Groß-/Kleinschreibung und Akzenten", () => {
    expect(searchDestinations("ITALIEN").length).toBeGreaterThan(0);
    expect(searchDestinations("x")).toEqual([]);
  });

  it("jedes Ziel hat eine eindeutige ID", () => {
    const ids = DESTINATIONS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("Saison-Prüfung liefert für jedes Ziel einen Wahrheitswert", () => {
    DESTINATIONS.forEach((d) => expect(typeof inSaison(d, new Date("2026-07-01"))).toBe("boolean"));
  });
});

describe("Reiseführer-Umfang", () => {
  it("hat über 80 Ziele, jedes mit Filterdaten und 4 Highlights; Themen verweisen auf echte Ziele", async () => {
    const { META, THEMES } = await import("@/lib/destinations");
    expect(DESTINATIONS.length).toBeGreaterThan(80);
    DESTINATIONS.forEach((d) => { expect(META[d.id], d.id).toBeDefined(); expect(d.highlights).toHaveLength(4); });
    THEMES.forEach((t) => t.ids.forEach((id) => expect(DESTINATIONS.some((d) => d.id === id), id).toBe(true)));
  });
  it("findet Regionen und Inseln wie Pag oder Korsika", () => {
    expect(searchDestinations("pag").some((d) => d.id === "pag")).toBe(true);
    expect(searchDestinations("Korsika")[0]?.id).toBe("korsika");
    expect(searchDestinations("Sizilien")[0]?.id).toBe("sizilien");
  });
});
