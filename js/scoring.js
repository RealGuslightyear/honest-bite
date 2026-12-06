// Honest Bite scoring engine. Pure functions: product (Open Food Facts JSON) + profile -> result.
// Kept free of DOM code so the native app can reuse it unchanged.
import { cropsOf, pickTest, pesticidePoints, envMatch, ENV_CONFIDENCE } from "./evidence.js";
import { PESTICIDE_HIGH, PESTICIDE_LOW, ORGANIC_RE, ALLERGENS, KIDS_AVOID } from "./data.js";
import { lookupAdditive, detectAdditives } from "./additives.js";
import { NUTRI_WORDS, NOVA_WORDS, GREEN_WORDS, SINGLE_INGREDIENT_CATS } from "./knowledge.js";
const cap1 = (t) => t[0].toUpperCase() + t.slice(1);
export { lookupAdditive };

// Set by Augusto 2026-12-05 (nearer Yuka, which is nutrition 60, additives 30, organic 10). Environment is shown for information only.
export const WEIGHTS = { nutrition: 40, processing: 20, additives: 20, chemicals: 12.5, pesticides: 7.5 };
export const INFO_PARTS = ["environment"];
export const PART_LABELS = {
  nutrition: "Nutrition", additives: "Additives", processing: "Processing",
  pesticides: "Pesticides", chemicals: "Chemicals & GMO", environment: "Environment",
};
const GRADE_POINTS = { a: 100, b: 80, c: 55, d: 30, e: 10 };
const NOVA_POINTS = { 1: 100, 2: 80, 3: 55, 4: 20 };
const ADDITIVE_PENALTY = { high: 35, moderate: 15, low: 5 };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Every ingredient text the database has, in any of the languages we read.
export const TEXT_LANGS = ["en", "pt", "es", "fr", "it", "de", "nl"];
export function ingredientTexts(p) {
  const seen = new Set(), out = [];
  for (const t of [p.ingredients_text_en, p.ingredients_text, ...TEXT_LANGS.map((l) => p["ingredients_text_" + l]), p.ingredients_from_photo]) {
    const v = (t || "").trim();
    if (v && !seen.has(v)) { seen.add(v); out.push(v); }
  }
  return out;
}
const hasTag = (tags, list) => (tags || []).some((t) => list.includes(t.replace(/^[a-z]{2}:/, "")));

function words(tags) {
  const out = [];
  for (const t of tags || []) out.push(...t.replace(/^[a-z]{2}:/, "").split("-"));
  return out;
}
function matchesKeyword(wordList, k) {
  return wordList.some((w) => (k.length >= 5 ? w.startsWith(k) : w === k || w === k + "s" || w === k + "es"));
}

// ---------- foods for babies ----------
// EU law sets their make-up and caps every pesticide at 0.01 mg/kg (Delegated Regulation 2016/127 for formula,
// Directive 2006/125 for baby foods and baby cereals). Nutri-Score does not apply to them.
const FORMULA_CATS = ["infant-formulas", "infant-formula", "follow-on-formulas", "baby-milks", "first-age-milks", "second-age-milks", "growing-up-milks", "infant-milks"];
const BABY_CATS = ["baby-foods", "baby-food", "baby-cereals", "baby-meals", "baby-desserts", "cereals-for-babies", "baby-purees", ...FORMULA_CATS];
const FORMULA_NAME_RE = /\b(infant formula|first infant milk|follow[- ]on (formula|milk)|leche (de )?(inicio|continuaci[oó]n|crecimiento)|leite (de )?(transi[cç][aã]o|crescimento|lactentes|in[ií]cio)|lait (1er|2[eè]me|premier|deuxi[eè]me) [aâ]ge|lait infantile|s[aä]uglingsmilch|folgemilch|anfangsmilch|latte (di proseguimento|per lattanti))\b/i;
const BABY_BRAND_RE = /\b(nutrib[eé]n|aptamil|blemil|nidina|almir[oó]n|bl[eé]dina|hipp|holle|babybio|gallia|guigoz|modilac|enfamil|similac|nan (optipro|supreme|expert)|nestl[eé] nan|hero baby|bebivita|milupa)\b/i;
const EU_TAGS = ["portugal", "spain", "france", "germany", "italy", "netherlands", "belgium", "austria", "ireland", "denmark", "sweden", "finland",
  "poland", "greece", "czech-republic", "romania", "hungary", "slovakia", "slovenia", "croatia", "bulgaria", "luxembourg", "lithuania", "latvia", "estonia", "cyprus", "malta", "european-union"];
const nameOf = (p) => `${p.product_name || ""} ${p.product_name_en || ""} ${p.generic_name || ""}`;
export function babyFoodKind(p) {
  const cats = (p.categories_tags || []).map((t) => t.replace(/^[a-z]{2}:/, ""));
  if (cats.some((c) => FORMULA_CATS.includes(c)) || FORMULA_NAME_RE.test(nameOf(p))) return "formula";
  if (cats.some((c) => BABY_CATS.includes(c))) return "baby";
  // A baby-food brand with a stage number ("Innova 1", "Aptamil 2") is formula.
  if (BABY_BRAND_RE.test(`${nameOf(p)} ${p.brands || ""}`) && /\b[1-4]\b/.test(nameOf(p)) && !/cereal|pap|papilla|pot|pur[eé]/i.test(nameOf(p))) return "formula";
  return null;
}
export const soldInEU = (p) => (p.countries_tags || []).some((t) => EU_TAGS.includes(t.replace(/^[a-z]{2}:/, "")));

// "Typical for this type of product" figures (middle values from pack labels), used only when the pack's own numbers are missing.
let PROFILES = null;
export function setProfiles(x) { PROFILES = x; }
export function typicalFor(p) {
  if (!PROFILES) return null;
  const cats = (p.categories_tags || []).filter((c) => c.startsWith("en:")).map((c) => c.slice(3));
  for (let i = cats.length - 1; i >= 0; i--) {
    const row = PROFILES.cats[cats[i]];
    if (row && row[0] >= 20) {
      const get = (k) => { const v = row[1 + PROFILES.keys.indexOf(k)]; return v ? v[1] : null; };
      return { cat: cats[i].replace(/-/g, " "), n: row[0], sugars: get("sugars_g"), sat: get("sat_fat_g"), salt: get("salt_g"), fiber: get("fiber_g"), protein: get("protein_g") };
    }
  }
  return null;
}

// What is typical for each type of product (how processed, how many additives), from 3 million European products.
let CAT_TYPICAL = null;
// Residue tests per crop and climate impact per type of food (js/evidence.js), loaded by the app before scoring.
let PEST = null, ENV = null;
export function setEvidence({ pesticides, environment } = {}) { if (pesticides) PEST = pesticides; if (environment) ENV = environment; }
const shopsInUS = (p, profile) => profile?.country ? /united-states|canada/.test(profile.country)
  : (p.countries_tags || []).some((c) => /united-states|canada/.test(c)) && !(p.countries_tags || []).some((c) => /france|spain|portugal|germany|italy|united-kingdom/.test(c));
export function setCatTypical(x) { CAT_TYPICAL = x; }
export function typicalMaking(p) {
  if (!CAT_TYPICAL) return null;
  const cats = (p.categories_tags || []).filter((c) => c.startsWith("en:")).map((c) => c.slice(3));
  for (let i = cats.length - 1; i >= 0; i--) {
    const row = CAT_TYPICAL.cats[cats[i]];
    if (row && (row.nova || row.add)) return { cat: cats[i].replace(/-/g, " "), ...row };
  }
  return null;
}

// Drinks with more than 1.2% alcohol (the EU line for alcoholic drinks). Alcohol-free beers and wines don't count.
export function isAlcoholic(p) {
  const tags = p.categories_tags || [];
  if (tags.some((t) => /alcohol-free|non-alcoholic|sans-alcool|sin-alcohol|sem-alcool|alkoholfrei|dealcoholi/.test(t))) return false;
  const a = Number((p.nutriments || {}).alcohol_100g ?? (p.nutriments || {}).alcohol);
  if (!isNaN(a) && (p.nutriments || {}).alcohol_100g !== "" && (p.nutriments || {}).alcohol_100g != null) return a > 1.2;
  return tags.includes("en:alcoholic-beverages");
}
// Food supplements and sports powders: eaten in tiny or measured doses, so a per-100 g nutrition score says little.
const SUPPLEMENT_CATS = ["dietary-supplements", "food-supplements", "bodybuilding-supplements", "protein-powders", "vitamins"];

// Label values that cannot all be true (see quality.js) halve our confidence in the nutrition part.
const SCORED_CLASH = /saturated|sugars|100 g/;
function rateNutrition(p) {
  const r = rateNutritionRaw(p);
  const bad = (p.quality?.nutrition || []);
  if (bad.length && !r.alcohol && !r.typical && !r.baby && !r.supplement) {
    r.doubt = bad;
    if (bad.some((b) => SCORED_CLASH.test(b))) r.confidence *= 0.5;
  }
  return r;
}
function rateNutritionRaw(p) {
  if (isAlcoholic(p)) {
    return { points: 10, confidence: p.categories_guessed ? 0.4 : 0.8, alcohol: true, detail: "Alcoholic drink: no amount of alcohol is safe for health (WHO)." };
  }
  const g = (p.nutriscore_grade || "").toLowerCase();
  if (GRADE_POINTS[g] != null) {
    return { points: GRADE_POINTS[g], confidence: 1, detail: `Nutri-Score ${g.toUpperCase()} · ${NUTRI_WORDS[g]}.` };
  }
  if (babyFoodKind(p) === "formula") {
    return { points: 80, confidence: soldInEU(p) ? 0.7 : 0.4, baby: "formula",
      detail: soldInEU(p) ? "Baby formula: EU law sets what it must contain. Nutri-Score doesn't apply." : "Baby formula: the law sets what it must contain. Nutri-Score doesn't apply." };
  }
  if (hasTag(p.categories_tags, SUPPLEMENT_CATS)) {
    return { points: 55, confidence: 0.4, supplement: true, detail: "Food supplement: taken in small doses, so it isn't rated like a food." };
  }
  const n = p.nutriments || {};
  const has = ["sugars_100g", "saturated-fat_100g", "salt_100g"].filter((k) => n[k] !== "" && n[k] != null && !isNaN(Number(n[k])));
  if (has.length === 0) {
    const t = typicalFor(p);
    if (t && (t.sugars != null || t.sat != null || t.salt != null)) {
      const r = rateNutritionRaw({ nutriments: { sugars_100g: t.sugars, "saturated-fat_100g": t.sat, salt_100g: t.salt, fiber_100g: t.fiber, proteins_100g: t.protein } });
      return { points: r.points, confidence: 0.25, typical: t, detail: `No nutrition table for this pack. Typical ${t.cat} used instead (estimate).` };
    }
    return { points: 55, confidence: 0, detail: "No nutrition data yet, so a middle score." };
  }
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
  if (!ingredientTexts(p).length && !(p.additives_tags || []).length) {
    // No ingredient list. Single-ingredient foods (oil, honey, rice...) almost never have additives: best guess, marked "not sure".
    const single = Number(p.ingredients_n) === 1 || hasTag(p.categories_tags, SINGLE_INGREDIENT_CATS) || [1, 2].includes(Number(p.nova_group));
    if (single) return { points: 90, confidence: 0.3, guess: true, detail: "No ingredient list, but this is a single-ingredient food, so probably no additives (not sure)." };
    if (babyFoodKind(p) && soldInEU(p)) return { points: 85, confidence: 0.3, guess: true, baby: true, detail: "No ingredient list. EU baby food may only use a short list of additives (estimate)." };
    const t = typicalMaking(p);
    if (t && t.add) {
      const [median, none] = t.add;
      // Unknown which additives, so count them as low-to-moderate concern on average.
      return { points: clamp(100 - median * 10, 20, 100), confidence: 0.25, guess: true, typical: t,
        detail: `No ingredient list. Most ${t.cat} list ${median === 0 ? "no additives" : `about ${median} additive${median > 1 ? "s" : ""}`}; ${Math.round(none * 100)}% have none (estimate).` };
    }
    return { points: 70, confidence: 0, detail: "No ingredient list yet, so a middle score." };
  }
  let pts = 100;
  for (const a of additives) pts -= ADDITIVE_PENALTY[a.level];
  const c = { high: 0, moderate: 0, low: 0 };
  additives.forEach((a) => c[a.level]++);
  const detail = additives.length === 0 ? "No additives found in the ingredient list."
    : `${additives.length} additive${additives.length > 1 ? "s" : ""}: ${c.high} high concern, ${c.moderate} moderate, ${c.low} low.`;
  return { points: clamp(pts, 0, 100), confidence: 1, detail };
}

function rateProcessing(p, additives) {
  const nova = Number(p.nova_group);
  if (NOVA_POINTS[nova]) {
    return { points: NOVA_POINTS[nova], confidence: 1, detail: `NOVA ${nova} · ${NOVA_WORDS[nova]}.` };
  }
  const nIngr = p.ingredients_n || (ingredientTexts(p)[0] || "").split(",").filter(Boolean).length;
  if (!nIngr) {
    const t = typicalMaking(p);
    if (t && t.nova) {
      const [mode, share] = t.nova;
      return { points: NOVA_POINTS[mode], confidence: 0.3 * share, guess: true, typical: t,
        detail: `Most ${t.cat} are NOVA ${mode} (${Math.round(share * 100)}% of them) · ${NOVA_WORDS[mode]} (estimate).` };
    }
    return { points: 50, confidence: 0, detail: "Processing level unknown, so a middle score." };
  }
  if (additives.length >= 2 || nIngr > 8) return { points: 25, confidence: 0.5, detail: "Likely ultra-processed (estimated from ingredients)." };
  if (nIngr <= 2 && additives.length === 0) return { points: 90, confidence: 0.5, detail: "Likely minimally processed (estimated)." };
  return { points: 55, confidence: 0.5, detail: "Likely processed (estimated from ingredients)." };
}

export function isOrganic(p) {
  return (p.labels_tags || []).some((t) => ORGANIC_RE.test(t));
}

function ratePesticides(p, profile) {
  const crops = cropsOf(p, PEST);
  const us = shopsInUS(p, profile);
  if (isOrganic(p)) {
    const t = crops.length ? pickTest(crops[0].crop, us, true) : null;
    return { points: 100, confidence: 1, crops, test: t, detail: "Certified organic: synthetic pesticides are restricted (residues are rare but not impossible)." };
  }
  if (babyFoodKind(p) && soldInEU(p)) {
    return { points: 90, confidence: 0.8, baby: true, detail: "Baby food: EU law allows at most 0.01 mg/kg of any pesticide." };
  }
  for (const { crop } of crops) {
    const t = pickTest(crop, us);
    if (!t) continue;
    const pts = pesticidePoints(t);
    return { points: pts, confidence: (t.small ? 0.35 : 0.6) * (p.categories_guessed ? 0.8 : 1), crops, test: t, crop: crop.label,
      detail: `Not organic. ${crop.label} in ${t.where === "us" ? "US" : "EU"} tests: ${t.res}% had residues, ${t.over}% over the limit.` };
  }
  const w = words([...(p.categories_tags || []), ...(p.ingredients_tags || []).slice(0, 3)]);
  const high = PESTICIDE_HIGH.find((k) => matchesKeyword(w, k));
  if (high) return { points: 35, confidence: 0.4, crop: high, risk: "high", detail: "Not organic, and this type of food often carries pesticide residues (estimate)." };
  const low = PESTICIDE_LOW.find((k) => matchesKeyword(w, k));
  if (low) return { points: 75, confidence: 0.4, crop: low, risk: "low", detail: "Not organic, but this type of food usually has low pesticide residues (estimate)." };
  return { points: 55, confidence: 0.3, detail: "Not certified organic. No residue tests found for its main ingredients." };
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
  const text = ingredientTexts(p).join(" \n ");
  if (!text) {
    const g = rateGmo(p, "");
    return { points: 70, confidence: 0, detail: "No ingredient list yet, so a middle score.", found: [], gmo: g.status === "free" ? "free" : "none" };
  }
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
  if (GRADE_POINTS[g] != null) return { points: GRADE_POINTS[g], confidence: 1, detail: `Green-Score ${g.toUpperCase()} · ${GREEN_WORDS[g]}.` };
  if (g === "a-plus") return { points: 100, confidence: 1, detail: `Green-Score A+ · ${GREEN_WORDS["a-plus"]}.` };
  if (g === "f") return { points: 5, confidence: 1, detail: `Green-Score F · ${GREEN_WORDS.f}.` };
  const palm = (p.ingredients_analysis_tags || []).includes("en:palm-oil");
  const m = envMatch(p, ENV);
  if (m && m.pct != null) {
    const pts = Math.round(Math.max(5, Math.min(100, 100 - m.pct - (palm ? 10 : 0))));
    const what = m.food ? cap1(m.type) : `Foods in the group "${m.group}"`;
    return { points: pts, confidence: (ENV_CONFIDENCE[m.match] || 0.25) * (p.categories_guessed ? 0.8 : 1), env: m, palm,
      detail: `${what}: lower climate impact than ${Math.round(100 - m.pct)}% of foods${palm ? "; contains palm oil" : ""} (estimate).` };
  }
  return { points: palm ? 35 : 55, confidence: 0, palm, detail: palm ? "Type of product unknown, so no climate figure; contains palm oil." : "Type of product unknown, so no climate figure. Middle score." };
}

// The 14 EU allergens (Reg. 1169/2011 Annex II), found in ingredient text in the languages we read.
// Used only when the database lists no allergens, for example when the list was read from a photo.
const ALLERGEN_WORDS = {
  gluten: /\b(wheat|barley|rye|oats?|spelt|gluten|trigo|cevada|centeio|aveia|espelta|cebada|centeno|avena|bl[eé]|orge|seigle|avoine|[eé]peautre|grano|orzo|segale|weizen|gerste|roggen|hafer|dinkel|tarwe|gerst|rogge|haver)\b/i,
  milk: /\b(milk|lactose|whey|casein(ate)?s?|butter|cream|cheese|yogh?urt|leite|lactose|soro de leite|manteiga|nata|queijo|leche|lactosa|suero (de leche|l[aá]cteo)|mantequilla|queso|lait|lactos[ée]rum|beurre|cr[eè]me|fromage|latte|lattosio|siero di latte|burro|formaggio|milch|laktose|molke|sahne|k[aä]se|melk|lactose|wei|boter|kaas)\b/i,
  eggs: /\b(eggs?|ovos?|huevos?|oeufs?|œufs?|uova|uovo|eier?|eieren)\b/i,
  nuts: /\b(almonds?|hazelnuts?|walnuts?|cashews?|pecans?|pistachios?|macadamias?|am[eê]ndoas?|avel[aã]s?|nozes|cajus?|almendras?|avellanas?|nueces|anacardos?|amandes?|noisettes?|noix|mandorle|nocciole|noci|mandeln?|haseln[uü]sse|waln[uü]sse|amandelen|hazelnoten|walnoten)\b/i,
  peanuts: /\b(peanuts?|groundnuts?|amendoins?|cacahuetes?|man[ií]|arachides?|cacahu[eè]tes?|arachidi|erdn[uü]sse|pinda)\b/i,
  soybeans: /\b(soy|soya|soja|soia|sojabohnen)\b/i,
  fish: /\b(fish|peixe|pescado|poisson|pesce|fisch|vis|anchov(y|ies)|tuna|salmon|cod|atum|bacalhau|at[uú]n|salm[oó]n|bacalao)\b/i,
  crustaceans: /\b(crustaceans?|shrimps?|prawns?|crab|lobster|crust[aá]ceos?|camar[aã]o|gambas?|cangrejo|crevettes?|crabe|crostacei|gamberi|krebstiere|garnelen|schaaldieren)\b/i,
  molluscs: /\b(molluscs?|mussels?|squid|octopus|clams?|moluscos?|mexilh[aã]o|lulas?|polvo|mejill[oó]n|calamar|mollusques?|moules?|molluschi|weichtiere|weekdieren)\b/i,
  celery: /\b(celery|celeriac|aipo|apio|c[eé]leri|sedano|sellerie|selderij)\b/i,
  mustard: /\b(mustard|mostarda|mostaza|moutarde|senape|senf|mosterd)\b/i,
  "sesame-seeds": /\b(sesame|s[eé]samo|s[eé]same|sesamo|sesam)\b/i,
  "sulphur-dioxide-and-sulphites": /\b(sulphites?|sulfites?|sulphur dioxide|sulfitos?|sulfiti|sulfite?|di[oó]xido de enxofre|anhydride sulfureux)\b/i,
  lupin: /\b(lupin[es]?|tremo[cç]o|altramuz|lupine|lupini)\b/i,
};
export function allergensInText(p) {
  if ((p.allergens_tags || []).length) return [];
  // Plant "butters", "milks" and "creams" are not dairy.
  const text = ingredientTexts(p).join(" \n ")
    .replace(/\b(cocoa|cacao|cacau|shea|karit[eé]|peanut|coconut|coco|almond|oat|rice|soy|soya|kakao|kokos|mango)[ -]?(butter|milk|cream|drink)\b/gi, " ")
    .replace(/\b(manteiga|manteca|beurre|burro|leite|leche|lait|latte|nata|crema|cr[eè]me|bebida) (de |di |d'|du )?(cacau|cacao|karit[eé]|coco|cocco|am[eê]ndoa|almendra|amande|avena|aveia|arroz|riz|soja|soia|kakao)\b/gi, " ")
    .replace(/\b(kakaobutter|sheabutter|kokosmilch)\b/gi, " ");
  if (!text.trim()) return [];
  return Object.entries(ALLERGEN_WORDS).filter(([, re]) => re.test(text)).map(([k]) => k);
}

// Allergens that come with the type of food itself (EU Regulation 1169/2011, Annex II), for products whose ingredient
// list we don't have. Shown as "probably contains", never as a fact, and never as "none".
const INHERENT_ALLERGENS = [
  ["gluten", ["beers", "stouts", "ales", "lagers", "wheat-beers"], "beer is brewed from barley or wheat"],
  ["gluten", ["breads", "pastas", "biscuits", "cakes", "wheat-flours", "crackers", "pizzas", "viennoiseries", "couscous", "semolinas", "bulgurs", "seitan"], "it's usually made from wheat"],
  ["milk", ["cheeses", "yogurts", "milks", "butters", "creams", "dairy-desserts", "milk-chocolates", "ice-creams", "fermented-milk-products"], "it's made from milk"],
  ["eggs", ["eggs", "mayonnaises", "meringues"], "it's made with eggs"],
  ["fish", ["fishes", "canned-fishes", "tunas", "salmons", "sardines", "anchovies", "cods"], "it's fish"],
  ["crustaceans", ["shrimps", "prawns", "crabs", "lobsters"], "it's a crustacean"],
  ["molluscs", ["mussels", "clams", "squids", "octopus", "oysters"], "it's a mollusc"],
  ["soybeans", ["tofu", "soy-sauces", "soy-beverages"], "it's made from soy"],
  ["peanuts", ["peanuts", "peanut-butters"], "it's made from peanuts"],
  ["nuts", ["almonds", "walnuts", "hazelnuts", "cashew-nuts", "pistachios", "nut-butters", "cocoa-and-hazelnuts-spreads"], "it's made from nuts"],
  ["sesame-seeds", ["tahini", "sesame-seeds"], "it's made from sesame"],
  ["mustard", ["mustards"], "it's mustard"],
  ["sulphur-dioxide-and-sulphites", ["wines", "sparkling-wines"], "almost all wines contain added sulphites"],
  ["lupin", ["lupin"], "it's made from lupin"],
];
export function likelyAllergens(p) {
  if (ingredientTexts(p).length || (p.allergens_tags || []).length) return [];
  const cats = (p.categories_tags || []).map((t) => t.replace(/^[a-z]{2}:/, ""));
  const labels = (p.labels_tags || []).join(" ");
  const out = [];
  for (const [key, list, why] of INHERENT_ALLERGENS) {
    if (!cats.some((c) => list.includes(c)) || out.some((x) => x.key === key)) continue;
    if (key === "gluten" && (cats.some((c) => /gluten-free|sans-gluten|sin-gluten|sem-gluten/.test(c)) || /no-gluten|gluten-free/.test(labels))) continue;
    if (key === "milk" && cats.some((c) => /plant-based|vegan/.test(c))) continue;
    out.push({ key, why });
  }
  return out;
}

function personalWarnings(p, profile, additives) {
  const out = [];
  if (!profile) return out;
  const contains = new Set([...(p.allergens_tags || []).map((t) => t.replace(/^[a-z]{2}:/, "")), ...allergensInText(p), ...additives.map((a) => a.allergen).filter(Boolean)]);
  const allergenTags = new Set([...contains, ...(p.traces_tags || []).map((t) => t.replace(/^[a-z]{2}:/, ""))]);
  for (const [key, label] of ALLERGENS) {
    if (!profile.allergens?.includes(key)) continue;
    if (contains.has(key)) out.push({ severity: "block", text: `Contains ${label}.` });
    else if (allergenTags.has(key)) out.push({ severity: "warn", text: `May contain traces of ${label}.` });
  }
  for (const { key, why } of likelyAllergens(p)) {
    const label = (ALLERGENS.find(([k]) => k === key) || [key, key])[1];
    if (profile.allergens?.includes(key) && !contains.has(key)) out.push({ severity: "block", text: `Probably contains ${label}: ${why}. Check the pack.` });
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
  const text = ingredientTexts(p).join(" \n ").toLowerCase();
  if (profile.pregnant) {
    if (/alcohol|álcool|wine|vinho|rum\b/.test(text) || n.alcohol_100g > 0 || isAlcoholic(p)) out.push({ severity: "block", text: "Contains alcohol (avoid in pregnancy)." });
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
  // Additives the database found, plus any we find ourselves in the ingredient text (any language).
  const fromText = detectAdditives(ingredientTexts(p));
  const additives = [...(p.additives_tags || []).map(lookupAdditive),
    ...fromText.map((d) => ({ ...lookupAdditive(d.code), foundAs: d.found, fromText: true }))]
    .filter((a) => { if (seen.has(a.base)) return false; seen.add(a.base); return true; })
    .sort((a, b) => ["high", "moderate", "low"].indexOf(a.level) - ["high", "moderate", "low"].indexOf(b.level));
  const parts = {
    nutrition: rateNutrition(p),
    additives: rateAdditives(p, additives),
    processing: rateProcessing(p, additives),
    pesticides: ratePesticides(p, profile),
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
// Each item has a key so the app can open the matching explanation when it is tapped.
function highlights(p, parts, additives) {
  const good = [], bad = [];
  const add = (list, key, title, sub) => list.push({ key, title, sub });
  const g = (p.nutriscore_grade || "").toLowerCase();
  if (g === "a" || g === "b") add(good, "nutrition", "Good nutrition", `Nutri-Score ${g.toUpperCase()} · ${NUTRI_WORDS[g]}`);
  if (g === "d" || g === "e") add(bad, "nutrition", "Poor nutrition", `Nutri-Score ${g.toUpperCase()} · ${NUTRI_WORDS[g]}`);
  const nova = Number(p.nova_group);
  if (nova === 1) add(good, "processing", "Unprocessed", "NOVA 1 · close to how nature made it");
  if (nova === 4) add(bad, "processing", "Ultra-processed", "NOVA 4 · made with industrial ingredients");
  if (isOrganic(p)) add(good, "organic", "Organic", "Synthetic pesticides restricted");
  const gmo = parts.chemicals.gmo;
  if (gmo === "free") add(good, "gmo", "Non-GMO", isOrganic(p) ? "Organic excludes GMOs" : "Labelled GMO-free");
  if (gmo === "contains") add(bad, "gmo", "Contains GMO", "Declared on the label");
  if (gmo === "possible") add(bad, "gmo", "Possible GMO", "Common GMO crop, not labelled GMO-free");
  const high = additives.filter((a) => a.level === "high");
  const mod = additives.filter((a) => a.level === "moderate");
  const nm = (a) => a.name ? `${a.name} (${a.code})` : a.code;
  if (ingredientTexts(p).length && additives.length === 0) add(good, "additives", "No additives", "Nothing artificial added");
  if (high.length) add(bad, "additives", `${high.length} high-concern additive${high.length > 1 ? "s" : ""}`, high.map(nm).join(", "));
  else if (mod.length) add(bad, "additives", `${mod.length} additive${mod.length > 1 ? "s" : ""} to limit`, mod.map(nm).join(", "));
  if (parts.pesticides.baby) add(good, "pesticides", "Strict pesticide limits", "EU baby food rules: 0.01 mg/kg at most");
  if (parts.nutrition.alcohol) add(bad, "nutrition", "Alcohol", "No amount is safe for health (WHO)");
  if (parts.nutrition.baby === "formula") add(good, "nutrition", "Nutrients set by law", "EU rules for baby formula");
  if (parts.pesticides.points <= 35) add(bad, "pesticides", "Pesticide risk", "This food type often carries residues");
  const found = parts.chemicals.found || [];
  if (found.includes("hydrogenated fat (trans fats)")) add(bad, "chemicals", "Hydrogenated fat", "Source of trans fats");
  const n = p.nutriments || {};
  if (Number(n.sugars_100g) > 22.5) add(bad, "sugars", "High sugar", `${Math.round(n.sugars_100g)} g per 100 g`);
  if (Number(n.salt_100g) > 1.5) add(bad, "salt", "High salt", `${Number(n.salt_100g).toFixed(1)} g per 100 g`);
  if (Number(n["saturated-fat_100g"]) > 5) add(bad, "saturated-fat", "High saturated fat", `${Math.round(n["saturated-fat_100g"])} g per 100 g`);
  if (Number(n.fiber_100g) >= 6) add(good, "fiber", "High fibre", `${Math.round(n.fiber_100g)} g per 100 g`);
  if (Number(n.proteins_100g) >= 10) add(good, "proteins", "High protein", `${Math.round(n.proteins_100g)} g per 100 g`);
  const eco = (p.environmental_score_grade || p.ecoscore_grade || "").toLowerCase();
  if (eco === "a" || eco === "a-plus" || eco === "b") add(good, "environment", "Lower environmental impact", `Green-Score ${eco === "a-plus" ? "A+" : eco.toUpperCase()} · ${GREEN_WORDS[eco]}`);
  if (eco === "e" || eco === "f") add(bad, "environment", "High environmental impact", `Green-Score ${eco.toUpperCase()} · ${GREEN_WORDS[eco]}`);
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
