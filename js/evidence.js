// Sourced evidence used when a product has no score of its own for pesticides or environment
// (built by tools/build-evidence.py):
// - data/pesticides.json: residue tests per crop, EFSA EU monitoring 2017 and USDA Pesticide Data Program.
// - data/environment.json: climate impact per type of food, ADEME AGRIBALYSE v3.2.
// - data/additives-efsa.json: EFSA OpenFoodTox 3.0 safe daily amounts (shown unchanged, CC BY-ND).
const cache = {};
const load = (name) => cache[name] || (cache[name] = fetch(`data/${name}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
  .then((x) => { if (!x) delete cache[name]; return x; }));
export const loadPesticides = () => load("pesticides");
export const loadEnvironment = () => load("environment");
export const loadAdditivesEfsa = () => load("additives-efsa");

const MIN_SAMPLES = 20;
const plain = (s) => " " + String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim() + " ";
const enCats = (p) => (p.categories_tags || []).filter((c) => c.startsWith("en:")).map((c) => c.slice(3));

function hasWord(text, w) {
  const k = plain(w).trim();
  if (!k) return false;
  if (w !== w.trim()) return text.includes(" " + k + " ");
  if (k.length >= 5) return text.includes(" " + k);
  return new RegExp(` ${k}(s|es)? `).test(text);
}

// The crops a product is made from: its type first (most specific type wins), then its first three ingredients.
export function cropsOf(p, data) {
  if (!data) return [];
  const out = [];
  const add = (c, via) => { if (c && !out.some((x) => x.crop.key === c.key)) out.push({ crop: c, via }); };
  const cats = enCats(p);
  for (let i = cats.length - 1; i >= 0; i--) for (const c of data.crops) if (c.cats.includes(cats[i])) add(c, "type");
  const firsts = [
    ...(p.ingredients_tags || []).slice(0, 3).map((t) => t.replace(/^[a-z]{2}:/, "").replace(/-/g, " ")),
    ...String(p.ingredients_text_en || p.ingredients_text || "").split(/[,;(]/).slice(0, 3),
  ];
  for (const f of firsts) { const t = plain(f); for (const c of data.crops) if (c.words.some((w) => hasWord(t, w))) add(c, "ingredient"); }
  return out.slice(0, 3);
}

// Which test to quote: the person's region first (US tests for US shoppers), if it tested enough samples.
export function pickTest(crop, us, organic = false) {
  const k = organic ? "organic" : "not_organic";
  const opts = (us ? [["us", crop.us], ["eu", crop.eu]] : [["eu", crop.eu], ["us", crop.us]]).filter(([, t]) => t && t[k]);
  const good = opts.find(([, t]) => t[k][0] >= MIN_SAMPLES);
  const [where, t] = good || opts.sort((a, b) => b[1][k][0] - a[1][k][0])[0] || [];
  if (!t) return null;
  const [n, res, over] = t[k];
  return { where, name: t.name, n, res, over, year: where === "us" ? t.year : 2017, top: t.top || [], small: n < MIN_SAMPLES };
}

// Which pesticides were found on a crop. Only the USDA publishes this per crop as open data (EFSA's open file has counts only).
export function residuesOn(crop) {
  const u = crop && crop.us;
  if (!u || !(u.top || []).length || typeof u.top[0] !== "object") return null;
  return { year: u.year, median: u.median, top: u.top };
}
// EFSA value as published (CC BY-ND): "0.075 mg/kg bw/day".
export const efsaValue = (v) => (v ? `${v[1] ? v[1] + " " : ""}${v[2]} ${v[3]}` : "");

export const pesticidePoints = (t) => Math.round(Math.max(10, Math.min(95, 100 - t.res * 0.4 - t.over * 6)));

// The AGRIBALYSE food or food group that matches the product's type (most specific type first).
export function envMatch(p, data) {
  if (!data) return null;
  const cats = enCats(p);
  for (let i = cats.length - 1; i >= 0; i--) {
    const row = data.cats[cats[i]];
    if (!row) continue;
    const [code, match, via] = row;
    if (code) {
      const f = data.foods[code];
      if (!f) continue;
      return { type: cats[i].replace(/-/g, " "), match, via, food: f[0], co2: f[1], pct: f[2], dqr: f[3], code };
    }
    return { type: cats[i].replace(/-/g, " "), match, via, group: via.replace(/-/g, " "), pct: row[3], co2: row[4], n: row[5] };
  }
  return null;
}
export const ENV_CONFIDENCE = { exact: 0.5, "same-name": 0.5, proxy: 0.35, "parent-food": 0.35, group: 0.25, "parent-group": 0.25 };
