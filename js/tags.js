// One language inside the app: product types and labels in English, whatever language the database holds them in.
// data/tag-en.json comes from the Open Food Facts lists of types and labels (tools/build-tag-names.py). A tag with no
// English name gets the English name of the nearest broader type ("fr:charcuteries-diverses" -> "en:prepared-meats").

let mapP = null, MAP = null;
export const loadTagNames = () => mapP || (mapP = fetch("data/tag-en.json").then((r) => (r.ok ? r.json() : null)).catch(() => null)
  .then((m) => { if (m) MAP = m; else mapP = null; return m; }));

// Same as key() in the build script: lower case, no accents, words joined by "-".
export const tagKey = (t) => {
  const i = t.indexOf(":");
  const name = t.slice(i + 1).toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "");
  return t.slice(0, i + 1).toLowerCase() + name.replace(/[^\p{L}\p{N}_]+/gu, "-").replace(/^[-_]+|[-_]+$/g, "");
};

// Adds the English tag next to each foreign one (the original stays, for display and links). Safe to call twice.
export function englishTags(p, map = MAP) {
  if (!map || !p || p.tags_english) return p;
  for (const [field, kind] of [["categories_tags", "categories"], ["labels_tags", "labels"]]) {
    const tags = p[field];
    if (!tags || !tags.length) continue;
    const have = new Set(tags), add = [];
    for (const t of tags) {
      if (t.startsWith("en:")) continue;
      const v = map[kind][tagKey(t)];
      if (!v) continue;
      const en = "en:" + (Array.isArray(v) ? v[0] : v);
      if (!have.has(en)) { have.add(en); add.push(en); }
    }
    // Broader types go first: the app reads categories from broad to specific.
    if (add.length) p[field] = field === "categories_tags" ? [...add, ...tags] : [...tags, ...add];
  }
  p.tags_english = true;
  return p;
}
