// usage: node build.mjs <repo> <gaps.csv> <shop name> <base url> <rows.json>...  -> merges validated rows into repo/data/extra.json
import fs from "fs";
const [repo, needF, ...files] = process.argv.slice(2);
const need = JSON.parse(fs.readFileSync(needF, "utf8"));
const { cleanList, nutritionCheck } = await import(repo + "/js/quality.js");
const extraP = repo + "/data/extra.json"; const extra = JSON.parse(fs.readFileSync(extraP, "utf8"));
const stats = { rows: 0, added: 0, ing: 0, nut: 0, rejIng: 0, rejNut: 0, skip: 0 }; const rej = [];
for (const f of files) {
  const { shop, base, date, rows, lang = "pt", needAll } = JSON.parse(fs.readFileSync(f, "utf8"));
  const head = { pt: "Ingredientes: ", fr: "Ingrédients : ", es: "Ingredientes: ", de: "Zutaten: ", it: "Ingredienti: " }[lang];
  for (const [code, path, ing, per, kj, kcal, fat, sat, carb, sug, fib, prot, salt] of rows) {
    stats.rows++;
    if (extra[code] && !extra[code].source_shop) { stats.skip++; continue; }
    const row = { fill: true }; const [needNut, needIng] = needAll || need[code] || [false, false];
    if (ing && needIng) {
      const c = cleanList(head + ing);
      if (!c.doubt && c.text.length >= 3 && c.text.length < 1500) { row["ingredients_text_" + lang] = c.text.trim(); stats.ing++; } else { stats.rejIng++; rej.push([code, "ing", c.doubt, ing.slice(0, 80)]); }
    }
    if (needNut && per === 100 && [kcal, fat, sug, salt].filter((x) => x != null).length >= 3) {
      const n = {}; const put = (k, v) => { if (v != null && isFinite(v)) n[k] = v; };
      put("energy-kj_100g", kj); put("energy-kcal_100g", kcal); put("fat_100g", fat); put("saturated-fat_100g", sat); put("carbohydrates_100g", carb); put("sugars_100g", sug); put("fiber_100g", fib); put("proteins_100g", prot); put("salt_100g", salt);
      const chk = nutritionCheck(n);
      const allZero = [kcal, fat, carb, sug, prot, salt].every((x) => !x);
      if (!chk.problems.length && !(allZero && ing && !/água|agua/i.test(ing))) { row.nutriments = n; stats.nut++; } else { stats.rejNut++; rej.push([code, "nut", chk.problems.join("; ") || "all zero"]); }
    }
    if (!row["ingredients_text_" + lang] && !row.nutriments) continue;
    row.source_url = base + path; row.source_shop = shop; row.source_note = `${shop} product page for barcode ${code}, opened ${date}. Text tidied (heading, stray spaces and non-ingredient notes removed).`;
    extra[code] = row; stats.added++;
  }
}
fs.writeFileSync(extraP, JSON.stringify(extra, null, 1) + "\n");
console.log(stats); console.log(rej.map((r) => r.join(" | ")).join("\n"));
