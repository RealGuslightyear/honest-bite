// Real pass/fail tests for the scoring engine and contaminant notes. Run: node tests/unit.mjs (from the app's parent folder)
import assert from "node:assert/strict";
import fs from "node:fs";
const APP = process.env.APP || new URL("../js/", import.meta.url).pathname;
const { scoreProduct, validBarcode, lookupAdditive } = await import(APP + "scoring.js");
const { contaminantNotes } = await import(APP + "contaminants.js");
const fx = JSON.parse(fs.readFileSync(new URL("./fixtures.json", import.meta.url)));
// Tests run one after another (some swap globals like fetch and localStorage).
let n = 0, chain = Promise.resolve(); const t = (name, fn) => { chain = chain.then(async () => { await fn(); n++; console.log("ok -", name); }); };

t("barcode check digits", () => {
  assert.ok(validBarcode("3017624010701")); assert.ok(validBarcode("5449000000996")); assert.ok(validBarcode("96385074"));
  assert.ok(!validBarcode("3017624010702")); assert.ok(!validBarcode("123")); assert.ok(!validBarcode("abcdefghijklm"));
});
t("additive lookup and dedupe", () => {
  assert.equal(lookupAdditive("en:e171").level, "high");
  assert.equal(lookupAdditive("en:e322i").name, "Lecithins");
  assert.equal(scoreProduct(fx["3017624010701"]).additives.length, 1); // E322 + E322i counted once
});
t("water scores excellent and sure", () => {
  const r = scoreProduct(fx["3274080005003"]); assert.ok(r.score >= 75, r.score); assert.equal(r.verdict.label, "Excellent"); assert.ok(r.sure);
});
t("ultra-processed + Nutri-Score E capped at 39", () => {
  const r = scoreProduct(fx["3017624010701"]); assert.equal(r.score, 39); assert.ok(r.caps.some((c) => c.includes("39")));
});
t("two high-concern additives capped at 35", () => {
  const r = scoreProduct(fx["4000000000006"]); assert.ok(r.score <= 35, r.score); assert.ok(!r.sure);
});
t("organic gets full pesticide points and non-GMO", () => {
  const r = scoreProduct(fx["8000000000001"]); assert.equal(r.parts.pesticides.points, 100); assert.equal(r.parts.chemicals.gmo, "free"); assert.ok(r.organic);
});
t("US corn product flagged possible GMO", () => {
  assert.equal(scoreProduct(fx["0000000000017"]).parts.chemicals.gmo, "possible");
});
t("allergy blocks and sets personal score to 1", () => {
  const r = scoreProduct(fx["3017624010701"], { allergens: ["nuts"] });
  assert.ok(r.blocked); assert.equal(r.personalScore, 1); assert.equal(r.score, 39);
});
t("vegan profile blocks non-vegan", () => {
  assert.ok(scoreProduct(fx["3017624010701"], { allergens: [], diet: "vegan" }).blocked);
  assert.ok(!scoreProduct(fx["5449000000996"], { allergens: [], diet: "vegan" }).blocked);
});
t("scores always within 1-100 and confidence 0-100", () => {
  for (const p of [...Object.values(fx), {}, { code: "1" }]) {
    const r = scoreProduct(p); assert.ok(r.score >= 1 && r.score <= 100); assert.ok(r.confidence >= 0 && r.confidence <= 100);
  }
});
t("empty product is 'not sure'", () => { assert.equal(scoreProduct({}).sure, false); });
t("rice cakes get the arsenic note", () => {
  const ids = contaminantNotes(fx["8410000000005"]).map((x) => x.id); assert.ok(ids.includes("arsenic"), ids);
});
t("organic dark chocolate gets cadmium and lead notes (organic doesn't exempt metals)", () => {
  const ids = contaminantNotes(fx["8410000000012"]).map((x) => x.id); assert.ok(ids.includes("cadmium") && ids.includes("lead"), ids);
});
t("swordfish mercury note is marked relevant in pregnancy", () => {
  const n = contaminantNotes(fx["8410000000029"], { pregnant: true }); assert.equal(n[0].id, "methylmercury"); assert.ok(n[0].forYou);
});
t("organic exempts glyphosate note", () => {
  assert.ok(!contaminantNotes({ ingredients_text: "Oats", labels_tags: ["en:organic"] }).some((x) => x.id === "glyphosate"));
  assert.ok(contaminantNotes({ ingredients_text: "Oats" }).some((x) => x.id === "glyphosate"));
});
t("no false match: licorice is not rice; palm oil matches", () => {
  assert.ok(!contaminantNotes({ ingredients_text: "Licorice extract", categories_tags: ["en:licorice"] }).some((x) => x.id === "arsenic"));
  assert.ok(contaminantNotes({ ingredients_text: "Sugar, palm oil, cocoa" }).some((x) => x.id === "glycidyl_3mcpd"));
});
t("hormone beef note needs a matching origin", () => {
  assert.ok(!contaminantNotes({ categories_tags: ["en:beef"] }).some((x) => x.id === "beef_hormones"));
  assert.ok(contaminantNotes({ categories_tags: ["en:beef"], origins_tags: ["en:united-states"] }).some((x) => x.id === "beef_hormones"));
});
t("water has no notes", () => { assert.equal(contaminantNotes(fx["3274080005003"]).length, 0); });

// ---------- 0.5: Augusto's test feedback ----------
const { explain, explainAdditive, categoryProfile } = await import(APP + "explain.js");
const { labelEntries, controlCodeInfo } = await import(APP + "labels.js");
const { ingredientsPlan } = await import(APP + "ingredients.js");
const { detectAdditives } = await import(APP + "additives.js");
const profiles = JSON.parse(fs.readFileSync(new URL("../data/category-profiles.json", import.meta.url)));
t("item 5: additives found by name in Portuguese text", () => {
  const r = scoreProduct(fx["5601000000011"]);
  assert.deepEqual(r.additives.map((a) => a.code).sort(), ["E331", "E440"]);
  assert.ok(r.additives.every((a) => a.fromText));
  assert.ok(!r.highlights.good.some((h) => h.title === "No additives"));
  assert.deepEqual(detectAdditives(["sugar, cocoa butter, whole milk"]), []);
  assert.deepEqual(detectAdditives(["conservante: E-211, E 330"]).map((d) => d.code), ["E211", "E330"]);
});
t("item 7: every additive has a name, a role and sources; E1105 carries egg", () => {
  const a = lookupAdditive("en:e1105");
  assert.equal(a.name, "Lysozyme"); assert.equal(a.allergen, "eggs"); assert.ok(a.role[0].startsWith("preservative"));
  const ex = explainAdditive(a); assert.ok(ex.rows.some((x) => /egg/i.test(x.t))); assert.ok(ex.sources.length >= 2);
  assert.equal(lookupAdditive("en:e211").efsa.adi, 5);
  for (const tag of ["en:e100", "en:e471", "en:e950", "en:e1442", "en:e160c"]) assert.ok(lookupAdditive(tag).name, tag);
});
t("item 7: an egg allergy blocks a cheese with lysozyme even if allergens are missing", () => {
  const p = { ...fx["5601000000035"], allergens_tags: ["en:milk"] };
  assert.ok(scoreProduct(p, { allergens: ["eggs"] }).blocked);
});
t("item 9: single-ingredient oil without a list is a guess, not an average", () => {
  const part = scoreProduct(fx["3700000000042"]).parts.additives;
  assert.ok(part.guess); assert.equal(part.points, 90); assert.ok(part.confidence > 0 && part.confidence < 1);
});
t("item 3: organic labels merge into one entry with the control code and certifier", () => {
  const e = labelEntries(fx["3700000000042"]);
  assert.equal(e.filter((x) => x.info.kind === "organic").length, 1);
  assert.equal(e[0].codes[0].code, "LK-BIO-149"); assert.equal(e[0].codes[0].country, "Sri Lanka"); assert.ok(e[0].codes[0].bodies.length >= 1);
  assert.ok(e[0].info.url.startsWith("https://"));
  const g = labelEntries(fx["5601000000011"])[0]; assert.equal(g.info.name, "Green Dot"); assert.match(g.info.no, /NOT/);
  assert.equal(controlCodeInfo("en:pt-bio-03").code, "PT-BIO-03");
});
t("item 1: ingredients shown in English, from names or by translation", () => {
  assert.equal(ingredientsPlan(fx["5601000000028"]).kind, "label");
  const d = ingredientsPlan(fx["5601000000011"]);
  assert.equal(d.kind, "translate"); assert.equal(d.origLang, "pt"); // one ingredient has no English name
  const all = { ...fx["5601000000011"], ingredients: fx["5601000000011"].ingredients.slice(0, 5) };
  const n = ingredientsPlan(all); assert.equal(n.kind, "names"); assert.match(n.text, /^Sweetened condensed milk, glucose syrup/); assert.match(n.text, /sodium citrates \(E331\)/);
});
t("items 2 and 6: every score part and highlight has an explanation with sources", () => {
  for (const code of ["5601000000011", "5601000000028", "5601000000035", "3700000000042", "3017624010701", "8000000000001", "0000000000017"]) {
    const p = fx[code]; const r = scoreProduct(p);
    const keys = [...Object.keys(r.parts), ...r.highlights.good.map((h) => h.key), ...r.highlights.bad.map((h) => h.key)];
    for (const k of keys) {
      const ex = explain(k, p, r, { profiles, country: "portugal" });
      assert.ok(ex.rows.length + (ex.list || []).length > 0, `${code} ${k} empty`);
      assert.ok(ex.sources.length > 0, `${code} ${k} has no sources`);
      assert.ok(ex.sources.every((s) => s.t && (!s.u || s.u.startsWith("https://"))), `${code} ${k} bad source`);
    }
  }
});
t("item 6: high salt explains the daily reference, the serving and similar products", () => {
  const p = fx["5601000000028"]; const r = scoreProduct(p);
  assert.ok(r.highlights.bad.some((h) => h.key === "salt"));
  const ex = explain("salt", p, r, { profiles });
  const text = ex.rows.map((x) => `${x.b || ""} ${x.t}`).join(" | ");
  assert.match(text, /88% of an adult's daily amount/); assert.match(text, /Per serving 5 g: 0\.27 g/); assert.match(text, /Most hot sauces have/);
  assert.equal(categoryProfile(p, profiles).cat, "hot sauces");
});
t("item 6: processing names what made it ultra-processed; organic shows the proof", () => {
  const p = fx["5601000000028"]; const ex = explain("processing", p, scoreProduct(p));
  assert.ok(ex.rows.some((x) => /Sodium benzoate \(E211/.test(x.t)));
  const o = explain("organic", fx["3700000000042"], scoreProduct(fx["3700000000042"]));
  assert.ok(o.rows.some((x) => /LK-BIO-149/.test(x.b || "")));
});
t("item 10: plain words next to NOVA, Nutri-Score and Green-Score", () => {
  const r = scoreProduct(fx["5601000000028"]);
  assert.match(r.parts.processing.detail, /NOVA 4 · ultra-processed/);
  assert.match(r.parts.nutrition.detail, /Nutri-Score D · less healthy/);
  assert.match(r.parts.environment.detail, /Green-Score A · very low environmental impact/);
});
t("item 11: GMO still lowers the score and says why", () => {
  const p = fx["0000000000017"]; const r = scoreProduct(p);
  assert.ok(r.parts.chemicals.points <= 85);
  assert.ok(explain("gmo", p, r).rows.some((x) => /glyphosate/.test(x.t)));
});
{
  const { babyFoodKind, setProfiles, allergensInText, setCatTypical } = await import(APP + "scoring.js");
  const { ingredientsFromText, imagePath, photoIds, photoPackLookup } = await import(APP + "photo-text.js");
  const { guessCategory } = await import(APP + "guess.js");
  t("baby formula detected and scored from EU rules", () => {
    const p = fx["8430094308225"]; assert.equal(babyFoodKind(p), "formula");
    const r = scoreProduct(p);
    assert.equal(r.parts.pesticides.points, 90); assert.ok(r.parts.pesticides.baby);
    assert.equal(r.parts.nutrition.baby, "formula");
    assert.ok(r.highlights.good.some((h) => h.title === "Strict pesticide limits"));
    assert.ok(r.confidence > 14, "more is known than before: " + r.confidence);
    assert.equal(babyFoodKind({ product_name: "Aptamil 2", brands: "Aptamil" }), "formula");
    assert.equal(babyFoodKind(fx["3017624010701"]), null);
  });
  t("missing nutrition uses typical values for the type, as an estimate", () => {
    setProfiles(JSON.parse(fs.readFileSync(new URL("../data/category-profiles.json", import.meta.url))));
    const r = scoreProduct(fx["5600000000099"]);
    assert.ok(r.parts.nutrition.typical && r.parts.nutrition.typical.cat === "biscuits"); assert.ok(r.parts.nutrition.confidence < 0.5);
    setProfiles(null);
  });
  {
    const fetchFn = async (u) => { const f = new URL("../" + u, import.meta.url); return fs.existsSync(f) ? { ok: true, json: async () => JSON.parse(fs.readFileSync(f)) } : { ok: false }; };
    const shard = JSON.parse(fs.readFileSync(new URL("../data/photo-ingr/0123.json", import.meta.url)));
    const code = "5600855850123", [text] = shard[code];
    const hit = await photoPackLookup(code, fetchFn), none = await photoPackLookup("12", fetchFn);
    t("ingredient lists read in advance from pack photos are found by barcode", () => {
      assert.equal(hit.text, text); assert.match(hit.photo, /^https:\/\/images\.openfoodfacts\.org\/images\/products\/.+\.jpg$/);
      assert.equal(none, null);
    });
  }
  t("ingredient list read from photo text", () => {
    const es = ingredientsFromText("NUTRIBEN innova 1\nIngredientes: leche desnatada, aceites vegetales (girasol, colza), lactosa, suero de leche, emulsionante (lecitina de soja), vitaminas.\n\nInformación nutricional por 100 ml");
    assert.equal(es.lang, "es"); assert.match(es.text, /^leche desnatada/); assert.ok(!/Información/.test(es.text));
    assert.equal(ingredientsFromText("Best before 2027"), null);
    assert.equal(imagePath("8430094308225"), "843/009/430/8225"); assert.equal(imagePath("96385074"), "000/009/638/5074");
    assert.deepEqual(photoIds(fx["8430094308225"]), ["2", "1"]);
    const nb = { ...fx["8430094308225"], ingredients_from_photo: es.text };
    const blocked = scoreProduct(nb, { allergens: ["milk"] });
    assert.ok(blocked.blocked, "milk allergy blocks formula read from photo");
    assert.deepEqual(allergensInText(fx["8410000000012"]), [], "cocoa butter is not milk");
    assert.deepEqual(allergensInText({ ingredients_text: "Leite de coco, manteiga de cacau, leite em pó" }), ["milk"]);
  });
  t("alcohol, supplements and guessed types", () => {
    const beer = { product_name: "Cerveja", categories_tags: ["en:beverages", "en:alcoholic-beverages", "en:beers"], nutriments: { sugars_100g: 0, "saturated-fat_100g": 0, salt_100g: 0 } };
    const rb = scoreProduct(beer);
    assert.ok(rb.parts.nutrition.alcohol); assert.ok(rb.highlights.bad.some((h) => h.title === "Alcohol"));
    assert.ok(!scoreProduct({ ...beer, categories_tags: [...beer.categories_tags, "en:alcohol-free-beers"] }).parts.nutrition.alcohol);
    assert.ok(!scoreProduct({ ...beer, nutriments: { ...beer.nutriments, alcohol_100g: 0.5 } }).parts.nutrition.alcohol);
    assert.ok(scoreProduct({ product_name: "Vitamin D3", categories_tags: ["en:dietary-supplements"] }).parts.nutrition.supplement);
    const model = JSON.parse(fs.readFileSync(new URL("../data/name-cats.json", import.meta.url)));
    const typ = JSON.parse(fs.readFileSync(new URL("../data/cat-typical.json", import.meta.url)));
    const tags = (n, b) => (guessCategory(model, n, b) || { tags: [] }).tags;
    assert.ok(tags("Cerveja Sagres").includes("en:beers"), tags("Cerveja Sagres").join());
    assert.ok(tags("Mel de rosmaninho").includes("en:honeys"));
    assert.ok(tags("Iogurte natural").some((t) => /yogurt/.test(t)), tags("Iogurte natural").join());
    assert.equal(guessCategory(model, "xq zzv"), null);
    setCatTypical(typ);
    const honey = { product_name: "Mel de rosmaninho", categories_tags: tags("Mel de rosmaninho") };
    const rh = scoreProduct(honey);
    assert.ok(rh.parts.processing.typical, "processing from typical honeys"); assert.ok(rh.parts.processing.points >= 80);
    const bis = scoreProduct({ product_name: "x", categories_tags: ["en:snacks", "en:sweet-snacks", "en:biscuits-and-cakes", "en:biscuits"] });
    assert.ok(bis.parts.processing.typical && bis.parts.processing.points === 20, "biscuits are usually NOVA 4");
    assert.ok(bis.parts.additives.typical && bis.parts.additives.points < 100);
    // Every part explains itself, also when built from typical values (0.8.0 crashed here: "Couldn't build this explanation")
    for (const k of Object.keys(rh.parts)) { const e = explain(k, honey, rh, { country: "portugal" }); assert.ok(e && (e.rows.length || (e.list || []).length), "explains " + k); }
    const stout = { product_name: "Biere brune", brands: "Super Bock", categories_tags: ["en:beverages", "en:alcoholic-beverages", "en:beers", "en:stouts"] };
    const rs = scoreProduct(stout);
    for (const k of Object.keys(rs.parts)) { const e = explain(k, stout, rs, { country: "portugal" }); assert.ok(e && (e.rows.length || (e.list || []).length), "explains " + k); }
    setCatTypical(null);
  });
  t("no ingredient list: allergens that come with the food type are shown as likely, never as none", async () => {
    const { likelyAllergens } = await import(APP + "scoring.js");
    const beer = { product_name: "Biere brune", categories_tags: ["en:beverages", "en:alcoholic-beverages", "en:beers", "en:stouts"] };
    assert.deepEqual(likelyAllergens(beer).map((x) => x.key), ["gluten"]);
    const r = scoreProduct(beer, { allergens: ["gluten"] });
    assert.ok(r.blocked && /Probably contains Gluten/.test(r.warnings[0].text), "gluten allergy blocks beer");
    assert.deepEqual(likelyAllergens({ ...beer, labels_tags: ["en:no-gluten"] }), []);
    assert.deepEqual(likelyAllergens({ categories_tags: ["en:wines", "en:red-wines"] }).map((x) => x.key), ["sulphur-dioxide-and-sulphites"]);
    assert.deepEqual(likelyAllergens({ ...beer, ingredients_text: "Water, barley malt, hops" }), [], "a real ingredient list wins");
    assert.ok(scoreProduct(beer, { pregnant: true }).warnings.some((w) => /alcohol/i.test(w.text)), "pregnancy warning for beer with no data");
  });
  t("missing products reported to the form, only product details", async () => {
    const mem = {}; globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
    const { reportProduct, flushReports, pendingReports } = await import(APP + "report.js");
    const sent = [], realFetch = globalThis.fetch;
    globalThis.fetch = async (url, o) => { sent.push([url, Object.fromEntries(o.body)]); };
    reportProduct({ code: "5601234567892", country: "portugal", reason: "not found", version: "0.10.0" });
    await new Promise((r) => setTimeout(r, 10));
    await flushReports();
    globalThis.fetch = realFetch;
    assert.equal(sent.length, 1); assert.match(sent[0][0], /formResponse$/);
    assert.deepEqual(Object.keys(sent[0][1]).sort(), ["entry.296829935", "entry.413678883", "entry.62849325", "entry.661145581", "entry.902455777"]);
    assert.equal(sent[0][1]["entry.62849325"], "5601234567892"); assert.equal(pendingReports(), 0);
  });
  t("foreign tags read in English; USDA fills gaps", async () => {
    const { englishTags, tagKey } = await import(APP + "tags.js");
    const { usdaProduct, fillFromUsda } = await import(APP + "usda.js");
    const map = JSON.parse(fs.readFileSync(new URL("../data/tag-en.json", import.meta.url)));
    assert.equal(tagKey("de:EG-Öko-Verordnung"), "de:eg-oko-verordnung");
    const p = englishTags({ categories_tags: ["fr:charcuteries-diverses"], labels_tags: ["fr:ab-agriculture-biologique"] }, map);
    assert.ok(p.categories_tags.includes("en:prepared-meats")); assert.ok(p.labels_tags.includes("en:eu-organic"));
    assert.ok(scoreProduct(p).organic);
    const row = { n: "Gummy Worms", b: "X", c: "Candy", f: "1", nu: { sugars_100g: 46 }, i: "Corn syrup, sugar, gelatin" };
    const u = usdaProduct("020526048195", row);
    assert.equal(u.ingredients_text_en, row.i); assert.equal(u.nutriments.sugars_100g, 46);
    const off = { code: "1", nutriments: {}, ingredients_text: "Milk" };
    assert.deepEqual(fillFromUsda(off, row), ["nutrition"]); assert.equal(off.ingredients_text_en, undefined);
  });
  t("titles are 'Brand: Product' in English, real name first", async () => {
    const { titleOf, bestName } = await import(APP + "names.js");
    assert.equal(titleOf({ code: "5601164900349", brands: "Super Bock", product_name: "Super Bock Stout", product_name_fr: "Biere brune" }), "Super Bock: Stout");
    assert.equal(titleOf({ code: "5601164900349", brands: "Super Bock", product_name_fr: "Biere brune" }, "Dark beer"), "Super Bock: Dark beer");
    assert.equal(bestName({ code: "5601164900349", product_name_pt: "Stout", product_name_en: "Stout beer" }).lang, "en");
    assert.equal(titleOf({ brands: "Ferrero", product_name: "Nutella" }), "Ferrero: Nutella");
  });
  // Last: loads the evidence data, which changes later scores.
  t("pesticides and environment use sourced evidence, never 'assumed average'", async () => {
    const { setEvidence } = await import(APP + "scoring.js");
    const { setAdditivesEfsa, lookupAdditive } = await import(APP + "additives.js");
    const { explain, explainAdditive } = await import(APP + "explain.js");
    const rd = (f) => JSON.parse(fs.readFileSync(new URL("../data/" + f, import.meta.url)));
    setEvidence({ pesticides: rd("pesticides.json"), environment: rd("environment.json") }); setAdditivesEfsa(rd("additives-efsa.json"));
    const beer = { code: "5601164900349", brands: "Super Bock", product_name: "Stout", categories_tags: ["en:beverages", "en:alcoholic-beverages", "en:beers", "en:stouts"], ingredients_text: "water, barley malt, hops" };
    const r = scoreProduct(beer, { country: "portugal" });
    assert.match(r.parts.pesticides.detail, /Barley in EU tests: 50.9% had residues/);
    assert.equal(r.parts.environment.env.food, "Beer, dark");
    assert.equal(r.parts.environment.points, 84);
    const env = explain("environment", beer, r);
    assert.ok(env.sources.some((s) => /AGRIBALYSE v3.2/.test(s.t)));
    assert.ok(explain("pesticides", beer, r).sources.some((s) => /zenodo.org\/records\/3254912/.test(s.u)));
    const us = scoreProduct({ categories_tags: ["en:apple-juices"], ingredients_text: "apple juice" }, { country: "united-states" });
    assert.match(us.parts.pesticides.detail, /Apples in US tests/);
    const ex = explain("pesticides", { categories_tags: ["en:apple-juices"], ingredients_text: "apple juice" }, us);
    assert.ok(ex.rows.some((x) => x.b === "Diphenylamine (DPA)" && /EFSA safe daily amount \(ADI\): 0.075 mg\/kg bw\/day/.test(x.t)), "named pesticides with EFSA ADI");
    const eu = scoreProduct({ categories_tags: ["en:apple-juices"], ingredients_text: "apple juice" }, { country: "portugal" });
    assert.ok(eu.parts.pesticides.test.n > 1000, "EU apples use the big sample, not a small sub-product");
    assert.ok(explain("pesticides", { categories_tags: ["en:apple-juices"] }, eu).rows.some((x) => /doesn't publish which pesticides/.test(x.t)));
    for (const k of ["nutrition", "additives", "processing", "pesticides", "chemicals", "environment"]) assert.doesNotMatch(scoreProduct({ product_name: "x" }).parts[k].detail, /Assumed average/i);
    const e100 = explainAdditive(lookupAdditive("en:e100"));
    assert.ok(e100.rows.some((x) => x.b === "EFSA ADI" && /^3 mg\/kg bw\/day/.test(x.t)));
    assert.ok(e100.sources.some((s) => s.t === "Source: EFSA OpenFoodTox 3.0 (CC BY-ND 4.0)"));
    assert.ok(explainAdditive(lookupAdditive("en:e412")).rows.some((x) => x.b === "EFSA ADI" && /^Not deemed necessary/.test(x.t)));
  });
  t("crashes reported once, nothing personal, network errors ignored", async () => {
    const mem = {}; globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
    const realFetch = globalThis.fetch, sent = [];
    globalThis.fetch = async (url, o) => { sent.push(Object.fromEntries(o.body)); };
    const { reportCrash, deviceType } = await import(APP + "crash.js");
    const err = new Error("x is undefined"); err.stack = "TypeError: x is undefined\n    at explain (https://a.github.io/honest-bite/js/explain.js:12:5)\n    at https://evil.example/ext.js:1:1";
    const o = { version: "0.13.0", route: "#/p/5601234567892", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit Version/18.0 Mobile/15E148 Safari/604.1", origin: "https://a.github.io" };
    assert.equal(reportCrash(err, o), true);
    assert.equal(reportCrash(err, o), false, "same error only once per version");
    assert.equal(reportCrash(new TypeError("Failed to fetch"), o), false, "offline is not a crash");
    const ext = new Error("boom"); ext.stack = "Error: boom\n at https://evil.example/ext.js:1:1";
    assert.equal(reportCrash(ext, o), false, "errors from other sites are ignored");
    await new Promise((r) => setTimeout(r, 20));
    globalThis.fetch = realFetch;
    const row = sent.find((x) => x["entry.413678883"] === "crash");
    assert.ok(row); assert.match(row["entry.62849325"], /^crash-/);
    assert.match(row["entry.661145581"], /Where: js\/explain.js:12:5/); assert.doesNotMatch(row["entry.661145581"], /evil/);
    assert.equal(row["entry.902455777"], "");
    assert.equal(deviceType(o.ua), "iPhone/iPad, Safari");
  });
}
t("ingredient lists: label text cut off, non-lists set aside", async () => {
  const { cleanList, tidyProduct } = await import(APP + "quality.js");
  // Text before the heading and storage advice after the list are removed; allergen traces stay.
  const a = cleanList("250 ml e Leite composto com chocolate, sem lactose. Ingredientes: LEITE (M.G.1.1%), açúcar, cacau magro em pó (1%), estabilizador (E-407) e aroma. Pode conter vestígios de soja. Conservar em local fresco e seco. Lote: ver embalagem");
  assert.equal(a.text, "LEITE (M.G.1.1%), açúcar, cacau magro em pó (1%), estabilizador (E-407) e aroma. Pode conter vestígios de soja."); assert.ok(a.cut); assert.equal(a.doubt, null);
  // A single ingredient is a fine list.
  assert.equal(cleanList("Sêmola de TRIGO duro.").doubt, null); assert.equal(cleanList("Sêmola de TRIGO duro.").text, "Sêmola de TRIGO duro.");
  assert.equal(cleanList("Leite e açúcar. Matéria gorda: 8% mín. Resíduo seco isento de matéria gorda proveniente do leite: 20%. Origem do leite: Espanha.").doubt, null);
  // A vitamin table, a recipe and pack-front wording are not ingredient lists.
  assert.equal(cleanList("B6 B9 B5 mg MINERAIS Cálcio Ferro Zinco mg0,42 (51% p 36 (36%) 29 2,0 16,2(16%) 13,1 0,9 mg 500 (125%) 225 (56%) mg 8,5(142%) 3,8 (64%) mg 3,5").doubt, "table");
  assert.equal(cleanList("Ingredientes 350 g peito de frango 2 c. de sopa caril 1 cebola (150 g) 2 dentes de alho 100 ml vinho branco 200 ml leite de coco 2 maçãs (250g)").doubt, "table");
  assert.equal(cleanList("PACK ECONÓMICO 2+1 cozinha iglo FILETES Recheados ESPINAFRES PESCA SUSTENTÁVEL CERTIFICADA MSC 16 DELICIOSOS NO MIN FORNO 3 unidades").doubt, "not-a-list");
  const p = tidyProduct({ code: "1", ingredients_text: "2 D 3. HELLMANN'S EST.1913 MAGRA MAIONESE Menos 60% de gordura 68290219 Richard Hellmann 100% GARRAFA RECICLADA P 430 ml", nutriments: {} });
  assert.ok(!p.ingredients_text); assert.ok(p.ingredients_rejected); assert.equal(p.quality.doubt, "not-a-list");
  const q = tidyProduct({ code: "2", ingredients_text_pt: "Água, açúcar, sal. Conservar em local fresco e seco após abertura.", nutriments: {} });
  assert.equal(q.ingredients_text_pt, "Água, açúcar, sal."); assert.ok(q.quality.cut);
  assert.deepEqual(tidyProduct(q).ingredients_text_pt, "Água, açúcar, sal."); // safe to run twice
});
t("nutrition tables that contradict themselves are caught", async () => {
  const { nutritionCheck, tidyProduct } = await import(APP + "quality.js");
  const ok = nutritionCheck({ "energy-kcal_100g": 743, "energy-kj_100g": 3054, fat_100g: 82, "saturated-fat_100g": 55, carbohydrates_100g: 0.8, sugars_100g: 0.7, proteins_100g: 0.4, salt_100g: 1.3 });
  assert.deepEqual(ok.problems, []); assert.equal(ok.kcal, null);
  // kJ typed into the kcal box: the fat, carbohydrate and protein say which one is right.
  const swap = nutritionCheck({ "energy-kcal_100g": 1540, "energy-kj_100g": 1540, fat_100g: 23, carbohydrates_100g: 0.01, proteins_100g: 22 });
  assert.ok(swap.problems.includes("energy in kJ and in kcal do not match")); assert.equal(swap.kcal, 368);
  assert.ok(nutritionCheck({ fat_100g: 0, "saturated-fat_100g": 0.8 }).problems[0].startsWith("saturated fat"));
  assert.ok(nutritionCheck({ carbohydrates_100g: 0.8, sugars_100g: 17 }).problems[0].startsWith("sugars"));
  assert.ok(nutritionCheck({ fat_100g: 38.7, carbohydrates_100g: 66.4, proteins_100g: 7.7 }).problems.some((x) => x.includes("more than 100 g")));
  // Salt itself has no energy and nothing else: no false alarm.
  assert.deepEqual(nutritionCheck({ "energy-kcal_100g": 0, fat_100g: 0, carbohydrates_100g: 0, proteins_100g: 0, salt_100g: 99 }).problems, []);
  const base = { code: "3", categories_tags: ["en:biscuits"], nutriments: { sugars_100g: 20, "saturated-fat_100g": 3, salt_100g: 0.5, fat_100g: 10, carbohydrates_100g: 60, proteins_100g: 6 } };
  const good = scoreProduct(tidyProduct(structuredClone(base)));
  const bad = scoreProduct(tidyProduct({ ...structuredClone(base), nutriments: { ...base.nutriments, fat_100g: 1 } }));
  assert.equal(good.parts.nutrition.doubt, undefined); assert.ok(bad.parts.nutrition.doubt.length);
  assert.ok(bad.parts.nutrition.confidence < good.parts.nutrition.confidence); assert.equal(bad.parts.nutrition.points, good.parts.nutrition.points);
});
t("typed list against pack photo: only additives the photo adds are reported", async () => {
  const { compareLists } = await import(APP + "quality.js");
  const typed = "Água, açúcar, estabilizadores (goma de alfarroba), reguladores de acidez (ácido cítrico, citratos de sódio e citratos de potássio), aroma e corantes (curcumina e clorofilinas).";
  const photo = "Ingredientes: Água, açúcar, estabilizadores (carragenina, goma de alfarroba), reguladores de acidez (ácido cítrico, citratos de sódio e citratos de potássio), aroma e corantes (curcumina e clorofilinas). Conservar no frio";
  const r = compareLists(typed, photo); assert.deepEqual(r.onlyPhoto, ["E407"]); assert.ok(!r.same);
  assert.ok(compareLists(typed, "Ingredientes: " + typed).same);
  // Another language, or a different product's text, can't be compared.
  assert.equal(compareLists(typed, "Ingredients: water, sugar, stabilisers (carrageenan, locust bean gum), acidity regulators (citric acid), flavouring"), null);
  assert.equal(compareLists(typed, "Ingredientes: 1 lata de leite de coco, 3 colheres de sopa de cacau em pó, manteiga para untar. Preparação: junte tudo num tacho"), null);
});

t("label photo: only the ingredient list is kept, never the whole label", async () => {
  const { readIngredients, nameFromIngredients } = await import(APP + "label-reader.js");
  // Real text read from a photo of a sesame paste label (barcode 5600231105076), 6 Dec 2026.
  const ocr = `NUTRITIONAL INFORMATION 4 Se 7 ONAL MW. A\nA : - 27836, rs" €. 1195 o [Total Fats 603g mm |=!\nof which saturated| 95g = DA. Saturated fats: - 0\nCarbohydrates HI ) of which sugars [109 f° j ES is\n0 AT ~ =1 po Ingredients: e : : | "am 100%\nSESAME seeds: (Non-EU) ground. Store in a\ncool, dry place. Best before: see lid. = | {\nProduced in Greece by: oo | pr í urogreece\nUnipessoal. LDA = : | S o j Www.gregogal.com . |`;
  const r = readIngredients(ocr);
  assert.equal(r.text, "100% SESAME seeds: (Non-EU) ground."); assert.equal(r.lang, "en");
  assert.equal(nameFromIngredients(r.text), "Sesame seeds");
  assert.equal(readIngredients("Ingredientes: farinha de trigo, açúcar, sal.\nConservar em local fresco e seco.").text, "farinha de trigo, açúcar, sal.");
  assert.equal(readIngredients("TOTAL 12 | = kcal 300\nBest before end").text, "", "no list found: nothing, not the whole label");
});
t("label reader repairs a misread nutrition table (oat flour photo)", async () => {
  const { readNutrition, readIngredients } = await import(APP + "label-reader.js");
  // Real text read from an upright photo of Seara oat flour, 6 Dec 2026 (label: 6.5 / 1.3 / 58 / 1.0 / 11 / 14 / 0).
  const table = "Energia 1540k]/370kcal\n~— Lipidos panificação\n\n6,58\n~— dos quais saturados 1.3¢ conferindo\nHidratos de Carbono 588\ndos quais açúcares 1.28 biscoitos\nFibra 11g : !\nProteínas 148 Sopas e doces.\nSal 0g";
  const r = readNutrition(table);
  assert.deepEqual(r.values, { "energy-kcal_100g": 370, fat_100g: 6.5, "saturated-fat_100g": 1.3, carbohydrates_100g: 58, sugars_100g: 1.2, fiber_100g: 11, proteins_100g: 14, salt_100g: 0 });
  assert.deepEqual(r.unsure.sort(), ["carbohydrates_100g", "fat_100g", "proteins_100g", "sugars_100g"]);
  assert.equal(readIngredients("Ingrediente: Aveia Integral EE\nde produção biológica. — I o S Comercializado por").text, "Aveia Integral de produção biológica.");
});
t("labels saved by older versions are cleaned when shown", async () => {
  const { repairSavedLabel } = await import(APP + "label-reader.js");
  // The text a 0.15 version saved for the sesame paste (5600231105076): the whole label.
  const old = { ingredients: "NUTRITIONAL INFORMATION 4 Se 7 ONAL MW. A A: - 27836, rs\" €. 1195 o [Total Fats 603g mm |=! of which saturated| 95g = DA. Saturated fats: - 0 Polyunsaturated fats—.. [249g = ! i; 5 a_i Total Carbohydrates HI) of which sugars [109 f° j ES is 0 AT ~ =1 po Ingredients: e : : | \"am 100% SESAME seeds: (Non-EU) ground. Store in a cool, dry place. Best before: see lid. = | { Produced in Greece by: oo | prí urogreece Unipessoal. LDA = : | S o j Www.gregogal.com . | A: a9 oF SEM RECA | i: SLUTEN SEM VERN > y — a 3 r\"me .", nutrition: {} };
  const r = repairSavedLabel(old);
  assert.equal(r.ingredients, "100% SESAME seeds: (Non-EU) ground."); assert.equal(r.name, "Sesame seeds");
  assert.equal(repairSavedLabel({ ingredients: "Kcal 300 fat 12g www.x.com" }).ingredients, "", "no list: dropped, so the app asks for a new photo");
  assert.equal(repairSavedLabel({ ingredients: "oats, salt" }).ingredients, "oats, salt", "a clean list is kept");
});
t("bilingual labels: the English ingredient list, and brand from the label's web address", async () => {
  const { readIngredients, webBrand, brandFits } = await import(APP + "label-reader.js");
  // Real text read from Cristal rice vinegar (5607552295370), 6 Dec 2026.
  const t = "> Ingredientes: Vinagre de arroz, conservante (EZEU)\n9 Ingredients: Rice vinegar, preservatives (E220)\nontém Sulfitos Contains Sulphites\n\nroduzido e Engarrafado por: / Produced and Bottled b,";
  assert.deepEqual(readIngredients(t, { area: true }), { text: "Rice vinegar, preservatives (E220)", lang: "en" });
  assert.equal(webBrand(": à o Oeemm— WWW.Cristal. pt q"), "cristal");
  assert.equal(webBrand("info@searanatural.com"), "searanatural");
  assert.ok(brandFits("ISTAL", "cristal"), "a logo read in part still fits");
  assert.ok(!brandFits("ACIDEZ", "cristal"));
});
t("maker product sheets fill only what Open Food Facts is missing", async () => {
  const { fillFromExtra } = await import(APP + "usda.js");
  const extra = JSON.parse(fs.readFileSync(new URL("../data/extra.json", import.meta.url)));
  for (const [code, row] of Object.entries(extra)) assert.match(row.source_url, /^https:\/\//, code + " has a source");
  const beer = { code: "56090727", ingredients_text_pt: "Água, malte de cevada, lúpulo.", nutriments: { alcohol_100g: 5.2 } };
  assert.deepEqual(fillFromExtra(beer, extra["56090727"]), ["nutrition"]);
  assert.equal(beer.nutriments["energy-kcal_100g"], 40); assert.equal(beer.ingredients_text_pt, "Água, malte de cevada, lúpulo."); assert.match(beer.source_fill.url, /superbockgroup\.com/);
  const yog = { code: "5603722522970", nutriments: { sugars_100g: 4.9, "energy-kcal_100g": 66 } };
  assert.deepEqual(fillFromExtra(yog, extra["5603722522970"]), ["ingredients"]); assert.equal(yog.nutriments.sugars_100g, 4.9); assert.match(yog.ingredients_text_pt, /sucralose/);
  const full = { code: "x", ingredients_text: "a, b", nutriments: { sugars_100g: 1 } };
  assert.deepEqual(fillFromExtra(full, extra["56090727"]), []); assert.equal(full.source_fill, undefined);
  const shop = { code: "8410500031831", nutriments: { sugars_100g: 3.1 } };
  assert.deepEqual(fillFromExtra(shop, extra["8410500031831"]), ["ingredients"]); assert.equal(shop.source_fill.shop, "Auchan"); assert.match(shop.source_fill.url, /^https:\/\/www\.auchan\.pt\//);
  for (const [code, row] of Object.entries(extra)) if (row.fill) assert.ok(/^https:\/\//.test(row.source_url), "source for " + code);
});

t("regional versions: Coca-Cola and Fanta, USA vs Europe", async () => {
  const { detectVersion, versionLabel, prefixMarkets } = await import(APP + "versions.js");
  const D = JSON.parse(fs.readFileSync(new URL("../data/versions.json", import.meta.url)));
  const usCoke = fx["0049000028904"], euCoke = fx["5449000000996"], usFanta = fx["0049000014235"];
  // A European scanning American Coca-Cola: American version, high fructose corn syrup instead of sugar, with a sourced reason.
  let v = detectVersion(usCoke, "portugal", D);
  assert.equal(v.kind, "other"); assert.equal(versionLabel(v.market), "American version");
  assert.ok(v.diff.more.includes("hfcs") && v.diff.fewer.includes("sugar"));
  assert.ok(v.reasons.some((r) => r.id === "hfcs" && /^https:\/\//.test(r.src[1])));
  // An American scanning European Coca-Cola: European version.
  v = detectVersion(euCoke, "united-states", D);
  assert.equal(v.kind, "other"); assert.equal(versionLabel(v.market), "European version");
  // Each one in its own market: standard version, naming the others.
  v = detectVersion(euCoke, "portugal", D); assert.equal(v.kind, "standard"); assert.ok(v.others.some((o) => o.market === "us"));
  v = detectVersion(usCoke, "united-states", D); assert.equal(v.kind, "standard");
  // American Fanta in Portugal: colours that need an EU warning, and the reason says so.
  v = detectVersion(usFanta, "portugal", D);
  assert.equal(versionLabel(v.market), "American version"); assert.ok(v.diff.more.includes("E129"));
  assert.ok(v.reasons.some((r) => r.id === "southampton"));
  // Unknown product with titanium dioxide, scanned in the EU: made for another market. Not flagged in the USA.
  const tio2 = { code: "0000000000017", product_name: "Candy", brands: "Nobody", ingredients_text: "sugar, titanium dioxide", additives_tags: ["en:e171"] };
  assert.equal(detectVersion(tio2, "portugal", D).kind, "foreign");
  assert.equal(detectVersion(tio2, "united-states", D), null);
  // Plain products with no versions: nothing to say.
  assert.equal(detectVersion(fx["3274080005003"], "portugal", D), null);
  assert.deepEqual(prefixMarkets("5449000000996"), ["eu", "uk"]); assert.deepEqual(prefixMarkets("0049000028904"), ["us", "ca"]);
});

await chain;
console.log(`\n${n} tests passed`);
