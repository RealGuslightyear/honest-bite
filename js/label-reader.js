// Reads a photo of a food label on the phone (Tesseract OCR, Apache 2.0, in vendor/tesseract). Nothing is uploaded:
// the photo and the text stay on the phone unless the person chooses to send a report.
import { ingredientsFromText } from "./photo-text.js";

const BASE = "vendor/tesseract/";
const COUNTRY_LANG = { portugal: "por", brazil: "por", spain: "spa", mexico: "spa", argentina: "spa", france: "fra", belgium: "fra",
  switzerland: "deu", germany: "deu", austria: "deu", italy: "ita" };
export const ocrLangs = (country) => ["eng", COUNTRY_LANG[country]].filter(Boolean).join("+");
// When the shopper's country gives no label language, the barcode's GS1 prefix usually tells where it was registered.
const PREFIX = [[/^560/, "portugal"], [/^789/, "brazil"], [/^84/, "spain"], [/^3[0-7]/, "france"], [/^4[0-4]/, "germany"], [/^9001|^90/, "austria"], [/^8[0-3]/, "italy"]];
export function labelCountry(country, code) {
  if (COUNTRY_LANG[country]) return country;
  const c = String(code || "").replace(/^0+(?=\d{12})/, "");
  return c.length >= 12 ? (PREFIX.find(([re]) => re.test(c)) || [])[1] || country : country;
}

let libP = null;
function loadLib() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  return libP || (libP = new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = BASE + "tesseract.min.js";
    s.onload = () => res(window.Tesseract);
    s.onerror = () => { libP = null; rej(new Error("Couldn't load the label reader")); };
    document.head.appendChild(s);
  }));
}

const draw = (bmp, [x, y, w, h], k) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d");
  g.drawImage(bmp, x, y, w, h, 0, 0, c.width, c.height);
  // Grey and full contrast: shop lighting and glossy packs read better this way.
  try {
    const im = g.getImageData(0, 0, c.width, c.height), d = im.data, hist = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) { const v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0; d[i] = v; hist[v]++; }
    let lo = 0, hi = 255, acc = 0; const cut = (d.length / 4) * 0.01;
    while (lo < 255 && (acc += hist[lo]) < cut) lo++;
    acc = 0; while (hi > 0 && (acc += hist[hi]) < cut) hi--;
    const m = hi > lo ? 255 / (hi - lo) : 1;
    for (let i = 0; i < d.length; i += 4) { const v = Math.max(0, Math.min(255, (d[i] - lo) * m)); d[i] = d[i + 1] = d[i + 2] = v; }
    g.putImageData(im, 0, 0);
  } catch {}
  return c;
};
const wordsOf = (data) => {
  const out = [];
  for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const w of l.words || []) out.push(w);
  return out;
};
// Words that look like real words: 3+ letters with a vowel, no digits.
const realWords = (t) => (String(t).match(/\p{L}{3,}/gu) || []).filter((w) => /[aeiouáéíóúâêôãõàèìòùäëïöüy]/i.test(w)).join("").length;
const ING_HEAD = /^[^\p{L}]{0,2}\p{L}{0,2}(ngred|ngr[eé]d|gredi|zutat|sk[łl]adnik)/iu;
const TABLE_HEAD = /^[^\p{L}]{0,2}(declara|nutri|informa[cç]|n[äa]hrwert|valeur|valor|energ|kcal)/i;

// Reads a label photo in two passes. A phone photo shows the whole pack, so its small print comes out too small to
// read well. Pass 1 reads the whole photo to find where the ingredient list and the nutrition table are. Pass 2 reads
// each of those parts again on its own, enlarged so its letters are about 32 pixels high (the size Tesseract reads best).
// Returns { text: whole photo, ingredients: text of the ingredient list area, table: text of the nutrition table area }.
// A photo turned by 90, 180 or 270 degrees, as a canvas (at most 3000 px on the long side).
function turned(img, deg) {
  const k = Math.min(1, 3000 / Math.max(img.width, img.height));
  const w = Math.round(img.width * k), h = Math.round(img.height * k);
  const c = document.createElement("canvas");
  c.width = deg % 180 ? h : w; c.height = deg % 180 ? w : h;
  const g = c.getContext("2d");
  g.translate(c.width / 2, c.height / 2); g.rotate((deg * Math.PI) / 180);
  g.drawImage(img, -w / 2, -h / 2, w, h);
  return c;
}
export async function readLabelParts(file, country, onProgress = () => {}) {
  const T = await loadLib();
  const photo = await createImageBitmap(file);
  let bmp = photo, W = bmp.width, H = bmp.height;
  let stage = 0, stages = 3;
  const worker = await T.createWorker(ocrLangs(country), 1, {
    workerPath: BASE + "worker.min.js", corePath: BASE, langPath: BASE + "lang", gzip: true,
    logger: (m) => { if (m.status === "recognizing text") onProgress(Math.min(1, (stage + m.progress) / stages)); },
  });
  try {
    const k1 = Math.min(1, 2000 / Math.max(W, H));
    let { data } = await worker.recognize(draw(bmp, [0, 0, W, H], k1), {}, { blocks: true });
    let words = wordsOf(data);
    // Photo taken upside down or sideways: no heading found, so try it turned, and keep the way that reads.
    const found = (ws) => ws.some((w) => ING_HEAD.test(w.text) || TABLE_HEAD.test(w.text));
    if (!found(words)) {
      for (const deg of [180, 90, 270]) {
        const c = turned(photo, deg);
        const kk = Math.min(1, 2000 / Math.max(c.width, c.height));
        const r = await worker.recognize(draw(c, [0, 0, c.width, c.height], kk), {}, { blocks: true });
        if (found(wordsOf(r.data))) { bmp = c; W = c.width; H = c.height; data = r.data; words = wordsOf(r.data); break; }
      }
    }
    const k1b = Math.min(1, 2000 / Math.max(W, H));
    const out = { text: data.text || "", ingredients: "", table: "" };
    // The area to read again: from the heading down, as wide as the clearly read words beside and below it.
    const area = (w, linesDown, fit) => {
      const lh = Math.max(8, (w.bbox.y1 - w.bbox.y0) / k1b);
      const x = Math.max(0, w.bbox.x0 / k1b - lh), y = Math.max(0, w.bbox.y0 / k1b - lh * 0.4);
      const yEnd = y + lh * linesDown;
      let right = w.bbox.x1 / k1b;
      for (const o of words) {
        const ox0 = o.bbox.x0 / k1b, oy0 = o.bbox.y0 / k1b;
        if (o.confidence >= 60 && oy0 >= y && oy0 <= yEnd && ox0 >= x && ox0 - right < lh * 4) right = Math.max(right, o.bbox.x1 / k1b);
      }
      const width = Math.min(W - x, fit ? Math.max(lh * 12, Math.min(lh * 40, right - x + lh)) : lh * 20);
      return [x, y, width, Math.min(H - y, lh * linesDown), Math.min(3, Math.max(0.25, 48 / lh))];
    };
    const ing = words.find((w) => ING_HEAD.test(w.text));
    const tab = words.filter((w) => TABLE_HEAD.test(w.text)).sort((a, b) => a.bbox.y0 - b.bbox.y0)[0];
    stages = 1 + (ing ? 1 : 0) + (tab ? 2 : 0);
    await worker.setParameters({ tessedit_pageseg_mode: "6" });
    const read = async (a, modes) => {
      const c = draw(bmp, a.slice(0, 4), a[4]);
      let t = "";
      for (const m of modes) { await worker.setParameters({ tessedit_pageseg_mode: m }); t += (t ? "\n" : "") + ((await worker.recognize(c)).data.text || ""); }
      let img = "";
      try { img = draw(bmp, a.slice(0, 4), Math.min(1, 700 / a[2])).toDataURL("image/jpeg", 0.7); } catch {}
      return [t, img];
    };
    // Ingredients: read at a fixed width and at the width of the text block; keep the reading with more real words.
    if (ing) {
      stage++;
      const a1 = area(ing, 9, false), a2 = area(ing, 9, true);
      let [t, img] = await read(a1, ["6"]);
      if (Math.abs(a2[2] - a1[2]) > a1[2] * 0.2) {
        const [t2, img2] = await read(a2, ["6"]);
        if (realWords(readIngredients(t2, { area: true }).text) > realWords(readIngredients(t, { area: true }).text)) { t = t2; img = img2; }
      }
      out.ingredients = t; out.ingredientsImg = img;
    }
    // Tables: wrinkles make each reading miss different rows, so read it two ways and keep both.
    if (tab) { stage++; [out.table, out.tableImg] = await read(area(tab, 16, false), ["6", "4"]); stage++; }
    return out;
  } finally { await worker.terminate(); photo.close && photo.close(); }
}

// Front of the pack: the biggest clearly read words are usually the product name; a short word in capitals, the brand.
export async function readFront(file, country, onProgress = () => {}) {
  const T = await loadLib();
  const bmp = await createImageBitmap(file);
  const worker = await T.createWorker(ocrLangs(country), 1, {
    workerPath: BASE + "worker.min.js", corePath: BASE, langPath: BASE + "lang", gzip: true,
    logger: (m) => { if (m.status === "recognizing text") onProgress(m.progress); },
  });
  try {
    for (const deg of [0, 180]) {
      const src = deg ? turned(bmp, deg) : bmp;
      const k = Math.min(1, 1200 / Math.max(src.width, src.height));
      const { data } = await worker.recognize(draw(src, [0, 0, src.width, src.height], k), {}, { blocks: true });
      const r = { text: data.text || "", ...frontLines(data) };
      if (r.name || deg) return r;
    }
  } finally { await worker.terminate(); bmp.close && bmp.close(); }
}
export function frontLines(data) {
  const lines = [];
  for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) {
    const words = (l.words || []).filter((w) => w.confidence >= 65 && /^\p{L}[\p{L}'’-]{1,}[.,]?$/u.test(w.text)).map((w) => w.text.replace(/[.,]$/, ""));
    if (words.some((w) => w.length >= 5)) lines.push({ text: words.join(" "), h: l.bbox.y1 - l.bbox.y0 });
  }
  lines.sort((a, b) => b.h - a.h);
  const cap = (t) => (t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase() : t);
  const brandLine = lines.find((l) => /^\p{Lu}{3,}( \p{Lu}{3,})?$/u.test(l.text));
  const nameLines = lines.filter((l) => l !== brandLine).slice(0, 1).map((l) => l.text.split(" ").map(cap).join(" "));
  return { name: nameLines.join(" ").slice(0, 60), brand: brandLine ? brandLine.text.split(" ").map(cap).join(" ") : "" };
}

export async function readLabel(file, country, onProgress = () => {}) {
  const r = await readLabelParts(file, country, onProgress);
  return r.text;
}

// Ingredient list from a phone photo of a label. Phone photos of curved packs read noisily, so we take only the
// ingredient list itself: the words after "Ingredients:" (8 languages) up to the next section (storage, best before,
// maker's address, nutrition table...), with stray symbols removed. Never the whole label: if no list is found, "".
const SECTION_END = /\b(store (in|at)|keep (in|refrigerated|cool)|once opened|best before|use by|produced (in|by)|made in|manufactured|packed (in|by|for)|distributed by|imported by|nutrition(al)?\b|energy\b|per 100 ?(g|ml)|kcal|www\.|https?:|e-?mail|tel[.:]|lot\b|lote\b|conservar|guardar|consumir de prefer|consumir antes|produzido|fabricado|embalado|distribu[ií]do|importado|valor(es)? (energ|nutri)|informa[cç][aã]o nutri|declara[cç][aã]o nutri|conserver|à consommer|fabriqué|à conserver|mindestens haltbar|hergestellt|kühl und trocken|conservare|prodotto (in|da)|da consumarsi)/i;
const FUZZY_END = ["conser", "consum", "prefer", "produz", "produc", "fabric", "embala", "valida", "alerge", "distri", "import", "guarda", "keepin", "stored"];
const near = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++d > 1) return false; return true; };
const JUNK = /[|=\[\]{}~_<>«»"“”‘’`^*#@\\]/g;
export function cleanIngredients(raw) {
  let t = String(raw || "").replace(/-\n/g, "").replace(/\s*\n\s*/g, " ");
  let end = t.search(SECTION_END);
  // Misread section words ("Prefervar", "Reduzido"): a word whose first 6 letters are 1 letter away from one of these.
  const re = /\p{L}{6,}/gu; let mm;
  while ((mm = re.exec(t)) && (end < 0 || mm.index < end)) {
    const w = mm[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (/^conserva(nt|dor)/.test(w)) continue; // "conservante" is an ingredient word (preservative)
    if (/^produ[cç]?(ao|ion|tion)/.test(w) && /^\s*(\p{L}{1,3}\s+)?(bio|org|eco)/iu.test(t.slice(mm.index + mm[0].length))) continue; // "de produção biológica" (organic)
    if (FUZZY_END.some((x) => near(w.slice(0, 6), x))) { end = mm.index; break; }
  }
  if (end >= 0) t = t.slice(0, end);
  // The list is one sentence: a full stop followed by a new sentence ends it (also when the next words are misread).
  const stop = t.slice(8).search(/\.\s+(?:[—–'’|=~_-]+\s*)*(?!(contains|cont[eé]m|pode|may|traces|vest[ií]gios|puede|peut|kann|pu[oò])\b)\p{Lu}/iu);
  if (stop >= 0) t = t.slice(0, stop + 9);
  t = t.replace(JUNK, " ").replace(/(^|\s)(\p{Lu})\2+(?=[\s,.]|$)/gu, " ").replace(/\s+([,.;:)])/g, "$1").replace(/\s{2,}/g, " ").trim();
  // OCR debris before the first real word: "e : : am 100% SESAME" -> "100% SESAME".
  const words = t.split(" ");
  let i = 0;
  while (i < words.length && !/^(\d+([.,]\d+)?%|\p{L}{3,}.*|\(\p{L}{3,}.*)$/u.test(words[i].replace(/^[^\p{L}\d(]+/u, ""))) i++;
  t = words.slice(i).join(" ").replace(/^[^\p{L}\d(]+/u, "").replace(/[\s,;:]+$/, "").trim();
  if (t && !/[.)]$/.test(t)) t = t.replace(/[.\s]+$/, "");
  return t.length >= 3 ? t.slice(0, 1500) : "";
}

const HEAD_RE = /(ingredientes?|ingredients?|ingr[ée]dients?|ingredienti|zutaten|ingredi[ëe]nten|ingredienser|sk[łl]adniki)\s*[:：.;]?/i;
// Returns { text, lang } ("" when no ingredient list could be found in the photo).
export function readIngredients(text, { area = false } = {}) {
  let src = String(text || "");
  // Text of the ingredient-list area: its first line is the heading, even when misread ("Ingredient : So").
  if (area && !HEAD_RE.test(src)) src = "Ingredients: " + src.split(/\n/).slice(1).join("\n");
  const m = src.match(HEAD_RE);
  if (m) {
    const t = cleanIngredients(src.slice(m.index + m[0].length));
    const hit = ingredientsFromText(src);
    if (t) return { text: t, lang: hit ? hit.lang : (/^ingredients$/i.test(m[1]) ? "en" : "") };
  }
  // No heading read: use the line block that looks most like a list (several commas, mostly letters).
  const best = src.split(/\n\s*\n/).map((b) => cleanIngredients(b))
    .filter((b) => (b.match(/,/g) || []).length >= 3 && (b.match(/\p{L}/gu) || []).length / b.length > 0.7)
    .sort((a, b) => (b.match(/,/g) || []).length - (a.match(/,/g) || []).length)[0];
  return { text: best || "", lang: "" };
}
export const ingredientsFromLabel = (text) => readIngredients(text).text;

// A name to suggest when the list is a single ingredient: "100% SESAME seeds (Non-EU) ground" -> "Sesame seeds".
export function nameFromIngredients(t) {
  if (!t || /,/.test(t)) return "";
  const n = t.replace(/^\d+([.,]\d+)?\s*%\s*/, "").split(/[(:.;]/)[0].trim().toLowerCase();
  return n.length >= 3 && n.length <= 40 ? n[0].toUpperCase() + n.slice(1) : "";
}

// Nutrition table: the first number after each nutrient name is the "per 100 g / 100 ml" column on EU labels.
// Wrinkled or curved tables often lose the decimal point ("60.3g" read as "603g") or read the "g" as a 9
// ("3.6g" as "369"). We repair what is impossible (more than 100 g in 100 g, saturates above fat, sugars above
// carbohydrates), check against the energy where we can, and mark every value we had to guess so the person checks it.
const ROWS = [
  ["saturated-fat_100g", /satura|gesättigt|gesattigt|verzadigd/i],
  ["sugars_100g", /a[çc][uú]car|az[uú]car|sugar|sucre|zucker|zuccher|suiker/i],
  ["fiber_100g", /fibr|fiber|ballaststoff|vezel/i],
  ["proteins_100g", /prote[ií]n|eiwei|eiwit/i],
  ["salt_100g", /\b(sal|salt|sel|salz|sale|zout)\b/i],
  ["carbohydrates_100g", /hidrat|carbo|boidrat|bohidrat|glucide|kohlenhydrat|koolhydra/i],
  ["fat_100g", /l[ií]p[ií]d|p[ií]d(os|es|i)\b|gordura|grasa|\bfat\b|mati[eè]res? grasses|\bfett\b|grassi|\bvet(ten)?\b/i],
];
// Possible values for a number as read: [value, sure].
function candidates(tok) {
  const t = tok.replace(",", ".").replace(/¢$/, "g"); // "1.3g" is often read as "1.3¢"
  const g = /\d\s*[gq]$/i.test(t);
  const digits = t.replace(/[^\d.]/g, "").replace(/\.$/, "");
  if (!/\d/.test(digits)) return [];
  const out = [];
  const push = (v, sure, odd) => { if (v <= 100 && !out.some((o) => o[0] === v)) out.push([v, sure, odd]); };
  if (digits.includes(".")) {
    const v = parseFloat(digits);
    // "6.5g" read as "6,58": a second decimal ending in 8 or 9 with no "g" is most likely the "g".
    if (!g && /\.\d[89]$/.test(digits)) { push(parseFloat(digits.slice(0, -1)), false); push(v, false, true); return out; }
    push(v, true); return out;
  }
  const v = parseInt(digits, 10);
  if (g && v <= 100) return [[v, true]];
  const add = (d) => {
    if (!d) return;
    if (d.length >= 2) push(parseFloat(d.slice(0, -1) + "." + d.slice(-1)), false);
    push(parseInt(d, 10), false);
  };
  add(digits);
  if (!g && digits.length >= 2 && /[89]$/.test(digits)) add(digits.slice(0, -1)); // the "g" read as 9 or 8
  return out;
}
const NUM = /\s(\d+(?:[.,]\d+)?\s*(?:m?g|q|9|¢)?)(?=\s|$)/i;
function tokenValues(tok) {
  if (/mg$/i.test(tok)) return [[parseFloat(tok.replace(",", ".")) / 1000, true]];
  return candidates(tok);
}
export function readNutrition(text) {
  const raw = {};
  let kcal = null, waiting = null;
  // Several readings of the same table may be joined: every reading of a row adds its candidates, and a
  // sure reading (a number with its "g") beats guesses.
  const note = (k, list) => {
    if (!list.length) return;
    const all = [...(raw[k] || [])];
    for (const c of list) { const i = all.findIndex((o) => o[0] === c[0]); if (i < 0) all.push(c); else if (c[1]) all[i] = c; }
    const sure = all.filter((c) => c[1]);
    raw[k] = sure.length ? sure.slice(0, 1) : all;
  };
  for (const line0 of String(text || "").split(/\n/)) {
    const line = line0.replace(/[|\[\]{}()‘’'"!—~«»]/g, " ");
    if (!line.trim()) continue;
    if (waiting) { // the value sits on the line below its name
      const m = line.match(/^\W*(\d+(?:[.,]\d+)?\s*(?:m?g|q|9|¢)?)\W*$/i);
      const k = waiting; waiting = null;
      if (m) { note(k, tokenValues(m[1])); continue; }
    }
    const e = line.match(/(\d{2,4})\s*k\s*[ce]?\s*a\s*[l1i]/i);
    if (e && kcal == null && /k\s*[ce]?a\s*[l1i]|energ/i.test(line)) { kcal = parseFloat(e[1]); continue; }
    for (const [k, re] of ROWS) {
      if (!re.test(line)) continue;
      const after = line.slice(line.search(re));
      const m = after.match(NUM) || after.match(/(\d+(?:[.,]\d+)?\s*m?g)\b/i);
      if (m) note(k, tokenValues(m[1]));
      else if (!/\d/.test(after)) waiting = k;
      break; // one nutrient per line ("of which saturates" must not also count as fat)
    }
  }
  // Choose: the sure reading, else the reading that fits the energy, else the one with a decimal (EU tables print one).
  const keys = Object.keys(raw);
  let best = null, bestErr = Infinity;
  const combos = (i, cur) => {
    if (i === keys.length) {
      const v = Object.fromEntries(keys.map((k, j) => [k, cur[j][0]]));
      if (v["saturated-fat_100g"] > (v.fat_100g ?? 100) || v.sugars_100g > (v.carbohydrates_100g ?? 100)) return;
      let err = cur.filter((c) => c[2]).length * 0.01; // labels rarely print two decimals
      if (kcal && v.fat_100g != null && v.carbohydrates_100g != null && v.proteins_100g != null)
        err += Math.abs(9 * v.fat_100g + 4 * v.carbohydrates_100g + 4 * v.proteins_100g + 2 * (v.fiber_100g || 0) - kcal) / kcal;
      if (err < bestErr) { bestErr = err; best = cur.slice(); }
      return;
    }
    for (const c of raw[keys[i]].slice(0, 6)) { cur.push(c); combos(i + 1, cur); cur.pop(); }
  };
  combos(0, []);
  const values = {}, unsure = [];
  if (kcal != null && kcal <= 900) values["energy-kcal_100g"] = kcal;
  (best || []).forEach((c, j) => { values[keys[j]] = c[0]; if (!c[1]) unsure.push(keys[j]); });
  return { values, unsure };
}
export const nutritionFromLabel = (text) => readNutrition(text).values;
// The ingredient list from a readLabelParts() result: the enlarged area reading or the whole-photo reading,
// whichever has more real words (the enlarged crop sometimes loses a line that the whole photo kept).
export function bestIngredients(r) {
  const a = r.ingredients ? readIngredients(r.ingredients, { area: true }) : { text: "" };
  const b = readIngredients(r.text);
  return realWords(b.text) > realWords(a.text) ? b : a.text ? a : b;
}
// Labels saved before 0.17.4 could hold the whole label text (nutrition table, address...) as the ingredient list.
// Clean them with today's rules; if no list can be found in it, drop it so the product asks for a new photo.
export function repairSavedLabel(u) {
  const out = { ...u };
  const t = String(u.ingredients || "");
  if (t && /ingr[eé]d|ingredi|zutat|nutri|kcal|energ|best before|consumir|conservar|www\.|produced|produzido/i.test(t)) {
    const r = readIngredients(t);
    out.ingredients = r.text;
    if (r.text && r.lang) out.lang = r.lang;
  }
  if (!out.name && out.ingredients) out.name = nameFromIngredients(out.ingredients) || "";
  return out;
}
