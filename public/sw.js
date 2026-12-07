const CACHE_NAME = "mytracker-v2";

// 1. Al instalar: NO cacheamos el HTML, solo dejamos que el SW tome control
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// 2. Estrategia: HTML = network-first, assets = cache-first
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Peticiones de navegación (HTML) → siempre red, con fallback a caché si offline
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/offline.html")),
    );
    return;
  }

  // Assets estáticos (CSS, JS, imágenes con hash) → cache-first
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const fresh = await fetch(event.request);
      // Solo cachear respuestas OK de nuestro dominio
      if (fresh.ok && url.origin === self.location.origin) {
        cache.put(event.request, fresh.clone());
      }
      return fresh;
    }),
  );
});
