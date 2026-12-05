// Explanations behind every score part and every "Watch out" / "The good" item.
// Each function returns { rows: [{ b?: bold label, t: text }], list?: [...rows], sources: [{ t, u }] }.
// Plain data, no HTML: the app escapes and renders it.
import { SRC, NUTRI_WORDS, NOVA_WORDS, NOVA_LONG, GREEN_WORDS } from "./knowledge.js";
import { lookupAdditive, roleWord } from "./additives.js";
import { TOXICANTS } from "./toxicants-data.js";
import { labelEntries } from "./labels.js";
import { isOrganic } from "./scoring.js";

const num = (v) => (v === "" || v == null || isNaN(Number(v)) ? null : Number(v));
const fmt = (v, d = 1) => (v >= 10 ? Math.round(v) : Math.round(v * 10 ** d) / 10 ** d).toString();
const tox = (id) => TOXICANTS.records.find((r) => r.id === id);
const toxRef = (n) => {
  const text = TOXICANTS.refs[n]; if (!text) return null;
  const u = (text.match(/https:\/\/\S+[^\s.,;)]/) || [])[0];
  return { t: text.replace(/https:\/\/\S+/g, "").trim().replace(/[.,;]$/, ""), u: u || null };
};
const uniq = (list) => { const seen = new Set(); return list.filter((s) => s && !seen.has(s.t) && seen.add(s.t)); };

// ---------- nutrients ----------
// EU reference intakes (Reg. 1169/2011 Annex XIII) and UK FSA high/low per 100 g limits.
export const NUTRIENTS = {
  salt: { name: "Salt", off: "salt_100g", ri: 6, low: 0.3, high: 1.5, prof: "salt_g" },
  sugars: { name: "Sugars", off: "sugars_100g", ri: 90, low: 5, high: 22.5, prof: "sugars_g" },
  "saturated-fat": { name: "Saturated fat", off: "saturated-fat_100g", ri: 20, low: 1.5, high: 5, prof: "sat_fat_g" },
  fat: { name: "Fat", off: "fat_100g", ri: 70, low: 3, high: 17.5 },
  fiber: { name: "Fibre", off: "fiber_100g", prof: "fiber_g", good: true },
  proteins: { name: "Protein", off: "proteins_100g", ri: 50, prof: "protein_g", good: true },
};
const WHO = {
  salt: { t: "The WHO advises adults to eat less than 5 g of salt a day.", s: { t: "WHO fact sheet: Salt reduction", u: "https://www.who.int/news-room/fact-sheets/detail/salt-reduction" } },
};

// Best matching category profile: the most specific category of the product that we have figures for.
export function categoryProfile(p, profiles) {
  if (!profiles) return null;
  const cats = (p.categories_tags || []).filter((c) => c.startsWith("en:")).map((c) => c.slice(3));
  for (let i = cats.length - 1; i >= 0; i--) {
    const row = profiles.cats[cats[i]];
    if (row) return { cat: cats[i].replace(/-/g, " "), n: row[0], get: (k) => row[1 + profiles.keys.indexOf(k)] || null };
  }
  return null;
}

function nutrientRows(key, p, ctx) {
  const N = NUTRIENTS[key];
  const n = p.nutriments || {};
  const v = num(n[N.off]);
  if (v == null) return [];
  const rows = [];
  let line = `${fmt(v)} g per 100 g`;
  if (N.ri) line += ` = ${Math.round((v / N.ri) * 100)}% of the daily reference (${N.ri} g for an adult)`;
  rows.push({ b: N.name, t: line + "." });
  const serv = num(p.serving_quantity);
  if (serv && serv > 0 && serv < 2000) {
    const sv = (v * serv) / 100;
    rows.push({ b: "Per serving", t: `${p.serving_size || fmt(serv) + " g"}: ${fmt(sv, 2)} g${N.ri ? ` = ${Math.round((sv / N.ri) * 100)}% of the daily reference` : ""}.` });
  }
  if (N.high != null) {
    const lvl = v > N.high ? "high" : v <= N.low ? "low" : "medium";
    rows.push({ b: "Level", t: `${lvl[0].toUpperCase() + lvl.slice(1)} (UK guide: low is ${N.low} g or less, high is over ${N.high} g per 100 g).` });
  }
  const prof = categoryProfile(p, ctx.profiles);
  const pr = prof && N.prof ? prof.get(N.prof) : null;
  if (pr) {
    const [p10, med, p90] = pr;
    const where = v > p90 ? "more than 9 in 10 similar products" : v > med ? "more than most similar products" : v < p10 ? "less than 9 in 10 similar products" : v < med ? "less than most similar products" : "about the same as most similar products";
    rows.push({ b: "Compared with similar products", t: `${prof.n.toLocaleString("en")} ${prof.cat} sold in Europe usually have ${fmt(p10)} to ${fmt(p90)} g (middle value ${fmt(med)} g). This one has ${where}. Figures from pack labels in Open Food Facts.` });
  }
  if (WHO[key]) rows.push({ t: WHO[key].t });
  return rows;
}
function nutrientSources(key, ctx) {
  const s = [SRC.ri, SRC.fsa];
  if (ctx.country === "united-states") s.push(SRC.fda);
  if (WHO[key]) s.push(WHO[key].s);
  if (ctx.profiles) s.push({ t: "Open Food Facts export, 4 Dec 2026: label values by category (Europe)", u: "https://world.openfoodfacts.org/data" });
  return s;
}
export function explainNutrient(key, p, r, ctx) {
  return { rows: nutrientRows(key, p, ctx), sources: nutrientSources(key, ctx) };
}

// ---------- the six parts ----------
function explainNutrition(p, r, ctx) {
  const g = (p.nutriscore_grade || "").toLowerCase();
  const rows = [];
  if (NUTRI_WORDS[g]) rows.push({ b: `Nutri-Score ${g.toUpperCase()}`, t: `${NUTRI_WORDS[g]}. The scale goes from A (healthiest) to E (least healthy), comparing sugar, salt, saturated fat and calories with fibre, protein, fruit and vegetables.` });
  else rows.push({ t: "This product has no Nutri-Score, so we estimated from the nutrients the label gives." });
  const list = [];
  for (const k of ["salt", "sugars", "saturated-fat", "fiber", "proteins"]) {
    const nr = nutrientRows(k, p, ctx);
    if (nr.length) list.push(...nr.slice(0, 1), ...nr.slice(1).filter((x) => x.b === "Compared with similar products").map((x) => ({ ...x, b: "  Similar products" })));
  }
  if (!list.length) rows.push({ t: "The database has no nutrition table for this product." });
  return { rows, list, sources: uniq([SRC.nutriscore, ...nutrientSources("nutrition", ctx)]) };
}

function additiveRows(a) {
  const rows = [];
  const roles = a.role.slice(0, 3);
  rows.push({ b: `${a.code} · ${a.name || "name unknown"}${a.classes[0] ? ` (${roleWord(a)})` : ""}`,
    t: roles.length ? `What it does: ${roles.map((x) => x.replace(/^[^:]+:\s*/, "")).join("; or ")}.` : "" });
  rows.push({ t: `Concern: ${a.level === "high" ? "high" : a.level === "moderate" ? "limit it" : "low"}. ${a.why}` });
  if (a.note) rows.push({ t: a.note });
  if (a.efsa?.adi) rows.push({ t: `Safe daily amount (ADI, EFSA ${a.efsa.d.slice(0, 4)}): ${a.efsa.adi} mg per kg of body weight, about ${Math.round(a.efsa.adi * 70)} mg a day for a 70 kg adult and ${Math.round(a.efsa.adi * 20)} mg for a 20 kg child.` });
  if (a.efsa?.risk === "high") rows.push({ t: "EFSA found that some people, often children, may go over this safe amount." });
  if (a.fromText) rows.push({ t: `We found it in the ingredient list as "${a.foundAs}".` });
  return rows;
}
export function additiveSources(a) {
  const s = [];
  if (a.efsa?.u) s.push({ t: `EFSA evaluation of ${a.name || a.code}${a.efsa.d ? ` (${a.efsa.d.slice(0, 4)})` : ""}`, u: a.efsa.u.replace(/^http:/, "https:") });
  for (const k of a.noteSrc || []) if (SRC[k]) s.push(SRC[k]);
  if (a.wiki) s.push({ t: `Wikipedia: ${a.name || a.code}`, u: a.wiki });
  return s;
}
export function explainAdditive(a) { return { rows: additiveRows(a), sources: uniq([...additiveSources(a), SRC.additivesLaw]) }; }

function explainAdditives(p, r) {
  const part = r.parts.additives;
  if (part.guess) return { rows: [{ t: "The database has no ingredient list for this product. It is a single-ingredient food (like oil, honey or rice), which almost never has additives, so we guess none. We're not sure." }], sources: [SRC.off] };
  if (part.confidence === 0) return { rows: [{ t: "The database has no ingredient list for this product, so we can't check for additives. We assumed an average score." }], sources: [SRC.off] };
  if (!r.additives.length) return { rows: [{ t: "We found no additives in the ingredient list. We check the database's own list and read the ingredients ourselves, in 7 languages." }], sources: [SRC.additivesLaw, SRC.off] };
  const list = r.additives.flatMap((a) => additiveRows(a));
  return { rows: [{ t: "Each additive takes points off: 35 for high concern, 15 for one to limit, 5 for low concern." }], list, sources: uniq([...r.additives.flatMap(additiveSources), SRC.additivesLaw]) };
}

function explainProcessing(p, r) {
  const nova = Number(p.nova_group);
  const rows = [];
  if (NOVA_LONG[nova]) {
    rows.push({ b: `NOVA ${nova} · ${NOVA_WORDS[nova]}.`, t: NOVA_LONG[nova].replace(/^[^:]+:\s*/, (m) => "").replace(/^./, (c) => c.toUpperCase()) });
    rows.push({ t: "The NOVA scale has 4 groups: 1 unprocessed, 2 cooking ingredients, 3 processed, 4 ultra-processed." });
    const marks = (p.nova_groups_markers || {})[String(nova)] || [];
    if (marks.length && nova >= 3) {
      const names = marks.map(([kind, tag]) => {
        if (kind === "additives") { const a = lookupAdditive(tag); return `${a.name || a.code} (${a.code}, additive)`; }
        return tag.replace(/^[a-z]{2}:/, "").replace(/-/g, " ");
      });
      rows.push({ b: `Why NOVA ${nova}`, t: `This product contains: ${[...new Set(names)].join(", ")}.` });
    }
  } else rows.push({ t: `No NOVA group in the database. ${r.parts.processing.detail}` });
  return { rows, sources: [SRC.nova, { t: "Open Food Facts: how NOVA groups are assigned", u: "https://world.openfoodfacts.org/nova" }] };
}

function pesticideRecords(p) {
  const text = `${p.ingredients_text_en || ""} ${p.ingredients_text || ""} ${(p.categories_tags || []).join(" ")}`.toLowerCase();
  return TOXICANTS.records.filter((x) => x.class === "pesticide" && (x.triggers.ingredients || []).some((k) => new RegExp(`\\b${k}`).test(text)));
}
function explainPesticides(p, r) {
  const part = r.parts.pesticides;
  const gen = tox("pesticide_residues_general");
  const rows = [], sources = [];
  if (isOrganic(p)) {
    rows.push({ t: "Certified organic: synthetic pesticides are not allowed, apart from a short approved list. Residues are much rarer, but not impossible (for example drift from nearby farms)." });
    return { rows, sources: [SRC.organicLaw, SRC.organicEu] };
  }
  rows.push({ t: "Nobody tested this exact pack. Pesticides can't be read from a barcode, so this is an estimate from the type of food and whether it is organic." });
  if (part.crop) rows.push({ b: part.risk === "high" ? "Higher-residue food type" : "Lower-residue food type", t: part.risk === "high"
    ? `This product contains ${part.crop.replace(/r$/, "ries")}-type ingredients, a food type that more often carries residues in EU and US testing.`
    : `This product is a ${part.crop} type of food, which usually carries few residues in testing.` });
  const recs = pesticideRecords(p);
  for (const x of recs) rows.push({ b: x.name, t: `${x.summary} EU: ${x.eu}. USA: ${x.us}.` });
  if (gen) rows.push({ b: "Overall", t: gen.summary });
  rows.push({ t: "Which pesticides are most often found on each crop: coming in a later update, from the EU and US per-crop testing tables. Washing and peeling remove part of the residues." });
  for (const x of [gen, ...recs].filter(Boolean)) for (const n of x.refs.slice(0, 3)) { const s = toxRef(n); if (s) sources.push(s); }
  sources.push(SRC.pdp);
  return { rows, sources: uniq(sources) };
}

const CHEM_ITEMS = [
  ["hydrogenated fat (trans fats)", "Hydrogenated fats", 40, "the main source of artificial trans fats, which raise heart disease risk"],
  ["glucose-fructose syrup", "Glucose-fructose syrup", 15, "a cheap industrial sugar syrup"],
  ["artificial flavouring", "Artificial flavourings", 15, "made by chemical synthesis"],
  ["flavour enhancer", "Flavour enhancers", 10, "make the food taste stronger than its ingredients"],
  ["modified starch", "Modified starch", 5, "starch changed chemically or physically to thicken"],
  ["added flavourings", "Added flavourings", 5, "flavours added on top of the ingredients"],
];
function explainChemicals(p, r) {
  const part = r.parts.chemicals;
  if (part.confidence === 0) return { rows: [{ t: "No ingredient list, so we couldn't check. We assumed an average score." }], sources: [SRC.off] };
  const found = new Set(part.found || []);
  const rows = [{ t: "We read the ingredient list for these. Points lost are shown for each one found:" }];
  for (const [k, label, pen, why] of CHEM_ITEMS) rows.push({ b: `${found.has(k) ? "Found" : "Not found"}: ${label}`, t: found.has(k) ? `−${pen} points. ${why[0].toUpperCase() + why.slice(1)}.` : "" });
  if (found.has("palm oil")) rows.push({ b: "Found: palm oil", t: "No points lost here; it counts in Environment." });
  const g = explainGmo(p, r);
  return { rows: [...rows, ...g.rows], sources: g.sources };
}
function explainGmo(p, r) {
  const st = r.parts.chemicals.gmo;
  const rows = [{ b: "GMO", t: {
    free: isOrganic(p) ? "Organic rules don't allow GMOs, so this product has none." : "The product carries a non-GMO label.",
    contains: "The label declares genetically modified ingredients. −35 points.",
    possible: "It contains a crop that is usually genetically modified in North America (like corn or soy) and has no GMO-free label. −15 points (\"Possible GMO\").",
    unlikely: "It contains a crop that can be GM, but none is declared, and EU law requires GM ingredients to be labelled.",
    none: "No ingredients that are commonly genetically modified.",
  }[st] || "Not checked." }];
  if (st === "contains" || st === "possible") rows.push({ b: "Why it counts against the score", t: "Most GM crops are bred to tolerate weedkillers such as glyphosate, which raises their use and residues. Honest Bite counts this against the score." });
  rows.push({ t: "EU rules: any GM ingredient above 0.9% must say \"genetically modified\" on the label. USA: only a \"bioengineered\" disclosure, which can be a QR code." });
  const refs = [tox("gmo"), tox("glyphosate")].filter(Boolean).flatMap((x) => x.refs.slice(0, 3)).map(toxRef).filter(Boolean);
  return { rows, sources: uniq([SRC.gmoEu, SRC.gmoUs, SRC.organicLaw, ...refs]) };
}

function explainEnvironment(p, r) {
  const g = (p.environmental_score_grade || p.ecoscore_grade || "").toLowerCase();
  const rows = [];
  if (GREEN_WORDS[g]) rows.push({ b: `Green-Score ${g === "a-plus" ? "A+" : g.toUpperCase()}`, t: `${GREEN_WORDS[g]}. It starts from a life-cycle analysis of the food type (farming, processing, transport, packaging), then adds or removes points for this product's labels, origin and packaging.` });
  else rows.push({ t: "No Green-Score for this product. We assumed an average score." });
  const d = p.environmental_score_data || p.ecoscore_data || {};
  const adj = d.adjustments || {};
  const pts = (x) => (x == null ? null : Number(x));
  const add = (label, v, extra = "") => { if (v != null && !isNaN(v) && v !== 0) rows.push({ b: label, t: `${v > 0 ? "+" : ""}${v} points${extra}.` }); };
  add("Organic or other labels", pts(adj.production_system?.value));
  add("Origin of ingredients", pts(adj.origins_of_ingredients?.value));
  add("Packaging", pts(adj.packaging?.value));
  add("Threatened species", pts(adj.threatened_species?.value), adj.threatened_species?.ingredient ? ` (${String(adj.threatened_species.ingredient).replace(/^[a-z]{2}:/, "").replace(/-/g, " ")})` : "");
  if ((p.ingredients_analysis_tags || []).includes("en:palm-oil")) rows.push({ t: "Contains palm oil, linked to tropical deforestation." });
  return { rows, sources: [SRC.green] };
}

function explainOrganic(p, r, ctx) {
  const entries = labelEntries(p).filter((e) => e.info.kind === "organic");
  const rows = [{ b: "How we know", t: "The pack carries an organic label. Labels come from photos of the pack in the Open Food Facts database." }];
  for (const e of entries) {
    rows.push({ b: e.info.name, t: e.info.what || "" });
    if (e.info.yes) rows.push({ b: "What it requires", t: e.info.yes });
    for (const c of e.codes) rows.push({ b: `Control code ${c.code}`, t: `Organic control body ${c.code.split("-").pop()}, approved for ${c.country}${c.bodies.length ? `: ${c.bodies.map((b) => b.name).join(" or ")}` : ""}.` });
  }
  const sources = [SRC.organicEu, SRC.organicLaw, SRC.organicBodies];
  for (const e of entries) for (const c of e.codes) for (const b of c.bodies) if (b.url) sources.push({ t: `Certifier: ${b.name}`, u: b.url.replace(/^http:/, "https:") });
  sources.push({ t: "Photos of this pack (Open Food Facts)", u: `https://world.openfoodfacts.org/product/${encodeURIComponent(p.code)}` });
  return { rows, sources: uniq(sources) };
}

export function explain(key, p, r, ctx = {}) {
  switch (key) {
    case "nutrition": return explainNutrition(p, r, ctx);
    case "additives": return explainAdditives(p, r, ctx);
    case "processing": return explainProcessing(p, r, ctx);
    case "pesticides": return explainPesticides(p, r, ctx);
    case "chemicals": return explainChemicals(p, r, ctx);
    case "gmo": return explainGmo(p, r, ctx);
    case "environment": return explainEnvironment(p, r, ctx);
    case "organic": return explainOrganic(p, r, ctx);
    default: return NUTRIENTS[key] ? explainNutrient(key, p, r, ctx) : { rows: [], sources: [] };
  }
}
