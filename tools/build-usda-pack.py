#!/usr/bin/env python3
"""Builds data/usda/NN.json: US packaged foods from USDA FoodData Central (Branded Foods, public domain) that Open Food
Facts doesn't have, or has without ingredients or nutrition. The app looks a barcode up here when Open Food Facts can't
help. Split into 1,000 files by the last three digits of the barcode, so a phone downloads only one small file per lookup.

Run: python3 -I tools/build-usda-pack.py <branded_food.csv> <knowledge branded-usa/products.csv.gz> <OFF export.csv.gz> [...]
branded_food.csv: https://fdc.nal.usda.gov/download-datasets (Branded Foods, CSV, October 2026)
"""
import csv, gzip, json, os, re, sys, collections

csv.field_size_limit(10**9)
branded, usda_nut, exports = sys.argv[1], sys.argv[2], sys.argv[3:]
out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "usda")
key = lambda c: c.strip().lstrip("0")

# What Open Food Facts already has: barcode -> (has ingredients, has nutrition)
off = {}
for src in exports:
    with gzip.open(src, "rt", encoding="utf-8", newline="") as f:
        for x in csv.DictReader(f):
            st = x["states_tags"] or ""
            off[key(x["code"])] = ("ingredients-completed" in st, "nutrition-facts-completed" in st)
print("OFF barcodes", len(off), flush=True)

ingr = {}
with open(branded, encoding="utf-8-sig", newline="") as f:
    for r in csv.DictReader(f):
        g = key(r["gtin_upc"])
        if not g or r["discontinued_date"]: continue
        t = re.sub(r"^\s*ingredients?\s*:\s*", "", r["ingredients"] or "", flags=re.I).strip()
        if t: ingr[g] = t[0] + t[1:].lower() if t.isupper() else t
print("USDA with ingredients", len(ingr), flush=True)

NUT = {"energy_kcal": "energy-kcal_100g", "protein_g": "proteins_100g", "fat_g": "fat_100g", "carbs_g": "carbohydrates_100g",
       "fiber_g": "fiber_100g", "sugars_g": "sugars_100g", "added_sugars_g": "added-sugars_100g", "sat_fat_g": "saturated-fat_100g",
       "trans_fat_g": "trans-fat_100g", "alcohol_g": "alcohol_100g"}
shards = collections.defaultdict(dict)
stats = collections.Counter()
with gzip.open(usda_nut, "rt", encoding="utf-8", newline="") as f:
    for r in csv.DictReader(f):
        g = key(r["gtin_upc"])
        if not g or r["discontinued_date"] or r["implausible_value"]: continue
        have = off.get(g)
        if have and have[0] and have[1]: continue
        n = {v: float(r[k]) for k, v in NUT.items() if r[k] not in ("", None)}
        if r["sodium_mg"] not in ("", None): n["salt_100g"] = round(float(r["sodium_mg"]) * 2.5 / 1000, 3)
        row = {"n": r["description"].strip().title() if r["description"].isupper() else r["description"].strip(),
               "b": r["brand_name"] or r["brand_owner"], "c": r["category"], "f": r["fdc_id"]}
        if have:  # Open Food Facts has it: send only what it lacks
            row["fill"] = 1
            if not have[1]: row["nu"] = n
            if not have[0] and g in ingr: row["i"] = ingr[g]
            if "nu" not in row and "i" not in row: continue
            stats["fills Open Food Facts gaps"] += 1
        else:
            row["nu"] = n
            if g in ingr: row["i"] = ingr[g]
            stats["not in Open Food Facts"] += 1
        shards[g[-3:].zfill(3)][g] = row
os.makedirs(out_dir, exist_ok=True)
for s, rows in shards.items():
    with open(os.path.join(out_dir, s + ".json"), "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, separators=(",", ":"))
print(dict(stats), "files", len(shards))
