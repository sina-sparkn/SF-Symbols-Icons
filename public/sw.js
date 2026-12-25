// Production cache-first service worker for versioned immutable @bradleyhodges/sfsymbols CDN modules
const CACHE_NAME = "sf-symbols-cdn-v1-8.1.3";
const CDN_PREFIX = "https://cdn.jsdelivr.net/npm/@bradleyhodges/sfsymbols@8.1.3/";
const MAX_ENTRIES = 600;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("sf-symbols-cdn-") && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(CDN_PREFIX)) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req);
      if (cached) return cached;

      const response = await fetch(req);
      if (response.ok) {
        await cache.put(req, response.clone());
        // Bound cache size gently
        const keys = await cache.keys();
        if (keys.length > MAX_ENTRIES) {
          await cache.delete(keys[0]);
        }
      }
      return response;
    })
  );
});
