import { expect, test } from "@playwright/test";

test("Login-Seite lädt", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator('input[type="email"]')).toBeVisible();
  await expect(page.locator('input[type="password"]')).toBeVisible();
});

test("ohne Anmeldung geht es zum Login", async ({ page }) => {
  await page.goto("/projects");
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
});

test("KI-Route verlangt einen Schlüssel", async ({ request }) => {
  const info = await request.get("/api/vorschlaege");
  expect(await info.json()).toEqual({ central: false });
  const res = await request.post("/api/vorschlaege", { data: { kind: "essen", projectName: "Test" } });
  expect(res.status()).toBe(400);
  const bad = await request.post("/api/vorschlaege", { data: { kind: "quatsch" } });
  expect(bad.status()).toBe(400);
});

test("Manifest und Service Worker sind erreichbar", async ({ request }) => {
  expect((await request.get("/sw.js")).ok()).toBe(true);
  expect((await request.get("/manifest.json")).ok()).toBe(true);
});

test("KI-Assistent und Bestätigung-Auslesen brauchen einen Schlüssel", async ({ request }) => {
  const chat = await request.post("/api/assistent", { data: { messages: [{ role: "user", content: "Hallo" }], kontext: "Reise" } });
  expect(chat.status()).toBe(400);
  expect((await chat.json()).error).toContain("API-Key");
  const leer = await request.post("/api/buchung-lesen", { data: {} });
  expect(leer.status()).toBe(400);
});
