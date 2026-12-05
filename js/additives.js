// Additive lookup and detection. Combines our own concern levels (data.js) with the Open Food Facts
// additives taxonomy (names in 7 languages, functions, EU safety evaluations) and our notes (knowledge.js).
import { ADDITIVES, LOW_NAMES } from "./data.js";
import { ADDITIVE_INFO, ADDITIVE_NAMES } from "./additives-data.js";
import { CLASS_TEXT, ADDITIVE_NOTES } from "./knowledge.js";

// Same rule as tools/build-data.mjs: lower case, no accents, single spaces, each word singular.
export const norm = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
  .split(" ").map((w) => (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w)).join(" ");

// EFSA OpenFoodTox 3.0 values per E-number (data/additives-efsa.json), loaded by the app.
let TOX = null;
export function setAdditivesEfsa(x) { if (x) TOX = x.additives || x; }

const baseOf = (code) => code.match(/^E\d+/)?.[0] || code;

// "en:e322i" -> full description of the additive.
export function lookupAdditive(tag) {
  const code = String(tag).replace(/^[a-z]{2}:/, "").toUpperCase().replace(/[()\s-]/g, "");
  const base = baseOf(code);
  const mine = ADDITIVES[code] || ADDITIVES[base];
  const info = ADDITIVE_INFO[code] || ADDITIVE_INFO[base] || {};
  const name = (mine && mine[0]) || LOW_NAMES[code] || LOW_NAMES[base] || info.n || null;
  const level = mine ? mine[1] : "low";
  const why = mine ? mine[2] : "No known concern at normal intake.";
  const classes = info.c || (ADDITIVE_INFO[base] || {}).c || [];
  const efsa = info.efsa || (ADDITIVE_INFO[base] || {}).efsa || null;
  const notes = ADDITIVE_NOTES[code] || ADDITIVE_NOTES[base] || null;
  return {
    code, base, name, level, why, classes,
    role: classes.map((c) => CLASS_TEXT[c]).filter(Boolean),
    efsa, tox: TOX ? TOX[code] || TOX[base] || null : null, wiki: info.wp || (ADDITIVE_INFO[base] || {}).wp || null,
    vegan: info.vg || null, allergen: notes?.allergen || null, from: notes?.from || null,
    note: notes?.note || null, noteSrc: notes?.src || [],
  };
}

// Short role for a label: "preservative", "gelling agent".
export function roleWord(a) {
  return a.classes.slice(0, 3).map((c) => (CLASS_TEXT[c] || c.replace(/-/g, " ")).split(":")[0]).join(" / ");
}

let nameRe = null;
function getNameRe() {
  if (nameRe) return nameRe;
  const keys = Object.keys(ADDITIVE_NAMES).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  nameRe = new RegExp(`(?:^| )(${keys.join("|")})(?= |$)`, "g");
  return nameRe;
}

// Finds additives written in an ingredient list, by E-number or by name, in any of 7 languages.
// Returns [{ code, found }] where found is the matched text.
export function detectAdditives(texts) {
  const out = new Map();
  for (const raw of texts) {
    if (!raw) continue;
    for (const m of String(raw).matchAll(/\bE[\s-]?(\d{3,4})(?:\s?([a-f])\b|\s?\(?(i{1,3}|iv|v)\)?(?![a-z]))?/gi)) {
      const code = ("E" + m[1] + (m[2] || "")).toUpperCase();
      const known = ADDITIVE_INFO[code] ? code : ADDITIVE_INFO["E" + m[1]] ? "E" + m[1] : null;
      if (known && !out.has(baseOf(known))) out.set(baseOf(known), { code: known, found: m[0].trim() });
    }
    const t = " " + norm(raw) + " ";
    const re = getNameRe();
    re.lastIndex = 0;
    for (const m of t.matchAll(re)) {
      const code = ADDITIVE_NAMES[m[1]];
      if (code && !out.has(baseOf(code))) out.set(baseOf(code), { code, found: m[1] });
    }
  }
  return [...out.values()];
}
