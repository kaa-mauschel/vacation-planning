import { beforeEach, describe, expect, it } from "vitest";

// Minimaler Browser-Ersatz für localStorage + Events
const store = new Map<string, string>();
(globalThis as any).window = {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
  dispatchEvent: () => true,
};

const { enqueue, applyPending, getQueue, isNetworkError, newId, sortItems, cacheGet, cacheSet } = await import("@/lib/offline");

const row = (id: string, extra: Record<string, any> = {}) =>
  ({ id, project_id: "p1", section: "packliste", data: { text: id }, position: 0, created_by: null, created_at: "2026-01-01", updated_at: "", ...extra }) as any;

describe("Offline-Modus", () => {
  beforeEach(() => store.clear());

  it("speichert und liest den Gerätespeicher", () => {
    cacheSet("x", { a: 1 });
    expect(cacheGet("x")).toEqual({ a: 1 });
  });

  it("wendet wartende Änderungen auf frische Daten an", () => {
    enqueue({ kind: "insert", rows: [row("neu")] });
    enqueue({ kind: "update", rowId: "a", data: { text: "geändert" }, project_id: "p1", section: "packliste" });
    enqueue({ kind: "delete", rowId: "b", project_id: "p1", section: "packliste" });
    expect(getQueue()).toHaveLength(3);
    const out = applyPending([row("a"), row("b")], "p1", "packliste");
    expect(out.map((r) => r.id)).toEqual(["neu", "a"]);
    expect(out[1].data.text).toBe("geändert");
  });

  it("lässt andere Listen unberührt", () => {
    enqueue({ kind: "delete", rowId: "a", project_id: "p1", section: "essen" });
    expect(applyPending([row("a")], "p1", "packliste")).toHaveLength(1);
  });

  it("erkennt Netzwerkfehler", () => {
    expect(isNetworkError(new Error("TypeError: Failed to fetch"))).toBe(true);
    expect(isNetworkError({ message: "permission denied" })).toBe(false);
  });

  it("vergibt eindeutige IDs und sortiert wie die Datenbank", () => {
    expect(newId()).not.toBe(newId());
    const sorted = sortItems([row("alt", { position: 1 }), row("a", { created_at: "2026-01-01" }), row("b", { created_at: "2026-02-01" })]);
    expect(sorted.map((r) => r.id)).toEqual(["b", "a", "alt"]);
  });
});
