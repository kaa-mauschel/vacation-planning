// Service Worker: macht die App offline startfähig.
// Wichtig: Es werden NUR eigene App-Dateien gecacht (gleiche Domain). Antworten der
// Supabase-API (also eure Reisedaten) landen bewusst nicht im Cache – sonst wären
// private Daten nach dem Abmelden noch auf dem Gerät gespeichert.
const CACHE_NAME = "urlaubsplaner-v2";
const OFFLINE_URLS = ["/", "/projects"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(OFFLINE_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Netzwerk zuerst, Cache als Fallback – nur für eigene GET-Anfragen
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(req))
  );
});
