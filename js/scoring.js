// Honest Bite scoring engine. Pure functions: product (Open Food Facts JSON) + profile -> result.
// Kept free of DOM code so the native app can reuse it unchanged.
import { ADDITIVES, LOW_NAMES, PESTICIDE_HIGH, PESTICIDE_LOW, ORGANIC_RE, ALLERGENS, KIDS_AVOID } from "./data.js";

export const WEIGHTS = { nutrition: 30, additives: 20, processing: 15, pesticides: 15, chemicals: 10, environment: 10 };
export const PART_LABELS = {
  nutrition: "Nutrition", additives: "Additives", processing: "Processing",
  pesticides: "Pesticides", chemicals: "Chemicals & GMO", environment: "Environment",
};
const GRADE_POINTS = { a: 100, b: 80, c: 55, d: 30, e: 10 };
const NOVA_POINTS = { 1: 100, 2: 80, 3: 55, 4: 20 };
const ADDITIVE_PENALTY = { high: 35, moderate: 15, low: 5 };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// "en:e322i" -> "E322I"; also tries the base number ("E322") for lookups.
export function lookupAdditive(tag) {
  const code = tag.replace(/^[a-z]{2}:/, "").toUpperCase();
  const base = code.match(/^E\d+/)?.[0];
  const hit = ADDITIVES[code] || (base && ADDITIVES[base]);
  if (hit) return { code, name: hit[0], level: hit[1], why: hit[2] };
  return { code, name: LOW_NAMES[code] || (base && LOW_NAMES[base]) || null, level: "low", why: "No known concern at normal intake." };
}

function words(tags) {
  const out = [];
  for (const t of tags || []) out.push(...t.replace(/^[a-z]{2}:/, "").split("-"));
  return out;
}
function matchesKeyword(wordList, k) {
  return wordList.some((w) => (k.length >= 5 ? w.startsWith(k) : w === k || w === k + "s" || w === k + "es"));
}

function rateNutrition(p) {
  const g = (p.nutriscore_grade || "").toLowerCase();
  if (GRADE_POINTS[g] != null) {
    return { points: GRADE_POINTS[g], confidence: 1, detail: `Nutri-Score ${g.toUpperCase()}.` };
  }
  const n = p.nutriments || {};
  const has = ["sugars_100g", "saturated-fat_100g", "salt_100g"].filter((k) => n[k] !== "" && n[k] != null && !isNaN(Number(n[k])));
  if (has.length === 0) return { points: 55, confidence: 0, detail: "No nutrition data. Assumed average." };
  let pts = 100;
  const notes = [];
  const num = (v) => (v === "" || v == null || isNaN(Number(v)) ? undefined : Number(v));
  const sugar = num(n.sugars_100g), sat = num(n["saturated-fat_100g"]), salt = num(n.salt_100g);
  if (sugar > 22.5) { pts -= 35; notes.push("high sugar"); } else if (sugar > 5) { pts -= 12; notes.push("some sugar"); }
  if (sat > 5) { pts -= 25; notes.push("high saturated fat"); } else if (sat > 1.5) { pts -= 10; }
  if (salt > 1.5) { pts -= 25; notes.push("high salt"); } else if (salt > 0.3) { pts -= 8; }
  if (Number(n.fiber_100g) >= 3) pts += 5;
  if (Number(n.proteins_100g) >= 8) pts += 5;
  return {
    points: clamp(pts, 5, 100), confidence: has.length / 3 * 0.7,
    detail: `No Nutri-Score; estimated from nutrients${notes.length ? ": " + notes.join(", ") : ""}.`,
  };
}

function rateAdditives(p, additives) {
  if (!p.additives_tags && !p.ingredients_text && !p.ingredients_text_en) {
    return { points: 70, confidence: 0, detail: "No ingredient list. Assumed average." };
  }
  let pts = 100;
  for (const a of additives) pts -= ADDITIVE_PENALTY[a.level];
  const c = { high: 0, moderate: 0, low: 0 };
  additives.forEach((a) => c[a.level]++);
  const detail = additives.length === 0 ? "No additives found."
    : `${additives.length} additive${additives.length > 1 ? "s" : ""}: ${c.high} high concern, ${c.moderate} moderate, ${c.low} low.`;
  return { points: clamp(pts, 0, 100), confidence: 1, detail };
}

function rateProcessing(p, additives) {
  const nova = Number(p.nova_group);
  if (NOVA_POINTS[nova]) {
    const names = { 1: "unprocessed or minimally processed", 2: "processed culinary ingredient", 3: "processed food", 4: "ultra-processed food" };
    return { points: NOVA_POINTS[nova], confidence: 1, detail: `NOVA ${nova}: ${names[nova]}.` };
  }
  const nIngr = p.ingredients_n || (p.ingredients_text || "").split(",").filter(Boolean).length;
  if (!nIngr) return { points: 50, confidence: 0, detail: "Processing level unknown. Assumed average." };
  if (additives.length >= 2 || nIngr > 8) return { points: 25, confidence: 0.5, detail: "Likely ultra-processed (estimated from ingredients)." };
  if (nIngr <= 2 && additives.length === 0) return { points: 90, confidence: 0.5, detail: "Likely minimally processed (estimated)." };
  return { points: 55, confidence: 0.5, detail: "Likely processed (estimated from ingredients)." };
}

export function isOrganic(p) {
  return (p.labels_tags || []).some((t) => ORGANIC_RE.test(t));
}

function ratePesticides(p) {
  if (isOrganic(p)) {
    return { points: 100, confidence: 1, detail: "Certified organic: synthetic pesticides are restricted (residues are rare but not impossible)." };
  }
  const w = words([...(p.categories_tags || []), ...(p.ingredients_tags || []).slice(0, 3)]);
  const high = PESTICIDE_HIGH.find((k) => matchesKeyword(w, k));
  if (high) return { points: 35, confidence: 0.4, detail: "Not organic, and this type of food often carries pesticide residues (estimate)." };
  const low = PESTICIDE_LOW.find((k) => matchesKeyword(w, k));
  if (low) return { points: 75, confidence: 0.4, detail: "Not organic, but this type of food usually has low pesticide residues (estimate)." };
  return { points: 55, confidence: 0.3, detail: "Not certified organic. Pesticide residues unknown (estimate)." };
}

const CHEMICAL_FLAGS = [
  [/partially hydrogenated|hydrogenated (vegetable |palm |soy|cottonseed )?(oil|fat)|gordura hidrogenada|huile hydrogénée/i, 40, "hydrogenated fat (trans fats)"],
  [/high[- ]fructose corn syrup|glucose[- ]fructose syrup|xarope de glucose-frutose|isoglucose/i, 15, "glucose-fructose syrup"],
  [/artificial flavou?r|aroma artificial|arômes? artificiels?/i, 15, "artificial flavouring"],
  [/flavou?r enhancer|intensificador de sabor/i, 10, "flavour enhancer"],
  [/modified (corn |maize |potato |tapioca )?starch|amido modificado/i, 5, "modified starch"],
  [/\bflavou?rings?\b|\baromas?\b|\barômes?\b/i, 5, "added flavourings"],
];

function rateChemicals(p) {
  const text = p.ingredients_text_en || p.ingredients_text || "";
  if (!text) return { points: 70, confidence: 0, detail: "No ingredient list. Assumed average." };
  let pts = 100;
  const found = [];
  for (const [re, pen, label] of CHEMICAL_FLAGS) if (re.test(text)) { pts -= pen; found.push(label); }
  if ((p.ingredients_analysis_tags || []).includes("en:palm-oil")) found.push("palm oil");
  const gmo = rateGmo(p, text);
  pts -= gmo.penalty;
  const notes = [];
  if (found.length) notes.push(`Found: ${found.join(", ")}.`);
  else notes.push("No hydrogenated fats, syrups or artificial flavourings found.");
  notes.push(gmo.detail);
  return { points: clamp(pts, 0, 100), confidence: 0.7, detail: notes.join(" "), found, gmo: gmo.status };
}

// GMO: EU law requires GMO ingredients to be labelled; the USA only uses a "bioengineered" disclosure.
// Organic (EU and USDA) excludes GMOs.
const NON_GMO_RE = /no-gmos?|non-gmo|gmo-free|ohne-gentechnik|sans-ogm|sem-ogm|sin-ogm|vlog/;
const GMO_DECLARED_RE = /genetically modified|geneticamente modificad|génétiquement modifié|genéticamente modificad|gentechnisch verändert|bioengineered|\bfrom gm\b/i;
const GMO_CROP_RE = /\b(corn|maize|soy|soya|soybean|canola|rapeseed|sugar beet|beet sugar|cottonseed|papaya|alfalfa)\b/i;
function rateGmo(p, text) {
  const labels = p.labels_tags || [];
  if (labels.some((t) => NON_GMO_RE.test(t))) return { penalty: 0, status: "free", detail: "Labelled non-GMO." };
  if (isOrganic(p)) return { penalty: 0, status: "free", detail: "Organic, so no GMOs." };
  if (GMO_DECLARED_RE.test(text)) return { penalty: 35, status: "contains", detail: "Contains genetically modified ingredients." };
  const crop = text.match(GMO_CROP_RE);
  const us = (p.countries_tags || []).some((c) => /united-states|canada/.test(c));
  if (crop && us) return { penalty: 15, status: "possible", detail: `Contains ${crop[0].toLowerCase()}, which is usually GMO in North America unless labelled otherwise.` };
  if (crop) return { penalty: 0, status: "unlikely", detail: "No GMO declared (EU rules require it to be labelled)." };
  return { penalty: 0, status: "none", detail: "No GMO-risk ingredients." };
}

function rateEnvironment(p) {
  const g = (p.environmental_score_grade || p.ecoscore_grade || "").toLowerCase();
  if (GRADE_POINTS[g] != null) return { points: GRADE_POINTS[g], confidence: 1, detail: `Green-Score (Eco-Score) ${g.toUpperCase()}.` };
  if (g === "a-plus") return { points: 100, confidence: 1, detail: "Green-Score A+." };
  const palm = (p.ingredients_analysis_tags || []).includes("en:palm-oil");
  return { points: palm ? 35 : 55, confidence: 0, detail: palm ? "No environmental score; contains palm oil." : "No environmental score. Assumed average." };
}

function personalWarnings(p, profile, additives) {
  const out = [];
  if (!profile) return out;
  const allergenTags = new Set([...(p.allergens_tags || []), ...(p.traces_tags || [])].map((t) => t.replace(/^[a-z]{2}:/, "")));
  const contains = new Set((p.allergens_tags || []).map((t) => t.replace(/^[a-z]{2}:/, "")));
  for (const [key, label] of ALLERGENS) {
    if (!profile.allergens?.includes(key)) continue;
    if (contains.has(key)) out.push({ severity: "block", text: `Contains ${label}.` });
    else if (allergenTags.has(key)) out.push({ severity: "warn", text: `May contain traces of ${label}.` });
  }
  const analysis = p.ingredients_analysis_tags || [];
  if (profile.diet === "vegan") {
    if (analysis.includes("en:non-vegan")) out.push({ severity: "block", text: "Not vegan." });
    else if (analysis.includes("en:maybe-non-vegan") || analysis.includes("en:vegan-status-unknown")) out.push({ severity: "warn", text: "May not be vegan." });
  }
  if (profile.diet === "vegetarian") {
    if (analysis.includes("en:non-vegetarian")) out.push({ severity: "block", text: "Not vegetarian." });
    else if (analysis.includes("en:maybe-non-vegetarian")) out.push({ severity: "warn", text: "May not be vegetarian." });
  }
  const n = p.nutriments || {};
  if (profile.diabetic && n.sugars_100g > 10) out.push({ severity: "warn", text: `High sugar for diabetics (${n.sugars_100g} g per 100 g).` });
  const text = (p.ingredients_text_en || p.ingredients_text || "").toLowerCase();
  if (profile.pregnant) {
    if (/alcohol|álcool|wine|vinho|rum\b/.test(text) || n.alcohol_100g > 0) out.push({ severity: "block", text: "Contains alcohol (avoid in pregnancy)." });
    if (/caffeine|cafeína|guarana/.test(text)) out.push({ severity: "warn", text: "Contains caffeine (limit in pregnancy)." });
    if (/raw milk|unpasteuri[sz]ed|leite cru|lait cru/.test(text)) out.push({ severity: "warn", text: "Made with raw milk (listeria risk in pregnancy)." });
  }
  if (profile.kids) {
    const bad = additives.filter((a) => KIDS_AVOID.includes(a.code.match(/^E\d+/)?.[0]));
    if (bad.length) out.push({ severity: "warn", text: `Not ideal for children: ${bad.map((a) => a.name || a.code).join(", ")}.` });
    if (/caffeine|cafeína|guarana/.test(text)) out.push({ severity: "warn", text: "Contains caffeine (not for children)." });
  }
  return out;
}

export function verdict(score) {
  if (score >= 75) return { label: "Excellent", tone: "great" };
  if (score >= 50) return { label: "Good", tone: "good" };
  if (score >= 25) return { label: "Poor", tone: "poor" };
  return { label: "Bad", tone: "bad" };
}

export function scoreProduct(p, profile) {
  const seen = new Set();
  const additives = (p.additives_tags || []).map(lookupAdditive)
    .filter((a) => { const base = a.code.match(/^E\d+/)?.[0] || a.code; if (seen.has(base)) return false; seen.add(base); return true; })
    .sort((a, b) => ["high", "moderate", "low"].indexOf(a.level) - ["high", "moderate", "low"].indexOf(b.level));
  const parts = {
    nutrition: rateNutrition(p),
    additives: rateAdditives(p, additives),
    processing: rateProcessing(p, additives),
    pesticides: ratePesticides(p),
    chemicals: rateChemicals(p),
    environment: rateEnvironment(p),
  };
  let sum = 0, wsum = 0, conf = 0;
  for (const [k, w] of Object.entries(WEIGHTS)) {
    sum += w * parts[k].points; wsum += w; conf += w * parts[k].confidence;
  }
  let score = Math.round(sum / wsum);
  const caps = [];
  const highCount = additives.filter((a) => a.level === "high").length;
  if (highCount >= 2 && score > 35) {
    score = 35; caps.push("Capped at 35 because it contains several high-concern additives.");
  } else if (highCount === 1 && score > 49) {
    score = 49; caps.push("Capped at 49 because it contains a high-concern additive.");
  }
  const grade = (p.nutriscore_grade || "").toLowerCase();
  if (Number(p.nova_group) === 4 && (grade === "d" || grade === "e") && score > 39) {
    score = 39; caps.push("Capped at 39 because it is ultra-processed and nutritionally poor.");
  }
  score = clamp(score, 1, 100);
  const confidence = Math.round((conf / wsum) * 100);
  const warnings = personalWarnings(p, profile, additives);
  const blocked = warnings.some((w) => w.severity === "block");
  return {
    score,
    personalScore: blocked ? 1 : score,
    verdict: verdict(blocked ? 1 : score),
    confidence,
    sure: confidence >= 50,
    parts, additives, caps, warnings, blocked,
    organic: isOrganic(p),
    highlights: highlights(p, parts, additives),
  };
}

// Plain-language "the good" and "watch out" lists shown at the top of a result.
function highlights(p, parts, additives) {
  const good = [], bad = [];
  const g = (p.nutriscore_grade || "").toLowerCase();
  if (g === "a" || g === "b") good.push(["Good nutrition", `Nutri-Score ${g.toUpperCase()}`]);
  if (g === "d" || g === "e") bad.push(["Poor nutrition", `Nutri-Score ${g.toUpperCase()}`]);
  const nova = Number(p.nova_group);
  if (nova === 1) good.push(["Unprocessed", "Close to how nature made it"]);
  if (nova === 4) bad.push(["Ultra-processed", "Made with industrial ingredients"]);
  if (isOrganic(p)) good.push(["Organic", "Synthetic pesticides restricted"]);
  const gmo = parts.chemicals.gmo;
  if (gmo === "free") good.push(["Non-GMO", isOrganic(p) ? "Organic excludes GMOs" : "Labelled GMO-free"]);
  if (gmo === "contains") bad.push(["Contains GMO", "Declared on the label"]);
  if (gmo === "possible") bad.push(["Possible GMO", "Common GMO crop, not labelled GMO-free"]);
  const high = additives.filter((a) => a.level === "high").length;
  const mod = additives.filter((a) => a.level === "moderate").length;
  if (p.additives_tags && additives.length === 0) good.push(["No additives", "Nothing artificial added"]);
  if (high) bad.push([`${high} high-concern additive${high > 1 ? "s" : ""}`, additives.filter((a) => a.level === "high").map((a) => a.name || a.code).join(", ")]);
  else if (mod) bad.push([`${mod} additive${mod > 1 ? "s" : ""} to limit`, additives.filter((a) => a.level === "moderate").map((a) => a.name || a.code).join(", ")]);
  if (parts.pesticides.points <= 35) bad.push(["Pesticide risk", "This food type often carries residues"]);
  const found = parts.chemicals.found || [];
  if (found.includes("hydrogenated fat (trans fats)")) bad.push(["Hydrogenated fat", "Source of trans fats"]);
  const n = p.nutriments || {};
  if (Number(n.sugars_100g) > 22.5) bad.push(["High sugar", `${Math.round(n.sugars_100g)} g per 100 g`]);
  if (Number(n.salt_100g) > 1.5) bad.push(["High salt", `${Number(n.salt_100g).toFixed(1)} g per 100 g`]);
  if (Number(n["saturated-fat_100g"]) > 5) bad.push(["High saturated fat", `${Math.round(n["saturated-fat_100g"])} g per 100 g`]);
  if (Number(n.fiber_100g) >= 6) good.push(["High fibre", `${Math.round(n.fiber_100g)} g per 100 g`]);
  if (Number(n.proteins_100g) >= 10) good.push(["High protein", `${Math.round(n.proteins_100g)} g per 100 g`]);
  const eco = (p.environmental_score_grade || p.ecoscore_grade || "").toLowerCase();
  if (eco === "a" || eco === "a-plus" || eco === "b") good.push(["Lower environmental impact", `Green-Score ${eco === "a-plus" ? "A+" : eco.toUpperCase()}`]);
  return { good, bad };
}

// GTIN check digit (EAN-8, UPC-A, EAN-13, GTIN-14).
export function validBarcode(code) {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const d = code.split("").map(Number);
  const check = d.pop();
  const sum = d.reverse().reduce((s, x, i) => s + x * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}
