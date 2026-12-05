// Builds data/foods.json: basic foods (no barcode) from official food composition tables.
// Values are copied from the tables, never averaged or filled in. A missing value stays missing.
// Run: node tools/build-foods.mjs <knowledge/nutrition dir>
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2] || "/mnt/project-files/honest-bite/knowledge/nutrition";
const all = JSON.parse(fs.readFileSync(path.join(dir, "all-sources/foods-all.json"), "utf8"));
const xref = JSON.parse(fs.readFileSync(path.join(dir, "cross-reference.json"), "utf8"));
const here = path.dirname(new URL(import.meta.url).pathname);

// Tables left out:
// FNDDS: calculated by USDA from its other tables, not independent.
// AFCD: licence for app use not confirmed.
// WAFCT, UFISH: FAO terms say non-commercial; not confirmed for an app.
const EXCLUDE = new Set(["FNDDS", "AFCD", "WAFCT", "UFISH"]);

// What the app shows for each table, with the credit wording each licence asks for.
const CREDITS = {
  INSA: { short: "Portugal (INSA)", country: "portugal",
    credit: "Fonte: Base de Dados da Composição de Alimentos. Instituto Nacional de Saúde Doutor Ricardo Jorge, I. P.- INSA. v 7.1 - 2026",
    licence: "Free to use with the source shown wherever the data appear", url: "https://portfir-insa.min-saude.pt/" },
  DK: { short: "Denmark (DTU)", country: "denmark",
    credit: "The Danish Food Composition Database (http://fcdb.fooddata.dk), version 6.1, May 2026, The Food Institute, Technical University of Denmark",
    licence: "CC BY 4.0", url: "https://doi.org/10.11583/DTU.32312844" },
  NO: { short: "Norway (Matvaretabellen)", country: "norway",
    credit: "The Norwegian Food Composition Table 2026. The Norwegian Food Safety Authority. www.matvaretabellen.no",
    licence: "CC BY 4.0", url: "https://www.matvaretabellen.no/" },
  SE: { short: "Sweden (Livsmedelsverket)", country: "sweden",
    credit: "Source: The Swedish Food Agency (Livsmedelsverket), food database",
    licence: "CC BY 4.0", url: "https://www.livsmedelsverket.se/" },
  CIQUAL: { short: "France (ANSES-CIQUAL)", country: "france",
    credit: "ANSES. Ciqual French food composition table 2020",
    licence: "CC BY 4.0", url: "https://ciqual.anses.fr/" },
  COFID: { short: "UK (CoFID)", country: "united-kingdom",
    credit: "McCance and Widdowson's Composition of Foods Integrated Dataset 2021. Contains public sector information licensed under the Open Government Licence v3.0",
    licence: "Open Government Licence v3.0", url: "https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid" },
  SR: { short: "USA (USDA SR Legacy)", country: "united-states",
    credit: "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central: SR Legacy, April 2018",
    licence: "Public domain (CC0 1.0)", url: "https://fdc.nal.usda.gov/" },
  FF: { short: "USA (USDA Foundation Foods)", country: "united-states",
    credit: "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central: Foundation Foods, October 2026",
    licence: "Public domain (CC0 1.0)", url: "https://fdc.nal.usda.gov/" },
};

// Keys the app shows. "carbs" is available carbohydrate where the table has it, else carbohydrate by difference (flagged).
const KEYS = ["energy_kcal", "fat_g", "sat_fat_g", "carbs", "sugars_g", "fiber_g", "protein_g", "salt_g", "alcohol_g",
  "potassium_mg", "calcium_mg", "iron_mg", "magnesium_mg", "zinc_mg", "vit_c_mg", "vit_d_ug", "vit_b12_ug", "folate_ug"];

// English names for the Portuguese table, translated for Honest Bite (tools/data/insa-names-en.tsv).
const insaEn = new Map(fs.readFileSync(path.join(here, "data/insa-names-en.tsv"), "utf8").trim().split("\n").map((l) => {
  const i = l.indexOf("|"); return [l.slice(0, i), l.slice(i + 1)];
}));

const round = (v) => (v == null ? null : Math.abs(v) >= 100 ? Math.round(v) : Math.abs(v) >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000);
const QWORDS = { "present, not quantified": "present, not measured" };

const qList = [], qIndex = new Map(); // qualifier texts are stored once; foods point to them by number
const foods = [];
const sources = {};
const skipped = {};
for (const f of all.foods) {
  if (EXCLUDE.has(f.src)) { skipped[f.src] = (skipped[f.src] || 0) + 1; continue; }
  const meta = all.meta.sources[f.src];
  const cr = CREDITS[f.src];
  if (!cr) { // A table we haven't reviewed yet (for example a new country) stays out until its credit is written here.
    skipped[f.src] = (skipped[f.src] || 0) + 1; continue;
  }
  if (!sources[f.src]) sources[f.src] = { name: meta.name, release: meta.release, ...cr, foods: 0 };
  sources[f.src].foods++;
  const n = f.n || {}, q = f.q || {};
  const vals = [], quals = {};
  let flags = 0;
  for (const [i, k] of KEYS.entries()) {
    let v = null, qq = null;
    if (k === "carbs") {
      if (n.carbs_available_g != null || q.carbs_available_g) { v = n.carbs_available_g; qq = q.carbs_available_g; }
      else if (n.carbs_g != null || q.carbs_g) { v = n.carbs_g; qq = q.carbs_g; flags |= 1; }
    } else if (k === "salt_g") {
      if (f.salt_g != null) v = f.salt_g;
      else if (n.sodium_mg != null) { v = (n.sodium_mg * 2.5) / 1000; flags |= 2; }
      qq = q.sodium_mg;
    } else { v = n[k]; qq = q[k]; }
    vals.push(round(v ?? null));
    if (qq) { const w = QWORDS[qq] || qq; if (!qIndex.has(w)) { qIndex.set(w, qList.length); qList.push(w); } quals[i] = qIndex.get(w); }
  }
  if (vals.every((v) => v == null)) continue;
  const id = f.id;
  let name = f.name, orig = null;
  if (f.src === "INSA") { orig = f.name; name = insaEn.get(id.split(":")[1]) || f.name; }
  if (f.src === "DK" && f.name_da) orig = null; // the Danish table publishes its own English names
  const row = [id, name, f.cat || "other", vals];
  const extra = {};
  if (orig) extra.o = orig;
  if (Object.keys(quals).length) extra.q = quals;
  if (flags) extra.f = flags;
  if (f.basis && /100 ml/.test(f.basis)) extra.ml = 1;
  if (Object.keys(extra).length) row.push(extra);
  foods.push(row);
}

// The same food in several tables (from the knowledge base's cross-reference).
const ids = new Set(foods.map((r) => r[0]));
const same = xref.foods.map((x) => [x.food, x.entries.map((e) => e.id).filter((i) => ids.has(i))]).filter((x) => x[1].length > 1);

const out = {
  built: new Date().toISOString().slice(0, 10),
  rule: "Per 100 g edible portion (per 100 ml where marked). Values are copied from each table; nothing is averaged or filled in. A missing value means the table gives no number.",
  keys: KEYS,
  quals: qList,
  sources,
  same,
  foods,
};
const file = path.join(here, "../data/foods.json");
fs.writeFileSync(file, JSON.stringify(out));
// Credits in a fixed order: Portugal first, then the other European tables, then the USA.
const ordered = Object.fromEntries(Object.keys(CREDITS).filter((k) => sources[k]).map((k) => [k, sources[k]]));
out.sources = ordered;
fs.writeFileSync(file, JSON.stringify(out));
fs.writeFileSync(path.join(here, "../js/foods-sources.js"),
  "// Generated by tools/build-foods.mjs. The food composition tables in data/foods.json, with the credit each licence asks for.\n" +
  `export const FOOD_SOURCES = ${JSON.stringify(ordered, null, 1)};\n`);
console.log(`foods: ${foods.length}, same-food groups: ${same.length}, size ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
console.log("by table:", Object.fromEntries(Object.entries(sources).map(([k, v]) => [k, v.foods])), "left out:", skipped);
