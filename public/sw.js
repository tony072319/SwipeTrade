const CACHE_NAME = "swipetrade-v4";
const PAGES = ["/", "/play", "/daily", "/profile", "/learn", "/speed", "/challenges", "/leaderboard"];

self.addEventListener("install", () => {
  self.skipWaiting();
  // Not waited for: a new version takes over at once, even if one of the pages fails to load
  caches.open(CACHE_NAME).then((cache) => Promise.allSettled(PAGES.map((page) => cache.add(page))));
});

async function takeOver() {
  // Up to v3 the cache came first. "npm run dev" does not change the name of a file when its
  // code changes, so browsers kept running the first code they had seen. Load that again, once.
  const outdated = await caches.match("/_next/static/chunks/app/layout.js");

  const names = await caches.keys();
  await Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)));
  await self.clients.claim();

  if (outdated) {
    const pages = await self.clients.matchAll({ type: "window" });
    pages.forEach((page) => page.navigate(page.url).catch(() => {}));
  }
}

self.addEventListener("activate", (event) => event.waitUntil(takeOver()));

// The network comes first, so nobody is left with an old version. The cache is for being offline.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== self.location.origin || pathname.startsWith("/api/")) return;

  const isPage = request.mode === "navigate";
  const isStatic = pathname.startsWith("/_next/static/") || /\.(svg|png|ico)$/.test(pathname);

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && (isPage || isStatic)) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async (error) => {
        const cached = (await caches.match(request)) ?? (isPage ? await caches.match("/") : undefined);
        if (cached) return cached;
        throw error;
      }),
  );
});
