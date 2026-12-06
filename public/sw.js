const CACHE_NAME = "mytracker-v1";
const urlsToCache = ["/", "/login", "/dashboard"];

// Instalar el Service Worker y cachear recursos básicos
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(urlsToCache)),
  );
});

// Interceptar peticiones de red
self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      // Si está en caché, úsalo. Si no, ve a la red.
      return response || fetch(event.request);
    }),
  );
});
