#!/usr/bin/env python3
"""Builds data/photo-ingr/NNN.json: ingredient lists read from pack photos for products that have no typed list in
Open Food Facts. The text comes from the Google Cloud Vision text recognition that Open Food Facts runs on every photo
(AWS open-data bucket openfoodfacts-images), cut down to the ingredient list by tools/ingredients/ocr.py.
Machine-read, not checked by a person. One file per last four digits of the barcode (about 30 KB each).

Run: python3 -I tools/build-photo-ingredients.py <knowledge>/ingredients/ingredients-portugal.csv <knowledge>/ingredients/ingredients-*-from-photos.csv.gz
Row: barcode (no leading zeros) -> [text, language, photo id]
"""
import csv, gzip, json, os, re, sys, collections
csv.field_size_limit(10**9)
out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "photo-ingr")
HEAD = re.compile(r"^\W*(ingredientes|ingredients|ingr[ée]dients|ingredienti|zutaten|ingredi[ëe]nten|ingrediente|ingredienser|sk[łl]adniki|sastojci|složení|összetevők)\s*[:：.]?\s*(/\s*\w+\s*[:：]?\s*)?", re.I)
shards = collections.defaultdict(dict); n = collections.Counter()
def add(code, text, lang, photo):
    t = HEAD.sub("", text).strip(" .;,-*/")
    if len(t) < 20 or t.count(",") < 2 or len(t) > 1500: n["dropped (too short or too long)"] += 1; return
    m = re.search(r"/(\d+)\.(?:jpg|json)", photo or "")
    k = code.strip().lstrip("0")
    if not k.isdigit() or len(k) < 6: n["dropped (not a barcode)"] += 1; return
    shards[k[-4:].zfill(4)][k] = [t, lang or "", int(m.group(1)) if m else 0]; n["kept"] += 1
for src in sys.argv[1:]:
    op = gzip.open if src.endswith(".gz") else open
    with op(src, "rt", encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            if "photo_url" in r and r.get("photo_url"): add(r["code"], r["ingredients"], r.get("language"), r["photo_url"])
os.makedirs(out_dir, exist_ok=True)
for s, d in shards.items():
    with open(os.path.join(out_dir, s + ".json"), "w", encoding="utf-8") as f: json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
print(dict(n), len(shards), "files")
