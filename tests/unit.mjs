// Real pass/fail tests for the scoring engine and contaminant notes. Run: node tests/unit.mjs (from the app's parent folder)
import assert from "node:assert/strict";
import fs from "node:fs";
const APP = process.env.APP || new URL("../js/", import.meta.url).pathname;
const { scoreProduct, validBarcode, lookupAdditive } = await import(APP + "scoring.js");
const { contaminantNotes } = await import(APP + "contaminants.js");
const fx = JSON.parse(fs.readFileSync(new URL("./fixtures.json", import.meta.url)));
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };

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
console.log(`\n${n} tests passed`);
