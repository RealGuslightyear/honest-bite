// Explanations behind every score part and every "Watch out" / "The good" item.
// Each function returns { rows: [{ b?: bold label, t: text }], list?: [...rows], sources: [{ t, u }] }.
// Plain data, no HTML: the app escapes and renders it.
import { SRC, NUTRI_WORDS, NOVA_WORDS, NOVA_LONG, GREEN_WORDS } from "./knowledge.js";
import { lookupAdditive, roleWord } from "./additives.js";
import { TOXICANTS } from "./toxicants-data.js";
import { labelEntries } from "./labels.js";
import { isOrganic } from "./scoring.js";
import { pickTest, residuesOn, efsaValue } from "./evidence.js";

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
  salt: { t: "WHO: adults should eat under 5 g of salt a day.", s: { t: "WHO fact sheet: Salt reduction", u: "https://www.who.int/news-room/fact-sheets/detail/salt-reduction" } },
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
  if (N.ri) line += ` (${Math.round((v / N.ri) * 100)}% of an adult's daily amount)`;
  rows.push({ b: N.name, t: line + "." });
  const serv = num(p.serving_quantity);
  if (serv && serv > 0 && serv < 2000) {
    const sv = (v * serv) / 100;
    rows.push({ b: "Per serving", t: `${p.serving_size || fmt(serv) + " g"}: ${fmt(sv, 2)} g${N.ri ? ` (${Math.round((sv / N.ri) * 100)}%)` : ""}.` });
  }
  if (N.high != null) {
    const lvl = v > N.high ? "high" : v <= N.low ? "low" : "medium";
    rows.push({ b: "Level", t: lvl === "high" ? `High (over ${N.high} g).` : lvl === "low" ? `Low (${N.low} g or less).` : `Medium (${N.low} to ${N.high} g).` });
  }
  const prof = categoryProfile(p, ctx.profiles);
  const pr = prof && N.prof ? prof.get(N.prof) : null;
  if (pr) {
    const [p10, med, p90] = pr;
    const where = v > p90 ? "much more than most" : v > med ? "more than most" : v < p10 ? "much less than most" : v < med ? "less than most" : "about the same as most";
    rows.push({ b: "Similar products", t: `Most ${prof.cat} have ${fmt(p10)} to ${fmt(p90)} g. This one has ${where}.` });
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

const TYP = { t: "Open Food Facts export, 4 Dec 2026: typical values by type of product (Europe)", u: "https://world.openfoodfacts.org/data" };
// ---------- the six parts ----------
function explainNutrition(p, r, ctx) {
  const g = (p.nutriscore_grade || "").toLowerCase();
  const rows = [];
  const part = r.parts.nutrition;
  if (part.baby === "formula") {
    rows.push({ t: "EU law sets the minimum and maximum of every nutrient in baby formula, so all formulas on sale must meet a baby's needs." });
    rows.push({ t: "Nutri-Score isn't used for baby formula." });
    rows.push({ t: "Breast milk is still the best food for babies, where possible." });
    return { rows, sources: [SRC.formulaLaw, SRC.babyEc] };
  }
  if (part.alcohol) {
    rows.push({ t: "The WHO says no amount of alcohol is safe for health. It is a known cause of cancer." });
    rows.push({ t: "Nutri-Score isn't used for alcoholic drinks." });
    return { rows, sources: [SRC.whoAlcohol] };
  }
  if (part.supplement) {
    rows.push({ t: "Supplements are taken in small doses, so we don't rate them per 100 g like a food." });
    rows.push({ t: "Check the dose on the pack, and ask a doctor or pharmacist if unsure." });
    return { rows, sources: [SRC.off] };
  }
  if (part.typical) {
    const t = part.typical, f = (v) => (v == null ? "?" : fmt(v));
    if (p.categories_guessed) rows.push({ t: `Type guessed from the name: ${t.cat}.` });
    rows.push({ t: `Nobody has entered this pack's nutrition table yet. Typical ${t.cat} (${t.n.toLocaleString("en")} packs) have:` });
    rows.push({ b: "Sugars", t: `${f(t.sugars)} g` }, { b: "Saturated fat", t: `${f(t.sat)} g` }, { b: "Salt", t: `${f(t.salt)} g per 100 g.` });
    rows.push({ t: "We use these until the real numbers are added." });
    return { rows, sources: [{ t: "Open Food Facts export, 4 Dec 2026: label values by category (Europe)", u: "https://world.openfoodfacts.org/data" }] };
  }
  if (NUTRI_WORDS[g]) rows.push({ t: "Nutri-Score: A is best, E is worst." });
  else rows.push({ t: "No Nutri-Score, so we estimated from the label." });
  const list = [];
  for (const k of ["salt", "sugars", "saturated-fat", "fiber", "proteins"]) {
    const nr = nutrientRows(k, p, ctx);
    if (nr.length) list.push(nr[0]);
  }
  if (!list.length) rows.push({ t: "No nutrition table for this product." });
  if (part.doubt?.length) rows.push({ b: "Check the pack.", t: `The values entered for this product don't add up: ${part.doubt.join("; ")}.` });
  return { rows, list, sources: uniq([SRC.nutriscore, ...nutrientSources("nutrition", ctx)]) };
}

const cap = (t) => t[0].toUpperCase() + t.slice(1);
function additiveRows(a) {
  const rows = [];
  const roles = a.role.slice(0, 3);
  rows.push({ b: `${a.code} · ${a.name || "name unknown"}${a.classes[0] ? ` (${roleWord(a)})` : ""}`,
    t: roles.length ? cap(roles.map((x) => x.replace(/^[^:]+:\s*/, "")).join("; or ")) + "." : "" });
  rows.push({ b: a.level === "high" ? "High concern" : a.level === "moderate" ? "Limit it" : "Low concern", t: a.why });
  if (a.note) rows.push({ t: a.note });
  const x = a.tox;
  if (x && !a.efsa?.adi) {
    // EFSA OpenFoodTox wording and numbers, unchanged (CC BY-ND).
    const v = x.value != null ? `${x.qualifier ? x.qualifier + " " : ""}${x.value}${x.value_upper != null && x.value_upper !== x.value ? `-${x.value_upper}` : ""} ${x.unit || ""}`.trim() : "";
    rows.push({ b: `EFSA ${/^not/i.test(x.kind) ? "ADI" : x.kind}${x.not_allocated ? " (not allocated)" : ""}`, t: `${v || x.kind}${x.evaluated ? ` (${x.evaluated.slice(0, 4)})` : ""}.` });
    if (x.value != null && x.unit === "mg/kg bw/day" && !x.qualifier) rows.push({ t: `Our sum: about ${Math.round(x.value * 70)} mg a day for a 70 kg adult.` });
  } else if (a.efsa?.adi) rows.push({ b: "Safe daily amount", t: `about ${Math.round(a.efsa.adi * 70)} mg for an adult, ${Math.round(a.efsa.adi * 20)} mg for a child${a.efsa?.risk === "high" ? ". Some children go over it" : ""}.` });
  else if (a.efsa?.risk === "high") rows.push({ t: "Some people, often children, eat more than the safe amount." });
  if (a.fromText) rows.push({ t: `Listed as "${a.foundAs}".` });
  return rows;
}
export function additiveSources(a) {
  const s = [];
  if (a.efsa?.u) s.push({ t: `EFSA evaluation of ${a.name || a.code}${a.efsa.d ? ` (${a.efsa.d.slice(0, 4)})` : ""}`, u: a.efsa.u.replace(/^http:/, "https:") });
  for (const k of a.noteSrc || []) if (SRC[k]) s.push(SRC[k]);
  if (a.tox && !a.efsa?.adi) {
    s.push(SRC.openFoodTox);
    if (a.tox.opinion_doi) s.push({ t: `EFSA: ${a.tox.opinion_title}`, u: `https://doi.org/${a.tox.opinion_doi}` });
  }
  if (a.wiki) s.push({ t: `Wikipedia: ${a.name || a.code}`, u: a.wiki });
  return s;
}
export function explainAdditive(a) { return { rows: additiveRows(a), sources: uniq([...additiveSources(a), SRC.additivesLaw]) }; }

function explainAdditives(p, r) {
  const part = r.parts.additives;
  if (part.baby) return { rows: [{ t: "No ingredient list yet. EU law lets baby food use only a short list of additives, so we expect few." }], sources: [SRC.additivesLaw, SRC.babyEc] };
  if (part.typical) {
    const t = part.typical, rows = [];
    if (p.categories_guessed) rows.push({ t: `Type guessed from the name: ${t.cat}.` });
    rows.push({ t: `No ingredient list yet, so we used what's typical. Most ${t.cat} list ${t.add[0] ? `about ${t.add[0]} additive${t.add[0] > 1 ? "s" : ""}` : "no additives"}, and ${Math.round(t.add[1] * 100)}% have none (${t.add[2].toLocaleString("en")} products checked).` });
    return { rows, sources: [TYP, SRC.off] };
  }
  if (part.guess) return { rows: [{ t: "No ingredient list. Single-ingredient foods like this almost never have additives, so we guess none." }], sources: [SRC.off] };
  if (part.confidence === 0) return { rows: [{ t: "No ingredient list, so we couldn't check." }], sources: [SRC.off] };
  if (!r.additives.length) return { rows: [{ t: "No additives in the ingredients." }], sources: [SRC.additivesLaw, SRC.off] };
  const list = r.additives.flatMap((a) => additiveRows(a));
  return { rows: [], list, sources: uniq([...r.additives.flatMap(additiveSources), SRC.additivesLaw]) };
}

function explainProcessing(p, r) {
  const nova = Number(p.nova_group);
  const rows = [];
  if (NOVA_LONG[nova]) {
    rows.push({ t: NOVA_LONG[nova].replace(/^[^:]+:\s*/, "").replace(/^./, (c) => c.toUpperCase()) });
    const marks = (p.nova_groups_markers || {})[String(nova)] || [];
    if (marks.length && nova >= 3) {
      const names = marks.map(([kind, tag]) => {
        if (kind === "additives") { const a = lookupAdditive(tag); return `${a.name || a.code} (${a.code}, additive)`; }
        return tag.replace(/^[a-z]{2}:/, "").replace(/-/g, " ");
      });
      rows.push({ b: "Because of", t: `${[...new Set(names)].join(", ")}.` });
    }
  } else if (r.parts.processing.typical) {
    const t = r.parts.processing.typical, [mode, share, n] = t.nova;
    if (p.categories_guessed) rows.push({ t: `Type guessed from the name: ${t.cat}.` });
    rows.push({ t: `No ingredient list yet. ${Math.round(share * 100)}% of ${t.cat} (${n.toLocaleString("en")} checked) are NOVA ${mode}: ${NOVA_LONG[mode].replace(/^[^:]+:\s*/, "")}` });
    return { rows, sources: [SRC.nova, TYP] };
  } else rows.push({ t: "No NOVA group for this product." });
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
  if (part.baby) {
    rows.push({ t: "Baby food sold in the EU may hold at most 0.01 mg/kg of any pesticide. The EU calls this \"no detectable residues\"." });
    rows.push({ t: "The most toxic pesticides may not be used at all on crops for baby food." });
    return { rows, sources: [r.parts.nutrition.baby === "formula" ? SRC.formulaLaw : SRC.babyFoodLaw, SRC.babyEc] };
  }
  const where = (t) => (t.where === "us" ? `US tests (${t.year})` : "EU tests (2017)");
  const testSrc = (t) => (t.where === "us" ? SRC.pdpData : SRC.efsaResidues);
  if (isOrganic(p)) {
    rows.push({ t: "Organic: synthetic pesticides aren't allowed. Residues are rare." });
    if (part.test) rows.push({ b: `Organic ${part.crops[0].crop.label.toLowerCase()} in ${where(part.test)}`, t: `${part.test.res}% had residues, ${part.test.over}% over the limit (${part.test.n} samples).` });
    return { rows, sources: uniq([SRC.organicLaw, SRC.organicEu, ...(part.test ? [testSrc(part.test)] : [])]) };
  }
  if (part.test) {
    const t = part.test;
    rows.push({ b: `${part.crop} in ${where(t)}`, t: `${t.res}% of non-organic samples had residues, ${t.over}% were over the legal limit (${t.n} samples${t.small ? ", a small test" : ""}).` });
    const found = residuesOn(part.crops.find((c) => c.crop.label === part.crop)?.crop);
    if (found) {
      rows.push({ b: `Pesticides found most often on ${part.crop.toLowerCase()} (US tests, ${found.year})`,
        t: `${found.median != null ? `Typically ${found.median} different residues per sample. ` : ""}Samples are washed first, as you would at home.` });
      for (const x of found.top.slice(0, 5)) rows.push({ b: x.n, t: `On ${Math.round(x.pct)}% of samples.${x.adi ? ` EFSA safe daily amount (ADI): ${efsaValue(x.adi)}.` : " No EFSA safe daily amount on record."}${x.arfd ? ` Single-meal limit (ARfD): ${efsaValue(x.arfd)}.` : ""}` });
      if (t.where === "eu") rows.push({ t: "The EU doesn't publish which pesticides it finds per crop as open data, so these are from the USDA." });
      rows.push({ t: "USDA: finding a residue is not by itself a safety finding." });
      sources.push(SRC.pdpData, SRC.openFoodTox);
    }
    for (const { crop } of part.crops.slice(1)) {
      const o = pickTest(crop, t.where === "us");
      if (o) { rows.push({ b: `${crop.label} in ${where(o)}`, t: `${o.res}% had residues, ${o.over}% over the limit.` }); sources.push(testSrc(o)); }
    }
    rows.push({ t: `How we score it: 100, minus 0.4 per % with residues, minus 6 per % over the limit. ${part.points} points.` });
    sources.push(testSrc(t));
  } else if (part.crop) rows.push({ t: part.risk === "high"
    ? `Contains ${part.crop.replace(/r$/, "ries")}, which often carry residues in EU and US tests.`
    : "This type of food usually has few residues in tests." });
  else rows.push({ t: "None of its main ingredients is in the EU or US residue tests we use, so it gets a middle score." });
  if (p.categories_guessed && part.test) rows.push({ t: "Type guessed from the name." });
  const recs = pesticideRecords(p);
  for (const x of recs) rows.push({ b: x.name, t: x.summary });
  if (gen) rows.push({ b: "Overall", t: gen.summary });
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
  if (part.confidence === 0) return { rows: [{ t: "No ingredient list yet, so we couldn't check. It gets a middle score until we have one." }], sources: [SRC.off] };
  const found = new Set(part.found || []);
  const rows = [];
  for (const [k, label, pen, why] of CHEM_ITEMS) if (found.has(k)) rows.push({ b: `Found: ${label}`, t: `−${pen} points. ${why[0].toUpperCase() + why.slice(1)}.` });
  if (found.has("palm oil")) rows.push({ b: "Found: palm oil", t: "Counted under Environment." });
  const g = explainGmo(p, r);
  return { rows: [...rows, ...g.rows], sources: g.sources };
}
function explainGmo(p, r) {
  const st = r.parts.chemicals.gmo;
  const rows = [{ b: "GMO", t: {
    free: isOrganic(p) ? "Organic, so no GMOs." : "Has a non-GMO label.",
    contains: "The label says it has GM ingredients. −35 points.",
    possible: "Has corn, soy or similar, often GM in North America, and no GMO-free label. −15 points.",
    unlikely: "Has a crop that can be GM, but none is declared (the EU requires a label).",
    none: "No common GM ingredients.",
  }[st] || "Not checked." }];
  if (st === "contains" || st === "possible") rows.push({ b: "Why it counts", t: "Most GM crops are bred to tolerate weedkillers like glyphosate, so more is sprayed and more residue is left." });
  const refs = [tox("gmo"), tox("glyphosate")].filter(Boolean).flatMap((x) => x.refs.slice(0, 3)).map(toxRef).filter(Boolean);
  return { rows, sources: uniq([SRC.gmoEu, SRC.gmoUs, SRC.organicLaw, ...refs]) };
}

function explainEnvironment(p, r) {
  const g = (p.environmental_score_grade || p.ecoscore_grade || "").toLowerCase();
  const rows = [];
  const part = r.parts.environment;
  if (GREEN_WORDS[g]) rows.push({ t: "Green-Score covers farming, processing, transport and packaging." });
  else if (part.env) {
    const m = part.env;
    rows.push({ t: "No Green-Score for this product, so we use the typical figure for its type." });
    if (m.food) rows.push({ b: m.food, t: `${m.co2} kg CO2e per kg. Lower climate impact than ${Math.round(100 - m.pct)}% of foods.` });
    else rows.push({ b: `Foods in the group "${m.group}"`, t: `Typical (middle of ${m.n} foods): ${m.co2} kg CO2e per kg, lower impact than ${Math.round(100 - m.pct)}% of foods.` });
    if (m.match !== "exact" && m.match !== "same-name") rows.push({ t: `Closest match for "${m.type}"${m.food ? "" : ", a broad type"}.` });
    if (p.categories_guessed) rows.push({ t: "Type guessed from the name." });
    rows.push({ t: "Assumes conventional farming and average packaging and transport." });
    if (part.palm) rows.push({ t: "Contains palm oil, linked to deforestation. −10 points." });
    return { rows, sources: [SRC.agribalyse, SRC.green] };
  } else rows.push({ t: "No Green-Score, and we couldn't tell the type of product, so it gets a middle score." });
  const d = p.environmental_score_data || p.ecoscore_data || {};
  const adj = d.adjustments || {};
  const pts = (x) => (x == null ? null : Number(x));
  const add = (label, v, extra = "") => { if (v != null && !isNaN(v) && v !== 0) rows.push({ b: label, t: `${v > 0 ? "+" : ""}${v} points${extra}.` }); };
  add("Organic or other labels", pts(adj.production_system?.value));
  add("Origin of ingredients", pts(adj.origins_of_ingredients?.value));
  add("Packaging", pts(adj.packaging?.value));
  add("Threatened species", pts(adj.threatened_species?.value), adj.threatened_species?.ingredient ? ` (${String(adj.threatened_species.ingredient).replace(/^[a-z]{2}:/, "").replace(/-/g, " ")})` : "");
  if ((p.ingredients_analysis_tags || []).includes("en:palm-oil")) rows.push({ t: "Contains palm oil, linked to deforestation." });
  return { rows, sources: [SRC.green] };
}

function explainOrganic(p, r, ctx) {
  const entries = labelEntries(p).filter((e) => e.info.kind === "organic");
  const rows = [{ b: "How we know", t: "The pack shows an organic label." }];
  for (const e of entries) {
    if (e.info.yes) rows.push({ b: e.info.name, t: e.info.yes });
    for (const c of e.codes) rows.push({ b: `Checked by ${c.code}`, t: c.bodies.length ? c.bodies.map((b) => b.name).join(" or ") + "." : `An approved control body in ${c.country}.` });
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
