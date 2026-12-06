// Checks on the data before we score it. Measured on 6 December 2026 (research/db-assessment-2026-12-06):
// about 1 in 20 typed ingredient lists and 1 in 10 photo-read lists carry text that is not part of the list,
// and 6% of Portuguese nutrition tables contradict themselves. Pure functions, no network.
import { detectAdditives } from "./additives.js";

const HEAD = /(ingredientes|ingredients|ingr[ée]dients|ingredienti|zutaten|ingredi[ëe]nten|ingredienser|sk[łl]adniki)\s*[:：]\s*/gi;
// Label text that follows an ingredient list. Allergen lines ("may contain traces of") are kept: they matter.
const AFTER = new RegExp([
  "informa[cç][aã]o nutricional", "declara[cç][aã]o nutricional", "valores? (nutricionais|nutricional|m[ée]dios|energ[ée]ticos?)", "informaci[oó]n nutricional",
  "nutrition(al)? (information|declaration|facts|values)", "valeurs? nutritionnelles", "n[äa]hrwert", "valori nutrizionali",
  "\\bconservar\\b", "\\bconservaç[aã]o\\b", "\\bconservaci[oó]n\\b", "ap[óo]s abertura", "depois de aberto", "una vez abierto", "once opened", "store in", "keep (refrigerated|in a)", "à conserver",
  "consumir (de prefer[êe]ncia|preferentemente|at[ée])", "best before", "à consommer", "mindestens haltbar", "\\bvalidade\\b", "\\blote\\b",
  "modo de (prepara|empleo|uso|utiliza)", "con?sel[hj]os de (prepara|utiliza)", "\\bprepara[cç][aã]o\\s*:", "instru[cç][oõ]es", "instrucciones", "cooking instructions", "sugest[aã]o de",
  "peso (l[ií]quido|neto|escorrido)", "net weight", "poids net", "embalado em", "envasado en",
  "distribu[ií]do por", "fabricado (por|para)", "produzido (por|para)", "producido (por|para)", "elaborado por", "manufactured (by|for)", "produced (by|for)",
  "servi[cç]o de (apoio|informa[cç][aã]o)", "apoio ao (cliente|consumidor)", "linha de apoio", "www\\.", "https?:", "\\S+@\\S+\\.\\w{2,}",
  "\\bpor 100 ?(g|ml)\\b", "\\bper 100 ?(g|ml)\\b", "\\bpour 100 ?(g|ml)\\b", "\\d\\s*k(j|cal)\\b", "\\benergia\\b\\s*[:\\d]", "\\benergy\\b\\s*[:\\d]",
  "dose de refer[êe]ncia", "reference intake", "ecoponto",
].join("|"), "i");
const COOKING = /\b(retir[ae]r?|coloque|colocar|cozinh[ae]r?|descongel\w+|aque[çc]a|pr[ée]-?aque\w+|misture|junte|mexendo|leve a|frigideira|tacho|microondas|micro-ondas|preheat|stir|bake|simmer|minutos|minutes|colheres?|tablespoons?)\b/gi;
const ENT = { "&quot;": '"', "&amp;": "&", "&lt;": "<", "&gt;": ">", "&#39;": "'", "&nbsp;": " " };

// Returns { text, cut, doubt }. cut: we removed text that is not part of the list. doubt: why the list looks
// wrong ("table", "instructions", "not-a-list"), or null. A single ingredient ("Durum wheat semolina.") is fine.
export function cleanList(raw) {
  const orig = String(raw || "").replace(/&(quot|amp|lt|gt|#39|nbsp);/g, (m) => ENT[m]).replace(/\s+/g, " ").trim();
  if (!orig) return { text: "", cut: false, doubt: null };
  let t = orig;
  // "Fresh spreadable cheese. Ingredients: milk, cream" -> keep what follows the heading.
  const heads = [...t.matchAll(HEAD)];
  if (heads.length) {
    const h = heads[0];
    if (h.index + h[0].length < t.length - 3) t = t.slice(h.index + h[0].length);
    // The same list again in another language: keep the first.
    const again = [...t.matchAll(HEAD)].find((m) => m.index > 15);
    if (again) t = t.slice(0, again.index);
  }
  const stop = t.slice(12).search(AFTER);
  if (stop >= 0) t = t.slice(0, 12 + stop);
  t = t.replace(/[\s,;:(\-–/|*]+$/, "").trim();
  if (t && !/[.)\]%*]$/.test(t) && /[.]$/.test(orig) && t === orig.slice(0, t.length) && t.length === orig.length - 1) t = orig;
  let doubt = null;
  const seps = (t.match(/[,;]/g) || []).length;
  const nums = (t.replace(/\bE[\s-]?\d{3,4}[a-z]?\b/gi, "").replace(/\d+([.,]\d+)?\s*%/g, "").match(/\d+([.,]\d+)?/g) || []).length;
  const cook = new Set((t.match(COOKING) || []).map((w) => w.toLowerCase())).size;
  if (t.length < 3) doubt = "not-a-list";
  else if (nums >= 8 && nums > seps) doubt = "table";
  else if (cook >= 2 && cook * 3 > seps) doubt = "instructions";
  // Long text with no commas: pack-front wording ("PACK ECONÓMICO 2+1 ... NUTRI-SCORE") rather than a list.
  else if (seps === 0 && t.length > 90 && (nums >= 3 || t.replace(/[^A-ZÀ-Ý]/g, "").length > t.replace(/[^a-zà-ÿ]/g, "").length)) doubt = "not-a-list";
  return { text: t, cut: orig.length - t.length > 15, doubt };
}

const num = (v) => (v === "" || v == null || isNaN(Number(v)) ? null : Number(v));
// Finds values in a nutrition table that cannot all be true. Returns { problems: [short phrases], kcal }.
// kcal is the energy we trust when kJ and kcal disagree (the one that fits the fat, carbohydrate and protein).
export function nutritionCheck(n = {}) {
  const fat = num(n.fat_100g), sat = num(n["saturated-fat_100g"]), carb = num(n.carbohydrates_100g), sugar = num(n.sugars_100g),
    fiber = num(n.fiber_100g), prot = num(n.proteins_100g), salt = num(n.salt_100g), alc = num(n.alcohol_100g);
  const kj = num(n["energy-kj_100g"]);
  let kcal = num(n["energy-kcal_100g"]);
  const problems = [];
  if (fat != null && sat != null && sat > fat + 0.11) problems.push("saturated fat is higher than total fat");
  if (carb != null && sugar != null && sugar > carb + 0.11) problems.push("sugars are higher than total carbohydrates");
  const solids = (fat || 0) + (carb || 0) + (prot || 0) + (fiber || 0) + (salt || 0);
  if (solids > 105) problems.push("fat, carbohydrates and protein add up to more than 100 g");
  const est = fat != null && carb != null && prot != null ? 9 * fat + 4 * carb + 4 * prot + 2 * (fiber || 0) + 7 * (alc || 0) : null;
  const far = (a, b) => Math.abs(a - b) > Math.max(40, 0.25 * b);
  let fixed = null;
  if (kcal != null && kj != null && kcal > 0 && Math.abs(kj / kcal - 4.184) > 0.5) {
    const fromKj = kj / 4.184;
    // Which of the two fits the rest of the table? With nothing to compare against, we can only say they disagree.
    if (est != null && !far(est, fromKj) && far(est, kcal)) fixed = Math.round(fromKj);
    else if (est != null && !far(est, kcal)) fixed = kcal;
    else if (est != null && !far(est, kj)) fixed = Math.round(kj); // kcal typed into the kJ box too
    problems.push("energy in kJ and in kcal do not match");
    if (fixed != null) kcal = fixed;
  }
  if (kcal != null && kcal > 905) problems.push("energy is higher than pure fat (900 kcal)");
  else if (kcal != null && est != null && fixed == null && far(est, kcal)) problems.push("energy does not match the fat, carbohydrates and protein");
  return { problems, kcal: fixed };
}

const INGR_KEYS = (p) => Object.keys(p).filter((k) => /^ingredients_text(_[a-z]{2})?$/.test(k) && p[k]);
// Runs both checks on a product and records the result in p.quality. Text that is clearly not an ingredient
// list is moved to p.ingredients_rejected, so the pack photos are tried instead. Safe to call twice.
export function tidyProduct(p) {
  if (!p) return p;
  const q = { cut: false, doubt: null, nutrition: [] };
  for (const k of [...INGR_KEYS(p), "ingredients_from_photo"]) {
    if (!p[k] || (k === "ingredients_from_photo" && p.ingredients_by_user)) continue;
    const c = cleanList(p[k]);
    if (c.doubt && k !== "ingredients_from_photo") { p.ingredients_rejected = p.ingredients_rejected || p[k]; q.doubt = q.doubt || c.doubt; delete p[k]; continue; }
    if (c.doubt) { delete p.ingredients_from_photo; delete p.ingredients_photo; continue; } // a recipe or other pack text, not the list
    if (c.cut && c.text) { p[k] = c.text; q.cut = true; }
  }
  if (p.ingredients_rejected && !q.doubt) q.doubt = "not-a-list";
  const nc = nutritionCheck(p.nutriments || {});
  q.nutrition = nc.problems;
  if (nc.kcal != null && p.nutriments) { q.kcal_was = p.nutriments["energy-kcal_100g"]; p.nutriments["energy-kcal_100g"] = nc.kcal; }
  p.quality = q;
  return p;
}

const codes = (text) => new Set(detectAdditives([text]).map((a) => a.code.replace(/^(E\d+).*/, "$1")));
const wordsOf = (s) => new Set((s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().match(/[a-z]{4,}/g) || []));
// Compares the typed list with the list read from a pack photo (same language). OCR letters are unreliable, so we
// do not compare wording: we compare the additives each one names. Returns null when the two can't be compared,
// else { same, onlyPhoto: [codes], onlyTyped: [codes] }. Tested on 277 Portuguese pairs: an additive missing from
// the photo text is usually a reading error, so only onlyPhoto is worth showing (6 of 193 comparable pairs).
export function compareLists(typed, photo) {
  const a = cleanList(typed), b = cleanList(photo);
  if (a.doubt || b.doubt || a.text.length < 30 || b.text.length < 30) return null;
  // The photo text must be the same product's list and roughly whole: most of its words appear in the typed list.
  const wa = wordsOf(a.text), wb = wordsOf(b.text);
  if (wa.size < 4 || wb.size < 4) return null;
  let shared = 0; for (const w of wb) if (wa.has(w)) shared++;
  if (shared / wb.size < 0.6 || shared / wa.size < 0.6) return null;
  const ca = codes(a.text), cb = codes(b.text);
  const onlyPhoto = [...cb].filter((c) => !ca.has(c)), onlyTyped = [...ca].filter((c) => !cb.has(c));
  return { same: !onlyPhoto.length && !onlyTyped.length, onlyPhoto, onlyTyped };
}
