/* Mes arrêts : service worker.
   Réseau d'abord (toujours la dernière version quand tu es en ligne), copie locale en secours (hors ligne). */
const CACHE = "mes-arrets-v6";
const CORE = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return;               /* polices Google, registre : réseau direct */
  const fresh = (url) => fetch(new Request(url, { cache: "no-cache", credentials: "same-origin" }));
  if (u.pathname.endsWith("/version.json")) {              /* jamais de copie : sert à détecter les mises à jour */
    e.respondWith(fetch(new Request(req.url, { cache: "no-store" })).catch(() => new Response("{}", { headers: { "Content-Type": "application/json" } })));
    return;
  }
  e.respondWith(
    fresh(req.url)
      .then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req.url, copy)); }
        return res;
      })
      .catch(() => caches.match(req.url).then((r) => r || (req.mode === "navigate" ? caches.match("index.html") : Response.error())))
  );
});
