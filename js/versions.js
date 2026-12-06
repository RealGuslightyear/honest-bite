// Regional versions of the same product (Augusto, 2026-12-06).
// Example: Coca-Cola in the USA is sweetened with high fructose corn syrup, in Europe with sugar.
// data/versions.json (tools/build-versions.py) holds, for about 260 product families, the typical recipe in each market,
// built from the ingredient lists of every Open Food Facts pack. Here we work out which market's recipe a scanned pack
// matches (from its own ingredient list and sugar), and compare it with the recipe normally sold where the user lives.
// When a product isn't in that list, we still flag ingredients that are not allowed where the user lives.
// Information only: it never changes the score.
import { lookupAdditive } from "./additives.js";

let dataP = null;
export const loadVersions = () => dataP || (dataP = fetch("data/versions.json").then((r) => (r.ok ? r.json() : null)).catch(() => null));

const EU = new Set(`austria belgium bulgaria croatia cyprus czech-republic denmark estonia finland france germany greece hungary
ireland italy latvia lithuania luxembourg malta netherlands poland portugal romania slovakia slovenia spain sweden
norway iceland liechtenstein switzerland`.split(/\s+/));
const MARKET_OF = { "united-kingdom": "uk", "united-states": "us", canada: "ca", mexico: "mx", brazil: "br", australia: "au", "new-zealand": "nz",
  india: "in", japan: "jp", "south-africa": "za", argentina: "ar", chile: "cl", colombia: "co", turkey: "tr", "united-arab-emirates": "ae",
  "saudi-arabia": "sa", morocco: "ma", russia: "ru", ukraine: "ua", serbia: "rs", china: "cn", "south-korea": "kr", thailand: "th",
  philippines: "ph", indonesia: "id", malaysia: "my", singapore: "sg", israel: "il", egypt: "eg" };
export const marketOf = (country) => (EU.has(country) ? "eu" : MARKET_OF[country] || null);

// "American version", and the place for "made for ...".
const MARKET = { us: ["American", "the USA"], eu: ["European", "Europe"], uk: ["British", "the UK"], ca: ["Canadian", "Canada"], mx: ["Mexican", "Mexico"],
  br: ["Brazilian", "Brazil"], au: ["Australian", "Australia"], nz: ["New Zealand", "New Zealand"], in: ["Indian", "India"], jp: ["Japanese", "Japan"],
  za: ["South African", "South Africa"], ar: ["Argentinian", "Argentina"], cl: ["Chilean", "Chile"], co: ["Colombian", "Colombia"], tr: ["Turkish", "Turkey"],
  ae: ["UAE", "the UAE"], sa: ["Saudi", "Saudi Arabia"], ma: ["Moroccan", "Morocco"], ru: ["Russian", "Russia"], ua: ["Ukrainian", "Ukraine"],
  rs: ["Serbian", "Serbia"], cn: ["Chinese", "China"], kr: ["Korean", "South Korea"], th: ["Thai", "Thailand"], ph: ["Philippine", "the Philippines"],
  id: ["Indonesian", "Indonesia"], my: ["Malaysian", "Malaysia"], sg: ["Singapore", "Singapore"], il: ["Israeli", "Israel"], eg: ["Egyptian", "Egypt"] };
MARKET.na = ["North American", "the USA and Canada"];
export const versionLabel = (m) => `${(MARKET[m] || [m.toUpperCase()])[0]} version`;
export const placeOf = (m) => (MARKET[m] || [null, m.toUpperCase()])[1];

// ------------------------------------------------------------------ same rules as tools/build-versions.py
// Markets a barcode's GS1 prefix belongs to (who registered the code), or null when it says nothing.
const OTHER_PREFIX = { 482: "ua", 860: "rs", 868: "tr", 869: "tr", 885: "th", 880: "kr", 899: "id", 955: "my", 888: "sg", 729: "il", 622: "eg", 611: "ma",
  628: "sa", 629: "ae", 779: "ar", 780: "cl", 770: "co", 771: "co", 480: "ph" };
export function prefixMarkets(code) {
  code = String(code || "");
  if (!/^\d+$/.test(code)) return null;
  if (code.length === 12) return ["us", "ca"];
  if (code.length !== 13) return null;
  const p = +code.slice(0, 3);
  if (p <= 19 || (p >= 30 && p <= 139)) return ["us", "ca"];
  if (p >= 20 && p <= 29) return null;
  if (p === 750) return ["mx"];
  if (p === 754 || p === 755) return ["ca", "us"];
  if (p === 789 || p === 790) return ["br"];
  if (p >= 930 && p <= 939) return ["au"];
  if (p >= 940 && p <= 949) return ["nz"];
  if ((p >= 450 && p <= 459) || (p >= 490 && p <= 499)) return ["jp"];
  if (p === 890) return ["in"];
  if (p === 600 || p === 601) return ["za"];
  if (p >= 460 && p <= 469) return ["ru"];
  if (p >= 690 && p <= 699) return ["cn"];
  if (OTHER_PREFIX[p]) return [OTHER_PREFIX[p]];
  const europe = (p >= 300 && p <= 440) || (p >= 470 && p <= 489) || (p >= 500 && p <= 509) || [520, 521, 529, 530, 531, 535, 539, 560, 569, 590, 594, 599, 858, 859, 860].includes(p)
    || (p >= 540 && p <= 549) || (p >= 570 && p <= 579) || (p >= 640 && p <= 649) || (p >= 700 && p <= 709) || (p >= 730 && p <= 739) || (p >= 760 && p <= 769)
    || (p >= 800 && p <= 849) || (p >= 870 && p <= 879) || (p >= 900 && p <= 919);
  return europe ? ["eu", "uk"] : null;
}

const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const brandSlug = (b) => fold(b).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const SUGARFREE = /sem acucar|sin azucar|sans sucres?|ohne zucker|senza zucchero|zonder suiker|sugar[ -]?free|no sugar|zero sugar|sans sucre ajoute/g;
const UNIT = /\b\d+[\d.,]*\s*(?:x\s*\d+[\d.,]*\s*)?(?:ml|cl|dl|l|lt|ltr|g|gr|kg|oz|fl|floz|lb|pk|pack|ct|un|uds|stk)?\b/g;
const NONLATIN = /[^\x00-ɏ]/;

function nameTokens(name, brand, D) {
  let s = fold(name);
  if (NONLATIN.test(s)) return null;
  s = s.replace(SUGARFREE, " zero ").replace(UNIT, " ");
  const btoks = new Set(fold(brand.replace(/-/g, " ")).match(/[a-z]+/g) || []);
  const stop = D._stop || (D._stop = new Set(D.stop));
  const out = [];
  for (let w of s.match(/[a-z]+/g) || []) {
    w = D.trans[w] ?? w;
    if (!w || stop.has(w) || btoks.has(w) || w.length < 3) continue;
    if (w.length > 4 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
    out.push(w);
  }
  return out;
}

function familyOf(p, D) {
  const brands = [...(p.brands_tags || []).map((t) => t.split(":").pop()), ...String(p.brands || "").split(",")].map(brandSlug).filter(Boolean);
  const names = [p.product_name, p.product_name_en, p.product_name_pt, p.product_name_es, p.product_name_fr, p.product_name_de, p.product_name_it, p.product_name_nl].filter(Boolean);
  for (const brand of new Set(brands)) {
    const g = D.brands[brand];
    if (!g) continue;
    const gs = new Set(g);
    for (const n of names) {
      const toks = nameTokens(n, brand, D);
      if (!toks) continue;
      const sig = [...new Set(toks.filter((t) => gs.has(t)))].sort();
      if (!sig.length && toks.length) continue;
      const key = brand + "|" + sig.join(" ");
      if (D.families[key]) return { key, ...D.families[key] };
    }
  }
  return null;
}

const HFCS = new Set(["high-fructose-corn-syrup", "glucose-fructose-syrup", "fructose-glucose-syrup", "isoglucose", "high-fructose-syrup"]);
const GLUCOSE = new Set(["corn-syrup", "glucose-syrup", "corn-syrup-solids", "glucose-syrup-solids"]);
const SUGAR = new Set(["sugar", "cane-sugar", "beet-sugar", "sucrose", "white-sugar", "cane-sugar-syrup", "invert-sugar-syrup"]);
// Fallback when a pack has an ingredient text but no Open Food Facts tags (US government data, label photos).
const TEXT_FEATS = [
  ["hfcs", /high[ -]fructose corn syrup|glucose[ -]fructose|fructose[ -]glucose|isoglucose|xarope de glicose[ -]frutose|jarabe de glucosa[ -]fructosa|sirop de glucose[ -]fructose|glukose[ -]fruktose|sciroppo di glucosio[ -]fruttosio/],
  ["sugar", /\b(sugar|cane sugar|acucar|azucar|sucre|zucker|zucchero|suiker)\b/],
  ["palm", /\bpalm|palma|palme\b/],
  ["juice", /\bjuice|sumo|zumo|jus\b|saft|succo|sap\b/],
  ["artificial_flavour", /artificial flavou?r/],
];

export function productFeatures(p, additiveCodes = []) {
  const f = new Set();
  const tags = (p.ingredients_tags || []).map((t) => t.split(":").pop());
  for (const t of tags) {
    if (HFCS.has(t)) f.add("hfcs"); else if (GLUCOSE.has(t)) f.add("glucose_syrup"); else if (SUGAR.has(t)) f.add("sugar");
    if (t.includes("palm") && (t.includes("oil") || t.includes("fat"))) f.add("palm");
    if (t.includes("hydrogenated") && !t.includes("non-hydrogenated") && !t.includes("fully")) f.add("hydrogenated");
    if (t.endsWith("-juice") || t.endsWith("juice-concentrate") || t.endsWith("-juice-from-concentrate")) f.add("juice");
    if (["artificial-flavouring", "artificial-flavour", "artificial-flavor", "artificial-flavors"].includes(t)) f.add("artificial_flavour");
    if (["bleached-flour", "bleached-wheat-flour", "enriched-flour", "enriched-wheat-flour"].includes(t)) f.add("enriched_flour");
  }
  if (!tags.length) {
    const text = fold([p.ingredients_text_en, p.ingredients_text].filter(Boolean).join(" "));
    for (const [id, re] of TEXT_FEATS) if (re.test(text)) f.add(id);
  }
  if (f.has("hfcs")) f.delete("glucose_syrup");
  for (const t of [...(p.additives_tags || []), ...additiveCodes]) {
    const m = String(t).split(":").pop().toLowerCase().match(/^e(\d{3,4})([a-h]?)(?:i{1,3}|iv|v|vi)?$/);
    if (m) f.add("E" + m[1] + m[2].toUpperCase());
  }
  return f;
}

// ------------------------------------------------------------------ names and reasons
const US_NAME = { E129: "Red 40", E110: "Yellow 6", E102: "Yellow 5", E133: "Blue 1", E132: "Blue 2", E127: "Red 3", E143: "Green 3" };
const FEAT = { hfcs: "high fructose corn syrup", glucose_syrup: "glucose (corn) syrup", sugar: "sugar", palm: "palm oil", hydrogenated: "hydrogenated fat",
  juice: "fruit juice", artificial_flavour: "artificial flavouring", enriched_flour: "bleached or enriched flour" };
export function featureName(f) {
  if (FEAT[f]) return FEAT[f];
  const a = lookupAdditive(f);
  const name = US_NAME[f] || (a.name ? a.name.replace(/\s*\(.*\)$/, "") : null);
  return name ? `${name.charAt(0).toLowerCase() + name.slice(1)} (${f})` : f;
}

const SRC = {
  eu1333: ["EU food additives law, Regulation (EC) 1333/2008, Article 24 and Annex V", "https://eur-lex.europa.eu/eli/reg/2008/1333/oj"],
  eulist: ["EU list of allowed food additives, Regulation (EC) 1333/2008, Annex II", "https://eur-lex.europa.eu/eli/reg/2008/1333/oj"],
  eu171: ["EU ban on titanium dioxide, Regulation (EU) 2022/63", "https://eur-lex.europa.eu/eli/reg/2022/63/oj"],
  eu2006: ["EU Directive 2006/52/EC (removed propyl paraben)", "https://eur-lex.europa.eu/eli/dir/2006/52/oj"],
  fdaColours: ["FDA, Summary of Color Additives for Use in the United States", "https://www.fda.gov/ForIndustry/ColorAdditives/ColorAdditiveInventories/ucm115641.htm"],
  fdaRed3: ["FDA, FD&C Red No. 3 (authorization revoked, out of food by 15 Jan 2027)", "https://www.fda.gov/industry/color-additives/fdc-red-no-3"],
  cyclamate: ["US law: cyclamate is a prohibited food substance, 21 CFR 189.135", "https://www.law.cornell.edu/cfr/text/21/189.135"],
  gao: ["US Government Accountability Office, Sugar Program report RCED-00-126 (2000)", "https://www.gao.gov/assets/rced-00-126.pdf"],
  sdil: ["UK government, Soft Drinks Industry Levy (from 5 g sugar per 100 ml)", "https://www.gov.uk/guidance/check-if-your-drink-is-liable-for-the-soft-drinks-industry-levy"],
};
const SOUTHAMPTON = new Set(["E102", "E104", "E110", "E122", "E124", "E129"]);
const NOT_IN_US = new Set(["E104", "E122", "E123", "E124", "E128", "E131", "E142", "E151", "E155", "E952"]);
const NOT_IN_EU = { E171: "eu171", E924: "eulist", E927A: "eulist", E216: "eu2006", E217: "eu2006", E121: "eulist" };
const EUUK = new Set(["eu", "uk"]);

// Why a recipe marker is on one side only. `has` = market that uses it, `lacks` = market that doesn't.
function reasonsFor(f, has, lacks, p) {
  const out = [];
  if (SOUTHAMPTON.has(f) && !EUUK.has(has) && EUUK.has(lacks))
    out.push({ id: "southampton", text: "In the EU and UK, food with this kind of colour must carry a warning that it \"may have an adverse effect on activity and attention in children\". So makers mostly use plant colours there.", src: SRC.eu1333 });
  if (NOT_IN_US.has(f) && lacks === "us")
    out.push({ id: "us-" + f, text: f === "E952" ? "Cyclamate is not allowed in US food (banned since 1970)." : `${featureName(f)} is not an allowed food colour in the USA.`, src: f === "E952" ? SRC.cyclamate : SRC.fdaColours });
  if (NOT_IN_EU[f] && lacks === "eu" && !(f === "E171" && has === "uk"))
    out.push({ id: "eu-" + f, text: f === "E171" ? "Titanium dioxide (E171) has been banned in EU food since 2022. It is still allowed in the USA and the UK." : `${featureName(f)} is not allowed in EU food.`, src: SRC[NOT_IN_EU[f]] });
  if (f === "E127" && (has === "us" || lacks === "us"))
    out.push({ id: "red3", text: "Red 3 (E127) is being removed from US food by 15 January 2027. In the EU it is only allowed in cocktail and candied cherries.", src: SRC.fdaRed3 });
  if ((f === "hfcs" && has === "us") || (f === "sugar" && lacks === "us"))
    out.push({ id: "hfcs", text: "In the USA, high fructose corn syrup costs less than sugar. US sugar prices are kept above world prices by government support.", src: SRC.gao });
  return out;
}
function sugarReason(lowMarket, p) {
  if (lowMarket === "uk" && (p.categories_tags || []).includes("en:beverages"))
    return { id: "sdil", text: "UK drinks with 5 g of sugar or more per 100 ml pay a sugar levy, so many makers use less sugar for the UK.", src: SRC.sdil };
  return null;
}

// ------------------------------------------------------------------ matching
const HI = 0.5, LO = 0.2, MIN_N = 3;
const has = (x) => x >= HI, lacks = (x) => x <= LO;
const sugarDiffers = (a, b) => a != null && b != null && Math.abs(a - b) >= 2 && Math.abs(a - b) / Math.max(a, b) >= 0.25;

// Recipe markers that tell two markets apart: used by one (half or more of its packs), not by the other (20% or less).
function separating(a, b, keys) {
  return keys.filter((k) => (has(a.f[k] || 0) && lacks(b.f[k] || 0)) || (lacks(a.f[k] || 0) && has(b.f[k] || 0)));
}
// How well a pack fits market a rather than market b. A marker the pack HAS is strong evidence (1 point);
// a marker it lacks is weak (0.4), because ingredient lists in the database are sometimes incomplete. Sugar counts 1.
function vote(feats, sugar, a, b, keys) {
  const sep = separating(a, b, keys);
  let forA = 0, forB = 0;
  for (const k of sep) {
    const w = feats.has(k) ? 1 : 0.4;
    if (feats.has(k) === has(a.f[k] || 0)) forA += w; else forB += w;
  }
  if (sugar != null && sugarDiffers(a.sugar, b.sugar)) { if (Math.abs(sugar - a.sugar) < Math.abs(sugar - b.sugar)) forA++; else forB++; }
  return { forA, forB, total: forA + forB };
}

// Differences between a recipe (feature set + sugar) and a market's typical recipe.
function differences(feats, sugar, prof, keys) {
  const more = [], fewer = [];
  for (const k of keys) {
    const x = prof.f[k] || 0;
    if (feats.has(k) && lacks(x)) more.push(k);
    else if (!feats.has(k) && has(x)) fewer.push(k);
  }
  const sug = sugarDiffers(sugar, prof.sugar) ? { here: sugar, there: prof.sugar } : null;
  return { more, fewer, sugar: sug };
}
const profileFeats = (prof) => new Set(Object.entries(prof.f).filter(([, v]) => has(v)).map(([k]) => k));

/**
 * Which version is this pack?
 * Returns null when there is nothing to say, else
 * { kind: "standard" | "other" | "foreign", market, home, homeKnown, diff, others, reasons, sources, family }
 */
export function detectVersion(p, country, D, additiveCodes = []) {
  const home = marketOf(country);
  const feats = productFeatures(p, additiveCodes);
  const hasIngredients = (p.ingredients_tags || []).length || p.ingredients_text || p.ingredients_text_en || feats.size;
  const sugar = p.nutriments?.sugars_100g != null ? Number(p.nutriments.sugars_100g) : null;
  const fam = D && hasIngredients ? familyOf(p, D) : null;
  if (fam) {
    // Other markets need 3+ packs; the user's own market may be compared with 2.
    const markets = Object.entries(fam.m).filter(([m, v]) => v.n >= MIN_N || (m === home && v.n >= 2));
    const keys = [...new Set(markets.flatMap(([, v]) => Object.keys(v.f)))];
    const sugars = markets.map(([, v]) => v.sugar).filter((x) => x != null);
    const useSugar = sugars.length >= 2 && sugarDiffers(Math.min(...sugars), Math.max(...sugars));
    if (markets.length >= 2 && (keys.length || useSugar)) {
      const M = Object.fromEntries(markets);
      const sources = (m, v) => v.codes.map((c) => ({ code: c, market: m }));
      const sugarOK = useSugar ? sugar : null;
      if (M[home]) {
        // Is the pack clearly another market's recipe? Needs enough evidence (one marker it has + one more sign)
        // and at least two thirds of the evidence on that side. The market with the most evidence wins.
        // The barcode must agree: a code registered in Europe is not called "Mexican". Unknown codes need a well-known market (5+ packs).
        const pm = prefixMarkets(p.code);
        const cands = markets.filter(([m, v]) => m !== home && (pm ? pm.includes(m) : v.n >= 5)).map(([m, v]) => ({ m, v, ...vote(feats, sugarOK, v, M[home], keys) }))
          .filter((c) => c.forA >= 1.4 && c.forA / c.total >= (pm && !pm.includes(home) ? 0.55 : 0.67))
          .sort((a, b) => b.forA - a.forA || b.forA / b.total - a.forA / a.total || b.v.n - a.v.n);
        if (cands.length) {
          const best = cands[0], hv = M[home];
          // USA and Canada often share a recipe: when both fit about as well, say "North American".
          const twin = cands.find((c) => c !== best && ["us", "ca"].includes(c.m) && ["us", "ca"].includes(best.m) && c.forA >= 0.8 * best.forA);
          const sold = (p.countries_tags || []).map((t) => t.split(":").pop());
          const inUS = sold.includes("united-states"), inCA = sold.includes("canada");
          const label = !twin ? best.m : inUS && !inCA ? "us" : inCA && !inUS ? "ca" : "na";
          const diff = differences(feats, sugar, hv, keys);
          if (!diff.more.length && !diff.fewer.length && !diff.sugar) return null;
          const reasons = dedupe([...diff.more.flatMap((f) => reasonsFor(f, best.m, home, p)), ...diff.fewer.flatMap((f) => reasonsFor(f, home, best.m, p)),
            ...(diff.sugar && diff.sugar.there < diff.sugar.here ? [sugarReason(home, p)] : [])]);
          return { kind: "other", market: label, home, homeKnown: true, n: best.v.n, homeN: hv.n, diff, reasons,
            sources: [...sources(best.m, best.v), ...sources(home, hv)], family: fam.key };
        }
        // Standard: the pack sides with home against the markets that differ clearly, and its barcode doesn't say otherwise.
        if (pm && !pm.includes(home)) return null;
        const hv = M[home];
        const others = markets.filter(([m]) => m !== home).map(([m, v]) => {
          const sep = separating(v, hv, keys);
          return { market: m, n: v.n, ...differences(profileFeats(v), v.sugar, hv, sep), codes: v.codes, sep };
        }).filter((o) => o.more.length + o.fewer.length + (o.sugar ? 1 : 0) >= 2)
          // keep only the versions this pack clearly is NOT
          .filter((o) => { const v = vote(feats, sugarOK, hv, M[o.market], keys); return v.total > 0 && v.forA >= 1 && v.forA / v.total >= 0.67; });
        if (!others.length) return null;
        others.sort((a, b) => b.n - a.n);
        const top = others.slice(0, 3);
        const reasons = dedupe(top.flatMap((o) => [...o.more.flatMap((f) => reasonsFor(f, o.market, home, p)), ...o.fewer.flatMap((f) => reasonsFor(f, home, o.market, p)),
          ...(o.sugar && o.sugar.here < o.sugar.there ? [sugarReason(o.market, p)] : [])]));
        return { kind: "standard", market: home, home, homeKnown: true, n: hv.n, others: top, reasons,
          sources: [...sources(home, hv), ...top.flatMap((o) => o.codes.slice(0, 1).map((c) => ({ code: c, market: o.market })))], family: fam.key };
      }
    }
  }
  return fallback(p, home, feats);
}

// Not one of our known product families: flag only what is not allowed where the user lives.
function fallback(p, home, feats) {
  if (!home) return null;
  const cherries = (p.categories_tags || []).some((t) => /cherr/.test(t));
  const found = [];
  for (const f of feats) {
    if (home === "us" && NOT_IN_US.has(f)) found.push({ f, ...reasonsFor(f, "eu", "us", p)[0] });
    if (home === "eu" && NOT_IN_EU[f]) found.push({ f, ...reasonsFor(f, "us", "eu", p)[0] });
    if (home === "uk" && NOT_IN_EU[f] && f !== "E171") found.push({ f, id: "uk-" + f, text: `${featureName(f)} is not allowed in UK food.`, src: SRC[NOT_IN_EU[f]] });
    if (f === "E127" && (home === "eu" || home === "uk") && !cherries) found.push({ f, id: "red3eu", text: "Erythrosine (E127) is only allowed in cocktail and candied cherries in the EU and UK.", src: SRC.eulist });
  }
  if (!found.length) return null;
  // A barcode registered where the user lives: most likely an older recipe from before the rule, not an import.
  const pm = prefixMarkets(p.code);
  return { kind: "foreign", home, found, local: !!(pm && pm.includes(home)), reasons: dedupe(found), sources: [] };
}
const dedupe = (rs) => { const seen = new Set(); return rs.filter((r) => r && !seen.has(r.id) && seen.add(r.id)); };
