// Reads a photo of a food label on the phone (Tesseract OCR, Apache 2.0, in vendor/tesseract). Nothing is uploaded:
// the photo and the text stay on the phone unless the person chooses to send a report.
import { ingredientsFromText } from "./photo-text.js";

const BASE = "vendor/tesseract/";
const COUNTRY_LANG = { portugal: "por", brazil: "por", spain: "spa", mexico: "spa", argentina: "spa", france: "fra", belgium: "fra",
  switzerland: "deu", germany: "deu", austria: "deu", italy: "ita" };
export const ocrLangs = (country) => ["eng", COUNTRY_LANG[country]].filter(Boolean).join("+");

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

// Phone photos are huge; about 2000 px on the long side reads just as well and much faster.
async function shrink(file, max = 2000) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close && bmp.close();
  return c;
}

export async function readLabel(file, country, onProgress = () => {}) {
  const T = await loadLib();
  const img = await shrink(file);
  const worker = await T.createWorker(ocrLangs(country), 1, {
    workerPath: BASE + "worker.min.js", corePath: BASE, langPath: BASE + "lang", gzip: true,
    logger: (m) => { if (m.status === "recognizing text") onProgress(m.progress); },
  });
  try {
    const { data } = await worker.recognize(img);
    return data.text || "";
  } finally { await worker.terminate(); }
}

// Ingredient list from the read text: the part after "Ingredients:" (any of 8 languages), else the whole text tidied.
export function ingredientsFromLabel(text) {
  const hit = ingredientsFromText(text);
  if (hit) return hit.text;
  return String(text || "").replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim();
}

// Nutrition table: the first number after each nutrient name is the "per 100 g / 100 ml" column on EU labels.
const NUM = "(\\d+(?:[.,]\\d+)?)";
const ROWS = [
  ["saturated-fat_100g", /satura|gesättigt|gesattigt|verzadigd/i],
  ["sugars_100g", /a[çc][uú]car|az[uú]car|sugar|sucre|zucker|zuccher|suiker/i],
  ["fiber_100g", /fibr|fiber|ballaststoff|vezel/i],
  ["proteins_100g", /prote[ií]n|eiwei|eiwit/i],
  ["salt_100g", /\b(sal|salt|sel|salz|sale|zout)\b/i],
  ["carbohydrates_100g", /hidratos|carbohidrat|carbohydrate|glucide|kohlenhydrat|carboidrat|koolhydra/i],
  ["fat_100g", /l[ií]pid|gordura|grasa|\bfat\b|mati[eè]res? grasses|\bfett\b|grassi|\bvet(ten)?\b/i],
];
export function nutritionFromLabel(text) {
  const n = {};
  for (const raw of String(text || "").split(/\n/)) {
    const line = raw.replace(/[|]/g, " ");
    if (/kcal/i.test(line) && n["energy-kcal_100g"] == null) {
      const m = line.match(new RegExp(NUM + "\\s*kcal", "i"));
      if (m) n["energy-kcal_100g"] = parseFloat(m[1].replace(",", "."));
      continue;
    }
    for (const [k, re] of ROWS) {
      if (!re.test(line) || n[k] != null) continue;
      const after = line.slice(line.search(re));
      const m = after.match(new RegExp(NUM + "\\s*(m?g)\\b", "i")) || after.match(new RegExp("\\s" + NUM));
      if (m) { let v = parseFloat(m[1].replace(",", ".")); if (/^mg$/i.test(m[2] || "")) v /= 1000; if (v < 100) n[k] = v; }
      break; // one nutrient per line ("of which saturates" must not also count as fat)
    }
  }
  return n;
}
