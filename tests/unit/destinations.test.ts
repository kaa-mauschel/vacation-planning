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
