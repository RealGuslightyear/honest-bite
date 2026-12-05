#!/usr/bin/env python3
"""Builds data/tag-en.json: English names for the category and label tags that products carry in other languages.

Open Food Facts stores a tag like "fr:bieres-blondes" when it couldn't match a contributor's words to its list of types.
Its own taxonomies (lists of types with names in many languages) usually know the English one ("en:lagers"), so the app
can treat every product's data in English. Only tags actually seen in the export are kept, to keep the file small.

Run: python3 -I tools/build-tag-names.py <taxonomies dir with categories.txt, labels.txt> <export.csv.gz> [<export2.csv.gz> ...]
Taxonomies: https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies (food/categories.txt, labels.txt)
"""
import csv, gzip, json, os, re, sys, unicodedata, collections

csv.field_size_limit(10**9)
tax_dir, exports = sys.argv[1], sys.argv[2:]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "tag-en.json")

def key(s):  # same as tagKey() in js/tags.js
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^\w]+", "-", s).strip("-_")

def read_tax(path):
    """Map "lang:key" of every name in every entry to an English key: the entry's own English name, or else the English
    name of its nearest broader type ("fr:charcuteries-diverses" -> "prepared-meats"). In the output a plain string is an exact match, a one-item list is the broader type."""
    blocks, ids = [], {}
    block = []
    def flush():
        names, en, parents = [], None, []
        for line in block:
            if line.startswith("#"): continue
            if line.startswith("<"):
                mm = re.match(r"^<\s*([a-z]{2,3}):\s*(.+)$", line)
                if mm: parents.append(f"{mm.group(1)}:{key(mm.group(2))}")
                continue
            mm = re.match(r"^([a-z]{2,3}):\s*(.+)$", line)
            if not mm: continue
            lang, rest = mm.groups()
            for n in rest.split(","):
                n = n.strip()
                if not n: continue
                names.append(f"{lang}:{key(n)}")
                if lang == "en" and en is None: en = key(n)
        if names:
            i = len(blocks); blocks.append((names, en, parents))
            for n in names: ids.setdefault(n, i)
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line.strip(): flush(); block = []
            elif re.match(r"^[a-z_]+:[a-z_]+:", line): continue  # properties like wikidata:en:, country:en:
            else: block.append(line)
    flush()
    memo = {}
    def english(i, depth=0):
        if i in memo: return memo[i]
        names, en, parents = blocks[i]
        r = [en, 1] if en else None
        if not r and depth < 12:
            for pa in parents:
                j = ids.get(pa)
                if j is not None and j != i:
                    up = english(j, depth + 1)
                    if up: r = [up[0], 0]; break
        memo[i] = r
        return r
    m = {}
    for n, i in ids.items():
        if n.startswith("en:"): continue
        e = english(i)
        if e: m[n] = e
    return m

maps = {"categories_tags": read_tax(os.path.join(tax_dir, "categories.txt")), "labels_tags": read_tax(os.path.join(tax_dir, "labels.txt"))}
seen = {k: collections.Counter() for k in maps}
for src in exports:
    with gzip.open(src, "rt", encoding="utf-8", newline="") as f:
        for x in csv.DictReader(f):
            for col in maps:
                for t in (x.get(col) or "").split(","):
                    if len(t) > 3 and not t.startswith("en:"): seen[col][t] += 1
res, stats = {}, {}
for col, m in maps.items():
    got = {}
    hit = miss = 0
    for t, n in seen[col].items():
        lang, _, name = t.partition(":")
        en = m.get(f"{lang}:{key(name)}")
        if en and (n >= 2 or en[1]): got[f"{lang}:{key(name)}"] = en[0] if en[1] else [en[0]]; hit += n
        else: miss += n
    res[col.replace("_tags", "")] = got
    stats[col] = {"tags": len(got), "uses_translated": hit, "uses_left": miss}
with open(out, "w", encoding="utf-8") as f:
    json.dump({"built": "Open Food Facts taxonomies + export, Dec 2026", **res}, f, ensure_ascii=False, separators=(",", ":"))
print(json.dumps(stats))
