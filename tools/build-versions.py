#!/usr/bin/env python3
"""Builds data/versions.json: products that are made with a different recipe for different markets
(for example Coca-Cola with high fructose corn syrup in the USA and with sugar in Europe).

How it works
1. Every Open Food Facts product with an ingredient list is put in a "family": same brand + the same
   product words (flavour words translated, sizes and pack words removed). "Fanta Laranja 33 cl" and
   "Fanta Orange 330 ml" are both fanta|orange.
2. Each product is put in the market(s) where it is sold (countries on Open Food Facts), kept only to
   the markets its barcode prefix belongs to, so an American can scanned in Lisbon still counts as American.
3. For every family and market we count how often each recipe marker appears (each E number, high
   fructose corn syrup, sugar, palm oil, juice ...), and the typical sugar per 100 g/ml.
4. A family has versions when a marker is in at least 60% of one market's products and at most 20% of
   another's (each market with at least 2 products), or the typical sugar differs by 2 g and 25%+.
Only those families are written. The app works out which version a scanned pack is from its own
ingredient list, and compares it with the version sold where the user lives.

Input: slim tab-separated extract of the full Open Food Facts CSV export (static.openfoodfacts.org,
ODbL), columns: code, product_name, brands_tags, categories_tags, countries_tags, ingredients_text,
ingredients_tags, additives_tags, sugars_100g, quantity, unique_scans_n, last_modified_t, fruits-veg_100g.
Run: python3 -I tools/build-versions.py off-slim.tsv.gz
"""
import gzip, json, re, sys, os, unicodedata, collections, statistics, datetime

src = sys.argv[1]
out_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "versions.json")

EU = set("""austria belgium bulgaria croatia cyprus czech-republic denmark estonia finland france germany greece hungary
ireland italy latvia lithuania luxembourg malta netherlands poland portugal romania slovakia slovenia spain sweden
norway iceland liechtenstein switzerland""".split())
MARKET_OF = {"united-kingdom": "uk", "united-states": "us", "canada": "ca", "mexico": "mx", "brazil": "br", "australia": "au",
             "new-zealand": "nz", "india": "in", "japan": "jp", "south-africa": "za", "argentina": "ar", "chile": "cl",
             "colombia": "co", "turkey": "tr", "united-arab-emirates": "ae", "saudi-arabia": "sa", "morocco": "ma",
             "russia": "ru", "ukraine": "ua", "serbia": "rs", "china": "cn", "south-korea": "kr", "thailand": "th",
             "philippines": "ph", "indonesia": "id", "malaysia": "my", "singapore": "sg", "israel": "il", "egypt": "eg"}
for c in EU: MARKET_OF[c] = "eu"

def prefix_markets(code):
    """Markets a barcode's GS1 prefix allows, or None when the prefix says nothing useful."""
    if not code.isdigit(): return None
    if len(code) == 12: return {"us", "ca"}
    if len(code) != 13: return None
    p = int(code[:3])
    if p <= 19: return {"us", "ca"}
    if 20 <= p <= 29: return "skip"  # shop's own in-store codes
    if p <= 139: return {"us", "ca"}
    if p == 750: return {"mx"}
    if p in (754, 755): return {"ca", "us"}
    if p in (789, 790): return {"br"}
    if 930 <= p <= 939: return {"au"}
    if 940 <= p <= 949: return {"nz"}
    if 450 <= p <= 459 or 490 <= p <= 499: return {"jp"}
    if p == 890: return {"in"}
    if p == 600 or p == 601: return {"za"}
    OTHER = {**{x: "ru" for x in range(460, 470)}, 482: "ua", 860: "rs", 868: "tr", 869: "tr", 885: "th", 880: "kr", **{x: "cn" for x in range(690, 700)},
             899: "id", 955: "my", 888: "sg", 729: "il", 622: "eg", 611: "ma", 628: "sa", 629: "ae", 779: "ar", 780: "cl", 770: "co", 771: "co", 480: "ph"}
    if p in OTHER: return {OTHER[p]}
    europe = (300 <= p <= 440) or (470 <= p <= 489) or (500 <= p <= 509) or p in (520, 521, 529, 530, 531, 535, 539, 560, 569, 590, 594, 599, 858, 859, 860) \
        or 540 <= p <= 549 or 570 <= p <= 579 or 640 <= p <= 649 or 700 <= p <= 709 or 730 <= p <= 739 or 760 <= p <= 769 \
        or 800 <= p <= 849 or 870 <= p <= 879 or 900 <= p <= 919
    if europe: return {"eu", "uk"}
    return None

# Flavour and variant words in the languages of our main markets, mapped to one English word.
TRANS = {}
for en, words in {
    "orange": "laranja naranja arancia orangen sinaasappel appelsin apelsin pomarancza",
    "lemon": "limao limon citron zitrone limone citroen sitron cytryna",
    "lime": "lima limette",
    "cherry": "cereja cereza cerise kirsch ciliegia kers",
    "strawberry": "morango fresa fraise erdbeer erdbeere fragola aardbei",
    "chocolate": "chocolat schokolade cioccolato chocolade choco",
    "vanilla": "baunilha vainilla vanille vaniglia",
    "peach": "pessego melocoton peche pfirsich pesca perzik",
    "apple": "maca manzana pomme apfel mela appel",
    "pineapple": "ananas abacaxi pina",
    "grape": "uva raisin traube druif",
    "mango": "manga mangue",
    "raspberry": "framboesa frambuesa framboise himbeere lampone framboos",
    "blueberry": "mirtilo arandano myrtille heidelbeere mirtillo",
    "coconut": "coco noix-de-coco kokos cocco",
    "caramel": "karamell caramello",
    "honey": "mel miel honig miele",
    "peanut": "amendoim cacahuete cacahuete erdnuss arachide pinda",
    "hazelnut": "avela avellana noisette haselnuss nocciola hazelnoot",
    "almond": "amendoa almendra amande mandel mandorla amandel",
    "cheese": "queijo queso fromage kase formaggio kaas",
    "salt": "sal sel salz sale zout",
    "zero": "zero",
    "diet": "light diet",
    "sugarfree": "",
    "original": "",
}.items():
    for w in words.split(): TRANS[w] = en
STOP = set("""the and with for of a an in de da do das dos des du la le les el los las et y e und mit von der die das het een en
com sem sans avec con senza ohne zonder per pour para por al alla
can lata bottle garrafa botella bouteille flasche bottiglia fles pack paquete emballage packung confezione box caja caixa
original classic classique clasico classico regular taste sabor gout geschmack gusto smaak flavour flavor flavored flavoured sabores
drink bebida boisson getrank bevanda drank soda refrigerante refresco soft
mini maxi family familiar format formato size big large small grande pequeno petit klein
new nouveau novo nuevo nuovo neu edition limited""".split())
UNIT = re.compile(r"\b\d+[\d.,]*\s*(?:x\s*\d+[\d.,]*\s*)?(?:ml|cl|dl|l|lt|ltr|g|gr|kg|oz|fl|floz|lb|pk|pack|ct|un|uds|stk)?\b")

def fold(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn")

SUGARFREE = re.compile(r"sem acucar|sin azucar|sans sucres?|ohne zucker|senza zucchero|zonder suiker|sugar[ -]?free|no sugar|zero sugar|sans sucre ajoute")

def brand_slug(b):
    """Open Food Facts brand tags come as en:coca-cola or xx:Coca-Cola; both become coca-cola."""
    return re.sub(r"[^a-z0-9]+", "-", fold(b)).strip("-")

NONLATIN = re.compile(r"[^\x00-\u024f]")
def name_tokens(name, brand):
    s = fold(name)
    if NONLATIN.search(s): return None  # Cyrillic, Arabic, Asian scripts: can't match words across markets
    s = SUGARFREE.sub(" zero ", s)
    s = UNIT.sub(" ", s)
    btoks = set(re.findall(r"[a-z]+", fold(brand.replace("-", " "))))
    out = []
    for w in re.findall(r"[a-z]+", s):
        w = TRANS.get(w, w)
        if not w or w in STOP or w in btoks or len(w) < 3: continue
        if len(w) > 4 and w.endswith("s") and not w.endswith("ss"): w = w[:-1]
        out.append(w)
    return out

# Recipe markers read from Open Food Facts' language-neutral ingredient tags.
def ing_features(tags):
    f = set()
    for t in tags:
        t = t.split(":", 1)[-1]
        if t in ("high-fructose-corn-syrup", "glucose-fructose-syrup", "fructose-glucose-syrup", "isoglucose", "high-fructose-syrup"): f.add("hfcs")
        elif t in ("corn-syrup", "glucose-syrup", "corn-syrup-solids", "glucose-syrup-solids"): f.add("glucose_syrup")
        elif t in ("sugar", "cane-sugar", "beet-sugar", "sucrose", "white-sugar", "cane-sugar-syrup", "invert-sugar-syrup"): f.add("sugar")
        if "palm" in t and ("oil" in t or "fat" in t): f.add("palm")
        if "hydrogenated" in t and "non-hydrogenated" not in t and "fully" not in t: f.add("hydrogenated")
        if t.endswith("-juice") or t.endswith("juice-concentrate") or t.endswith("-juice-from-concentrate"): f.add("juice")
        if t in ("artificial-flavouring", "artificial-flavour", "artificial-flavor", "artificial-flavors"): f.add("artificial_flavour")
        if t in ("bleached-flour", "bleached-wheat-flour", "enriched-flour", "enriched-wheat-flour"): f.add("enriched_flour")
    if "hfcs" in f: f.discard("glucose_syrup")  # the tags list parents too: HFCS is filed under glucose syrup
    return f

ADD = re.compile(r"^e(\d{3,4})([a-h]?)(?:i{1,3}|iv|v|vi)?$")  # E322i -> E322: sub-forms count as one
def add_features(tags):
    f = set()
    for t in tags:
        m = ADD.match(t.split(":", 1)[-1])
        if m: f.add("E" + m.group(1) + m.group(2).upper())
    return f

def num(x):
    try:
        v = float(x)
        return v if 0 <= v <= 100 else None
    except ValueError: return None

# ---------------------------------------------------------------- read
products = []  # (family_raw_tokens, brand, markets, features, sugar, code, name, scans)
brand_tok_markets = collections.defaultdict(lambda: collections.defaultdict(set))
n_read = 0
with gzip.open(src, "rt", encoding="utf-8", errors="replace") as fh:
    for line in fh:
        n_read += 1
        f = line.rstrip("\n").split("\t")
        if len(f) < 13: continue
        code, name, brands, cats, countries, itext, itags, atags, sugar, qty, scans, lmod, fv = f[:13]
        if not itags or not name or not brands: continue
        brand = brand_slug(brands.split(",")[0].split(":", 1)[-1])
        if not brand: continue
        allowed = prefix_markets(code)
        if allowed == "skip": continue
        mk = {MARKET_OF[c.split(":", 1)[-1]] for c in countries.split(",") if c.split(":", 1)[-1] in MARKET_OF}
        if allowed:
            mk = mk & allowed  # products only tagged outside their prefix region are left out (imports)
        else:
            mk = mk - {"us", "ca", "eu", "uk"}  # unknown prefix: don't let it shape the main markets
        if not mk: continue
        toks = name_tokens(name, brand)
        if toks is None: continue
        feats = ing_features(itags.split(",")) | add_features(atags.split(",") if atags else [])
        cset = frozenset(c for c in cats.split(",") if c.startswith("en:")) if cats else frozenset()
        products.append((toks, brand, mk, feats, num(sugar), code, name, int(scans or 0), int(lmod or 0), cset))
        for t in set(toks):
            for m in mk: brand_tok_markets[brand][t].add(m)
print("read", n_read, "kept", len(products), file=sys.stderr)

# Product words that a brand uses in at least two markets: these name the product across languages.
global_toks = {b: {t for t, ms in d.items() if len(ms) >= 2} for b, d in brand_tok_markets.items()}

# Shops' own brands sell different products under one name in each country: not versions of one product.
RETAILER = set("""aldi lidl great-value happy-farms milbona coop 7-select kirkland-signature woolworths tesco sainsbury-s asda carrefour
auchan continente pingo-doce mercadona hacendado dia leclerc marque-repere freeway western-family president-s-choice no-name
trader-joe-s chef-select d-italiano savoritz cora jumbo albert-heijn ah rewe ja edeka gut-gunstig k-classic spar migros
casino monoprix intermarche delhaize colruyt boni ica rema-1000 kroger walmart target good-gather market-pantry
member-s-mark simple-truth 365 whole-foods-market wegmans publix h-e-b meijer safeway signature-select food-lion""".split())
families = collections.defaultdict(list)
for toks, brand, mk, feats, sugar, code, name, scans, lmod, cset in products:
    if brand in RETAILER: continue
    g = global_toks.get(brand, set())
    sig = sorted(set(t for t in toks if t in g))
    if not sig and toks: continue  # name has only local words: can't match it across markets
    families[brand + "|" + " ".join(sig)].append((mk, feats, sugar, code, name, scans, lmod, cset))

MIN_N, HI, LO = 2, 0.5, 0.2
STRONG_N = 3  # both markets need 3+ products before a difference counts
out = {}
for key, items in families.items():
    by_m = collections.defaultdict(list)
    for it in items:
        for m in it[0]: by_m[m].append(it)
    by_m = {m: v for m, v in by_m.items() if len(v) >= MIN_N}
    if len(by_m) < 2: continue
    frac = {m: collections.Counter(f for it in v for f in it[1]) for m, v in by_m.items()}
    frac = {m: {f: c / len(by_m[m]) for f, c in cnt.items()} for m, cnt in frac.items()}
    sug = {}
    for m, v in by_m.items():
        s = [it[2] for it in v if it[2] is not None]
        if len(s) >= MIN_N: sug[m] = round(statistics.median(s), 1)
    def common_cats(v):
        withc = [it[7] for it in v if it[7]]
        if not withc: return None
        c = collections.Counter(t for cs in withc for t in cs)
        return {t for t, k in c.items() if k / len(withc) >= 0.5}
    ccat = {m: common_cats(v) for m, v in by_m.items()}
    defining = set()
    ms = list(by_m)
    pairs = []
    for i, a in enumerate(ms):
        for b in ms[i + 1:]:
            small = min(len(by_m[a]), len(by_m[b])) < STRONG_N
            if small: continue
            # Same kind of product on both sides: at least 3 shared category levels (e.g. drinks > sodas > colas).
            if ccat[a] is None or ccat[b] is None or len(ccat[a] & ccat[b]) < 3: continue
            hi, lo = HI, LO
            d = [f for f in set(frac[a]) | set(frac[b]) if (frac[a].get(f, 0) >= hi and frac[b].get(f, 0) <= lo) or (frac[b].get(f, 0) >= hi and frac[a].get(f, 0) <= lo)]
            sd = not small and a in sug and b in sug and abs(sug[a] - sug[b]) >= 2 and abs(sug[a] - sug[b]) / max(sug[a], sug[b]) >= 0.25
            if d or sd:
                defining.update(d); pairs.append((a, b))
                if sd: defining.add("sugar_level")
    if not pairs: continue
    markets = {}
    for m, v in by_m.items():
        top = sorted(v, key=lambda it: -it[5])[:3]
        # Defining markers, plus the sweeteners and juice always, so the app can say "corn syrup instead of sugar".
        keep = (defining - {"sugar_level"}) | {"sugar", "hfcs", "juice"}
        markets[m] = {"n": len(v), "f": {f: round(frac[m].get(f, 0), 2) for f in sorted(keep)},
                      "codes": [it[3] for it in top]}
        if m in sug: markets[m]["sugar"] = sug[m]
    names = collections.Counter(it[4] for it in items if any(m in ("us", "uk") for m in it[0])) or collections.Counter(it[4] for it in items)
    out[key] = {"name": names.most_common(1)[0][0][:80], "m": markets}

brands = sorted({k.split("|")[0] for k in out})
doc = {
    "built": datetime.date.today().isoformat(),
    "source": "Open Food Facts full export (ODbL), product ingredient lists as typed from packs",
    "rule": f"marker in >= {int(HI*100)}% of one market's products and <= {int(LO*100)}% of another's, >= {MIN_N} products each; or typical sugar differs by >= 2 g and 25%",
    "trans": {k: v for k, v in TRANS.items() if v},
    "stop": sorted(STOP),
    "brands": {b: sorted(global_toks.get(b, ())) for b in brands},
    "families": out,
}
json.dump(doc, open(out_path, "w"), separators=(",", ":"), ensure_ascii=False)
print("families with versions", len(out), "brands", len(brands), "bytes", os.path.getsize(out_path), file=sys.stderr)
