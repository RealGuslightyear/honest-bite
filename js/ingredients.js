// Shows the ingredient list in the app's language (English for now).
// Order: 1) the database's own text in that language, 2) the database's ingredient names (its taxonomy has
// them in many languages), 3) machine translation, clearly labelled, with the original one tap away.
import { lookupAdditive } from "./additives.js";

export const APP_LANG = "en";
const LANG_NAMES = { en: "English", pt: "Portuguese", es: "Spanish", fr: "French", de: "German", it: "Italian", nl: "Dutch" };
export function langName(code) {
  if (LANG_NAMES[code]) return LANG_NAMES[code];
  try { return new Intl.DisplayNames(["en"], { type: "language" }).of(code) || code; } catch { return code; }
}

const human = (id) => id.replace(/^[a-z]{2}:/, "").replace(/-/g, " ");
// Builds "Sweetened condensed milk, glucose syrup, acidity regulator (sodium citrates (E331))" from the database's
// parsed ingredients. Returns null if any ingredient has no English name.
function fromNames(list, lang) {
  if (!Array.isArray(list) || !list.length) return null;
  const parts = [];
  for (const ing of list) {
    const id = String(ing.id || "");
    if (!id.startsWith(lang + ":")) return null;
    let name;
    if (/^[a-z]{2}:e\d{3,4}[a-z]*$/i.test(id)) {
      const a = lookupAdditive(id);
      name = a.name ? `${a.name.toLowerCase()} (${a.code})` : a.code;
    } else name = human(id);
    if (ing.ingredients) {
      const sub = fromNames(ing.ingredients, lang);
      if (sub == null) return null;
      name += ` (${sub})`;
    }
    if (ing.percent != null && !isNaN(Number(ing.percent))) name += ` ${Math.round(Number(ing.percent) * 10) / 10}%`;
    parts.push(name);
  }
  return parts.join(", ");
}

// What to show, before any translation. kind: "label" (written in the app language), "names", "translate".
export function ingredientsPlan(p, lang = APP_LANG) {
  const own = (p["ingredients_text_" + lang] || "").trim();
  if (own) return { kind: "label", text: own, lang };
  // Read from a photo of the label (see photo-text.js): shown as such, and translated if needed.
  if (p.ingredients_from_photo && !(p.ingredients_text || "").trim() && !Object.keys(p).some((k) => /^ingredients_text_[a-z]{2}$/.test(k) && p[k])) {
    const ol = p.ingredients_from_photo_lang || "";
    if (ol === lang) return { kind: "label", text: p.ingredients_from_photo, lang, photo: true };
    return { kind: "translate", original: p.ingredients_from_photo, origLang: ol, photo: true };
  }
  const origLang = p.ingredients_lc || p.lang || "";
  const original = (p.ingredients_text || "").trim() || Object.keys(p).filter((k) => /^ingredients_text_[a-z]{2}$/.test(k) && p[k]).map((k) => p[k])[0] || "";
  if (!original && !p.ingredients) return null;
  if (origLang === lang && original) return { kind: "label", text: original, lang };
  const names = fromNames(p.ingredients, lang);
  if (names) return { kind: "names", text: names[0].toUpperCase() + names.slice(1) + ".", original, origLang };
  if (!original) return null;
  return { kind: "translate", original, origLang };
}

// Free machine translation (MyMemory, 500 characters per request, a few thousand a day without an account).
// Only the ingredient text or product name is sent, nothing about the person. Results are kept on the phone.
const TR_URL = "https://api.mymemory.translated.net/get";
export async function translate(text, from, to = APP_LANG, { cacheGet, cacheSet, timeout = 9000 } = {}) {
  const key = `tr.${from}.${to}.${text.length}.${hash(text)}`;
  const hit = cacheGet && (await cacheGet(key));
  if (hit) return hit;
  const chunks = [];
  let cur = "";
  for (const piece of text.split(/(?<=[,;.])\s+/)) {
    if ((cur + " " + piece).length > 450 && cur) { chunks.push(cur); cur = piece; } else cur = cur ? cur + " " + piece : piece;
  }
  if (cur) chunks.push(cur);
  const out = [];
  for (const c of chunks) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await fetch(`${TR_URL}?q=${encodeURIComponent(c)}&langpair=${encodeURIComponent(from || "autodetect")}|${to}`, { signal: ctl.signal });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const j = await res.json();
      const t = j?.responseData?.translatedText;
      if (!t || Number(j.responseStatus) !== 200 || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(t)) throw new Error("no translation");
      out.push(t);
    } finally { clearTimeout(timer); }
  }
  const result = out.join(" ");
  if (cacheSet) cacheSet(key, result);
  return result;
}
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
