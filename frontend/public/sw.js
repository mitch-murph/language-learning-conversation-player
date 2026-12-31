// Offline support. Two jobs:
//   1. keep the app itself (page + bundle + fonts) so it opens with no signal
//   2. answer content requests from what Download saved (src/offline.ts),
//      including the byte-range requests Safari makes for audio
// The github.io origin is shared with other apps: only touch `cp-` caches.
const SHELL = "cp-shell-v1";
const CONTENT = "cp-content-v1"; // same name as in src/offline.ts
const FONTS = "cp-fonts-v1";
const PAGE = new URL("./", self.location).href;
const CONTENT_URL = `${PAGE}content/`;

// Store the page only once everything it references is stored, so the saved
// page never points at a bundle we don't have.
async function cacheShell(response) {
  const cache = await caches.open(SHELL);
  const html = await response.clone().text();
  const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((m) => new URL(m[1], PAGE).href)
    .filter((url) => url.startsWith(PAGE));
  await Promise.all(
    assets.map(async (url) => {
      if (!(await cache.match(url))) await cache.add(url);
    }),
  );
  await cache.put(PAGE, response);
  // Drop bundles left over from earlier deploys.
  for (const request of await cache.keys()) {
    if (request.url !== PAGE && !assets.includes(request.url)) await cache.delete(request);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    fetch(PAGE, { cache: "no-cache" }).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return cacheShell(res).then(() => self.skipWaiting());
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

async function rangeResponse(cached, range) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return cached;
  const blob = await cached.blob();
  const size = blob.size;
  // "bytes=-N" means the last N bytes.
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start > end) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": cached.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}

// Audio URLs carry their hash (?v=…), so a saved copy is never stale.
async function audio(request) {
  const cached = await (await caches.open(CONTENT)).match(request.url, { ignoreVary: true });
  if (!cached) return fetch(request);
  const range = request.headers.get("range");
  return range ? rangeResponse(cached, range) : cached;
}

// Lists and scripts change in place: network first, saved copy when offline.
async function json(request) {
  const cache = await caches.open(CONTENT);
  try {
    const res = await fetch(request);
    // Refresh only what Download saved.
    if (res.ok && (await cache.match(request, { ignoreVary: true }))) await cache.put(request, res.clone());
    return res;
  } catch (err) {
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) return cached;
    throw err;
  }
}

// Network first, so a new deploy shows up on the next online launch.
async function page(event) {
  try {
    const res = await fetch(event.request);
    if (res.ok) event.waitUntil(cacheShell(res.clone()).catch(() => {}));
    return res;
  } catch (err) {
    const cached = await (await caches.open(SHELL)).match(PAGE, { ignoreVary: true });
    if (cached) return cached;
    throw err;
  }
}

async function font(request) {
  const cache = await caches.open(FONTS);
  const cached = await cache.match(request, { ignoreVary: true });
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok || res.type === "opaque") await cache.put(request, res.clone());
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(font(request));
  } else if (url.href.startsWith(CONTENT_URL)) {
    event.respondWith(url.pathname.endsWith(".mp3") ? audio(request) : json(request));
  } else if (request.mode === "navigate") {
    event.respondWith(page(event));
  } else if (url.href.startsWith(PAGE)) {
    event.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit || fetch(request)));
  }
});
