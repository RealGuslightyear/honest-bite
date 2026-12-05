// Labels and certifications on a product: what each means, who checks it, and the official page.
import { LABEL_INFO } from "./knowledge.js";
import { BODIES, CONTROL_CODES, LABEL_WEB } from "./labels-data.js";

const COUNTRY_CODES = { pt: "Portugal", es: "Spain", fr: "France", de: "Germany", it: "Italy", nl: "Netherlands", be: "Belgium", at: "Austria",
  lk: "Sri Lanka", ph: "Philippines", in: "India", id: "Indonesia", cn: "China", tr: "Turkey", ma: "Morocco", pe: "Peru", br: "Brazil",
  mx: "Mexico", dk: "Denmark", se: "Sweden", pl: "Poland", ie: "Ireland", gb: "United Kingdom", ch: "Switzerland", gr: "Greece", vn: "Vietnam" };
const CODE_RE = /^([a-z]{2})-([a-z]{2,4})-(\d{2,3})$/;
const slug = (t) => String(t).replace(/^[a-z]{2}:/, "");
const pretty = (s) => s.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

export function controlCodeInfo(tag) {
  const s = slug(tag);
  const m = s.match(CODE_RE);
  if (!m) return null;
  const bodies = (CONTROL_CODES[s] || []).map(([i, country]) => ({ name: BODIES[i][0], url: BODIES[i][1], country }));
  const country = bodies[0]?.country || COUNTRY_CODES[m[1]] || m[1].toUpperCase();
  return { code: s.toUpperCase(), country, bodies };
}

// Groups a product's label tags into entries for the "Labels and certifications" card.
// Organic tags become one entry that carries the control codes, so "Organic" and "EU Organic" don't show twice.
export function labelEntries(p) {
  const tags = (p.labels_tags || []).map(slug);
  const codes = tags.map(controlCodeInfo).filter(Boolean);
  const used = new Set(codes.map((c) => c.code.toLowerCase()));
  const out = [];
  for (const info of LABEL_INFO) {
    const hits = tags.filter((t) => info.tags.includes(t));
    if (!hits.length) continue;
    hits.forEach((t) => used.add(t));
    out.push({ info, codes: info.kind === "organic" && !out.some((o) => o.info.kind === "organic") ? codes : [] });
  }
  // Organic control codes on a product with no organic tag still mean EU organic.
  if (codes.length && !out.some((o) => o.info.kind === "organic")) out.unshift({ info: LABEL_INFO[0], codes });
  // Anything else: show its name, and link to an official site when the taxonomy has one.
  for (const t of tags) {
    if (used.has(t) || /^nutriscore-grade|^green-score|^eco-score/.test(t)) continue;
    used.add(t);
    out.push({ info: { name: pretty(t), what: null, url: LABEL_WEB[t] || null, unknown: true }, tag: t, codes: [] });
  }
  return out.slice(0, 16);
}
