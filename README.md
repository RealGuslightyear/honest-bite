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
- `js/additives.js` + `js/additives-data.js`: additive names (7 languages), functions, EU safety evaluations; finds additives in ingredient text by E-number or name
- `js/labels.js` + `js/labels-data.js`: labels and certifications, EU organic control codes with their certifiers
- `js/explain.js` + `js/knowledge.js`: the tap-to-open explanations behind every score part and highlight, each with sources
- `js/ingredients.js`: ingredient list in the app language (database text, ingredient names, or labelled machine translation)
- `data/category-profiles.json`: "compared with similar products" figures (Open Food Facts export, 4 Dec 2026, European labels)
- `data/name-cats.json`: guesses a product's type from its name and brand when the database has no category (57% of European products). Loaded only when needed.
- `data/tag-en.json`: English names for product types and labels that the database holds in other languages (from Open Food Facts' own lists; a type with no English name gets its nearest broader English type).
- `data/usda/NNN.json`: US packaged foods from USDA FoodData Central (Branded Foods, Oct 2026, public domain) that Open Food Facts lacks, or has without ingredients or nutrition. One file per last three barcode digits.
- `vendor/tesseract/`: Tesseract.js 7 (Apache 2.0) and language files (eng, por, spa, fra, deu, ita; MIT) for reading label photos on the phone. Loaded only when someone photographs a label.
- `js/report.js`: missing products are reported in the background (barcode, country, reason, label text, app version) to a Google Form set in `FORM`. Reports wait on the phone until it is set.
- `js/evidence.js` + `data/pesticides.json`, `data/environment.json`, `data/additives-efsa.json` (built by `tools/build-evidence.py` from the knowledge base): residue tests per crop (EFSA EU monitoring 2017, CC BY 4.0; USDA Pesticide Data Program 2016-2025, public domain), climate impact per product type when there is no Green-Score ("Source: ADEME, AGRIBALYSE v3.2", Licence Ouverte 2.0), and EFSA safe daily amounts per additive ("Source: EFSA OpenFoodTox 3.0", CC BY-ND 4.0: shown unchanged).
- `js/crash.js`: crash reporting through the same Google Form (reason "crash", barcode column "crash-<id>"): error message, place in our code, screen, app version, rough device type. Each error once per version per phone, at most 5 a day; offline errors and other sites' errors are ignored.
- `js/quality.js`: checks on the data before scoring. Cuts label text that follows an ingredient list (storage advice, nutrition text, addresses), sets aside typed text that is not a list at all, flags nutrition tables whose values cannot all be true (kJ against kcal, saturated fat above fat, more than 100 g in 100 g), and compares the additives in the typed list with the list on the pack photo. Measured on Portugal, 6 Dec 2026: 8% of typed lists carried extra text, 1% were not lists, 6% of nutrition tables contradict themselves.
- `js/versions.js` + `data/versions.json` (built by `tools/build-versions.py` from the full Open Food Facts export, 6 Dec 2026): regional versions of the same product, e.g. Coca-Cola with high fructose corn syrup in the USA and sugar in Europe. 288 product families (brand + product words, flavour words translated) whose recipe differs between markets. The app matches a scanned pack's own ingredient list and sugar to a market (the barcode's GS1 prefix must agree), then shows "American version" / "European version" with the differences, or "Standard version for <country>" with the other versions. Reasons come with sources (EU colour warning, US colour list, EU titanium dioxide ban, US cyclamate ban, US sugar prices, UK sugar levy); with no known law it says it is most likely the maker's choice. Products outside those families are still flagged when they contain something not allowed where the user lives. Information only: no score effect.
- `js/names.js`: product titles as "Brand: Product" in English, using the real product name.
- `data/photo-ingr/NNNN.json` + `js/photo-text.js` `photoPackLookup()` (built by `tools/build-photo-ingredients.py`, reader `tools/ingredients/ocr.py`): 635,538 ingredient lists read in advance from Open Food Facts pack photos (Google Cloud Vision text published in the `openfoodfacts-images` AWS open-data bucket) for products with no typed list: Portugal, Europe, USA, Asia, Africa. Machine-read, shown as "read automatically from a photo of the label". One file per last four digits of the barcode.
- `data/cat-typical.json`: for each type of product, how processed it usually is (NOVA) and how many additives it usually lists. Used, marked as an estimate, when a product has no ingredient list.
- `data/foods.json`, `js/foods-sources.js`: basic foods with no barcode (21,782) from the national food tables of Portugal (INSA), Denmark (DTU), France (ANSES-CIQUAL), the UK (CoFID), Norway (Matvaretabellen), Sweden (Livsmedelsverket) and the USA (USDA SR Legacy and Foundation Foods), with each table's required credit. Values copied, never averaged. Loaded on the first name search.
- `js/foods.js`: basic-food search (English and original names; the person's own country's table first)
- `tools/`: scripts that rebuild the generated data files (`build-data.mjs`, `build-profiles.mjs`, `build-toxicants.mjs`, `build-foods.mjs`, `build-categories.py`, `build-tag-names.py`, `build-usda-pack.py`). `tools/data/insa-names-en.tsv` holds the English names for the Portuguese table.
- `js/app.js`: screens, camera scanner (native BarcodeDetector, ZXing fallback for iPhone), offline cache and queue
- `sw.js`: offline app shell
- `vendor/zxing.min.js`: barcode reader library (@zxing/library 0.21.3, Apache-2.0)

## Open Food Facts usage (v0.5)
- Product reads use API v3 and send `app_name=HonestBite&app_version=...` (browsers can't set User-Agent).
- Requests are paced under OFF limits (14 product reads and 9 searches per minute). "Better choices" makes at most 3 searches per product (same type in your country, same type anywhere, broader type) and caches each for 24 h.
- Data from Open Food Facts is under the Open Database License; the app says so on every product and on About.
- Products are cached in IndexedDB (up to 2,000), with localStorage as fallback.

## Tests
From the repository root: `node tests/unit.mjs` (pass/fail) and `node tests/e2e.cjs` (Playwright, mocked data).
