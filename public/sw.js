// Lets the drive page open where there is no signal. Nothing else is kept.
const KEEP = "drive-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== KEEP).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const keep = (key, r) => { if (r.ok && !r.redirected) { const copy = r.clone(); caches.open(KEEP).then((c) => c.put(key, copy)); } return r; };
  if (url.pathname.startsWith("/_next/static/")) e.respondWith(caches.match(e.request).then((hit) => hit ?? fetch(e.request).then((r) => keep(e.request, r))));
  else if (e.request.mode === "navigate" && url.pathname === "/app/drives/new") e.respondWith(fetch(e.request).then((r) => keep("/app/drives/new", r)).catch(() => caches.match("/app/drives/new").then((hit) => hit ?? Response.error())));
});
