import { describe, expect, it } from "vitest";
import { toIso2, countryName, numericToIso2, weltStats, malWiederLaender, weltForAi } from "@/lib/welt";
import { scoreDestination, personalPicks, prefsForAi } from "@/lib/personalize";
import { DESTINATIONS } from "@/lib/destinations";

const d = (id: string) => DESTINATIONS.find((x) => x.id === id)!;

describe("Meine Welt", () => {
  it("übersetzt Ländernamen und Codes", () => {
    expect(toIso2("Portugal")).toBe("pt");
    expect(toIso2("España")).toBe("es");
    expect(toIso2("Vereinigte Staaten")).toBe("us");
    expect(numericToIso2("620")).toBe("pt");
    expect(countryName("pt")).toBe("Portugal");
  });

  it("zählt Länder, Herzen und Wunschziele", () => {
    expect(weltStats({ pt: { status: "liebe" }, es: { status: "besucht" }, jp: { status: "will" } })).toMatchObject({ besucht: 2, herzen: 1, will: 1 });
  });

  it("Herz macht ein Land beliebter – besucht allein ist neutral", () => {
    const base = scoreDestination(d("lissabon"), {}).score;
    expect(scoreDestination(d("lissabon"), { welt: { pt: { status: "besucht" } } }).score).toBe(base);
    const love = scoreDestination(d("lissabon"), { welt: { pt: { status: "liebe", jahr: 2019 } } });
    expect(love.score).toBeGreaterThan(base + 3);
    expect(love.reason).toContain("liebst");
    expect(scoreDestination(d("lissabon"), { welt: { pt: { status: "besucht", wieder: "nein" } } }).score).toBeLessThan(base);
  });

  it("Lieblingsländer erscheinen in den persönlichen Empfehlungen", () => {
    const picks = personalPicks({ welt: { pt: { status: "liebe" } } }, 5).map((p) => p.d.iso2);
    expect(picks).toContain("pt");
  });

  it("„Mal wieder?“ nur bei Herz, länger her und nicht „eher nicht“", () => {
    const w = { pt: { status: "liebe" as const, jahr: 2019 }, it: { status: "liebe" as const, jahr: 2026 }, gr: { status: "liebe" as const, wieder: "nein" as const }, es: { status: "besucht" as const, jahr: 2010 } };
    expect(malWiederLaender(w, 2026)).toEqual(["pt"]);
  });

  it("die KI erfährt Lieblings- und Wunschländer", () => {
    const t = prefsForAi({ welt: { pt: { status: "liebe", jahr: 2019 }, jp: { status: "will" } } });
    expect(t).toContain("Portugal (zuletzt 2019)");
    expect(t).toContain("Japan");
    expect(weltForAi({})).toBe("");
  });
});

describe("Regionen in Meine Welt", () => {
  const suedtirol = { name: "Südtirol", land: "it", lat: 46.73, lon: 11.36, status: "liebe" as const, jahr: 2021 };
  it("Region in der Nähe geht dem ganzen Land vor", () => {
    const welt = { it: { status: "besucht" as const, wieder: "nein" as const } };
    const dolo = scoreDestination(d("dolomiten"), { welt, weltRegionen: { "it:südtirol": suedtirol } });
    const rom = scoreDestination(d("rom"), { welt, weltRegionen: { "it:südtirol": suedtirol } });
    expect(dolo.reason).toContain("Südtirol");
    expect(dolo.score).toBeGreaterThan(rom.score + 5); // Rom fällt unter „Italien eher nicht“
  });
  it("Statistik zählt Regionen und Herzen", () => {
    expect(weltStats({ it: { status: "besucht" } }, { "it:südtirol": suedtirol })).toMatchObject({ besucht: 1, herzen: 1, regionen: 1 });
  });
  it("die KI erfährt Lieblingsregionen", () => {
    expect(prefsForAi({ weltRegionen: { "it:südtirol": suedtirol } })).toContain("Lieblingsregionen: Südtirol (Italien, zuletzt 2021)");
  });
});

describe("Städte in Meine Welt", () => {
  it("eine Lieblingsstadt gilt nur für die Stadt, nicht für die ganze Region", async () => {
    const { regionNear } = await import("@/lib/welt");
    const bcn = { "es:barcelona": { name: "Barcelona", land: "es", lat: 41.39, lon: 2.17, status: "liebe" as const, typ: "Stadt" } };
    expect(regionNear(bcn, 41.4, 2.15)?.name).toBe("Barcelona");
    expect(regionNear(bcn, 42.0, 3.1)).toBeNull(); // Costa Brava, ca. 100 km entfernt
    expect(scoreDestination(d("barcelona"), { weltRegionen: bcn }).reason).toContain("Barcelona");
    expect(scoreDestination(d("andalusien"), { weltRegionen: bcn }).reason).not.toContain("Barcelona");
  });
  it("zählt Städte getrennt und nennt sie der KI", () => {
    const r = { "pt:lissabon": { name: "Lissabon", land: "pt", lat: 38.7, lon: -9.1, status: "liebe" as const, typ: "Stadt" } };
    expect(weltStats({}, r)).toMatchObject({ staedte: 1, regionen: 0 });
    expect(prefsForAi({ weltRegionen: r })).toContain("Lieblingsstädte: Lissabon");
  });
});

describe("Eingebaute Regionensuche", () => {
  it("findet Südtirol, Andalusien, Korsika, Sardinien, Sizilien und Pag ohne Internet", async () => {
    const { searchLocalRegions } = await import("@/lib/regions");
    for (const [q, land] of [["Südtirol", "it"], ["Andalusien", "es"], ["Korsika", "fr"], ["Sardinien", "it"], ["Sizilien", "it"], ["Pag", "hr"]]) {
      const hit = searchLocalRegions(q)[0];
      expect(hit?.land, q).toBe(land);
    }
    expect(searchLocalRegions("Oslo")[0]).toMatchObject({ typ: "Stadt", land: "no" });
  });
  it("noch nicht entdeckte Ziele schließen besuchte Pins und Länder aus", async () => {
    const { unentdeckt } = await import("@/lib/personalize");
    const ids = unentdeckt({ welt: { it: { status: "besucht" } }, weltRegionen: { "pt:lissabon": { name: "Lissabon", land: "pt", lat: 38.72, lon: -9.14, status: "besucht", typ: "Stadt" } } }, 200).map((x) => x.d.id);
    expect(ids).not.toContain("rom");
    expect(ids).not.toContain("lissabon");
    expect(ids).toContain("algarve"); // Portugal ist nicht „viel gesehen“, nur Lissabon
  });
});
