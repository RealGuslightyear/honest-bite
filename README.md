# Honest Bite (prototype)

Scan a food barcode and get one score from 1 to 100 (100 best) for how healthy, clean and nutritious it is.
Installable web app (PWA). Data from Open Food Facts.

## Run it
Any static web host with HTTPS works (the camera needs HTTPS). For GitHub Pages: push this folder to a
repository, then Settings > Pages > Deploy from branch > main / root.

Locally: `python3 -m http.server 8000` in this folder, then open http://localhost:8000 (camera works on localhost).

## Files
- `js/scoring.js`: the scoring engine (pure functions, reused later by the native app)
- `js/contaminants.js` + `js/toxicants-data.js`: "Good to know" notes generated from research/toxicants.json (info only, no score effect)
- `js/data.js`: additive risk list, pesticide food types, organic labels, allergens
- `js/app.js`: screens, camera scanner (native BarcodeDetector, ZXing fallback for iPhone), offline cache and queue
- `sw.js`: offline app shell
- `vendor/zxing.min.js`: barcode reader library (@zxing/library 0.21.3, Apache-2.0)

## Open Food Facts usage (v0.4)
- Product reads use API v3 and send `app_name=HonestBite&app_version=...` (browsers can't set User-Agent).
- Requests are paced under OFF limits (14 product reads and 9 searches per minute). "Better choices" makes at most one search per product and caches it for 24 h.
- Products are cached in IndexedDB (up to 2,000), with localStorage as fallback.

## Tests
From the folder containing `app/` and `tests/`: `node tests/unit.mjs` (pass/fail) and `node tests/e2e.cjs` (Playwright, mocked data).
