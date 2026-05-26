/**
 * Service Worker — offline-first strategy
 *
 * Responsibilities:
 *   static assets   : cache-first (HTML shell, JS, CSS, icons)
 *   API GET          : network-first, cache as fallback for offline reads
 *   API mutations    : let them pass through — the client queue handles offline
 *   SPA navigation   : serve cached shell when offline
 *
 * Mutations (POST/PUT/DELETE) are NOT intercepted here.
 * The client-side useOfflineMutation hook queues them to IndexedDB and
 * the sync.ts processor replays them when connectivity returns.
 */

const CACHE_VER   = "v3";
const STATIC      = `static-${CACHE_VER}`;
const API         = `api-${CACHE_VER}`;

// Files to cache at install time (app shell)
const SHELL = ["/", "/manifest.json", "/favicon.svg"];

// ── Lifecycle ─────────────────────────────────────────────────────────────────

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(STATIC).then((c) =>
      c.addAll(SHELL).catch(() => {
        /* non-fatal — shell might not be available on first SW install */
      })
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      clients.claim(),
      // Remove caches from previous versions
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC && k !== API)
            .map((k) => caches.delete(k))
        )
      ),
    ])
  );
});

// ── Fetch ─────────────────────────────────────────────────────────────────────

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Only handle same-origin HTTP(S) requests
  if (!request.url.startsWith("http")) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isApi = url.pathname.startsWith("/api/");
  const isGet = request.method === "GET";

  if (isApi && isGet) {
    // Network-first: serve fresh data, fall back to cache when offline
    event.respondWith(networkFirst(request, API));
    return;
  }

  if (isApi) {
    // Mutations pass through — client-side queue handles offline
    return; // let browser handle it natively
  }

  // Static assets & SPA navigation: cache-first with network update
  event.respondWith(cacheFirstWithSpaFallback(request, STATIC));
});

// ── Strategies ────────────────────────────────────────────────────────────────

async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request.clone());
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    return new Response(
      JSON.stringify({ error: "offline", cached: false }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }
}

async function cacheFirstWithSpaFallback(request, cacheName) {
  // For navigation requests, always try network to keep HTML fresh
  const isNavigation = request.mode === "navigate";

  if (!isNavigation) {
    const cached = await caches.match(request);
    if (cached) return cached;
  }

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    // Offline fallback: serve cached HTML shell for SPA navigation
    if (isNavigation) {
      const shell =
        (await caches.match("/")) ??
        (await caches.match(request));
      if (shell) return shell;
    }

    const cached = await caches.match(request);
    if (cached) return cached;

    return new Response("Offline — content unavailable", { status: 503 });
  }
}

// ── Messages from clients ─────────────────────────────────────────────────────

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
