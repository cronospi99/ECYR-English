/* ECYR English service worker: keeps what the learner already opened usable with a weak or no
 * connection. Nothing is downloaded ahead except the app's start page; every other file is kept
 * the first time it is used.
 *
 *  - Pages (navigations): network first (4 s), then the saved start page. A late answer still
 *    refreshes the saved start page. Right after the app asks for a fresh start (a file of an old
 *    deploy was missing, src/lib/chunks.ts) the next page load waits for the network instead.
 *  - /assets/ (hashed build files): saved forever once used (their names change every deploy).
 *  - Pictures, audio and 3D models: saved on first use, served from the device afterwards.
 *  - Game covers (/covers/): the saved copy is shown and refreshed in the background.
 *  - /modules/ and /vendor/: network first, the saved copy only when the network fails.
 *  - Web fonts: served from the device, refreshed in the background.
 *  - Supabase, /api/ and anything else from other sites: never touched.
 */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const SHELL = 'ecyr-shell-v1';
const ASSETS = 'ecyr-assets-v1';
const MEDIA = 'ecyr-media-v1';
const PAGES = 'ecyr-pages-v1';
const FONTS = 'ecyr-fonts-v1';
const KEEP = [SHELL, ASSETS, MEDIA, PAGES, FONTS];
const SHELL_URLS = ['/', '/manifest.webmanifest', '/favicon.svg', '/logo.svg', '/icon-192.png', '/icon-512.png'];
const MEDIA_RE = /^\/(visuals|toons3d|defenders|audio|covers|grammar|avatars|racers|classwars|youdraw|models)\/.+\.(webp|png|jpe?g|svg|gif|glb|mp3|m4a|ogg|wav)$/i;
const MAX_MEDIA = 500;
const MAX_ASSETS = 700;
const MAX_PAGES = 300;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(SHELL_URLS.map((u) => new Request(u, { cache: 'reload' }))))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ecyr-') && !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Until this time, page loads wait for the network: the saved start page may be an old deploy. */
let freshUntil = 0;

self.addEventListener('message', (event) => {
  if (event.data === 'ecyr:version') event.source?.postMessage({ type: 'ecyr:version', version: VERSION });
  if (event.data === 'ecyr:fresh-nav') {
    freshUntil = Date.now() + 20000;
    event.ports?.[0]?.postMessage('ok');
  }
});

const ok = (res) => res && res.ok && (res.type === 'basic' || res.type === 'cors' || res.type === 'default');

async function put(cacheName, req, res) {
  try {
    const c = await caches.open(cacheName);
    await c.put(req, res);
  } catch {
    /* storage full or blocked: the page still works from the network */
  }
}

/** Assets the saved start page needs: never trimmed, so the app always opens offline. */
async function shellAssets() {
  try {
    const res = (await caches.match('/', { cacheName: SHELL })) || (await caches.match('/index.html'));
    if (!res) return new Set();
    const html = await res.text();
    return new Set(Array.from(html.matchAll(/\/assets\/[^"'\s)]+/g), (m) => new URL(m[0], self.location.origin).href));
  } catch {
    return new Set();
  }
}

async function trim(cacheName, max) {
  const c = await caches.open(cacheName);
  const keys = await c.keys();
  if (keys.length <= max) return;
  const keep = cacheName === ASSETS ? await shellAssets() : new Set();
  let extra = keys.length - max;
  for (const k of keys) {
    if (extra <= 0) break;
    if (keep.has(k.url)) continue;
    await c.delete(k);
    extra--;
  }
}

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}

async function navigation(event) {
  const req = event.request;
  // Every app route returns the same start page; files with an extension (a game page) do not.
  const isAppRoute = !/\.[a-z0-9]+$/i.test(new URL(req.url).pathname);
  const network = fetch(req).then((res) => {
    if (ok(res) && isAppRoute) return put(SHELL, '/', res.clone()).then(() => res);
    return res;
  });
  // Even if the answer comes after the timeout, it replaces the saved start page for next time.
  event.waitUntil(network.catch(() => undefined));
  const fresh = Date.now() < freshUntil;
  if (fresh) freshUntil = 0;
  try {
    return await (fresh ? network : Promise.race([network, timeout(4000)]));
  } catch {
    return (await caches.match('/', { cacheName: SHELL })) || (await caches.match(req)) || Response.error();
  }
}

async function cacheFirst(event, cacheName, max) {
  const req = event.request;
  const hit = await caches.match(req, { cacheName });
  if (hit) return hit;
  const res = await fetch(req);
  if (ok(res)) {
    const copy = res.clone();
    event.waitUntil(put(cacheName, req, copy).then(() => trim(cacheName, max)));
  }
  return res;
}

async function networkFirst(event, cacheName, max) {
  const req = event.request;
  try {
    const res = await fetch(req);
    if (ok(res)) {
      const copy = res.clone();
      event.waitUntil(put(cacheName, req, copy).then(() => trim(cacheName, max)));
    }
    return res;
  } catch (err) {
    const hit = (await caches.match(req, { cacheName })) || (await caches.match(req, { ignoreSearch: true, cacheName }));
    if (hit) return hit;
    throw err;
  }
}

async function staleWhileRevalidate(event, cacheName) {
  const req = event.request;
  const hit = await caches.match(req, { cacheName });
  const fresh = fetch(req)
    .then((res) => {
      if (ok(res)) return put(cacheName, req, res.clone()).then(() => res);
      return res;
    })
    .catch(() => undefined);
  if (hit) {
    event.waitUntil(fresh);
    return hit;
  }
  return (await fresh) || Response.error();
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);

  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(event, FONTS));
    return;
  }
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;
  if (path.startsWith('/api/') || path === '/sw.js') return;

  // Top-level pages only: game pages inside an iframe are handled with /modules/ below.
  if (req.mode === 'navigate' && req.destination === 'document' && !path.startsWith('/modules/')) {
    event.respondWith(navigation(event));
    return;
  }
  if (path.startsWith('/assets/')) {
    event.respondWith(cacheFirst(event, ASSETS, MAX_ASSETS));
    return;
  }
  // Covers keep their file name when the art is redrawn: show the saved one, refresh it for next time.
  if (path.startsWith('/covers/') && MEDIA_RE.test(path)) {
    event.respondWith(staleWhileRevalidate(event, MEDIA));
    return;
  }
  if (MEDIA_RE.test(path)) {
    event.respondWith(cacheFirst(event, MEDIA, MAX_MEDIA));
    return;
  }
  if (path.startsWith('/modules/') || path.startsWith('/vendor/') || SHELL_URLS.includes(path)) {
    event.respondWith(networkFirst(event, PAGES, MAX_PAGES));
  }
});
