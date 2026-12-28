/* FixKembalian service worker.
 * Only caches same-origin static files under /assets/ and /icons/.
 * Never caches navigations, API responses, auth/session data, or user data.
 */
const CACHE_NAME = "fixkembalian-static-v2";
const STATIC_PREFIXES = ["/assets/", "/icons/"];

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => (key.startsWith("cuanbalik-") || key.startsWith("fixkembalian-")) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Explicitly bypass application/API/auth/data endpoints.
  if (/^\/(api|auth|rest|functions|storage|graphql)(\/|$)/i.test(url.pathname)) return;

  // Cache only static build assets and icons, never HTML or fetch/XHR responses.
  const isStaticAsset = STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
  const isAssetRequest = ["script", "style", "font", "image"].includes(request.destination);
  if (!isStaticAsset || !isAssetRequest) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok && response.type === "basic") await cache.put(request, response.clone());
    return response;
  })());
});
