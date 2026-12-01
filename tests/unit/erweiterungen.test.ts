import { describe, expect, it } from "vitest";
import { essenInfo, cuisineLabel } from "@/lib/nearby";
import { tilesFor } from "@/lib/offlineMap";

describe("Restaurant-Merkmale", () => {
  it("erkennt vegetarisch, vegan, Frühstück und Küche", () => {
    expect(essenInfo({ amenity: "restaurant", "diet:vegetarian": "yes", cuisine: "italian;pizza" })).toMatchObject({ veg: true, vegan: false, cuisine: ["italian", "pizza"] });
    expect(essenInfo({ amenity: "restaurant", "diet:vegan": "only" })).toMatchObject({ veg: true, vegan: true });
    expect(essenInfo({ amenity: "cafe" }).breakfast).toBe(true);
    expect(essenInfo({ amenity: "restaurant", opening_hours: "Mo-Su 07:30-22:00" }).breakfast).toBe(true);
    expect(essenInfo({ amenity: "restaurant", opening_hours: "Mo-Su 12:00-22:00" }).breakfast).toBe(false);
    expect(cuisineLabel("seafood")).toBe("Fisch & Meeresfrüchte");
  });
});

describe("Offline-Karte", () => {
  it("lädt nur ein begrenztes Gebiet", () => {
    const one = tilesFor([[28.41, -16.55]]);
    expect(one.length).toBeGreaterThan(30);
    expect(one.length).toBeLessThanOrEqual(450);
    expect(one.every((u) => /^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/.test(u))).toBe(true);
    expect(Math.max(...one.map((u) => Number(u.split("/")[3])))).toBeLessThanOrEqual(15);
    expect(tilesFor([])).toEqual([]);
    expect(tilesFor(Array.from({ length: 20 }, (_, i) => [40 + i, 10 + i] as [number, number])).length).toBe(450);
  });
});
