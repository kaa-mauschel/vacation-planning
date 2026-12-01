// Service Worker: macht die App offline startfähig.
// Es werden NUR eigene App-Dateien gecacht (gleiche Domain). Antworten der Supabase-API
// landen hier bewusst nicht – die Reisedaten speichert die App selbst (lib/offline.ts).
const CACHE_NAME = "urlaubsplaner-v5";
const DOCS_CACHE = "up-docs"; // Tickets & Dokumente für offline – wird nie automatisch gelöscht
const OFFLINE_URLS = ["/", "/projects", "/entdecken", "/reisen", "/merkliste", "/settings", "/login", "/welt"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => Promise.all(OFFLINE_URLS.map((u) => cache.add(u).catch(() => {}))))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== DOCS_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Netzwerk zuerst, Cache als Rückfall – nur für eigene GET-Anfragen
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  const isRsc = req.headers.get("RSC") === "1" || url.searchParams.has("_rsc");

  event.respondWith(
    fetch(req)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const exact = await caches.match(req);
        if (exact) return exact;
        // Seitenaufrufe: gleiche Seite mit anderem ?tab=… akzeptieren
        if (req.mode === "navigate" && !isRsc) {
          const loose = await caches.match(req, { ignoreSearch: true });
          if (loose) return loose;
          return (await caches.match("/projects")) || Response.error();
        }
        return Response.error();
      })
  );
});
