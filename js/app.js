import { scoreProduct, WEIGHTS, INFO_PARTS, PART_LABELS, verdict, validBarcode, setProfiles, setCatTypical, setEvidence, ingredientTexts, allergensInText, likelyAllergens } from "./scoring.js";
import { loadNameModel, loadCatTypical, guessCategory } from "./guess.js";
import { loadPesticides, loadEnvironment, loadAdditivesEfsa } from "./evidence.js";
import { loadTagNames, englishTags } from "./tags.js";
import { titleOf, bestName, stripBrand, brandOf } from "./names.js";
import { usdaLookup, usdaProduct, fillFromUsda, fillFromExtra, extraLookup } from "./usda.js";
import { readLabelParts, readFront, english, repairSavedLabel, bestIngredients, labelCountry, readNutrition, nameFromIngredients } from "./label-reader.js";
import { reportProduct, flushReports } from "./report.js";
import { watchCrashes } from "./crash.js";
import { contaminantNotes, TOXICANTS_AS_OF } from "./contaminants.js";
import { ALLERGENS } from "./data.js";
import { explain, explainAdditive } from "./explain.js";
import { roleWord, norm, setAdditivesEfsa } from "./additives.js";
import { labelEntries } from "./labels.js";
import { ingredientsPlan, translate, langName } from "./ingredients.js";
import { loadFoods, searchFoods, foodValue } from "./foods.js";
import { FOOD_SOURCES } from "./foods-sources.js";
import { readIngredientsFromPhotos, photoPackLookup } from "./photo-text.js";
import { tidyProduct, cleanList, compareLists } from "./quality.js";
import { lookupAdditive } from "./additives.js";
import { loadVersions, detectVersion, versionLabel, placeOf, featureName } from "./versions.js";

const API = "https://world.openfoodfacts.org";
const FIELDS = [
  "code", "brands_tags", "product_name", "product_name_en", "product_name_pt", "product_name_es", "product_name_fr", "product_name_it", "product_name_de", "product_name_nl", "generic_name", "brands", "quantity", "image_front_url", "image_front_small_url",
  "nutriscore_grade", "nova_group", "ecoscore_grade", "environmental_score_grade", "additives_tags", "labels_tags",
  "allergens_tags", "traces_tags", "ingredients_text", "ingredients_text_en", "ingredients_analysis_tags", "ingredients_tags",
  "ingredients_n", "categories_tags", "nutriments", "countries_tags", "origins_tags", "packaging_tags", "packaging",
  "ingredients_text_pt", "ingredients_text_es", "ingredients_text_fr", "ingredients_text_it", "ingredients_text_de", "ingredients_text_nl",
  "lang", "ingredients_lc", "ingredients", "nova_groups_markers", "serving_size", "serving_quantity", "environmental_score_data", "images",
].join(",");
const FETCH_TIMEOUT = 12000;
const APP_VERSION = "0.18.0";
// Crashes are reported in the background (js/crash.js): error, place in our code, screen, version, rough device type.
const logCrash = watchCrashes(APP_VERSION);
// Open Food Facts asks apps to identify themselves. Browsers can't set User-Agent, so we send app_name/app_version.
const APP_ID = `app_name=HonestBite&app_version=${APP_VERSION}`;

const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => (typeof u === "string" && u.startsWith("https://") ? u : "");

// ---------- icons (inline SVG, no network needed) ----------
const P = {
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8v8M10.5 8v8M14 8v8M17 8v8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  right: '<path d="M9 18l6-6-6-6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  torch: '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5.1-6"/>',
  share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4M12 2v13"/>',
  compare: '<path d="M8 3L4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>',
  wifiOff: '<path d="M1 1l22 22M16.7 11.1A10.9 10.9 0 0 1 19 12.6M5 12.6a10.9 10.9 0 0 1 5.2-2.5M10.7 5A16 16 0 0 1 22.6 9M1.4 9a16 16 0 0 1 4.3-2.8M8.5 16.1a5 5 0 0 1 7 0M12 20h.01"/>',
  family: '<circle cx="9" cy="7" r="4"/><path d="M17 11a3 3 0 1 0 0-6M1 21v-1a6 6 0 0 1 12 0v1M17 15a5 5 0 0 1 6 5v1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7 15h10"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const ic = (name, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`;
const LOGO = `<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fae78"/><stop offset="1" stop-color="#22603c"/></linearGradient></defs><rect width="64" height="64" rx="18" fill="url(#lg)"/><path d="M20 44c0-14 9-24 26-26 1 15-6 27-20 28" fill="#fff"/><circle cx="46" cy="20" r="7" fill="url(#lg)"/><path d="M18 48c4-8 9-13 16-17" stroke="#22603c" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`;

// ---------- storage (all on the device, no account) ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem("fc." + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("fc." + k, JSON.stringify(v)); return true; } catch { return false; } },
};
// Countries we can filter "Better choices" by (Open Food Facts country tags).
const COUNTRIES = [["portugal", "Portugal"], ["spain", "Spain"], ["france", "France"], ["united-kingdom", "United Kingdom"], ["ireland", "Ireland"],
  ["germany", "Germany"], ["denmark", "Denmark"], ["norway", "Norway"], ["sweden", "Sweden"], ["italy", "Italy"], ["netherlands", "Netherlands"], ["belgium", "Belgium"], ["switzerland", "Switzerland"],
  ["united-states", "United States"], ["canada", "Canada"], ["brazil", "Brazil"], ["world", "Anywhere"]];
function guessCountry() {
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } })();
  const TZ = { "Europe/Lisbon": "portugal", "Atlantic/Madeira": "portugal", "Atlantic/Azores": "portugal", "Europe/Madrid": "spain", "Europe/Paris": "france",
    "Europe/London": "united-kingdom", "Europe/Dublin": "ireland", "Europe/Berlin": "germany", "Europe/Rome": "italy", "Europe/Amsterdam": "netherlands",
    "Europe/Brussels": "belgium", "Europe/Copenhagen": "denmark", "Europe/Oslo": "norway", "Europe/Stockholm": "sweden", "Europe/Zurich": "switzerland", "America/Sao_Paulo": "brazil", "America/Toronto": "canada", "America/Vancouver": "canada" };
  if (TZ[tz]) return TZ[tz];
  if (tz.startsWith("America/")) return "united-states";
  const region = (navigator.language || "").split("-")[1]?.toUpperCase();
  const R = { DK: "denmark", NO: "norway", SE: "sweden", PT: "portugal", ES: "spain", FR: "france", GB: "united-kingdom", IE: "ireland", DE: "germany", IT: "italy", NL: "netherlands", BE: "belgium", CH: "switzerland", US: "united-states", CA: "canada", BR: "brazil" };
  return R[region] || "world";
}
const DEFAULT_PROFILE = { allergens: [], diet: "none", diabetic: false, pregnant: false, kids: false, country: null };
const getProfile = () => { const p = { ...DEFAULT_PROFILE, ...store.get("profile", {}) }; if (!p.country) p.country = guessCountry(); return p; };

// "Compared with similar products" figures, loaded once and kept by the service worker for offline use.
let profilesP = null;
const loadProfiles = () => profilesP || (profilesP = fetch("data/category-profiles.json").then((r) => (r.ok ? r.json() : null)).catch(() => null));
let PROFILES = null;

// More than half the products in the database have no category. For those, guess the type from the name and brand,
// so typical values for that type can fill gaps (nutrition, processing, additives). Shown as "guessed" in the app.
let NAME_MODEL = null;
// Residue tests, climate figures and EFSA additive values: started at launch so lists and product pages score alike.
let evidenceP = null;
const loadEvidence = () => evidenceP || (evidenceP = Promise.all([loadPesticides(), loadEnvironment(), loadAdditivesEfsa()])
  .then(([pesticides, environment, efsa]) => { setEvidence({ pesticides, environment }); setAdditivesEfsa(efsa); if (!pesticides || !environment || !efsa) evidenceP = null; }));
loadEvidence();
async function guessType(p) {
  const [tagNames] = await Promise.all([loadTagNames(), loadEvidence()]);
  englishTags(p, tagNames);
  const noIngr = !ingredientTexts(p).length && !(p.additives_tags || []).length;
  if (noIngr || !Number(p.nova_group)) { const t = await loadCatTypical(); if (t) setCatTypical(t); }
  if ((p.categories_tags || []).some((c) => c.startsWith("en:")) || p.categories_guessed) return;
  NAME_MODEL = NAME_MODEL || await loadNameModel();
  applyGuess(p);
}
function applyGuess(p) {
  englishTags(p);
  if (!NAME_MODEL || p.categories_guessed || (p.categories_tags || []).some((c) => c.startsWith("en:"))) return p;
  // Types written in another language that we couldn't translate ("ca:cervesa-ipa") are words worth reading too.
  const foreign = [...(p.categories_tags || []).map((t) => t.replace(/^[a-z]{2}:/, "").replace(/-/g, " ")), p.source_usda?.category || ""].join(" ");
  const g = guessCategory(NAME_MODEL, `${p.product_name_en || p.product_name || p.generic_name || ""} ${foreign}`, p.brands);
  if (g) { p.categories_tags = [...(p.categories_tags || []), ...g.tags]; p.categories_guessed = g.tags[g.tags.length - 1].slice(3); }
  return p;
}

// Products and search results live in IndexedDB (room for thousands, unlike localStorage's ~5 MB).
// If IndexedDB is unavailable (some private modes), we fall back to localStorage.
const idb = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    if (!("indexedDB" in window)) return rej(new Error("no idb"));
    const r = indexedDB.open("honestbite", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error("blocked"));
  }));
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const tx = db.transaction("kv", mode); const req = fn(tx.objectStore("kv"));
      tx.oncomplete = () => res(req && req.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
    });
  };
  return {
    get: (k) => run("readonly", (s) => s.get(k)),
    set: (k, v) => run("readwrite", (s) => s.put(v, k)),
    del: (k) => run("readwrite", (s) => s.delete(k)),
  };
})();
const MAX_CACHED = 2000;
async function cacheGet(key) {
  try { return await idb.get(key); } catch { return store.get(key, null); }
}
async function cacheSet(key, value) {
  try { await idb.set(key, value); } catch { store.set(key, value); }
}
async function cacheProduct(p) {
  const idx = store.get("cacheIdx", []).filter((c) => c !== p.code);
  idx.unshift(p.code);
  const drop = idx.splice(MAX_CACHED);
  store.set("cacheIdx", idx);
  await cacheSet("p." + p.code, p);
  for (const c of drop) { try { await idb.del("p." + c); } catch { try { localStorage.removeItem("fc.p." + c); } catch {} } }
}
const getCachedProduct = (code) => cacheGet("p." + code);
// One-time move of products saved by older versions from localStorage into IndexedDB.
async function migrateCache() {
  if (store.get("migrated", false)) return;
  try {
    await idb.get("probe");
    for (const code of store.get("cacheIdx", [])) {
      const p = store.get("p." + code, null);
      if (p) { await idb.set("p." + code, p); localStorage.removeItem("fc.p." + code); }
    }
    store.set("migrated", true);
  } catch {}
  try { navigator.storage?.persist?.(); } catch {}
}
// Barcodes the database doesn't know are kept too, so they can be listed and sent to us.
function addMissing(code) {
  const h = store.get("history", []).filter((x) => x.code !== code);
  h.unshift({ code, name: "Not in database yet", brand: "", img: "", score: null, missing: true, ts: Date.now() });
  store.set("history", h.slice(0, 200));
}
function addHistory(p, r) {
  const h = store.get("history", []).filter((x) => x.code !== p.code);
  h.unshift({ code: p.code, name: productName(p), brand: firstBrand(p), img: p.image_front_small_url || p.image_front_url || "", score: r.score, ts: Date.now() });
  store.set("history", h.slice(0, 200));
}

// ---------- helpers ----------
function productName(p) { return titleOf(p, p.name_en_translated); }
function firstBrand(p) { return (p.brands || "").split(",")[0].trim(); }
function toast(msg, ms = 2600) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  t.style.animation = "none"; void t.offsetWidth; t.style.animation = "";
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
}
function haptic(ms = 40) { try { navigator.vibrate && navigator.vibrate(ms); } catch {} }
function thumb(url, size) {
  const u = safeUrl(url);
  return `<div class="thumb" ${size ? `style="width:${size}px;height:${size}px"` : ""}>${u ? `<img src="${esc(u)}" alt="" loading="lazy" onerror="this.remove()">` : ic("box")}</div>`;
}
// Escape a reference and turn its https links into real links.
function linkify(text) {
  return esc(text).replace(/https:\/\/[^\s<]+[^\s<.,;)]/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u.length > 48 ? u.slice(8, 46) + "…" : u.slice(8)}</a>`);
}
// "American version" / "Standard version for Portugal" card. Short text first; reasons and sources fold out.
function versionCard(v, country) {
  const here = countryName(country);
  const list = (fs) => fs.map(featureName).join(", ");
  const g1 = (sug) => (Math.round(sug * 10) / 10).toString();
  // "High fructose corn syrup instead of sugar" reads better than two separate lines.
  const lines = (more, fewer, sugar, other) => {
    more = [...more]; fewer = [...fewer];
    const out = [];
    for (const [a, b] of [["hfcs", "sugar"], ["sugar", "hfcs"]]) {
      if (more.includes(a) && fewer.includes(b)) { out.push(`Sweetened with ${featureName(a)} instead of ${featureName(b)}`); more.splice(more.indexOf(a), 1); fewer.splice(fewer.indexOf(b), 1); }
    }
    if (more.length) out.push(`Has ${list(more.slice(0, 5))}${more.length > 5 ? ` and ${more.length - 5} more` : ""}`);
    if (fewer.length) out.push(`No ${list(fewer.slice(0, 5))}${fewer.length > 5 ? ` and ${fewer.length - 5} more` : ""}`);
    if (sugar) out.push(`${sugar.here > sugar.there ? "More" : "Less"} sugar: ${g1(sugar.here)} g per 100 g (${other}: about ${g1(sugar.there)} g)`);
    return out;
  };
  const reasons = v.reasons.length ? v.reasons : [{ text: "We know of no law that requires this difference. It is most likely the maker's own choice for each market (taste, cost or local suppliers).", src: null }];
  const offLink = (c) => `https://world.openfoodfacts.org/product/${encodeURIComponent(c.code)}`;
  const why = `<details class="note-item ver-why"><summary><span class="grow"><b>Why it's different</b><span class="small muted">Reasons and sources</span></span>${ic("down")}</summary>
    <div class="small muted note-body">${reasons.map((x) => `<p>${esc(x.text)}${x.src ? `<br>Source: <a href="${esc(x.src[1])}" target="_blank" rel="noopener">${esc(x.src[0])}</a>` : ""}</p>`).join("")}
    ${v.sources.length ? `<p>How we know: we compared the ingredient lists of packs sold in each market (Open Food Facts). Examples: ${v.sources.slice(0, 6).map((c) => `<a href="${offLink(c)}" target="_blank" rel="noopener">${esc(placeOf(c.market))} ${esc(c.code)}</a>`).join(", ")}.</p>` : ""}
    ${v.kind === "foreign" ? "" : `<p>Recipes change over time, so an older pack can differ.</p>`}</div></details>`;
  if (v.kind === "other") {
    const ls = lines(v.diff.more, v.diff.fewer, v.diff.sugar, `${here} version`);
    return `<div class="card ver" id="verCard"><h2>${ic("globe")}${esc(versionLabel(v.market))}</h2>
      <p class="small">Made for ${esc(placeOf(v.market))}. The version normally sold in ${esc(here)} is different:</p>
      <ul class="ver-list">${ls.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>${why}</div>`;
  }
  if (v.kind === "standard") {
    return `<div class="card ver" id="verCard"><h2>${ic("globe")}Standard version for ${esc(here)}</h2>
      <p class="small">This is the recipe normally sold here. Other versions exist:</p>
      <ul class="ver-list">${v.others.map((o) => `<li><b>${esc(versionLabel(o.market))}:</b> ${esc(lines(o.more, o.fewer, o.sugar, "this one").join("; ").replace(/^./, (c) => c.toLowerCase()))}</li>`).join("")}</ul>${why}</div>`;
  }
  if (v.local) return `<div class="card ver" id="verCard"><h2>${ic("globe")}Older recipe?</h2>
    <p class="small">Our ingredient list for this product has ${esc(list(v.found.map((x) => x.f)))}, which is no longer allowed in food sold in ${esc(here)}. The pack in your hand probably has a newer recipe: check its label.</p>${why}</div>`;
  return `<div class="card ver" id="verCard"><h2>${ic("globe")}Made for another market</h2>
    <p class="small">This pack has ${esc(list(v.found.map((x) => x.f)))}, not allowed in food sold in ${esc(here)}. It was probably made for another country, or it is an older pack.</p>${why}</div>`;
}
function badge(score, cls = "") {
  if (score == null) return `<span class="score-badge ${cls}" style="--c:var(--grey)" title="Not in database">?</span>`;
  return `<span class="score-badge ${cls} tone-${verdict(score).tone}">${score}</span>`;
}
function timeAgo(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 172800) return "yesterday";
  return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

// ---------- header, tabs, navigation ----------
const TABS = [["scan", "Scan", "scan"], ["history", "History", "clock"], ["profile", "Profile", "user"], ["about", "About", "heart"]];
$("#tabbar .inner").innerHTML = TABS.map(([k, l, i]) =>
  k === "scan" ? `<button data-tab="${k}" class="scan-tab" aria-label="${l}"><span class="bubble">${ic(i)}</span>${l}</button>`
    : `<button data-tab="${k}">${ic(i)}${l}</button>`).join("");
$("#backBtn").innerHTML = ic("back");
function setHeader(title, { back = false, logo = false } = {}) {
  $("#title").innerHTML = (logo ? LOGO : "") + `<span>${esc(title)}</span>`;
  $("#backBtn").hidden = !back;
  document.title = title === "Honest Bite" ? "Honest Bite" : `${title} · Honest Bite`;
}
function setTab(tab) { document.querySelectorAll("#tabbar button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab)); }
let navDepth = -1;
function trackDepth() {
  const st = history.state;
  if (!st || typeof st.d !== "number") { navDepth += 1; history.replaceState({ d: navDepth }, ""); }
  else navDepth = st.d;
}
function goBack() { if ((history.state?.d ?? 0) > 0) history.back(); else location.hash = "#/"; }

// Up arrow under the back button after a jump down the page: takes you back to where you tapped.
const retBtn = document.createElement("button");
retBtn.className = "icon-btn return-btn"; retBtn.id = "returnBtn"; retBtn.setAttribute("aria-label", "Back to where you were"); retBtn.hidden = true;
document.body.appendChild(retBtn);
let retY = 0, retFrom = null;
function hideReturn() { retBtn.hidden = true; retFrom = null; }
function showReturn(y, from) {
  retY = y; retFrom = from; delete retBtn.dataset.armed; retBtn.innerHTML = ic("back"); retBtn.hidden = false;
}
retBtn.onclick = () => {
  const from = retFrom; hideReturn();
  window.scrollTo({ top: retY, behavior: "smooth" });
  if (from) { from.classList.remove("flash"); void from.offsetWidth; from.classList.add("flash"); }
};
// Gone once you're back near the spot yourself.
window.addEventListener("scroll", () => { if (!retBtn.hidden && Math.abs(window.scrollY - retY) < 40 && retBtn.dataset.armed) hideReturn(); else if (!retBtn.hidden && Math.abs(window.scrollY - retY) > 200) retBtn.dataset.armed = "1"; }, { passive: true });

// Every render gets a token; slow network results for an old screen are dropped.
let renderToken = 0;
const newRender = () => ++renderToken;
const stale = (t) => t !== renderToken;

// ---------- data ----------
// Open Food Facts limits: 15 product reads and 10 searches per minute per user. We pace ourselves under that.
const LIMITS = { product: { max: 14, win: 60000, t: [] }, search: { max: 9, win: 60000, t: [] } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function throttle(kind) {
  const l = LIMITS[kind];
  for (;;) {
    const now = Date.now();
    l.t = l.t.filter((x) => now - x < l.win);
    if (l.t.length < l.max || window.__HB_NO_THROTTLE) { l.t.push(now); return; }
    await sleep(l.win - (now - l.t[0]) + 50);
  }
}
class BusyError extends Error {}
async function getJSON(url) {
  url += (url.includes("?") ? "&" : "?") + APP_ID;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (res.status === 404) return { notFound: true };
    if (res.status === 429 || res.status === 503) throw new BusyError("busy");
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}
async function fetchProduct(code) {
  await throttle("product");
  const json = await getJSON(`${API}/api/v3/product/${encodeURIComponent(code)}?fields=${FIELDS}`);
  const ok = json.status === 1 || /^success/.test(String(json.status || ""));
  if (json.notFound || !ok || !json.product) return null;
  json.product.code = json.product.code || code;
  return json.product;
}
async function searchProducts(q) {
  await throttle("search");
  const json = await getJSON(`${API}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=30&fields=${FIELDS}`);
  return (json.products || []).filter((x) => x.code && (x.product_name || x.product_name_en));
}
const ALT_TTL = 24 * 3600 * 1000;
const catName = (c) => c.replace(/^[a-z]{2}:/, "").replace(/-/g, " ");
// One category search, cached for a day, retried once if the network hiccups.
async function searchCategory(cat, country) {
  const key = `alt2.${cat}.${country}`;
  const hit = await cacheGet(key);
  if (hit && Date.now() - hit.ts < ALT_TTL) return hit.products;
  const url = `${API}/api/v2/search?categories_tags=${encodeURIComponent(cat)}${country && country !== "world" ? `&countries_tags=${encodeURIComponent("en:" + country)}` : ""}&fields=${FIELDS}&page_size=50&sort_by=popularity_key`;
  let json;
  for (let attempt = 0; ; attempt++) {
    await throttle("search");
    try { json = await getJSON(url); break; } catch (e) {
      if (e instanceof BusyError || attempt >= 1) throw e;
      await sleep(1500);
    }
  }
  const products = json.products || [];
  cacheSet(key, { ts: Date.now(), products });
  return products;
}
// Better choices: same kind of product first (most specific category), sold where you live first.
// Widen step by step, and say so when the suggestions are a broader kind of product.
async function fetchAlternatives(p, current) {
  const cats = (p.categories_tags || []).filter((c) => c.startsWith("en:"));
  if (!cats.length) return { alts: [], note: "noCategory" };
  const profile = getProfile();
  const country = profile.country || "world";
  const better = (products) => products
    .filter((x) => x.code && x.code !== p.code && (x.product_name || x.product_name_en))
    .map((x) => ({ p: x, r: scoreProduct(applyGuess(x), profile) }))
    .filter((x) => !x.r.blocked && x.r.sure && x.r.score >= current + 10)
    .sort((a, b) => b.r.score - a.r.score);
  const specific = cats[cats.length - 1];
  const steps = [[specific, country]];
  if (country !== "world") steps.push([specific, "world"]);
  if (cats.length > 1) steps.push([cats[cats.length - 2], country]);
  const seen = new Set();
  let out = [], used = null;
  for (const [cat, c] of steps) {
    const found = better(await searchCategory(cat, c)).filter((x) => !seen.has(x.p.code));
    found.forEach((x) => seen.add(x.p.code));
    if (found.length) { out = found.slice(0, 4); used = { cat, country: c }; break; }
  }
  return { alts: out, used, specific };
}
function countryName(c) { return (COUNTRIES.find(([k]) => k === c) || [c, c])[1]; }
async function loadAlternatives(p, r, token) {
  const box = $("#alts"); if (!box) return;
  const head = `<h2>Better choices</h2>`;
  try {
    const { alts, used, specific } = await fetchAlternatives(p, r.score);
    if (stale(token)) return;
    let note = "";
    if (used && used.cat !== specific) note = `No better ${catName(specific)} found. Other ${catName(used.cat)}:`;
    else if (used && used.country === "world" && getProfile().country !== "world") note = `None found in ${countryName(getProfile().country)}. These are sold elsewhere:`;
    box.innerHTML = head + (alts.length
      ? (note ? `<p class="small muted" style="margin:-4px 0 6px">${esc(note)}</p>` : "") + alts.map(({ p: a, r: ar }) =>
        `<a class="list-item" href="#/p/${esc(a.code)}">${thumb(a.image_front_small_url)}
          <div class="grow"><div class="name">${esc(productName(a))}</div><div class="sub">${esc(firstBrand(a))}</div></div>${badge(ar.score)}</a>`).join("")
      : `<p class="small muted" style="margin:0">${r.score >= 75 ? "This is already one of the best in its category." : specific ? `No clearly better ${esc(catName(specific))} found in the database yet.` : "This product has no category in the database, so we can't compare it."}</p>`);
  } catch (e) {
    if (stale(token)) return;
    if (!(e instanceof BusyError)) logCrash(e);
    box.innerHTML = head + `<p class="small muted" style="margin:0 0 10px">${e instanceof BusyError ? "The food database is busy right now." : "Couldn't load suggestions right now."}</p><button class="btn secondary sm" id="altRetry">Try again</button>`;
    $("#altRetry").onclick = () => { box.innerHTML = head + `<p class="small muted" style="margin:0">Loading…</p>`; loadAlternatives(p, r, token); };
  }
}
// What the person read from their own label photo, kept on the phone. Fills only what the databases lack.
async function withUserLabel(code, p) {
  let u = await cacheGet("user." + code);
  if (!u) return p;
  if (!u.v) { u = { ...repairSavedLabel(u), v: APP_VERSION }; await cacheSet("user." + code, u); }
  if (!p) p = { code, product_name: u.name || "", brands: "", categories_tags: [], nutriments: {}, countries_tags: [], lang: "en", from_user_label: true };
  if (u.name && !p.product_name) p.product_name = u.name;
  if (u.brand && !p.brands) p.brands = u.brand;
  if (p.ingredients_by_user && !u.ingredients) { delete p.ingredients_from_photo; delete p.ingredients_by_user; }
  if (u.ingredients && (p.ingredients_by_user || !ingredientTexts(p).length)) { p.ingredients_from_photo = u.ingredients; p.ingredients_from_photo_lang = u.lang || ""; p.ingredients_by_user = true; }
  const n = p.nutriments || {};
  if (u.nutrition && Object.keys(u.nutrition).length && n.sugars_100g == null && n["saturated-fat_100g"] == null && n.salt_100g == null) {
    p.nutriments = { ...n, ...u.nutrition }; p.nutrition_by_user = true;
  }
  return p;
}
async function loadProduct(code) {
  try {
    let p = await fetchProduct(code);
    // Open Food Facts doesn't have it, or lacks the ingredients or nutrition: try USDA's US packaged foods.
    const n = p && p.nutriments ? p.nutriments : {};
    if (!p || !ingredientTexts(p).length || n.sugars_100g == null) {
      const row = await usdaLookup(code);
      if (row && !p && !row.fill) p = usdaProduct(code, row);
      else if (row && p) fillFromUsda(p, row);
    }
    // Products we researched ourselves: whole ones Open Food Facts lacks, or the part it is missing.
    const n2 = p && p.nutriments ? p.nutriments : {};
    if (!p || !ingredientTexts(p).length || n2.sugars_100g == null) {
      const ex = await extraLookup(code);
      if (ex && !p && ex.product_name) p = ex;
      else if (ex && p) fillFromExtra(p, ex);
    }
    p = await withUserLabel(code, p);
    if (p) await cacheProduct(p);
    return { p, fromCache: false };
  } catch (e) {
    const p = await withUserLabel(code, await getCachedProduct(code));
    if (!p && e instanceof BusyError) return { p: null, busy: true };
    return { p, fromCache: !!p, offline: !p };
  }
}

// ---------- scanner ----------
let scanner = null;
let scanSession = 0;
async function startScanner(onCode) {
  const session = ++scanSession;
  const video = $("#video");
  const hits = new Map();
  const accept = (raw) => {
    const code = String(raw).trim();
    if (!validBarcode(code) || session !== scanSession) return;
    hits.set(code, (hits.get(code) || 0) + 1);
    if (hits.get(code) >= 2) { stopScanner(); haptic(60); onCode(code); }
  };
  const constraints = { video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false };
  const guard = (stream) => { // the person left the scan screen while the camera was starting
    if (session !== scanSession) { stream?.getTracks().forEach((t) => t.stop()); return true; }
    return false;
  };

  if ("BarcodeDetector" in window) {
    let formats = [];
    try { formats = await window.BarcodeDetector.getSupportedFormats(); } catch {}
    if (formats.includes("ean_13")) {
      const detector = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"].filter((f) => formats.includes(f)) });
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (guard(stream)) return;
      video.srcObject = stream; await video.play().catch(() => {});
      let alive = true;
      scanner = { stream, stop() { alive = false; stream.getTracks().forEach((t) => t.stop()); } };
      const loop = async () => {
        if (!alive) return;
        if (video.readyState >= 2) { try { (await detector.detect(video)).forEach((c) => accept(c.rawValue)); } catch {} }
        setTimeout(loop, 100);
      };
      loop();
      return;
    }
  }
  // iPhone Safari and others: ZXing, bundled locally so it also works offline.
  if (!window.ZXing) await loadScript("vendor/zxing.min.js");
  if (session !== scanSession) return;
  const F = window.ZXing.BarcodeFormat;
  const hints = new Map([[window.ZXing.DecodeHintType.POSSIBLE_FORMATS, [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E]], [window.ZXing.DecodeHintType.TRY_HARDER, true]]);
  const reader = new window.ZXing.BrowserMultiFormatReader(hints, 120);
  scanner = { reader, get stream() { return video.srcObject; }, stop() { try { reader.reset(); } catch {} } };
  await reader.decodeFromConstraints(constraints, video, (result) => { if (result) accept(result.getText()); });
  if (session !== scanSession) { try { reader.reset(); } catch {} }
}
function stopScanner() { scanSession++; if (scanner) { scanner.stop(); scanner = null; } }
function loadScript(src) {
  return new Promise((ok, fail) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
}
async function setTorch(on) {
  const track = scanner?.stream?.getVideoTracks?.()[0];
  if (!track) return false;
  try { await track.applyConstraints({ advanced: [{ torch: on }] }); return true; } catch { return false; }
}
function torchSupported() {
  const track = scanner?.stream?.getVideoTracks?.()[0];
  try { return !!track?.getCapabilities?.().torch; } catch { return false; }
}

// ---------- screens ----------
function renderScan() {
  newRender(); stopScanner(); setHeader("Honest Bite", { logo: true }); setTab("scan");
  const queue = store.get("queue", []);
  const recent = store.get("history", []).slice(0, 10);
  view.innerHTML = `
    <div class="hero-scan hero-idle" id="scanBox">
      <div class="art">${ic("scan")}</div>
      <h2>Know what's really inside</h2>
      <p>Scan any food barcode to see additives, processing, pesticides and GMOs in one score.</p>
      <button class="btn" id="startCam">${ic("camera")} Start scanning</button>
    </div>
    <div class="quick">
      <button id="qType"><span class="ic">${ic("hash")}</span>Type barcode</button>
      <button id="qSearch"><span class="ic">${ic("search")}</span>Search by name</button>
    </div>
    <form id="manual" style="margin-top:12px" hidden>
      <div class="field">${ic("hash")}<input id="codeInput" inputmode="numeric" pattern="[0-9 ]*" autocomplete="off" enterkeyhint="go" placeholder="e.g. 5601234567890" aria-label="Barcode number"><button class="btn" type="submit">Check</button></div>
      <div class="err" id="codeErr" hidden></div>
    </form>
    <form id="nameSearch" style="margin-top:12px" hidden>
      <div class="field">${ic("search")}<input id="nameInput" type="search" autocomplete="off" enterkeyhint="search" placeholder="Food, product or brand" aria-label="Food or product name"><button class="btn" type="submit">Search</button></div>
    </form>
    ${queue.length ? `<div class="banner info" style="margin-top:14px">${ic("wifiOff")}<div><b>${queue.length} scan${queue.length > 1 ? "s" : ""} waiting for internet</b><span class="small">We'll check ${queue.length > 1 ? "them" : "it"} automatically when you're back online.</span></div></div>` : ""}
    ${recent.length ? `<div class="section-title">Recently scanned</div><div class="strip">${recent.map((x) => `<a href="#/p/${esc(x.code)}">${thumb(x.img)}${badge(x.score, "sm score-badge")}<div class="nm">${esc(x.name)}</div></a>`).join("")}</div>`
      : `<div class="section-title">Try it</div><div class="strip">${[["3017624010701", "Nutella"], ["5449000000996", "Coca-Cola"], ["3274080005003", "Spring water"]].map(([c, n]) => `<a href="#/p/${c}"><div class="thumb">${ic("box")}</div><div class="nm">${n}</div></a>`).join("")}</div>`}`;
  $("#startCam").onclick = openCamera;
  const toggle = (show, hide, input) => { $(hide).hidden = true; $(show).hidden = !$(show).hidden; if (!$(show).hidden) $(input).focus(); };
  $("#qType").onclick = () => toggle("#manual", "#nameSearch", "#codeInput");
  $("#qSearch").onclick = () => toggle("#nameSearch", "#manual", "#nameInput");
  $("#manual").onsubmit = (e) => {
    e.preventDefault();
    const code = $("#codeInput").value.replace(/\D/g, "");
    const err = $("#codeErr");
    if (code.length < 8 || code.length > 14) { err.textContent = "Barcodes have 8 to 14 digits. Check the number under the bars."; err.hidden = false; return; }
    err.hidden = true;
    location.hash = "#/p/" + code;
  };
  $("#nameSearch").onsubmit = (e) => {
    e.preventDefault();
    const q = $("#nameInput").value.trim();
    if (q.length >= 2) location.hash = "#/search/" + encodeURIComponent(q);
  };
  if (store.get("camOk", false) && !document.querySelector(".intro")) openCamera();
}

async function openCamera() {
  const box = $("#scanBox");
  if (!box) return;
  box.className = "hero-scan";
  box.innerHTML = `<video id="video" playsinline muted autoplay></video><div class="shade"></div><div class="frame"><i></i><i></i><i></i><i></i></div><div class="laser"></div>
    <div class="tools"><button class="glass-btn" id="torchBtn" aria-label="Flashlight" hidden>${ic("torch")}</button><button class="glass-btn" id="closeCam" aria-label="Stop camera">${ic("x")}</button></div>
    <div class="hint">Line up the barcode inside the frame</div>`;
  $("#closeCam").onclick = () => { store.set("camOk", false); renderScan(); };
  try {
    await startScanner((code) => {
      const b = $("#scanBox"); if (b) b.classList.add("found");
      setTimeout(() => { location.hash = "#/p/" + code; }, 180);
    });
    store.set("camOk", true);
    setTimeout(() => {
      const t = $("#torchBtn");
      if (t && torchSupported()) {
        t.hidden = false; let on = false;
        t.onclick = async () => { on = !on; if (await setTorch(on)) t.classList.toggle("on", on); else on = !on; };
      }
    }, 600);
  } catch (e) {
    stopScanner();
    store.set("camOk", false);
    if (!$("#scanBox")) return;
    const denied = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
    box.className = "hero-scan hero-idle";
    box.innerHTML = `<div class="art">${ic(denied ? "camera" : "alert")}</div>
      <h2>${denied ? "Camera access is off" : "Camera not available"}</h2>
      <p>${denied ? "Allow camera access for this app in your phone's settings, then try again." : "We couldn't open a camera on this device. You can type the barcode or search by name instead."}</p>
      <button class="btn" id="retry">Try again</button>`;
    $("#retry").onclick = openCamera;
  }
}

function skeleton() {
  return `<div class="result-hero"><div class="ph-row"><div class="sk" style="width:72px;height:72px;border-radius:16px"></div><div class="grow"><div class="sk" style="height:18px;width:70%"></div><div class="sk" style="height:12px;width:40%;margin-top:8px"></div></div></div>
    <div class="score-row"><div class="sk" style="width:128px;height:128px;border-radius:50%"></div><div class="grow"><div class="sk" style="height:26px;width:60%"></div><div class="sk" style="height:12px;width:80%;margin-top:10px"></div></div></div></div>
    <div class="card"><div class="sk" style="height:14px;width:40%"></div><div class="sk" style="height:12px;margin-top:14px"></div><div class="sk" style="height:12px;margin-top:10px;width:85%"></div></div>`;
}

const VERDICT_SUB = {
  great: "A clean, wholesome choice.",
  good: "A reasonable choice.",
  poor: "Fine now and then. There may be better options.",
  bad: "Best avoided or kept as a rare treat.",
};

async function renderProduct(code) {
  const token = newRender(); stopScanner(); setHeader("Result", { back: true }); setTab("scan");
  view.innerHTML = skeleton();
  const { p, fromCache, offline, busy } = await loadProduct(code);
  if (stale(token)) return;
  if (busy) {
    view.innerHTML = `<div class="empty"><div class="art">${ic("clock")}</div><h2>The food database is busy</h2>
      <p>Too many lookups in a short time. Wait a minute and try again.</p>
      <button class="btn" id="retryBusy">Try again</button></div>`;
    $("#retryBusy").onclick = () => renderProduct(code);
    return;
  }
  if (offline) {
    const q = store.get("queue", []);
    if (!q.includes(code)) { q.push(code); store.set("queue", q); }
    view.innerHTML = `<div class="empty"><div class="art">${ic("wifiOff")}</div><h2>You're offline</h2>
      <p>We saved barcode <b>${esc(code)}</b> and will check it as soon as you're back online. You'll find it in History.</p>
      <a class="btn" href="#/">Scan another</a></div>`;
    return;
  }
  if (!p) return renderNotFound(code);
  // Cut label text that isn't part of the ingredient list, set aside text that isn't a list at all, check the nutrition table.
  tidyProduct(p);
  // No ingredient list typed in: read it from the pack photos (kept on the phone once found).
  if (!ingredientTexts(p).length && !p.ingredients_from_photo) {
    const hit = (await cacheGet("ocr2." + code)) || (await photoPackLookup(code));
    const hitOk = hit && hit.text && !cleanList(hit.text).doubt; // a recipe or other pack text read by mistake is not used
    if (hitOk) { p.ingredients_from_photo = hit.text; p.ingredients_from_photo_lang = hit.lang; p.ingredients_photo = hit.photo; tidyProduct(p); }
    else if (!hit && navigator.onLine) {
      readIngredientsFromPhotos(p).then((found) => {
        cacheSet("ocr2." + code, found ? { ...found, ts: Date.now() } : { text: null, ts: Date.now() });
        if (found && !stale(token)) { const y = window.scrollY; renderProduct(code).then(() => window.scrollTo(0, y)); }
      });
    }
  }
  if (PROFILES === null) { const x = await loadProfiles(); PROFILES = x; setProfiles(x); if (stale(token)) return; }
  await guessType(p);
  if (stale(token)) return;
  // English title: the real name in English, else the maker's-language name translated (kept on the phone).
  const bn = bestName(p);
  if (bn.name && bn.lang !== "en" && !p.name_en_translated) {
    const toTranslate = stripBrand(bn.name, brandOf(p));
    const t = await Promise.race([translate(toTranslate, bn.lang || "autodetect", "en", { cacheGet, cacheSet }).catch(() => null), new Promise((r) => setTimeout(() => r(null), 2500))]);
    if (stale(token)) return;
    if (t && !/^(MYMEMORY|PLEASE SELECT)/i.test(t)) { p.name_en_translated = t; cacheProduct(p); }
  }
  const profile = getProfile();
  const r = scoreProduct(p, profile);
  addHistory(p, r);
  // Which regional version is this pack (American, European...)? Information only, never changes the score.
  const VD = await Promise.race([loadVersions(), new Promise((res) => setTimeout(() => res(null), 3000))]);
  if (stale(token)) return;
  let ver = null;
  try { ver = detectVersion(p, profile.country, VD, r.additives.map((a) => a.code)); } catch (e) { ver = null; }
  if (!ingredientTexts(p).length && (p.nutriments || {}).sugars_100g == null && !p.from_user_label) reportProduct({ code: p.code, country: profile.country, reason: "no ingredients or nutrition", version: APP_VERSION });
  const shown = r.blocked ? r.personalScore : r.score;
  const tone = r.verdict.tone;
  const blocks = r.warnings.filter((w) => w.severity === "block");
  const warns = r.warnings.filter((w) => w.severity === "warn");
  const myAllergens = new Set(profile.allergens);
  const tagName = (t) => t.replace(/^[a-z]{2}:/, "");
  // Allergens from the database, plus allergens we know an additive carries (lysozyme E1105 is made from egg).
  const allergenFrom = new Map((p.allergens_tags || []).map((t) => [tagName(t), null]));
  const fromText = allergensInText(p);
  for (const a of fromText) allergenFrom.set(a, null);
  for (const a of r.additives) if (a.allergen && !allergenFrom.get(a.allergen)) allergenFrom.set(a.allergen, `${(a.name || a.code).toLowerCase()} (${a.code})`);
  const allergens = [...allergenFrom.keys()];
  const likely = allergens.length ? [] : likelyAllergens(p);
  const cap1 = (t) => t[0].toUpperCase() + t.slice(1);
  const traces = (p.traces_tags || []).map(tagName).filter((t) => !allergens.includes(t));
  const labels = labelEntries(p);
  const gmo = r.parts.chemicals.gmo;
  const C = 2 * Math.PI * 52;
  const notes = contaminantNotes(p, profile);
  const ctx = { country: profile.country, profiles: PROFILES };
  const panels = new Map(); // id -> function that builds the explanation when first opened
  let pid = 0;
  const panel = (build) => { const id = "x" + ++pid; panels.set(id, build); return id; };
  setHeader(productName(p), { back: true });

  // "Watch out" and "The good" lines jump down to the explanation they come from, and open it.
  const hlItem = (h, good) => `<button class="hl-item" data-go="${esc(h.key)}"><span class="ic">${ic(good ? "check" : "alert")}</span><span class="grow"><b>${esc(h.title)}</b><span class="small muted">${esc(h.sub)}</span></span>${ic("down")}</button>`;


  view.innerHTML = `
    ${fromCache ? `<div class="banner info">${ic("wifiOff")}<div>Offline. Showing the copy saved on your phone.</div></div>` : ""}
    ${blocks.length ? `<div class="banner block">${ic("x")}<div><b>Not for you</b><ul>${blocks.map((w) => `<li>${esc(w.text)}</li>`).join("")}</ul></div></div>` : ""}
    ${warns.length ? `<div class="banner warn">${ic("alert")}<div><b>Check this</b><ul>${warns.map((w) => `<li>${esc(w.text)}</li>`).join("")}</ul></div></div>` : ""}
    <section class="result-hero tone-${tone}">
      <div class="ph-row">${thumb(p.image_front_url || p.image_front_small_url)}
        <div class="grow"><h2>${esc(productName(p))}</h2>${p.name_en_translated ? `<div class="small muted name-en">On the pack: ${esc(bestName(p).name)}</div>` : ""}<div class="small muted">${esc([firstBrand(p), p.quantity].filter(Boolean).join(" · "))}</div>${p.categories_guessed ? `<div class="small muted guessed">Type guessed from the name: ${esc(p.categories_guessed.replace(/-/g, " "))}</div>` : ""}</div></div>
      <div class="score-row">
        <div class="ring" role="img" aria-label="Score ${shown} out of 100">
          <svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="52" fill="none" stroke-width="11"/>
          <circle class="val" cx="60" cy="60" r="52" fill="none" stroke-width="11" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-target="${C * (1 - shown / 100)}"/></svg>
          <div class="num"><div><b data-count="${shown}">0</b><span>out of 100</span></div></div>
        </div>
        <div class="grow">
          <div class="verdict">${esc(r.blocked ? "Not for you" : r.verdict.label)}</div>
          <div class="verdict-sub">${r.blocked ? `Score for everyone else: <b>${r.score}</b>` : VERDICT_SUB[tone]}</div>
          <div class="pills">
            <span class="pill ${r.sure ? "ok" : "warn"}">${ic(r.sure ? "check" : "info")}${r.sure ? `${r.confidence}% sure` : "Not sure"}</span>
            ${ver ? `<button class="pill ${ver.kind === "standard" ? "ok" : "warn"} pill-btn" id="verPill">${ic("globe")}${esc(ver.kind === "standard" ? "Standard version" : ver.kind === "other" ? versionLabel(ver.market) : ver.local ? "Older recipe?" : "Made for another market")}</button>` : ""}
            ${r.organic ? `<span class="pill ok">${ic("leaf")}Organic</span>` : ""}
            ${gmo === "free" ? `<span class="pill ok">${ic("shield")}Non-GMO</span>` : gmo === "contains" ? `<span class="pill bad">${ic("alert")}Contains GMO</span>` : gmo === "possible" ? `<span class="pill warn">${ic("alert")}Possible GMO</span>` : ""}
          </div>
        </div>
      </div>
      ${!r.sure ? `<div class="note">Some information is missing for this product, so this is our best estimate (${r.confidence}% of the score is based on real data).</div>` : ""}
      ${r.caps.map((c) => `<div class="note bad">${esc(c)}</div>`).join("")}
      <div class="actions">
        <a class="btn secondary" href="#/history/pick/${esc(code)}">${ic("compare")}Compare</a>
        <button class="btn secondary" id="shareBtn">${ic("share")}Share</button>
      </div>
    </section>

    ${ver ? versionCard(ver, profile.country) : ""}

    ${r.highlights.good.length || r.highlights.bad.length ? `<div class="card hl-grid">
      <p class="small muted tap-hint">Tap a line to jump to why.</p>
      ${r.highlights.bad.length ? `<div class="hl bad"><h3>Watch out</h3>${r.highlights.bad.map((h) => hlItem(h, false)).join("")}</div>` : ""}
      ${r.highlights.good.length ? `<div class="hl good"><h3>The good</h3>${r.highlights.good.map((h) => hlItem(h, true)).join("")}</div>` : ""}
    </div>` : ""}

    ${notes.length ? `<div class="card"><h2>Good to know</h2>
      <p class="small muted" style="margin:-4px 0 6px">About this <b>type</b> of food, not this exact pack. Information only: it doesn't change the score.</p>
      ${notes.map((n) => `<details class="note-item${n.forYou ? " for-you" : ""}"><summary><span class="grade g-${n.letter}" title="Evidence: ${esc(n.gradeLabel)}">${n.letter}</span><span class="grow"><b>${esc(n.name)}</b>${n.forYou ? `<span class="pill warn" style="margin-left:6px">Relevant for you</span>` : ""}<span class="small muted">${esc(n.message)}</span></span>${ic("down")}</summary>
        <div class="small muted note-body"><div><b>Evidence:</b> ${esc(n.grade)}${n.gradeLabel ? ` (${esc(n.gradeLabel.toLowerCase())})` : ""}</div>
        <div><b>Why it shows:</b> this product lists ${esc(n.because)}.</div>
        ${n.eu ? `<div><b>EU:</b> ${esc(n.eu)}${n.us ? ` · <b>USA:</b> ${esc(n.us)}` : ""}</div>` : ""}
        ${n.refs.length ? `<div class="refs"><b>Sources</b><ol>${n.refs.map((x) => `<li value="${x.n}">${linkify(x.text)}</li>`).join("")}</ol></div>` : ""}</div></details>`).join("")}
      <p class="small muted" style="margin:10px 0 0">Evidence grades: A established, B probable, C contested, D limited, E reassuring. From our toxicants study (${esc(TOXICANTS_AS_OF || "2026")}).</p>
    </div>` : ""}

    <div class="card"><h2>Why this score</h2>
      <p class="small muted tap-hint">Tap a part to see what's behind it.</p>
      ${[...Object.keys(WEIGHTS), ...INFO_PARTS].map((k) => {
        const part = r.parts[k]; const t = verdict(part.points).tone;
        const id = panel(() => explain(k, p, r, ctx));
        return `<details class="part x tone-${t}" data-x="${id}" data-part="${k}"><summary><div class="grow"><div class="part-top"><span>${PART_LABELS[k]}${part.confidence < 1 ? `<span class="est">${part.confidence === 0 ? "NO DATA" : "ESTIMATE"}</span>` : ""}</span><span><span class="wt">${WEIGHTS[k] ? `${WEIGHTS[k]}% · ` : "Info only, not in the score · "}</span><span class="pts">${Math.round(part.points)}</span></span></div>
          <div class="bar"><i data-w="${Math.max(3, part.points)}"></i></div>
          <div class="small muted">${esc(part.detail)}</div></div>${ic("down")}</summary><div class="ex" data-body></div></details>`;
      }).join("")}
    </div>

    <div class="card" id="addCard"><h2>Additives${r.additives.length ? ` (${r.additives.length})` : ""}</h2>
      ${r.additives.length ? `<div class="legend"><span><i style="background:var(--bad)"></i>High concern</span><span><i style="background:var(--poor)"></i>Limit</span><span><i style="background:var(--grey)"></i>Low concern</span></div>` + r.additives.map((a) => {
        const id = panel(() => explainAdditive(a));
        const role = roleWord(a);
        return `<details class="add x lvl-${a.level}" data-x="${id}"><summary><span class="dot"></span><div class="grow">
        <div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px"><b>${esc(a.code)} · ${esc(a.name || "Additive")}</b><span class="lvl-tag">${a.level === "high" ? "High concern" : a.level === "moderate" ? "Limit" : "Low"}</span></div>
        <div class="small muted">${esc([role, a.allergen ? `contains ${a.allergen === "eggs" ? "egg protein" : a.allergen.replace(/-/g, " ")}` : ""].filter(Boolean).join(" · ") || a.why)}</div></div>${ic("down")}</summary><div class="ex" data-body></div></details>`;
      }).join("")
      : `<p class="muted" style="margin:0">${esc(r.parts.additives.typical ? r.parts.additives.detail : r.parts.additives.guess ? "Probably none: a single-ingredient food with no ingredient list in the database (not sure)." : r.parts.additives.confidence === 0 ? "No ingredient information available." : "No additives. Nothing artificial added.")}</p>`}
    </div>

    <div class="card"><h2>Allergens</h2>
      ${allergens.length ? `<div class="chips">${allergens.map((a) => `<span class="chip ${myAllergens.has(a) ? "hit" : ""}">${esc(a.replace(/-/g, " "))}${allergenFrom.get(a) ? `<span class="from"> · from ${esc(allergenFrom.get(a))}</span>` : ""}</span>`).join("")}</div>` : (likely.length
        ? `<div class="chips">${likely.map((x) => `<span class="chip ${myAllergens.has(x.key) ? "hit" : ""}">${esc(x.key.replace(/-/g, " "))}<span class="from"> · likely</span></span>`).join("")}</div>
           <p class="small muted" style="margin:8px 0 0">No ingredient list yet. ${esc(likely.map((x) => `${cap1(x.key.replace(/-/g, " "))}: ${x.why}.`).join(" "))}</p>`
        : !ingredientTexts(p).length ? `<p class="muted" style="margin:0">Unknown: there's no ingredient list yet. Check the pack.</p>` : `<p class="muted" style="margin:0">None listed.</p>`)}
      ${traces.length ? `<p class="small muted" style="margin:12px 0 0">May contain traces of ${esc(traces.map((t) => t.replace(/-/g, " ")).join(", "))}.</p>` : ""}
      ${fromText.length ? `<p class="small muted" style="margin:10px 0 0">Found by reading the ingredient list.</p>` : ""}
      <p class="small muted" style="margin:10px 0 0">If you have an allergy, always check the package too.</p>
    </div>

    ${labels.length ? `<div class="card"><h2>Labels and certifications</h2>
      ${labels.map((e) => {
        const short = e.codes.length ? e.codes.map((c) => `${c.code} · organic control body, ${c.country}`).join("; ") : e.info.what ? e.info.what.split(". ")[0].replace(/\.$/, "") : "Label shown on the pack";
        return `<details class="lab-item x"${e.info.kind === "organic" ? " data-organic" : ""}><summary><span class="ic">${ic(e.info.kind === "organic" ? "leaf" : e.info.kind === "packaging" ? "box" : "shield")}</span><span class="grow"><b>${esc(e.info.name)}</b><span class="small muted">${esc(short)}</span></span>${ic("down")}</summary>
        <div class="ex">${labelBody(e, p)}</div></details>`;
      }).join("")}</div>` : ""}

    <div class="card" id="ingCard" hidden><details id="ingDetails"><summary>Ingredients ${ic("down")}</summary><div id="ingBody"></div></details></div>

    <div class="card" id="alts"><h2>Better choices</h2>
      ${navigator.onLine ? `<div class="list-item"><div class="sk" style="width:52px;height:52px;border-radius:12px"></div><div class="grow"><div class="sk" style="height:14px;width:60%"></div><div class="sk" style="height:12px;width:30%;margin-top:6px"></div></div></div>` : `<p class="small muted" style="margin:0">Available when you're online.</p>`}
    </div>
    <p class="footer-note">Barcode ${esc(code)} · ${p.source_fill ? `${esc(cap1(p.source_fill.filled.join(" and ")))} added by Honest Bite from <a href="${esc(safeUrl(p.source_fill.url) || "#")}" target="_blank" rel="noopener">${p.source_fill.shop ? `${esc(p.source_fill.shop)}'s product page` : "the maker's product sheet"}</a>. ` : ""}${p.source_url ? `Researched and added by Honest Bite from <a href="${esc(safeUrl(p.source_url) || "#")}" target="_blank" rel="noopener">the maker's or seller's page</a>.` : p.source_usda?.whole ? `From <a href="https://fdc.nal.usda.gov/food-details/${esc(p.source_usda.fdc)}/nutrients" target="_blank" rel="noopener">USDA FoodData Central</a> (Branded Foods), as declared by the maker.` : `Contains data from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, available under the Open Database License. <a href="${API}/product/${encodeURIComponent(code)}" target="_blank" rel="noopener">See this product there</a>.${p.source_usda ? ` The ${p.source_usda.filled.join(" and ")} come from <a href="https://fdc.nal.usda.gov/food-details/${esc(p.source_usda.fdc)}/nutrients" target="_blank" rel="noopener">USDA FoodData Central</a>.` : ""}`} We inform, you decide.</p>`;

  // Explanations are built the first time a line is opened (several can stay open at once).
  view.querySelectorAll("details.x[data-x]").forEach((d) => d.addEventListener("toggle", () => {
    const body = d.querySelector("[data-body]");
    if (!d.open || !body || body.dataset.done) return;
    ctx.profiles = PROFILES;
    try { body.innerHTML = explainHTML(panels.get(d.dataset.x)()); } catch (e) { body.innerHTML = `<p class="small muted">Couldn't build this explanation.</p>`; console.error(e); logCrash(e); }
    body.dataset.done = "1";
  }));
  const TARGET = { salt: "nutrition", sugars: "nutrition", "saturated-fat": "nutrition", fat: "nutrition", fiber: "nutrition", proteins: "nutrition", gmo: "chemicals" };
  view.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => {
    const key = b.dataset.go;
    let el = null, open = null;
    if (key === "additives") { el = $("#addCard"); open = el && (el.querySelector("details.add.lvl-high, details.add.lvl-moderate") || null); }
    else if (key === "organic") { el = view.querySelector("details[data-organic]"); open = el; }
    if (!el) { el = view.querySelector(`details.part[data-part="${TARGET[key] || key}"]`); open = el; }
    if (!el) return;
    if (open && !open.open) open.open = true;
    showReturn(window.scrollY, b);
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  }));
  renderIngredients(p, token);
  checkAgainstPhoto(p, token);

  // animate score ring, number and bars
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (stale(token)) return;
    const val = view.querySelector(".ring .val"); if (val) val.style.strokeDashoffset = val.dataset.target;
    view.querySelectorAll(".bar i[data-w]").forEach((b) => (b.style.width = b.dataset.w + "%"));
    const num = view.querySelector("[data-count]");
    if (num) {
      const target = Number(num.dataset.count), start = performance.now();
      const step = (now) => { if (stale(token)) return; const k = Math.min(1, (now - start) / 900); num.textContent = Math.round(target * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
  }));
  haptic(20);

  if ($("#verPill")) $("#verPill").onclick = () => $("#verCard")?.scrollIntoView({ behavior: "smooth", block: "start" });
  $("#shareBtn").onclick = async () => {
    const text = `${productName(p)} scores ${r.score}/100 on Honest Bite (${verdict(r.score).label}).`;
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title: "Honest Bite", text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); toast("Copied to clipboard"); }
    } catch {}
  };

  if (navigator.onLine) loadAlternatives(p, r, token);
}

// ---------- explanation panels ----------
function explainHTML(ex) {
  const row = (x) => (x.b || x.t ? `<p>${x.b ? `<b>${esc(x.b.trim())}</b>${x.t ? " " : ""}` : ""}${esc(x.t || "")}</p>` : "");
  return `${(ex.rows || []).map(row).join("")}
    ${ex.list && ex.list.length ? `<div class="ex-list">${ex.list.map(row).join("")}</div>` : ""}
    ${ex.sources && ex.sources.length ? `<div class="refs"><b>Sources</b><ul>${ex.sources.map((s) => `<li>${safeUrl(s.u) ? `<a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.t)}</a>` : esc(s.t)}</li>`).join("")}</ul></div>` : ""}`;
}
function labelBody(e, p) {
  const i = e.info;
  const parts = [];
  // The first sentence already shows under the name; only repeat the rest.
  const rest = i.what && !e.codes.length ? i.what.split(". ").slice(1).join(". ") : i.what;
  if (rest) parts.push(`<p>${esc(rest)}</p>`);
  if (i.yes) parts.push(`<p><b>What it promises</b> ${esc(i.yes)}</p>`);
  if (i.no) parts.push(`<p><b>What it doesn't mean</b> ${esc(i.no)}</p>`);
  for (const c of e.codes) {
    parts.push(`<p><b>${esc(c.code)}</b> EU organic control code: the product was checked by approved control body ${esc(c.code.split("-").pop())}, for ${esc(c.country)}.${c.bodies.length > 1 ? " The official list names more than one body with this code:" : ""}</p>`);
    for (const b of c.bodies) parts.push(`<p>${b.url ? `<a class="btn secondary sm" href="${esc(b.url.replace(/^http:/, "https:"))}" target="_blank" rel="noopener">${ic("shield")}Certifier: ${esc(b.name)}</a>` : esc(b.name)}</p>`);
  }
  if (safeUrl(i.url)) parts.push(`<p><a class="btn secondary sm" href="${esc(i.url)}" target="_blank" rel="noopener">${ic("info")}Official website</a></p>`);
  else if (i.unknown || !i.url) parts.push(`<p><a class="btn ghost sm" href="${API}/label/${encodeURIComponent(e.tag || (i.tags && i.tags[0]) || "")}" target="_blank" rel="noopener">${ic("info")}About this label on Open Food Facts</a></p>`);
  if (i.unknown) parts.unshift(`<p class="muted">We haven't written an explanation for this label yet.</p>`);
  if (e.codes.length) parts.push(`<p class="small muted">Codes and certifiers from the EU list of control bodies, as published in the Open Food Facts labels list. <a href="https://eur-lex.europa.eu/eli/reg_impl/2021/2325/oj" target="_blank" rel="noopener">EU list for imports</a>.</p>`);
  return parts.join("");
}

// A typed ingredient list can be out of date or miss an additive. In the background we read the list from the pack
// photo too and compare the additives each one names (once per product, kept on the phone). Wording is not compared:
// machine-read letters are too unreliable for that.
async function checkAgainstPhoto(p, token) {
  const typed = ingredientTexts(p).filter((t) => t !== p.ingredients_from_photo);
  if (!typed.length || p.ingredients_by_user || p.from_user_label) return;
  let c = await cacheGet("cmp1." + p.code);
  if (!c && navigator.onLine) {
    const found = await readIngredientsFromPhotos(p, { max: 2 });
    c = { codes: [], ts: Date.now() };
    if (found) for (const t of typed) { const r = compareLists(t, found.text); if (r) { c = { codes: r.onlyPhoto, photo: found.photo, ts: Date.now() }; break; } }
    cacheSet("cmp1." + p.code, c);
  }
  if (!c || !c.codes.length || stale(token)) return;
  p.photo_extra = c;
  renderIngredients(p, token);
}

// ---------- ingredients in the app's language ----------
async function renderIngredients(p, token) {
  const card = $("#ingCard"), body = $("#ingBody");
  const plan = ingredientsPlan(p);
  if (card && !plan) {
    card.hidden = false;
    body.innerHTML = `<p class="small muted" style="margin-top:0">${p.ingredients_rejected ? "The text entered for this product isn't an ingredient list, so we don't use it." : "No ingredient list for this product yet."}</p><a class="btn secondary block" href="#/label/${esc(p.code)}">${ic("scan")}Photograph the label</a>`;
    $("#ingDetails").open = true;
    return;
  }
  if (!card || !plan) return;
  card.hidden = false;
  const origName = langName(plan.origLang || "");
  const showOriginal = (note) => `<div class="ingredients">${esc(plan.original)}</div>${note ? `<p class="small muted ing-note">${note}</p>` : ""}`;
  const withToggle = (text, note) => `<div class="ingredients" id="ingText">${esc(text)}</div><p class="small muted ing-note">${note}${plan.original ? ` <button class="link" id="ingToggle">Show original</button>` : ""}</p>`;
  const wire = (text) => {
    const t = $("#ingToggle"); if (!t) return;
    let orig = false;
    t.onclick = () => { orig = !orig; $("#ingText").textContent = orig ? plan.original : text; t.textContent = orig ? "Show in English" : "Show original"; };
  };
  // Additives a pack photo names that the typed list doesn't (see checkAgainstPhoto).
  const extra = (p.photo_extra?.codes || []).map((c) => { const a = lookupAdditive(c); return a.name ? `${a.name.toLowerCase()} (${a.code})` : a.code; });
  const extraNote = extra.length ? `<p class="small ing-note"><b>Check the pack.</b> A <a href="${esc(safeUrl(p.photo_extra.photo) || "#")}" target="_blank" rel="noopener">photo of the label</a> also names ${esc(extra.join(", "))}. The recipe may have changed.</p>` : "";
  const cutNote = p.quality?.cut ? " Other label text removed." : "";
  const photoNote0 = p.ingredients_by_user ? " Read from your photo of the label, so check it." : plan.photo ? ` Read automatically from a <a href="${esc(safeUrl(p.ingredients_photo) || "#")}" target="_blank" rel="noopener">photo of the label</a>, so check the pack.` : "";
  const photoNote = photoNote0 + cutNote;
  if (plan.kind === "label") { body.innerHTML = `<div class="ingredients">${esc(plan.text)}</div>${photoNote ? `<p class="small muted ing-note">${photoNote.trim()}</p>` : ""}${extraNote}`; return; }
  if (plan.kind === "names") { body.innerHTML = withToggle(plan.text, `Written from the database's ingredient names. The pack is in ${esc(origName)}.${cutNote}`) + extraNote; wire(plan.text); return; }
  body.innerHTML = `<div class="ingredients muted">Translating${origName ? ` from ${esc(origName)}` : ""}…</div>`;
  try {
    const text = await translate(plan.original, plan.origLang, "en", { cacheGet, cacheSet });
    if (stale(token)) return;
    body.innerHTML = withToggle(text, `Translated automatically${origName ? ` from ${esc(origName)}` : ""}.${photoNote || " Check the pack if you have an allergy."}`) + extraNote;
    wire(text);
  } catch {
    if (stale(token)) return;
    body.innerHTML = showOriginal(`Shown in ${esc(origName)}, as on the pack. We couldn't translate it right now.${photoNote}`);
  }
}

// Photograph the label: ingredients first, then the nutrition table (optional). Read on the phone, checked by the person.

function renderLabel(code) {
  const token = newRender(); stopScanner(); setHeader("Add this product", { back: true }); setTab("scan");
  const country = getProfile().country, labelLang = labelCountry(country, code);
  const got = { ingredients: "", nutrition: {}, unsure: [], name: "", brand: "", front: "", lang: "", ingImg: "", tabImg: "" };
  // reader(file, progress) does the reading; next(result) gets it, or null when skipped.
  const step = (title, hint, reader, next, skip) => {
    view.innerHTML = `<div class="card"><h2>${title}</h2><p class="small muted">${hint}</p>
      <label class="btn block">${ic("scan")}Take a photo<input type="file" accept="image/*" capture="environment" id="labelFile" hidden></label>
      ${skip ? `<div style="height:10px"></div><button class="btn secondary block" id="labelSkip">${skip}</button>` : ""}
      <p class="small muted" id="labelStatus" style="margin-bottom:0"></p></div>
      <p class="small muted" style="margin:0 4px">The photo is read on your phone and isn't uploaded.</p>`;
    if (skip) $("#labelSkip").onclick = () => next(null);
    $("#labelFile").onchange = async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const st = $("#labelStatus");
      st.textContent = "Reading the label…";
      try {
        const r = await reader(f, (k) => { if (!stale(token)) st.textContent = `Reading the label… ${Math.round(k * 100)}%`; });
        if (!stale(token)) next(r);
      } catch (err) { logCrash(err); if (!stale(token)) st.textContent = "We couldn't read it. Try again with the text flat, sharp and well lit."; }
    };
  };
  const review = () => {
    const n = got.nutrition, rows = [["energy-kcal_100g", "Energy", "kcal"], ["fat_100g", "Fat", "g"], ["saturated-fat_100g", "Saturated fat", "g"],
      ["carbohydrates_100g", "Carbohydrate", "g"], ["sugars_100g", "Sugars", "g"], ["fiber_100g", "Fibre", "g"], ["proteins_100g", "Protein", "g"], ["salt_100g", "Salt", "g"]];
    const unsure = new Set(got.unsure);
    const pic = (src) => (src ? `<img class="lb-crop" src="${src}" alt="The part of your photo we read">` : "");
    view.innerHTML = `<div class="card"><h2>Check what we read</h2><p class="small muted">Compare with the pack and fix anything that's wrong, then see the score.</p>
      <label class="small"><b>Brand</b><input class="input" id="lbBrand" value="${esc(got.brand)}" placeholder="e.g. Gregogal"></label>
      <label class="small"><b>Product name</b><input class="input" id="lbName" value="${esc(got.name)}" placeholder="e.g. Tahini"></label>
      ${pic(got.ingImg)}
      ${got.ingredients ? "" : `<p class="small" style="color:var(--poor)">No ingredient list was read. Type it from the pack, or go back and take the photo again.</p>`}
      <label class="small"><b>Ingredients</b><textarea class="input" id="lbIngr" rows="5">${esc(got.ingredients)}</textarea></label>
      ${pic(got.tabImg)}
      <div class="small"><b>Nutrition per 100 g</b>${unsure.size ? ` <span style="color:var(--poor)">· check the marked ones</span>` : ""}</div>
      ${rows.map(([k, lab, u]) => `<label class="nrow small${unsure.has(k) ? " lb-unsure" : ""}"><span>${lab}${unsure.has(k) ? " ⚠" : ""}</span><span><input class="input num" inputmode="decimal" data-k="${k}" value="${n[k] ?? ""}"> ${u}</span></label>`).join("")}
      <div style="height:12px"></div><button class="btn block" id="lbSave">See the score</button></div>`;
    $("#lbSave").onclick = async () => {
      const nutrition = {};
      view.querySelectorAll("input[data-k]").forEach((i) => { const v = parseFloat(String(i.value).replace(",", ".")); if (!isNaN(v)) nutrition[i.dataset.k] = v; });
      const u = { v: APP_VERSION, name: $("#lbName").value.trim(), brand: $("#lbBrand").value.trim(), ingredients: $("#lbIngr").value.trim(), lang: got.lang || "", nutrition, ts: Date.now() };
      await cacheSet("user." + code, u);
      reportProduct({ code, country, reason: "label photo", version: APP_VERSION,
        text: [u.brand && `Brand: ${u.brand}`, u.name && `Name: ${u.name}`, got.front && `Front of pack: ${got.front}`, u.ingredients && `Ingredients: ${u.ingredients}`, Object.keys(nutrition).length && `Nutrition per 100 g: ${JSON.stringify(nutrition)}`].filter(Boolean).join("\n") });
      location.replace("#/p/" + code);
    };
  };
  // Step 1 of 2: the ingredient list (and the nutrition table, if it's in the same photo). Step 2 of 2: the front.
  const front = () => step("2 of 2: Photograph the front", "The front of the pack, with the name and brand.", (f, pr) => readFront(f, labelLang, pr), (r) => {
    if (r) { got.front = r.text.replace(/\s+/g, " ").trim().slice(0, 300); 
      // The front's name, unless the other photo gave an English name and the front's isn't English.
      if (r.name && (!got.name || !english(got.name) || english(r.name))) got.name = r.name;
      // A brand checked against the web address on the label beats a logo read on the front ("Istal" for CRISTAL).
      if (r.brand && !got.web) got.brand = r.brand;
    }
    review();
  }, "Skip the front");
  const ingredients = (retry) => {
    step("1 of 2: Photograph the ingredient list", "Only the list that starts with \"Ingredients\". Not the front of the pack. Get close so the list fills most of the photo, flat and sharp. Include the nutrition table if it's next to it.",
      (f, pr) => readLabelParts(f, labelLang, pr), (r) => {
        if (!r) return front();
        const found = bestIngredients(r);
        const nut = readNutrition(r.table || r.text);
        if (Object.keys(nut.values).length) { got.nutrition = nut.values; got.unsure = nut.unsure; got.tabImg = r.tableImg || ""; }
        if (!found.text) return ingredients(true);
        got.ingredients = found.text; got.lang = found.lang; got.ingImg = r.ingredientsImg || "";
        got.name = r.name || nameFromIngredients(found.text) || ""; got.brand = r.brand || ""; got.web = r.web || "";
        front();
      }, "Skip, there's no ingredient list");
    if (retry) $("#labelStatus").textContent = "We couldn't find the ingredient list in that photo. Take it again closer, with the word \"Ingredients\" in the photo.";
  };
  ingredients(false);
}

function renderNotFound(code) {
  setHeader("Not found", { back: true });
  const valid = validBarcode(code);
  if (valid) { addMissing(code); reportProduct({ code, country: getProfile().country, reason: "not found", version: APP_VERSION }); }
  view.innerHTML = `<div class="empty"><div class="art">${ic("search")}</div>
    <h2>${valid ? "We don't know this one yet" : "That barcode doesn't look right"}</h2>
    <p>${valid ? `Barcode <b>${esc(code)}</b> isn't in any food database we use yet. We've noted it, so it gets added. You can add it now with two photos.` : `<b>${esc(code)}</b> isn't a valid barcode. Check the digits and try again.`}</p>
    <a class="btn ${valid ? "secondary " : ""}block" href="#/" id="nfScan">${ic("scan")}Continue scanning</a>
    ${valid ? `<div style="height:10px"></div><a class="btn block" href="#/label/${esc(code)}" id="nfAdd">${ic("plus")}Add item</a>` : ""}</div>`;
}

async function renderSearch(q) {
  const token = newRender(); stopScanner(); setHeader(`"${q}"`, { back: true }); setTab("scan");
  view.innerHTML = `<div class="card">${Array.from({ length: 5 }, () => `<div class="list-item"><div class="sk" style="width:52px;height:52px;border-radius:12px"></div><div class="grow"><div class="sk" style="height:14px;width:65%"></div><div class="sk" style="height:12px;width:35%;margin-top:6px"></div></div></div>`).join("")}</div>`;
  // Basic foods (official tables) are searched on the phone, alongside the product database.
  const foodsP = loadFoods().then((d) => (d ? { d, list: searchFoods(d, q, getProfile().country, 5) } : null)).catch(() => null);
  let results, failed = null;
  try { results = await searchProducts(q); } catch (e) { failed = e instanceof BusyError ? "busy" : "offline"; results = []; }
  const foods = await foodsP;
  if (stale(token)) return;
  const basic = foods && foods.list.length ? `<div class="section-title">Basic foods · from official food tables</div>
    <div class="card">${foods.list.map((f) => `<a class="list-item" href="#/f/${encodeURIComponent(f.id)}"><div class="thumb">${ic("leaf")}</div>
      <div class="grow"><div class="name">${esc(f.name)}</div><div class="sub">${esc(foodsSub(foods.d, f))}</div></div>${ic("right", "chev")}</a>`).join("")}</div>` : "";
  if (failed && !basic) {
    view.innerHTML = failed === "busy"
      ? `<div class="empty"><div class="art">${ic("clock")}</div><h2>The food database is busy</h2><p>Wait a minute and search again.</p><a class="btn" href="#/">Back to scan</a></div>`
      : `<div class="empty"><div class="art">${ic("wifiOff")}</div><h2>Search needs internet</h2><p>Connect and try again, or scan the barcode instead.</p><a class="btn" href="#/">Back to scan</a></div>`;
    return;
  }
  if (!results.length && !basic) {
    view.innerHTML = `<div class="empty"><div class="art">${ic("search")}</div><h2>No products found</h2><p>Try a shorter name or the brand, or scan the barcode.</p><a class="btn" href="#/">Back to scan</a></div>`;
    return;
  }
  const profile = getProfile();
  const products = results.length ? `<div class="section-title">Packaged products</div>
    <p class="small muted" style="margin:0 4px 10px">${results.length} result${results.length > 1 ? "s" : ""}. Tap one for the full breakdown.</p>
    <div class="card">${results.map((x) => { const r = scoreProduct(applyGuess(x), profile); return `<a class="list-item" href="#/p/${esc(x.code)}">${thumb(x.image_front_small_url)}
      <div class="grow"><div class="name">${esc(productName(x))}</div><div class="sub">${esc([firstBrand(x), x.quantity].filter(Boolean).join(" · "))}</div></div>${badge(r.score)}</a>`; }).join("")}</div>`
    : failed ? `<div class="card"><p class="small muted" style="margin:0">${failed === "busy" ? "The product database is busy. Wait a minute and search again for packaged products." : "Packaged products need internet. Connect and search again."}</p></div>`
    : `<div class="card"><p class="small muted" style="margin:0">No packaged products found with that name.</p></div>`;
  view.innerHTML = basic + products;
}
function foodsSub(d, f) {
  const e = foodValue(d, f, "energy_kcal").v;
  return [d.sources[f.src]?.short, e != null ? `${Math.round(e)} kcal per 100 ${f.ml ? "ml" : "g"}` : ""].filter(Boolean).join(" · ");
}

// ---------- basic food page ----------
// FSA front-of-pack limits per 100 g (drinks per 100 ml have their own, lower limits).
const FOOD_LIMITS = {
  fat_g: { food: [3, 17.5], drink: [1.5, 8.75], ri: 70 },
  sat_fat_g: { food: [1.5, 5], drink: [0.75, 2.5], ri: 20 },
  sugars_g: { food: [5, 22.5], drink: [2.5, 11.25], ri: 90 },
  salt_g: { food: [0.3, 1.5], drink: [0.3, 0.75], ri: 6 },
};
// EU nutrient reference values (Regulation 1169/2011, Annex XIII).
const NRV = { potassium_mg: ["Potassium", 2000, "mg"], calcium_mg: ["Calcium", 800, "mg"], iron_mg: ["Iron", 14, "mg"], magnesium_mg: ["Magnesium", 375, "mg"],
  zinc_mg: ["Zinc", 10, "mg"], vit_c_mg: ["Vitamin C", 80, "mg"], vit_d_ug: ["Vitamin D", 5, "µg"], vit_b12_ug: ["Vitamin B12", 2.5, "µg"], folate_ug: ["Folate", 200, "µg"] };
const fmtN = (v) => (v >= 100 ? Math.round(v).toString() : v >= 10 ? (Math.round(v * 10) / 10).toString() : v >= 1 ? (Math.round(v * 100) / 100).toString() : v >= 0.1 ? (Math.round(v * 100) / 100).toString() : (Math.round(v * 1000) / 1000).toString());
const QUAL_WORDS = { trace: "trace", "present, not measured": "present, not measured", "low confidence": "low confidence", estimated: "estimated",
  "estimated from a similar food": "taken from a similar food", "recipe calculation": "worked out from a recipe", "converted from kJ": "converted from kJ" };

async function renderFood(id) {
  const token = newRender(); stopScanner(); setHeader("Basic food", { back: true }); setTab("scan");
  view.innerHTML = `<div class="card"><div class="sk" style="height:22px;width:70%"></div><div class="sk" style="height:14px;width:45%;margin-top:10px"></div></div><div class="card"><div class="sk" style="height:120px"></div></div>`;
  const d = await loadFoods();
  if (stale(token)) return;
  const f = d && d.byId.get(id);
  if (!f) {
    view.innerHTML = `<div class="empty"><div class="art">${ic(d ? "search" : "wifiOff")}</div><h2>${d ? "We couldn't find this food" : "Basic foods need internet once"}</h2><p>${d ? "Search for it by name." : "Connect once so the food tables can be saved on your phone, then they work offline."}</p><a class="btn" href="#/">Back to scan</a></div>`;
    return;
  }
  const src = d.sources[f.src] || {};
  const per = f.ml ? "100 ml" : "100 g";
  const drink = !!f.ml || /^drinks/.test(f.cat);
  const V = (k) => foodValue(d, f, k);
  const show = ({ v, q }, unit) => {
    if (v == null) return q ? esc(QUAL_WORDS[q] || q) : `<span class="muted">not given</span>`;
    const isWord = q && !/^</.test(q);
    return `${/^</.test(q || "") ? esc(q) : fmtN(v)} ${unit}${isWord ? ` <span class="small muted">(${esc(QUAL_WORDS[q] || q)})</span>` : ""}`;
  };
  const row = (label, key, unit, note) => {
    const x = V(key);
    const L = FOOD_LIMITS[key];
    let right = "";
    if (L && x.v != null) {
      const [lo, hi] = drink ? L.drink : L.food;
      const lvl = x.v > hi ? "high" : x.v <= lo ? "low" : "medium";
      right = `<span class="pill ${lvl === "high" ? "bad" : lvl === "medium" ? "warn" : "ok"}">${lvl[0].toUpperCase() + lvl.slice(1)}</span>`;
      note = [note, `${Math.round((x.v / L.ri) * 100)}% of the daily reference (${L.ri} g)`].filter(Boolean).join(" · ");
    }
    return `<div class="nrow"><div class="grow"><b>${label}</b>${note ? `<span class="small muted">${esc(note)}</span>` : ""}</div><div class="val">${show(x, unit)}</div>${right}</div>`;
  };
  const carbNote = f.f & 1 ? "this table counts fibre in carbohydrate" : "";
  const saltNote = f.f & 2 ? "worked out from sodium × 2.5 (EU rule)" : "";
  const alc = V("alcohol_g");
  const minerals = Object.entries(NRV).map(([k, [name, nrv, unit]]) => {
    const x = V(k);
    if (x.v == null && !x.q) return "";
    const pct = x.v != null ? Math.round((x.v / nrv) * 100) : null;
    const source = pct != null && pct >= (drink ? 7.5 : 15);
    return `<div class="nrow"><div class="grow"><b>${name}</b>${pct != null ? `<span class="small muted">${pct}% of the daily reference (${nrv} ${unit})</span>` : ""}</div><div class="val">${show(x, unit)}</div>${source ? `<span class="pill ok">Source</span>` : ""}</div>`;
  }).join("");
  const same = d.sameOf.get(f.id);
  const others = same ? same.ids.filter((x) => x !== f.id).map((x) => d.byId.get(x)).filter(Boolean) : [];
  const brief = (o) => {
    const g = (k) => foodValue(d, o, k).v;
    return [g("energy_kcal") != null && `${Math.round(g("energy_kcal"))} kcal`, g("sugars_g") != null && `sugars ${fmtN(g("sugars_g"))} g`,
      g("fat_g") != null && `fat ${fmtN(g("fat_g"))} g`, g("protein_g") != null && `protein ${fmtN(g("protein_g"))} g`].filter(Boolean).join(" · ");
  };
  setHeader(f.name.length > 28 ? "Basic food" : f.name, { back: true });
  view.innerHTML = `
    <div class="card"><h2 style="margin-bottom:4px">${esc(f.name)}</h2>
      <p class="small muted" style="margin:0">${esc(src.short || f.src)} food table · values per ${per}</p>
      ${f.o && f.o !== f.name ? `<p class="small muted" style="margin:8px 0 0">Name in the table: <i>${esc(f.o)}</i>. English name translated by Honest Bite.</p>` : ""}
      <div class="pills"><span class="pill">${ic("leaf")}Basic food, no barcode</span></div>
      <p class="small muted" style="margin:10px 0 0">Basic foods don't get a score yet. Food tables measure nutrients, not additives, processing or how the food was farmed. Scan a packaged product for the full score.</p>
    </div>
    <div class="card"><h2>Nutrition per ${per}</h2>
      ${row("Energy", "energy_kcal", "kcal")}
      ${row("Fat", "fat_g", "g")}
      ${row("Saturated fat", "sat_fat_g", "g")}
      ${row("Carbohydrate", "carbs", "g", carbNote)}
      ${row("Sugars", "sugars_g", "g")}
      ${row("Fibre", "fiber_g", "g")}
      ${row("Protein", "protein_g", "g")}
      ${row("Salt", "salt_g", "g", saltNote)}
      ${alc.v ? row("Alcohol", "alcohol_g", "g") : ""}
      <p class="small muted" style="margin:10px 0 0">Low, medium and high follow the UK Food Standards Agency front-of-pack limits${drink ? " for drinks" : ""}. Daily references are the EU adult reference intakes (Regulation 1169/2011).</p>
    </div>
    ${minerals ? `<div class="card"><h2>Vitamins and minerals</h2>${minerals}
      <p class="small muted" style="margin:10px 0 0">"Source" means ${per} gives at least ${drink ? "7.5" : "15"}% of the EU daily reference, the level EU rules use for a "source of" claim.</p></div>` : ""}
    ${others.length ? `<div class="card"><h2>Same food, other countries</h2>
      <p class="small muted" style="margin-top:0">Each country's table measured its own samples, varieties and seasons, so small differences are normal. We show each table as published and never average them.</p>
      ${others.map((o) => `<a class="list-item" href="#/f/${encodeURIComponent(o.id)}"><div class="grow"><div class="name">${esc(d.sources[o.src]?.short || o.src)}</div><div class="sub">${esc(o.name)}<br>${esc(brief(o))}</div></div>${ic("right", "chev")}</a>`).join("")}</div>` : ""}
    <div class="card"><h2>Source</h2>
      <p class="small" style="margin-top:0">${esc(src.credit || src.name || f.src)}</p>
      <p class="small muted">${esc(src.name || "")}${src.release ? `, ${esc(src.release)}` : ""}. Licence: ${esc(src.licence || "")}.</p>
      ${safeUrl(src.url) ? `<a class="btn secondary sm" href="${esc(src.url)}" target="_blank" rel="noopener">Open the official table</a>` : ""}
      <p class="small muted" style="margin-bottom:0"><a href="#/data">About our data</a></p>
    </div>`;
}

// ---------- about our data ----------
function renderData() {
  newRender(); stopScanner(); setHeader("About our data", { back: true }); setTab("about");
  const tables = Object.values(FOOD_SOURCES);
  view.innerHTML = `
    <div class="card"><h2>Where our facts come from</h2>
      <p class="small muted" style="margin:0">Every number in Honest Bite is copied from a named, published source. We never average tables or fill in gaps: when a source gives no number, we say so.</p></div>
    <div class="card"><h2>Packaged products</h2>
      <p class="small" style="margin-top:0">Contains data from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, available under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">Open Database License</a>.</p>
      <p class="small muted" style="margin-bottom:0">Product names, ingredients, labels and nutrition as printed on the pack, added by volunteers. Also additive names and EU safety evaluations, label and certifier lists, and the "compared with similar products" figures (European pack labels, export of 4 December 2026).</p>
      <p class="small" style="margin-bottom:0">US products Open Food Facts doesn't have, or has without ingredients or nutrition (121,834 products): <a href="https://fdc.nal.usda.gov/" target="_blank" rel="noopener">USDA FoodData Central</a>, Branded Foods, October 2026. Public domain.</p>
      <p class="small muted" style="margin-bottom:0">Product types and labels written in other languages are shown in English using Open Food Facts' own lists of types and labels. Product names get an automatic English translation (MyMemory).</p></div>
    <div class="card"><h2>Basic foods (no barcode)</h2>
      <p class="small muted" style="margin-top:0">National food composition tables, measured or compiled by public food institutes:</p>
      ${tables.map((t) => `<div class="credit"><b>${esc(t.short)}</b><span class="small">${esc(t.credit)}</span>
        <span class="small muted">${t.foods.toLocaleString("en")} foods · ${esc(t.licence)}${safeUrl(t.url) ? ` · <a href="${esc(t.url)}" target="_blank" rel="noopener">official site</a>` : ""}</span></div>`).join("")}
      <p class="small muted" style="margin-bottom:0">English names for the Portuguese table were translated by Honest Bite; the original name is shown on each food.</p></div>
    <div class="card"><h2>Pesticides, climate and additive limits</h2>
      <p class="small" style="margin-top:0">Pesticide residue tests per crop: <a href="https://zenodo.org/records/3254912" target="_blank" rel="noopener">EFSA EU monitoring 2017</a> (CC BY 4.0) and the <a href="https://www.ams.usda.gov/datasets/pdp/pdpdata" target="_blank" rel="noopener">USDA Pesticide Data Program</a> 2016-2025 (public domain).</p>
      <p class="small" style="margin-bottom:0">Climate impact when a product has no Green-Score: Source: ADEME, <a href="https://agribalyse.ademe.fr" target="_blank" rel="noopener">AGRIBALYSE v3.2</a> (Licence Ouverte 2.0). Product types linked through the Open Food Facts taxonomy.</p>
      <p class="small" style="margin-bottom:0">Additive safe daily amounts: Source: <a href="https://zenodo.org/records/19388272" target="_blank" rel="noopener">EFSA OpenFoodTox 3.0</a> (CC BY-ND 4.0). EFSA's numbers and words are shown unchanged.</p></div>
    <div class="card"><h2>Rules and health notes</h2>
      <p class="small muted" style="margin:0">Daily reference intakes and vitamin and mineral references: EU Regulation 1169/2011. High, medium and low: UK Food Standards Agency front-of-pack guidance. Health and contaminant notes: our own evidence study, with every source listed under each note. Label photos are read on the phone with Tesseract (Apache 2.0). Missing translations: MyMemory machine translation, which receives only the ingredient text or product name.</p>
      <p class="small muted" style="margin-bottom:0">When a product is missing or the app hits an error, it quietly tells us: the barcode or the error, the app version and the type of phone (like "iPhone, Safari"). Nothing about you.</p></div>`;
}

function renderHistory(pickFor) {
  newRender(); stopScanner(); setTab("history");
  const h = store.get("history", []);
  const picking = !!pickFor;
  setHeader(picking ? "Compare with…" : "History", { back: picking });
  const list = picking ? h.filter((x) => x.code !== pickFor && !x.missing) : h;
  const missing = h.filter((x) => x.missing);
  if (!list.length) {
    view.innerHTML = `<div class="empty"><div class="art">${ic(picking ? "compare" : "clock")}</div>
      <h2>${picking ? "Scan another product first" : "No scans yet"}</h2>
      <p>${picking ? "To compare, scan a second product and come back." : "Products you scan appear here, so you can find them again, even offline."}</p>
      <a class="btn" href="#/">${ic("scan")}Scan a product</a></div>`;
    return;
  }
  view.innerHTML = `${picking ? `<p class="small muted" style="margin:0 4px 10px">Pick a product to compare side by side.</p>` : ""}
    <div class="card">${list.map((x) => `<a class="list-item" href="${picking ? `#/compare/${esc(pickFor)}/${esc(x.code)}` : `#/p/${esc(x.code)}`}">${thumb(x.img)}
      <div class="grow"><div class="name">${esc(x.name)}</div><div class="sub">${esc([x.missing ? x.code : x.brand, timeAgo(x.ts)].filter(Boolean).join(" · "))}</div></div>${badge(x.score)}</a>`).join("")}</div>
    ${!picking && missing.length ? `<button class="btn secondary block" id="copyMissing" style="margin-bottom:8px">${ic("share")}Send ${missing.length} missing barcode${missing.length > 1 ? "s" : ""}</button>` : ""}
    ${picking ? "" : `<button class="btn ghost block" id="clearHist">${ic("trash")}Clear history</button>`}`;
  const cm = $("#copyMissing");
  if (cm) cm.onclick = async () => {
    const text = `Honest Bite: barcodes not found\n${missing.map((x) => `${x.code} (${new Date(x.ts).toLocaleDateString()})`).join("\n")}`;
    try { if (navigator.share) await navigator.share({ title: "Missing barcodes", text }); else { await navigator.clipboard.writeText(text); toast("Copied. Paste it in a message to us."); } } catch {}
  };
  const clr = $("#clearHist");
  if (clr) {
    let armed = false;
    clr.onclick = () => {
      if (!armed) { armed = true; clr.innerHTML = `${ic("trash")}Tap again to clear all`; clr.style.color = "var(--bad)"; setTimeout(() => { if (clr.isConnected) { armed = false; clr.innerHTML = `${ic("trash")}Clear history`; clr.style.color = ""; } }, 3000); return; }
      store.set("history", []); renderHistory(); toast("History cleared");
    };
  }
}

async function renderCompare(a, b) {
  const token = newRender(); stopScanner(); setHeader("Compare", { back: true }); setTab("history");
  view.innerHTML = skeleton();
  const [ra, rb] = await Promise.all([loadProduct(a), loadProduct(b)]);
  if (stale(token)) return;
  if (!ra.p || !rb.p) {
    view.innerHTML = `<div class="empty"><div class="art">${ic("wifiOff")}</div><h2>Couldn't load both products</h2><p>Check your connection and try again.</p><a class="btn" href="#/history">Back to history</a></div>`;
    return;
  }
  const profile = getProfile();
  const A = { p: ra.p, r: scoreProduct(applyGuess(ra.p), profile) }, B = { p: rb.p, r: scoreProduct(applyGuess(rb.p), profile) };
  const sa = A.r.personalScore, sb = B.r.personalScore;
  const win = sa === sb ? null : sa > sb ? "a" : "b";
  const col = (X, key) => `<div class="cmp-col tone-${X.r.verdict.tone} ${win === key ? "win" : ""}">${win === key ? `<span class="crown">Better choice</span>` : ""}
    <a href="#/p/${esc(X.p.code)}" style="color:inherit">${thumb(X.p.image_front_small_url || X.p.image_front_url)}<div class="nm">${esc(productName(X.p))}</div></a>
    <div class="big">${X.r.personalScore}</div><div class="small muted">${esc(X.r.blocked ? "Not for you" : X.r.verdict.label)}</div></div>`;
  const row = (label, va, vb, higherBetter = true, fmt = (v) => v) => {
    const wa = va != null && vb != null && va !== vb && (higherBetter ? va > vb : va < vb);
    const wb = va != null && vb != null && va !== vb && !wa;
    return `<div class="cmp-row"><div class="v ${wa ? "w" : ""}">${va == null ? "–" : esc(fmt(va))}</div><div class="lbl">${esc(label)}</div><div class="v ${wb ? "w" : ""}">${vb == null ? "–" : esc(fmt(vb))}</div></div>`;
  };
  const n = (X, k) => { const v = X.p.nutriments?.[k]; return v === "" || v == null || isNaN(Number(v)) ? null : Number(v); };
  const hc = (X) => X.r.additives.filter((x) => x.level !== "low").length;
  view.innerHTML = `<div class="cmp-head">${col(A, "a")}${col(B, "b")}</div>
    <div class="card" style="margin-top:14px"><h2>Side by side</h2>
      ${[...Object.keys(WEIGHTS), ...INFO_PARTS].map((k) => row(PART_LABELS[k] + (WEIGHTS[k] ? "" : " (info only)"), Math.round(A.r.parts[k].points), Math.round(B.r.parts[k].points))).join("")}
      ${row("Additives of concern", hc(A), hc(B), false)}
      ${row("Sugar /100g", n(A, "sugars_100g"), n(B, "sugars_100g"), false, (v) => v.toFixed(1) + " g")}
      ${row("Salt /100g", n(A, "salt_100g"), n(B, "salt_100g"), false, (v) => v.toFixed(2) + " g")}
      ${row("Sat. fat /100g", n(A, "saturated-fat_100g"), n(B, "saturated-fat_100g"), false, (v) => v.toFixed(1) + " g")}
      ${row("Organic", A.r.organic ? 1 : 0, B.r.organic ? 1 : 0, true, (v) => (v ? "Yes" : "No"))}
    </div>
    <p class="footer-note">${win ? `${esc(productName(win === "a" ? A.p : B.p))} is the better choice overall.` : "These two score the same overall."} We inform, you decide.</p>`;
}

function renderProfile() {
  newRender(); stopScanner(); setHeader("My profile"); setTab("profile");
  const pr = getProfile();
  const sw = (id, label, sub, on) => `<label class="opt" for="${id}"><div class="lbl">${label}${sub ? `<div class="small muted" style="font-weight:500">${sub}</div>` : ""}</div><span class="switch"><input type="checkbox" id="${id}" ${on ? "checked" : ""}><span></span></span></label>`;
  view.innerHTML = `
    <p class="muted" style="margin:0 4px 14px">Tell us what matters to your family and we'll warn you on every scan. Saved only on this phone.</p>
    <div class="card"><h2>Diet</h2><div class="seg" id="diet" role="radiogroup">
      ${[["none", "Everything"], ["vegetarian", "Vegetarian"], ["vegan", "Vegan"]].map(([k, l]) => `<button type="button" role="radio" aria-checked="${pr.diet === k}" data-k="${k}" class="${pr.diet === k ? "on" : ""}">${l}</button>`).join("")}
    </div></div>
    <div class="card"><h2>Allergies and intolerances</h2>
      <div class="allergen-grid">${ALLERGENS.map(([k, l]) => `<label><input type="checkbox" data-al="${k}" ${pr.allergens.includes(k) ? "checked" : ""}><span class="tick">${ic("check")}</span>${l}</label>`).join("")}</div>
    </div>
    <div class="card"><h2>Where you shop</h2>
      <p class="small muted" style="margin-top:-4px">Better choices show products sold in this country first.</p>
      <div class="field select"><select id="country" aria-label="Country">${COUNTRIES.map(([k, l]) => `<option value="${k}" ${pr.country === k ? "selected" : ""}>${l}</option>`).join("")}</select>${ic("down")}</div>
    </div>
    <div class="card"><h2>Health and family</h2>
      ${sw("diabetic", "Watching sugar", "Diabetes or low-sugar diet", pr.diabetic)}
      ${sw("pregnant", "Pregnant", "Warns about alcohol, caffeine and raw milk", pr.pregnant)}
      ${sw("kids", "Buying for children", "Warns about colourings and sweeteners", pr.kids)}
    </div>`;
  const save = () => {
    store.set("profile", {
      diet: $("#diet .on")?.dataset.k || "none",
      allergens: [...view.querySelectorAll("[data-al]:checked")].map((i) => i.dataset.al),
      diabetic: $("#diabetic").checked, pregnant: $("#pregnant").checked, kids: $("#kids").checked,
      country: $("#country").value,
    });
    toast("Saved", 1000);
  };
  view.querySelectorAll("#diet button").forEach((b) => (b.onclick = () => {
    view.querySelectorAll("#diet button").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b); });
    save();
  }));
  view.querySelectorAll("input, select").forEach((i) => (i.onchange = save));
}

function renderAbout() {
  newRender(); stopScanner(); setHeader("About"); setTab("about");
  view.innerHTML = `
    <div class="card"><h2>How the score works</h2>
      <p class="small muted" style="margin-top:0">Every product gets one score from 1 to 100, built from five parts. Nutrition counts most:</p>
      <div class="weights">${Object.keys(WEIGHTS).map((k) => `<div class="w"><span>${PART_LABELS[k]}</span><div class="bar"><i style="width:${WEIGHTS[k] / 40 * 100}%"></i></div><b>${WEIGHTS[k]}%</b></div>`).join("")}</div>
      <p class="small muted">Environmental impact is shown on every product for information, but doesn't change the score.</p>
      <p class="small muted">A high-concern additive caps the score at 49, and two or more cap it at 35. Ultra-processed food with poor nutrition is capped at 39. When information is missing we say "Not sure" and still give our best estimate.</p>
      <p class="small muted" style="margin-bottom:0">Pesticides can't be measured from a barcode. Organic scores full marks; otherwise we use official residue tests for the main crop (EU, or US for US shoppers).</p>
    </div>
    <div class="card"><h2>Our promise</h2>
      <div class="hl good">
        <div class="hl-item"><span class="ic">${ic("check")}</span><div class="grow"><b>Free for everyone</b><span class="small muted">No ads, no paywall, no sign-up.</span></div></div>
        <div class="hl-item"><span class="ic">${ic("shield")}</span><div class="grow"><b>Private</b><span class="small muted">Your history and profile never leave this phone. When a product is missing, we send only its barcode, country and label text, so we can add it.</span></div></div>
        <div class="hl-item"><span class="ic">${ic("family")}</span><div class="grow"><b>We inform, you decide</b><span class="small muted">We show every reason. The choice is always yours.</span></div></div>
      </div>
    </div>
    <div class="card donate"><h2>Keep Honest Bite free</h2>
      <p class="small" style="margin-top:0">If Honest Bite helps you and your family, a small donation keeps it running for everyone.</p>
      <button class="btn block" id="donate">${ic("heart")}Donate</button>
    </div>
    <div class="card"><h2>Data and sources</h2>
      <p class="small muted" style="margin-top:0">Contains data from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, available under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">Open Database License</a>. Basic foods come from the national food tables of Portugal (INSA), Denmark (DTU), Norway, Sweden, France, the UK and the USA.</p>
      <a class="btn secondary block" href="#/data">${ic("info")}About our data</a></div>
    <button class="btn ghost block" id="replayIntro">Show the welcome tour again</button>
    <p class="footer-note">Version ${APP_VERSION} · test release</p>`;
  $("#donate").onclick = () => toast("Donations open soon. Thank you!");
  $("#replayIntro").onclick = showIntro;
}

// ---------- intro ----------
const SLIDES = [
  ["scan", "Scan any food", "Point your camera at the barcode on anything you buy, from the supermarket to the petrol station."],
  ["flask", "See what's really inside", "Additives, processing, pesticides, GMOs and nutrition, in one score from 1 to 100."],
  ["family", "Made for your family", "Add allergies and diets in your profile and we'll warn you. No sign-up, and nothing about you leaves your phone."],
];
function showIntro() {
  if (document.querySelector(".intro")) return;
  stopScanner();
  let i = 0;
  const el = document.createElement("div"); el.className = "intro"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Welcome");
  document.body.appendChild(el);
  const draw = () => {
    const [icon, h, t] = SLIDES[i];
    const last = i === SLIDES.length - 1;
    el.innerHTML = `<div class="inner"><div class="row" style="justify-content:space-between">${LOGO.replace('class="logo"', 'class="logo" style="width:36px;height:36px"')}${last ? "" : `<button class="btn ghost" id="skip">Skip</button>`}</div>
      <div class="slide" key="${i}"><div class="art">${ic(icon)}</div><h2>${h}</h2><p>${t}</p></div>
      <div class="dots">${SLIDES.map((_, j) => `<i class="${j === i ? "on" : ""}"></i>`).join("")}</div>
      <button class="btn block" id="next">${last ? "Start scanning" : "Continue"}</button></div>`;
    $("#next", el).onclick = () => { if (!last) { i++; draw(); } else done(); };
    const s = $("#skip", el); if (s) s.onclick = done;
  };
  const done = () => { store.set("introSeen", true); el.remove(); if (location.hash === "" || location.hash === "#/") renderScan(); };
  draw();
}

// ---------- offline queue ----------
let flushing = false;
async function flushQueue() {
  const q = store.get("queue", []);
  if (flushing || !q.length || !navigator.onLine) return;
  flushing = true;
  const left = [];
  let found = 0;
  for (const code of q) {
    try { const p = await fetchProduct(code); if (p) { await cacheProduct(p); addHistory(p, scoreProduct(p, getProfile())); found++; } }
    catch { left.push(code); }
  }
  store.set("queue", left);
  flushing = false;
  if (found) toast(`${found} saved scan${found > 1 ? "s" : ""} checked. See History.`);
  if (location.hash === "#/history") renderHistory();
}
function updateNet() { $("#netBadge").hidden = navigator.onLine; }

// ---------- router ----------
function route() {
  trackDepth();
  hideReturn(); delete retBtn.dataset.armed;
  window.scrollTo(0, 0);
  view.style.animation = "none"; void view.offsetWidth; view.style.animation = "";
  const h = location.hash || "#/";
  let m;
  if ((m = h.match(/^#\/p\/(\d{4,14})$/))) return renderProduct(m[1]);
  if ((m = h.match(/^#\/label\/(\d{4,14})$/))) return renderLabel(m[1]);
  if ((m = h.match(/^#\/f\/(.+)$/))) { let id; try { id = decodeURIComponent(m[1]); } catch { id = m[1]; } return renderFood(id); }
  if (h === "#/data") return renderData();
  if ((m = h.match(/^#\/search\/(.+)$/))) { let q; try { q = decodeURIComponent(m[1]); } catch { q = m[1]; } return renderSearch(q); }
  if ((m = h.match(/^#\/history\/pick\/(\d{4,14})$/))) return renderHistory(m[1]);
  if ((m = h.match(/^#\/compare\/(\d{4,14})\/(\d{4,14})$/))) return renderCompare(m[1], m[2]);
  if (h === "#/history") return renderHistory();
  if (h === "#/profile") return renderProfile();
  if (h === "#/about") return renderAbout();
  if (h !== "#/" && h !== "#") { history.replaceState(history.state, "", "#/"); }
  return renderScan();
}
document.querySelectorAll("#tabbar button").forEach((b) => (b.onclick = () => {
  const t = b.dataset.tab, target = t === "scan" ? "#/" : "#/" + t;
  if (location.hash === target || (t === "scan" && !location.hash)) route(); else location.hash = target;
}));
$("#backBtn").onclick = goBack;
window.addEventListener("hashchange", route);
window.addEventListener("online", () => { updateNet(); flushQueue(); flushReports(); });
window.addEventListener("offline", updateNet);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (scanner) { stopScanner(); store.set("resumeCam", true); } }
  else if (store.get("resumeCam", false)) { store.set("resumeCam", false); if (!location.hash || location.hash === "#/") renderScan(); }
});
window.addEventListener("pagehide", stopScanner);

updateNet();
migrateCache();
loadProfiles().then((x) => { PROFILES = x; setProfiles(x); });
loadTagNames();
flushReports();
route();
if (!store.get("introSeen", false)) showIntro();
flushQueue();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
