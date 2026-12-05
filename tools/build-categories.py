#!/usr/bin/env python3
"""Builds two files from the Open Food Facts European export (knowledge base, 4 Dec 2026):

data/name-cats.json   Guess a product's type from its name, for the 57% of products that have no category.
                      For each common word in product names: the categories it most often belongs to.
data/cat-typical.json For each category: how processed its products usually are (NOVA), how many additives
                      they usually list, and how many products that is based on.

Run: python3 -I tools/build-categories.py /mnt/project-files/honest-bite/knowledge/nutrition/packaged-europe/products-europe.csv.gz [counts.pickle]
(The optional second path keeps the raw counts, so the model can be re-tuned without reading the 3 million rows again.)
"""
import csv, gzip, json, math, re, sys, unicodedata, collections, os, pickle

src = sys.argv[1]
out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
csv.field_size_limit(10**9)

def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    words = []
    for w in re.findall(r"[a-z]+", s):
        if len(w) < 3: continue
        if len(w) > 4 and w.endswith("s") and not w.endswith("ss"): w = w[:-1]  # same rule as the app's norm()
        words.append(w)
    return words

STOP = set("the and with for des aux les une con con del los las com dos das sem sans avec par pour von mit und der die das fur van het een met per con della alla allo dei gli".split())

def slug(name):
    s = unicodedata.normalize("NFD", name.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")

cache = sys.argv[2] if len(sys.argv) > 2 else None
word_cat = collections.defaultdict(collections.Counter)
pair_n = collections.Counter()  # (tag, other tag) -> products with both, to know which categories sit inside which
cat_n = collections.Counter()
tag_n = collections.Counter()
word_n = collections.Counter()
nova = collections.defaultdict(collections.Counter)
adds = collections.defaultdict(list)
def rows():
    with gzip.open(src, "rt", encoding="utf-8", newline="") as f:
        yield from csv.DictReader(f)
if cache and os.path.exists(cache):
    word_cat, cat_n, tag_n, word_n, nova, adds, pair_n = pickle.load(open(cache, "rb"))
else:
    for x in rows():
        cat = x["main_category_en"]
        if not cat or ":" in cat: continue  # untranslated tags like "fr:..." are skipped
        c = slug(cat)
        cat_n[c] += 1
        # Each product counts for every one of its categories, from broad ("beverages") to specific ("lagers"),
        # so a word like "cerveja" points clearly to "beers" even when the specific type varies.
        tags = [t[3:] for t in (x["categories_tags"] or "").split(",") if t.startswith("en:")] or [c]
        for t in tags:
            for u in tags: pair_n[t, u] += 1
            tag_n[t] += 1
            if x["nova_group"]: nova[t][x["nova_group"]] += 1
            if x["additives_n"] != "" and "ingredients-completed" in x["states_tags"]:
                try: adds[t].append(int(float(x["additives_n"])))
                except ValueError: pass
        toks = {w for w in norm(x["product_name"] or "") if w not in STOP}
        b = slug((x["brands"] or "").split(",")[0])
        if b: toks.add("@" + b)
        for w in toks:
            for t in tags: word_cat[w][t] += 1
            word_n[w] += 1

    if cache: pickle.dump((word_cat, cat_n, tag_n, word_n, nova, adds, pair_n), open(cache, "wb"))

# Categories we keep: at least 30 products.
keep = {c for c, n in tag_n.items() if n >= 30}

# Parents: the broader categories that nearly all products of a category also carry ("beers" -> "alcoholic-beverages").
def parents(c):
    return [u for u in keep if u != c and tag_n[u] > tag_n[c] and pair_n[c, u] >= 0.9 * tag_n[c]]

# Name model: for each word, the most specific categories it points to, with P(category | word).
# A broader category is left out when a narrower one on the list explains nearly all of it; the app adds parents back.
# Words seen 60+ times are kept, or 15+ times when one type clearly dominates (brand-like words such as "cerveja").
# (Sized so the file stays about 300 KB gzipped; the phone only downloads it for products with no category.)
model = {}
for w, cc in word_cat.items():
    tot = word_n[w]
    if tot < 15: continue
    cand = [(c, n) for c, n in cc.most_common(25) if c in keep and n / tot >= 0.08]
    if not cand or cand[0][1] / tot < (0.25 if tot >= 60 else 0.7): continue
    spec = [(c, n) for c, n in cand if not any(d != c and tag_n[d] < tag_n[c] and m >= 0.9 * n for d, m in cand)]
    model[w] = [round(math.log(1 + tot), 2)] + [[c, round(n / tot, 3)] for c, n in spec[:3]]
used = {c for v in model.values() for c, _ in v[1:]}
par = {}
todo = list(used)
while todo:
    c = todo.pop()
    if c in par: continue
    par[c] = parents(c)
    todo += par[c]
cats = sorted(par)
idx = {c: i for i, c in enumerate(cats)}
compact = {w: [v[0]] + [[idx[c], p] for c, p in v[1:]] for w, v in model.items()}
with open(os.path.join(out_dir, "name-cats.json"), "w") as f:
    json.dump({"built": "Open Food Facts export, 4 Dec 2026 (European products)", "cats": cats, "size": [tag_n[c] for c in cats],
               "parents": [[idx[u] for u in par.get(c, [])] for c in cats], "words": compact}, f, separators=(",", ":"))

typical = {}
for c in sorted(keep):
    if c not in cat_n and c not in nova: continue
    nv = nova[c]; tn = sum(nv.values())
    a = sorted(adds[c])
    row = {"n": tag_n[c]}
    if tn >= 20:
        mode = max(nv, key=nv.get)
        row["nova"] = [int(mode), round(nv[mode] / tn, 2), tn, round(nv.get("4", 0) / tn, 2)]
    if len(a) >= 20:
        row["add"] = [a[len(a) // 2], round(sum(1 for v in a if v == 0) / len(a), 2), len(a)]
    typical[c] = row
with open(os.path.join(out_dir, "cat-typical.json"), "w") as f:
    json.dump({"built": "Open Food Facts export, 4 Dec 2026 (European products)", "cats": typical}, f, separators=(",", ":"))
print("categories", len(cats), "words", len(compact))
