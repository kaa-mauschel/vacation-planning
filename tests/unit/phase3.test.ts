import { describe, expect, it, beforeEach } from "vitest";

const store = new Map<string, string>();
(globalThis as any).window = { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }, dispatchEvent: () => true };

const { isOpenNow } = await import("@/lib/nearby");
const { trackView, learnedWeights, toggleCompare, getCompare } = await import("@/lib/signals");
const { personalPicks } = await import("@/lib/personalize");

describe("Öffnungszeiten", () => {
  const mi14 = new Date("2026-12-02T14:00:00"); // Mittwoch
  it("erkennt gängige Formate", () => {
    expect(isOpenNow("24/7", mi14)).toBe(true);
    expect(isOpenNow("Mo-Fr 09:00-18:00", mi14)).toBe(true);
    expect(isOpenNow("Mo-Fr 09:00-12:00", mi14)).toBe(false);
    expect(isOpenNow("Mo-Tu 10:00-20:00; We off", mi14)).toBe(false);
    expect(isOpenNow("Mo-Su 12:00-15:00, 18:00-23:00", mi14)).toBe(true);
    expect(isOpenNow("Fr-Mo 18:00-02:00", new Date("2026-12-05T01:00:00"))).toBe(true);
  });
  it("gibt null bei unbekanntem Format", () => {
    expect(isOpenNow("sunrise-sunset", mi14)).toBeNull();
    expect(isOpenNow(undefined, mi14)).toBeNull();
  });
});

describe("Lernende Empfehlungen & Vergleich", () => {
  beforeEach(() => store.clear());
  it("angesehene und gemerkte Ziele beeinflussen die Empfehlungen", () => {
    expect(personalPicks({}, 5)).toEqual([]);
    trackView("island"); trackView("island"); trackView("norwegen");
    const w = learnedWeights(["lappland"]);
    expect(Math.max(...Object.values(w))).toBe(1);
    expect(w.abenteuer).toBeGreaterThan(0.5);
    const picks = personalPicks({}, 5, undefined, w);
    expect(picks.length).toBeGreaterThan(0);
    expect(picks.some((p) => ["island", "norwegen", "lappland", "kanada", "dolomiten"].includes(p.d.id))).toBe(true);
  });
  it("Vergleich hält höchstens drei Ziele", () => {
    ["a", "b", "c", "d"].forEach((id) => toggleCompare(id));
    expect(getCompare()).toEqual(["b", "c", "d"]);
    toggleCompare("c");
    expect(getCompare()).toEqual(["b", "d"]);
  });
});
