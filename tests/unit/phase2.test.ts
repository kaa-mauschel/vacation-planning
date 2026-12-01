import { describe, expect, it } from "vitest";
import { buildIcs, bookingEvents } from "@/lib/ics";
import { countryInfo } from "@/lib/countries";
import { travelEstimate, costEstimate, similarDestinations, COORDS } from "@/lib/destInfo";
import { DESTINATIONS } from "@/lib/destinations";
import { buildPlan } from "@/components/AutoPlanSheet";
import { distanceKm } from "@/lib/geo";

const item = (id: string, section: string, data: Record<string, any>) => ({ id, project_id: "p", section, data, position: 0, created_by: null, created_at: "", updated_at: "" }) as any;

describe("Kalender-Export", () => {
  it("erzeugt Termine mit Erinnerungen für Flug, Storno und Check-in", () => {
    const ev = bookingEvents("b1", { typ: "flug", datum: "2026-12-20", zeit: "07:15", bisZeit: "12:05", von: "BER", nach: "TFS", nummer: "K7Q", storno: "2026-12-05", checkin: "2026-12-18" }, "BER → TFS");
    expect(ev).toHaveLength(3);
    const ics = buildIcs(ev);
    expect(ics).toContain("DTSTART:20261220T071500");
    expect(ics).toContain("DTEND:20261220T120500");
    expect(ics).toContain("TRIGGER:-PT1440M");
    expect(ics).toContain("TRIGGER:PT540M"); // Check-in: 9 Uhr am Tag
    expect(ics).toContain("DTSTART;VALUE=DATE:20261205");
    expect(ics.split("BEGIN:VEVENT")).toHaveLength(4);
  });
  it("Mietwagen bekommt Abholung und Rückgabe", () => {
    const ev = bookingEvents("m", { typ: "mietwagen", datum: "2026-12-20", zeit: "13:00", bisDatum: "2027-01-03", bisZeit: "10:00" }, "Auto");
    expect(ev.map((e) => e.uid)).toEqual(["m-ab", "m-rueck"]);
  });
});

describe("Länderinfos", () => {
  it("erkennt deutsche und lokale Ländernamen", () => {
    expect(countryInfo("Italien")?.notruf).toBe("112");
    expect(countryInfo("España")?.iso2).toBe("es");
    expect(countryInfo("United States")?.notruf).toBe("911");
    expect(countryInfo("Atlantis")).toBeNull();
  });
});

describe("Reiseführer-Zusatzwissen", () => {
  it("jedes Ziel hat Koordinaten", () => {
    DESTINATIONS.forEach((d) => expect(COORDS[d.id], d.id).toBeDefined());
  });
  it("Anreise: nah mit Auto, fern mit Flug", () => {
    expect(travelEstimate(COORDS.ostsee)?.mode).toBe("Auto/Bahn");
    expect(travelEstimate(COORDS.bali)?.mode).toBe("Flug");
    expect(travelEstimate(COORDS.wien, { name: "Wien", lat: 48.2, lon: 16.37 })!.km).toBeLessThan(20);
  });
  it("Kosten und ähnliche Ziele sind plausibel", () => {
    const d = DESTINATIONS.find((x) => x.id === "mallorca")!;
    const c = costEstimate(d);
    expect(c.min).toBeLessThan(c.max);
    expect(similarDestinations(d).map((x) => x.id)).not.toContain("mallorca");
  });
});

describe("Automatische Tagesplanung", () => {
  const stays = [item("s1", "unterkunft", { station: "A", von: "2027-07-01", bis: "2027-07-03", lat: "45.0", lon: "10.0" }), item("s2", "unterkunft", { station: "B", von: "2027-07-03", bis: "2027-07-05", lat: "47.0", lon: "12.0" })];
  const pool = [
    { it: item("a", "mustdo", { name: "Nah A", lat: "45.01", lon: "10.01", favorite: true }), section: "mustdo" },
    { it: item("b", "mustdo", { name: "Nah B", lat: "47.01", lon: "12.01" }), section: "mustdo" },
    { it: item("c", "aktivitaet", { name: "Museum A", type: "Museum", lat: "45.02", lon: "10.02" }), section: "aktivitaet" },
    { it: item("e", "essen", { name: "Trattoria", lat: "45.0", lon: "10.0" }), section: "essen" },
  ];
  it("ordnet Orte dem Tag mit der nahen Unterkunft zu", () => {
    const plan = buildPlan({ days: ["2027-07-01", "2027-07-02", "2027-07-03", "2027-07-04"], stays, pool, planned: [], wx: {}, perDay: 2, dinner: true, onlyEmpty: true });
    const dayOf = (id: string) => plan.find((p) => p.it.id === id)?.date;
    expect(["2027-07-01", "2027-07-02"]).toContain(dayOf("a"));
    expect(["2027-07-03", "2027-07-04"]).toContain(dayOf("b"));
    expect(new Set(plan.map((p) => p.it.id)).size).toBe(plan.length); // nichts doppelt
  });
  it("bevorzugt bei Regen Ideen für drinnen", () => {
    const plan = buildPlan({ days: ["2027-07-01"], stays, pool, planned: [], wx: { "2027-07-01": { date: "2027-07-01", tempMax: 15, tempMin: 10, code: 63, isForecast: true } }, perDay: 1, dinner: false, onlyEmpty: true });
    expect(plan[0].it.id).toBe("c");
  });
  it("Distanz stimmt grob", () => {
    expect(Math.round(distanceKm([52.52, 13.4], [48.14, 11.58]))).toBeGreaterThan(480);
  });
});
