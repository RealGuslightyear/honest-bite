// US packaged foods from USDA FoodData Central (Branded Foods, public domain) that Open Food Facts lacks, or has without
// ingredients or nutrition. Built by tools/build-usda-pack.py; one small file per last-three-digits of the barcode.
const shardOf = (k) => k.slice(-3).padStart(3, "0");
const keyOf = (code) => String(code).replace(/^0+/, "");

export async function usdaLookup(code, fetchFn = fetch) {
  const k = keyOf(code);
  if (!/^\d{6,}$/.test(k)) return null;
  try {
    const r = await fetchFn(`data/usda/${shardOf(k)}.json`);
    if (!r.ok) return null;
    return (await r.json())[k] || null;
  } catch { return null; }
}

// A whole product in the shape the app uses (Open Food Facts fields), for barcodes Open Food Facts doesn't have.
export function usdaProduct(code, row) {
  return {
    code, product_name: row.n, brands: row.b || "", countries_tags: ["en:united-states"], categories_tags: [],
    ingredients_text_en: row.i || "", nutriments: { ...(row.nu || {}) }, lang: "en",
    source_usda: { fdc: row.f, category: row.c, whole: true },
  };
}

// Fill only what the Open Food Facts product is missing. Returns which parts were filled.
export function fillFromUsda(p, row) {
  const filled = [];
  const n = p.nutriments || {};
  const hasNut = ["sugars_100g", "saturated-fat_100g", "salt_100g", "energy-kcal_100g"].some((k) => n[k] !== "" && n[k] != null);
  if (row.nu && !hasNut) { p.nutriments = { ...n, ...row.nu }; filled.push("nutrition"); }
  const hasIngr = ["en", "pt", "es", "fr", "it", "de", "nl"].some((l) => p["ingredients_text_" + l]) || p.ingredients_text;
  if (row.i && !hasIngr) { p.ingredients_text_en = row.i; filled.push("ingredients"); }
  if (filled.length) p.source_usda = { fdc: row.f, category: row.c, filled };
  return filled;
}

// Same idea for products we researched ourselves from the maker's own product sheet (data/extra.json rows): fill
// only what Open Food Facts is missing, and remember the page it came from.
export function fillFromExtra(p, row) {
  const filled = [];
  const n = p.nutriments || {};
  const hasNut = ["sugars_100g", "saturated-fat_100g", "salt_100g", "energy-kcal_100g"].some((k) => n[k] !== "" && n[k] != null);
  if (row.nutriments && Object.keys(row.nutriments).length && !hasNut) { p.nutriments = { ...n, ...row.nutriments }; filled.push("nutrition"); }
  const hasIngr = ["en", "pt", "es", "fr", "it", "de", "nl"].some((l) => p["ingredients_text_" + l]) || p.ingredients_text;
  const key = Object.keys(row).find((k) => /^ingredients_text_[a-z]{2}$/.test(k) && row[k]);
  if (key && !hasIngr) { p[key] = row[key]; p.ingredients_lc = key.slice(-2); filled.push("ingredients"); }
  if (filled.length) p.source_fill = { url: row.source_url, filled, shop: row.source_shop || null };
  return filled;
}

// Products people reported missing that we researched and added ourselves (data/extra.json, Open Food Facts field
// names, each with the page the facts came from in "source_url").
let extraP = null;
export function extraLookup(code, fetchFn = fetch) {
  extraP = extraP || fetchFn("data/extra.json").then((r) => (r.ok ? r.json() : {})).catch(() => { extraP = null; return {}; });
  return extraP.then((d) => { const p = d[keyOf(code)]; return p ? { ...p, code, nutriments: { ...(p.nutriments || {}) } } : null; });
}
