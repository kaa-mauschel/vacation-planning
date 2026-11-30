import { describe, expect, it } from "vitest";
import { personalPicks, scoreDestination, isExcluded, prefsForAi, hasPrefs } from "@/lib/personalize";
import { packSuggestions } from "@/lib/packSuggestions";
import { DESTINATIONS } from "@/lib/destinations";

const byId = (id: string) => DESTINATIONS.find((d) => d.id === id)!;

describe("Personalisierung", () => {
  it("ohne Präferenzen keine persönlichen Treffer", () => {
    expect(hasPrefs({})).toBe(false);
    expect(personalPicks({})).toEqual([]);
  });

  it("Urlaubsarten zählen (Strand bevorzugt Strandziele)", () => {
    const picks = personalPicks({ urlaubsarten: ["strand"] }, 40);
    expect(picks.length).toBeGreaterThan(0);
    picks.forEach((p) => expect(p.reason).toContain("Strand"));
  });

  it("Ausschlüsse greifen", () => {
    expect(isExcluded(byId("thailand"), { ausschluesse: ["langstrecke"] })).toBe(true);
    expect(isExcluded(byId("mallorca"), { ausschluesse: ["langstrecke"] })).toBe(false);
    expect(isExcluded(byId("barcelona"), { ausschluesse: ["grossstadt"] })).toBe(true);
    expect(personalPicks({ urlaubsarten: ["kultur"], ausschluesse: ["grossstadt"] }, 40).some((p) => p.d.kategorie === "stadt")).toBe(false);
  });

  it("Familie bevorzugt familienfreundliche Ziele", () => {
    expect(scoreDestination(byId("malediven"), { familie: true, urlaubsarten: ["strand"] }).score)
      .toBeLessThan(scoreDestination(byId("mallorca"), { familie: true, urlaubsarten: ["strand"] }).score);
  });

  it("Reisezeit erhöht den Wert passender Ziele", () => {
    const winter = scoreDestination(byId("lappland"), { reisezeiten: ["winter"] }).score;
    const sommer = scoreDestination(byId("lappland"), { reisezeiten: ["sommer"] }).score;
    expect(winter).toBeGreaterThan(sommer);
  });

  it("KI bekommt Ernährung und Kinder mit", () => {
    const t = prefsForAi({ ernaehrung: ["vegetarisch"], familie: true });
    expect(t).toContain("vegetarisch");
    expect(t).toContain("Kindern");
  });

  it("Packliste schlägt passende Gruppen vor", () => {
    const g = packSuggestions({ urlaubsarten: ["strand"], familie: true }).map((x) => x.key);
    expect(g).toEqual(["strand", "familie"]);
  });
});
