// For products with no category in the database (more than half of them), guess the type of product from its name
// and brand, using which words go with which categories across 2 million European products (tools/build-categories.py).
// Then use what is typical for that type: nutrition, how processed it usually is, how many additives it usually lists.
import { norm } from "./additives.js";

let modelP = null, typicalP = null;
const load = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
export const loadNameModel = () => modelP || (modelP = load("data/name-cats.json").then((m) => m || ((modelP = null), null)));
export const loadCatTypical = () => typicalP || (typicalP = load("data/cat-typical.json").then((m) => m || ((typicalP = null), null)));

const STOP = new Set("the and with for des aux les une con del los las com dos das sem sans avec par pour von mit und der die fur van het een met per della alla allo dei gli".split(" "));
// Same word rules as the build script: accents off, words of 3+ letters, a plural "s" dropped on longer words.
export const nameWords = (s) => [...new Set(norm(String(s || "")).split(/[^a-z]+/)
  .filter((w) => w.length >= 3)
  .map((w) => (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
  .filter((w) => !STOP.has(w)))];
const slug = (s) => norm(String(s || "")).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Returns { tags: ["en:beverages", ..., "en:beers"] (broad to specific), sure } or null.
// sure (0..1) is how strong the chosen type is compared with the strongest broad type.
export function guessCategory(model, name, brands) {
  if (!model || !name) return null;
  const toks = nameWords(name);
  const b = slug(String(brands || "").split(",")[0]);
  if (b) toks.push("@" + b);
  const score = new Map();
  let used = 0;
  for (const w of toks) {
    const e = model.words[w];
    if (!e) continue;
    used++;
    // A word that points to "beers" also points to "alcoholic drinks" and "drinks".
    const mine = new Map();
    for (let i = 1; i < e.length; i++) {
      const [c, p] = e[i];
      for (const x of [c, ...(model.parents[c] || [])]) mine.set(x, Math.max(mine.get(x) || 0, p));
    }
    for (const [c, p] of mine) score.set(c, (score.get(c) || 0) + e[0] * p);
  }
  if (!used) return null;
  let best = 0;
  for (const s of score.values()) best = Math.max(best, s);
  if (best < 2) return null;
  // The most specific type that scores close to the best one.
  let spec = null;
  for (const [c, s] of score) if (s >= best * 0.6 && (spec == null || model.size[c] < model.size[spec])) spec = c;
  const chain = [spec, ...(model.parents[spec] || [])].sort((a, b) => model.size[b] - model.size[a]);
  return { tags: chain.map((c) => "en:" + model.cats[c]), sure: Math.round((score.get(spec) / best) * 100) / 100 };
}
