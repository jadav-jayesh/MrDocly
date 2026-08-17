/**
 * MrDocly service worker.
 *
 * ── What this deliberately does NOT do ──────────────────────────────────
 *
 * It never caches a page, an API response, or anything else that could carry
 * patient data. Every off-the-shelf PWA recipe tells you to precache the app
 * shell and stale-while-revalidate your API; on this app that would write
 * patient names, phone numbers, chief complaints and prescriptions into a
 * CacheStorage bucket that:
 *
 *   - outlives sign-out (clearing a session cookie does not clear caches),
 *   - is readable by any later session on that device, including a different
 *     doctor signing in on a shared clinic tablet,
 *   - and is not covered by the `no-store` headers the app sets on those
 *     routes precisely to stop them being stored.
 *
 * So: static assets only. Content-hashed build output and brand images —
 * things that are identical for every user and carry nothing.
 *
 * Everything else goes to the network. If the network fails on a navigation,
 * the user gets /offline, which is a static page with no data on it.
 */

const VERSION = "v1";
const STATIC_CACHE = `mrdocly-static-${VERSION}`;
const OFFLINE_URL = "/offline";

/**
 * Only the offline fallback is precached. Precaching more would mean guessing
 * at build-output filenames that change every deploy.
 */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      // A failed precache must not block activation, or one bad deploy leaves
      // every installed client stuck on the previous worker forever.
      .catch(() => undefined),
  );
  // Take over on the next load rather than waiting for every tab to close.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== STATIC_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

/** Content-hashed or brand-static: identical for every user, safe to keep. */
function isCacheableAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/brand/") ||
    url.pathname === "/favicon.ico"
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Anything that isn't a plain GET can mutate state — never intercept it.
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Cross-origin (PhonePe, WhatsApp) is none of this worker's business.
  if (url.origin !== self.location.origin) return;

  // Uploaded doctor photos live under /uploads. Left uncached on purpose:
  // they're user content, they change, and they're small.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/uploads/")) return;

  if (isCacheableAsset(url)) {
    // Cache-first. Safe because these URLs are content-hashed or versioned by
    // deploy — a stale hit is byte-identical to a fresh one.
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Navigations: always the network, so a doctor never reads a stale queue.
  // The cache is touched only when the network has already failed.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL).then((hit) => hit ?? Response.error())),
    );
  }
});

/** Lets the page trigger an immediate update instead of waiting for a reload. */
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
