// Builds js/toxicants-data.js from the toxicants study (research/toxicants.json and research/references.md).
// Usage: node tools/build-toxicants.mjs <research folder>
import fs from "node:fs";
import path from "node:path";
const dir = process.argv[2];
if (!dir) { console.error("usage: node tools/build-toxicants.mjs <research folder>"); process.exit(1); }
const d = JSON.parse(fs.readFileSync(path.join(dir, "toxicants.json"), "utf8"));
const refsAll = {};
for (const line of fs.readFileSync(path.join(dir, "references.md"), "utf8").split("\n")) {
  const m = line.match(/^\[(\d+)\]\s*[†‡]?\s*(.+)$/);
  if (m) refsAll[m[1]] = m[2].trim();
}
const records = d.records.map((r) => ({
  id: r.id, name: r.name, class: r.class, grade: r.grade, eu: r.eu || "", us: r.us || "",
  message: r.app_message || null, summary: r.summary || "", triggers: r.triggers || {}, refs: r.refs || [],
}));
const used = new Set(records.flatMap((r) => r.refs.map(String)));
const refs = Object.fromEntries(Object.entries(refsAll).filter(([k]) => used.has(k)));
const out = { as_of: d.as_of, grades: d.grades, records, refs };
fs.writeFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "..", "js", "toxicants-data.js"),
  `// Generated from research/toxicants.json and research/references.md (toxicants study, ${d.as_of}).\n` +
  `// Triggers mark a food TYPE that can carry a contaminant, never a specific pack. Do not edit by hand.\n` +
  `export const TOXICANTS = ${JSON.stringify(out, null, 1)};\n`);
console.log("records", records.length, "with message", records.filter((r) => r.message).length, "refs", Object.keys(refs).length);
