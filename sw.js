// App shell cache so Honest Bite opens offline. Product data is cached by the app in IndexedDB.
const CACHE = "honestbite-v31";
const SHELL = ["./", "index.html", "css/app.css", "js/app.js", "js/scoring.js", "js/data.js", "js/contaminants.js", "js/toxicants-data.js",
  "js/additives.js", "js/additives-data.js", "js/labels.js", "js/labels-data.js", "js/knowledge.js", "js/explain.js", "js/ingredients.js", "js/foods.js", "js/photo-text.js", "js/quality.js", "js/guess.js", "js/tags.js", "js/usda.js", "js/label-reader.js", "js/report.js", "js/crash.js", "js/names.js", "js/evidence.js", "data/pesticides.json", "data/environment.json", "data/additives-efsa.json", "data/tag-en.json", "js/foods-sources.js", "data/category-profiles.json", "js/versions.js", "data/versions.json", "fonts/plus-jakarta-sans-latin-400-normal.woff2", "fonts/plus-jakarta-sans-latin-600-normal.woff2", "fonts/plus-jakarta-sans-latin-700-normal.woff2", "fonts/plus-jakarta-sans-latin-800-normal.woff2", "vendor/zxing.min.js",
  "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // API calls go straight to the network
  // Network first for the app files (so updates arrive), cache as fallback when offline.
  // App code skips the browser's own 10-minute cache (GitHub Pages), so a new version reaches phones at once.
  const code = /\.(js|css|html|webmanifest)$|\/$/.test(url.pathname);
  e.respondWith(fetch(e.request, code ? { cache: "no-cache" } : undefined).then((res) => {
    const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match("index.html"))));
});
