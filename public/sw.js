// Service Worker mínimo: SOLO offline, nada de cacheo agresivo
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
// No interceptamos fetch. La app siempre va a la red.
// Esto elimina el 100% de los bugs de "CSS roto tras deploy".
