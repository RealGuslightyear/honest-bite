// "Good to know" notes: contaminants that a TYPE of food can carry, from the Honest Bite toxicants study.
// Information only. These notes never change the score (how they should affect it is still an open decision).
import { TOXICANTS } from "./toxicants-data.js";
import { isOrganic } from "./scoring.js";

const slug = (t) => String(t).replace(/^[a-z]{2}:/, "").toLowerCase();
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Tag match on whole hyphen-separated words, allowing plurals: "dark-chocolate" matches "en:dark-chocolates".
export function tagMatches(tags, key) {
  const k = escRe(key.toLowerCase());
  const plural = key.endsWith("y") ? `|${escRe(key.slice(0, -1))}ies` : "";
  const re = new RegExp(`(^|-)(${k}(s|es)?${plural})(-|$)`);
  return (tags || []).some((t) => re.test(slug(t)));
}
// Ingredient text match on whole words, allowing plurals.
function textMatches(text, key) {
  return new RegExp(`\\b${escRe(key.toLowerCase())}(s|es)?\\b`, "i").test(text);
}
const ORIGIN = { US: "united-states", CA: "canada", AU: "australia" };
const EXEMPT_LABEL = { organic: null };
// These are covered by the score panels (GMO, organic, pesticides), not repeated as notes.
const SHOWN_ELSEWHERE = new Set(["gmo", "organic", "pesticide_residues_general"]);

// Which records are most relevant for a profile (pregnancy, children).
const FOR_PREGNANT = new Set(["methylmercury", "lead", "arsenic"]);
const FOR_KIDS = new Set(["methylmercury", "lead", "arsenic", "cadmium", "acrylamide"]);

export function gradeLetter(grade) { return (String(grade).match(/[A-E]/) || ["?"])[0]; }

export function contaminantNotes(p, profile = {}) {
  const text = `${p.ingredients_text_en || ""} ${p.ingredients_text || ""}`.toLowerCase();
  const cats = p.categories_tags || [];
  const labels = p.labels_tags || [];
  const notes = [];
  for (const r of TOXICANTS.records) {
    if (!r.message || SHOWN_ELSEWHERE.has(r.id)) continue;
    const t = r.triggers || {};
    // Exemptions such as organic, "raised without antibiotics", "no added hormones".
    const exempt = (t.labels_exempt || []).some((l) => (l in EXEMPT_LABEL ? isOrganic(p) : tagMatches(labels, l)));
    if (exempt) continue;
    const reasons = [];
    for (const c of t.categories || []) if (tagMatches(cats, c)) { reasons.push(c.replace(/-/g, " ")); break; }
    for (const i of t.ingredients || []) if (textMatches(text, i)) { reasons.push(i); break; }
    for (const k of t.packaging || []) if (tagMatches(p.packaging_tags, k) || textMatches(String(p.packaging || ""), k)) { reasons.push(`${k} packaging`); break; }
    if (!reasons.length) continue;
    // Origin-based records (e.g. hormone-treated beef) only apply when the product says where it comes from.
    if (t.origin?.length) {
      const origins = (p.origins_tags || []).map(slug);
      if (!t.origin.some((o) => origins.some((x) => x.includes(ORIGIN[o] || o.toLowerCase())))) continue;
    }
    const forYou = (profile.pregnant && FOR_PREGNANT.has(r.id)) || (profile.kids && FOR_KIDS.has(r.id));
    notes.push({
      id: r.id, name: r.name, message: r.message, grade: r.grade, letter: gradeLetter(r.grade),
      gradeLabel: TOXICANTS.grades[gradeLetter(r.grade)] || "", eu: r.eu, us: r.us, because: reasons[0], forYou,
      refs: r.refs.map((n) => ({ n, text: TOXICANTS.refs[n] })).filter((x) => x.text),
    });
  }
  // Most relevant first: for-you, then strongest evidence.
  return notes.sort((a, b) => (b.forYou - a.forYou) || a.letter.localeCompare(b.letter));
}

export const TOXICANTS_AS_OF = TOXICANTS.as_of;
