// Builds data/category-profiles.json (loaded by the app on demand) from the knowledge base file
// knowledge/nutrition/packaged-europe/category-profiles-europe.json (Open Food Facts export of 4 Dec 2026, ODbL).
// Usage: node tools/build-profiles.mjs <path to category-profiles-europe.json>
import fs from "node:fs";
import path from "node:path";
const src = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const KEYS = ["sugars_g", "sat_fat_g", "salt_g", "fiber_g", "protein_g"];
const out = { source: src.meta.source, scope: src.meta.scope, keys: KEYS, cats: {} };
for (const c of src.profiles) {
  // Categories come as English names ("Hot sauces") or tags ("en:groceries"). Other languages are skipped.
  if (c.products < 20 || /^[a-z]{2}:/i.test(c.category) && !/^en:/i.test(c.category) || c.category === "(none)") continue;
  const key = c.category.replace(/^en:/i, "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (out.cats[key] && out.cats[key][0] >= c.products) continue;
  const row = [c.products];
  for (const k of KEYS) {
    const v = c.nutrients[k];
    row.push(v && v.n >= 20 ? [v.p10, v.median, v.p90].map((x) => Math.round(x * 100) / 100) : null);
  }
  out.cats[key] = row;
}
const file = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "data", "category-profiles.json");
fs.writeFileSync(file, JSON.stringify(out));
console.log("categories", Object.keys(out.cats).length, "bytes", fs.statSync(file).size);
