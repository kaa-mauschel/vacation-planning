import { defineConfig } from "@playwright/test";

// Rauchtest gegen den echten Produktions-Build, mit einem nicht erreichbaren
// Supabase (Platzhalter) – prüft, dass die App startet und sauber reagiert.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  use: { baseURL: "http://localhost:3100", trace: "off" },
  webServer: {
    command: "npx next start -p 3100",
    url: "http://localhost:3100/login",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
