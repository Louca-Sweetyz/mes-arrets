/* Mes arrêts : service worker.
   En ligne : dernière version. Réseau faible ou absent : la copie enregistrée s'affiche au bout de 2,5 s au plus. */
const CACHE = "mes-arrets-v9";
const CORE = ["./", "index.html", "config.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(CORE.map((u) => c.add(new Request(u, { cache: "reload" })).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE && !k.startsWith("ma-voix-")).map((k) => caches.delete(k))))   /* la voix IA téléchargée est gardée */
      .then(() => self.clients.claim())
  );
});

const store = (key, res) => { if (res && (res.ok || res.type === "opaque")) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {}); } return res; };

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (FONTS.test(req.url)) {                                /* polices : copie locale d'abord */
    e.respondWith(caches.match(req.url).then((r) => r || fetch(req).then((res) => store(req.url, res))).catch(() => new Response("", { status: 200, headers: { "Content-Type": u.hostname.startsWith("fonts.g") && u.pathname.endsWith(".css") ? "text/css" : "application/octet-stream" } })));
    return;
  }
  if (u.origin !== location.origin) return;                 /* registre du compte : réseau direct */
  if (u.pathname.endsWith("/version.json")) {               /* jamais de copie : sert à détecter les mises à jour */
    e.respondWith(fetch(new Request(req.url, { cache: "no-store" })).catch(() => new Response("{}", { headers: { "Content-Type": "application/json" } })));
    return;
  }
  const key = u.origin + u.pathname;
  const net = fetch(new Request(key, { cache: "no-cache", credentials: "same-origin" })).then((res) => store(key, res));
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    let cached = await caches.match(key);
    if (!cached && req.mode === "navigate") cached = (await caches.match(u.origin + u.pathname.replace(/[^/]*$/, ""))) || (await caches.match("index.html"));
    if (!cached) return net.catch(() => Response.error());
    const late = new Promise((r) => setTimeout(() => r(cached), 2500));
    return Promise.race([net.then((res) => (res && res.ok ? res : cached)).catch(() => cached), late]);
  })());
});
