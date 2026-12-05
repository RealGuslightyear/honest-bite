// Basic foods with no barcode (fruit, vegetables, meat, fish, bread...) from official food composition tables.
// The data file is loaded the first time someone searches, then kept by the service worker for offline use.
import { norm } from "./additives.js";

let foodsP = null;
export const loadFoods = () => foodsP || (foodsP = fetch("data/foods.json").then((r) => (r.ok ? r.json() : null)).then(index).catch(() => { foodsP = null; return null; }));

function index(d) {
  if (!d) return null;
  d.byId = new Map();
  for (const r of d.foods) {
    const f = { id: r[0], src: r[0].split(":")[0], name: r[1], cat: r[2], v: r[3], ...(r[4] || {}) };
    f.en = norm(f.name).split(/[^a-z0-9]+/).filter(Boolean);
    f.words = f.o ? f.en.concat(norm(f.o).split(/[^a-z0-9]+/).filter(Boolean)) : f.en;
    d.byId.set(f.id, f);
  }
  d.sameOf = new Map();
  for (const [food, ids] of d.same) for (const id of ids) d.sameOf.set(id, { food, ids });
  return d;
}

export function foodValue(d, f, key) {
  const i = d.keys.indexOf(key);
  const qi = f.q ? f.q[i] : null;
  return { v: i < 0 ? null : f.v[i], q: qi == null ? null : d.quals[qi] };
}

const PREPARED = new Set(["dried", "dehydrated", "jam", "tart", "cake", "powder", "canned", "candied", "juice", "flake", "pudding", "syrup",
  "fried", "sauce", "soup", "pie", "concentrate", "nectar", "sweetened", "flavoured", "biscuit", "dessert", "drink", "frozen",
  "chocolate", "ketchup", "paste", "pasta", "bar", "salad"]);

// Every word typed must start a word of the food's name (English or original). Raw and simple foods first,
// and the table of the person's own country first.
export function searchFoods(d, q, country, limit = 8) {
  const qw = norm(q).split(/[^a-z0-9]+/).filter((w) => w.length > 1);
  if (!d || !qw.length) return [];
  const hits = [];
  for (const f of d.byId.values()) {
    if (!qw.every((w) => f.words.some((x) => x.startsWith(w)))) continue;
    let s = 0;
    const inEn = qw.every((w) => f.en.some((x) => x.startsWith(w)));
    const W = inEn ? f.en : f.words.slice(f.en.length);
    if (inEn) s += 20;
    if (W[0] && W[0].startsWith(qw[0])) s += 30;
    s += qw.filter((w) => W.some((x) => x.startsWith(w) && x.length - w.length <= 2)).length * 15; // whole words beat "milk" in "milkshake"
    if (/\braw\b|\bfresh\b|\bcru|\bcrua/.test(norm(f.name + " " + (f.o || "")))) s += 12;
    s -= W.length * 2;
    // Prepared or processed forms come after the plain food, unless the search asks for them.
    const extra = f.words.filter((x) => PREPARED.has(x) && !qw.some((w) => x.startsWith(w)));
    s -= extra.length * 10;
    if (d.sources[f.src]?.country === country) s += 25;
    hits.push([s, f]);
  }
  hits.sort((a, b) => b[0] - a[0]);
  return hits.slice(0, limit).map((h) => h[1]);
}
