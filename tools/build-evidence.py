#!/usr/bin/env python3
"""Builds the evidence files the score parts use when a product's own data is missing (from knowledge/, see
knowledge/SCORE-EVIDENCE.md):

data/pesticides.json   per crop: residue tests, EU (EFSA 2017, not organic vs organic) and US (USDA PDP, latest year),
                       and which product types and ingredient words point to that crop.
data/environment.json  per product type: the matching AGRIBALYSE 3.2 food (CO2 per kg, percentile among all foods).
data/additives-efsa.json  EFSA OpenFoodTox 3.0 reference values per E-number (shown unchanged: CC BY-ND 4.0).

Run: python3 -I tools/build-evidence.py /mnt/project-files/honest-bite/knowledge
"""
import json, os, sys

K = sys.argv[1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
load = lambda p: json.load(open(os.path.join(K, p), encoding="utf-8"))

# Crop -> (English label, EFSA product, USDA commodity, product types, ingredient word stems in 7 languages)
CROPS = [
    ("apples", "Apples", "Apples", "Apples", ["apples", "apple-juices", "applesauces", "apple-compotes"], ["apple", "maca", "manzana", "pomme", "apfel", "mela", "appel"]),
    ("pears", "Pears", "Pears", "Pears", ["pears"], ["pear", "pera", "poire", "birne", "peer"]),
    ("peaches", "Peaches", "Peaches and similar-", "Peaches", ["peaches", "nectarines"], ["peach", "pessego", "melocoton", "peche", "pfirsich", "pesca", "perzik", "nectarin"]),
    ("apricots", "Apricots", "Apricots", None, ["apricots"], ["apricot", "alperce", "damasco", "albaricoque", "abricot", "aprikose", "albicocc", "abrikoz"]),
    ("cherries", "Cherries", "Cherries (sweet)", "Cherries", ["cherries"], ["cherr", "cereja", "cereza", "cerise", "kirsch", "cilieg", "kers"]),
    ("plums", "Plums", "Plums", "Plums", ["plums", "prunes"], ["plum", "prune", "ameixa", "ciruela", "pflaume", "prugn", "pruim"]),
    ("strawberries", "Strawberries", "Strawberries", "Strawberries", ["strawberries"], ["strawberr", "morango", "fresa", "fraise", "erdbeer", "fragol", "aardbei"]),
    ("raspberries", "Raspberries", "Raspberries (red and yellow)", None, ["raspberries"], ["raspberr", "framboes", "frambues", "framboise", "himbeer", "lampon", "framboz"]),
    ("blueberries", "Blueberries", "Blueberries", "Blueberries, Fresh", ["blueberries"], ["blueberr", "mirtilo", "arandano", "myrtille", "heidelbeer", "mirtill", "bosbes"]),
    ("grapes", "Grapes", "Table grapes", "Grapes", ["grapes", "raisins", "grape-juices"], ["grape", "uva", "raisin", "traube", "druif", "sultana"]),
    ("wine-grapes", "Wine grapes", "Wine grapes", None, ["wines", "red-wines", "white-wines", "rose-wines", "sparkling-wines"], []),
    ("oranges", "Oranges", "Oranges", "Oranges", ["oranges", "orange-juices"], ["orange", "laranja", "naranja", "arancia", "sinaasappel"]),
    ("mandarins", "Mandarins", "Mandarins and similar-", "Tangerines", ["mandarines", "clementines"], ["mandarin", "tangerin", "clementin"]),
    ("lemons", "Lemons", "Lemons", None, ["lemons", "lemon-juices"], ["lemon", "limao", "limon", "citron", "zitrone", "limone", "citroen"]),
    ("bananas", "Bananas", "Common banana", "Bananas", ["bananas"], ["banana", "platano", "banane", "banaan"]),
    ("pineapples", "Pineapples", "Pineapples", "Pineapple, Fresh", ["pineapples"], ["pineapple", "ananas", "abacaxi", "pina"]),
    ("mangoes", "Mangoes", "Mangoes", "Mangoes", ["mangoes"], ["mango", "mangue"]),
    ("kiwis", "Kiwis", "Kiwi fruits (green, red, yellow)", "Kiwi Fruit", ["kiwis"], ["kiwi"]),
    ("avocados", "Avocados", "Avocados", "Avocado", ["avocados", "guacamole"], ["avocado", "abacate", "aguacate", "avocat"]),
    ("melons", "Melons", "Melons", "Cantaloupe", ["melons"], ["melon", "melao", "melone", "meloen"]),
    ("tomatoes", "Tomatoes", "Tomatoes", "Tomatoes", ["tomatoes", "tomato-sauces", "tomato-pastes", "ketchup", "canned-tomatoes"], ["tomat", "pomodor"]),
    ("peppers", "Sweet peppers", "Sweet peppers", "Sweet Bell Peppers", ["sweet-peppers", "bell-peppers"], ["pepper", "pimento", "pimiento", "poivron", "paprika", "peperon", "paprika"]),
    ("courgettes", "Courgettes", "Courgettes", "Summer Squash", ["courgettes", "zucchini"], ["courgette", "zucchin", "curgete", "calabacin"]),
    ("cucumbers", "Cucumbers", "Gherkins", "Cucumbers", ["cucumbers", "gherkins", "pickles"], ["cucumber", "pepino", "concombre", "gurke", "cetriol", "komkommer", "gherkin", "cornichon"]),
    ("carrots", "Carrots", "Carrots", "Carrots", ["carrots"], ["carrot", "cenoura", "zanahoria", "carotte", "karotte", "mohre", "carota", "wortel"]),
    ("potatoes", "Potatoes", "Main-crop potatoes", "Potatoes", ["potatoes", "potato-crisps", "chips-and-fries", "french-fries", "crisps"], ["potato", "batata", "patata", "pomme de terre", "kartoffel", "aardappel"]),
    ("onions", "Onions", "Onions", "Onions", ["onions"], ["onion", "cebola", "cebolla", "oignon", "zwiebel", "cipoll", "ui "]),
    ("leeks", "Leeks", "Leeks", None, ["leeks"], ["leek", "alho frances", "puerro", "poireau", "lauch", "porro", "prei"]),
    ("broccoli", "Broccoli", "Broccoli", "Broccoli", ["broccoli"], ["brocol", "brocco", "brokkoli"]),
    ("cauliflowers", "Cauliflowers", "Cauliflowers", "Cauliflower", ["cauliflowers"], ["cauliflower", "couve-flor", "coliflor", "chou-fleur", "blumenkohl", "cavolfior", "bloemkool"]),
    ("cabbages", "Cabbages", "Head cabbages", "Cabbage", ["cabbages", "sauerkraut"], ["cabbage", "repolho", "col ", "chou ", "kohl", "cavolo", "kool"]),
    ("kale", "Kale", "Kales and similar-", "Kale", ["kale"], ["kale", "couve", "col rizada", "chou frise", "grunkohl", "cavolo nero", "boerenkool"]),
    ("spinach", "Spinach", "Spinaches", "Spinach", ["spinachs", "spinach"], ["spinach", "espinafre", "espinaca", "epinard", "spinat", "spinac", "spinazie"]),
    ("celery", "Celery", "Celeries", "Celery", ["celery"], ["celery", "aipo", "apio", "celeri", "sellerie", "sedano", "selderij"]),
    ("beans", "Beans", "Beans (with pods) and similar-", "Green Beans", ["green-beans"], ["green bean", "feijao verde", "judia", "haricot vert", "fisole", "sperzieboon"]),
    ("dry-beans", "Dry beans", "Beans (dry) and similar-", "Garbanzo Beans, Dried", ["beans", "dried-beans", "kidney-beans", "white-beans", "chickpeas"], ["bean", "feijao", "frijol", "alubia", "haricot", "bohne", "fagiol", "boon", "chickpea", "grao", "garbanzo", "pois chiche", "kichererbse", "cece"]),
    ("peas", "Peas", "Peas (without pods) and similar-", "Snap Peas", ["peas", "green-peas"], ["pea", "ervilha", "guisante", "petit pois", "erbse", "pisell", "erwt"]),
    ("lentils", "Lentils", "Peas (dry) and similar-", None, ["lentils"], ["lentil", "lentilha", "lenteja", "lentille", "linse", "lenticch", "linz"]),
    ("wheat", "Wheat", "Common wheat grain", "Wheat Flour", ["breads", "pastas", "biscuits", "cakes", "wheat-flours", "crackers", "pizzas", "viennoiseries", "couscous", "breakfast-cereals"], ["wheat", "trigo", "ble ", "farine de ble", "weizen", "frumento", "grano", "tarwe", "semolin", "durum"]),
    ("barley", "Barley", "Barley grains", None, ["beers", "stouts", "ales", "lagers"], ["barley", "cevada", "cebada", "orge", "gerste", "orzo", "gerst", "malt"]),
    ("hops", "Hops", "Hops", None, ["beers", "stouts", "ales", "lagers"], ["hop", "lupulo", "houblon", "hopfen", "luppolo"]),
    ("oats", "Oats", "Oat grain", "Oats", ["oat-flakes", "rolled-oats", "porridges", "oatmeals"], ["oat", "aveia", "avena", "avoine", "hafer", "haver"]),
    ("rye", "Rye", "Rye grain", None, ["rye-breads"], ["rye", "centeio", "centeno", "seigle", "roggen", "segale", "rogge"]),
    ("rice", "Rice", "Rice grain", "Rice", ["rices", "rice-cakes"], ["rice", "arroz", "riz", "reis", "riso", "rijst"]),
    ("maize", "Maize", "Maize grain", "Corn Grain", ["corn-flakes", "popcorn", "tortilla-chips", "corn-chips"], ["maize", "corn", "milho", "maiz", "mais"]),
    ("soy", "Soybeans", "Soyabeans for oil", "Soybean Grain", ["tofu", "soy-sauces", "soy-beverages", "soy-milks"], ["soy", "soja"]),
    ("peanuts", "Peanuts", "Peanuts", "Peanut Butter", ["peanuts", "peanut-butters"], ["peanut", "amendoim", "cacahuete", "mani ", "arachide", "cacahuete", "erdnuss", "arachid", "pinda"]),
    ("sesame", "Sesame", "Sesame seeds", None, ["tahini"], ["sesame", "sesamo", "sesam"]),
    ("sunflower", "Sunflower", "Sunflower seeds", None, ["sunflower-oils", "sunflower-seeds"], ["sunflower", "girassol", "girasol", "tournesol", "sonnenblume", "girasole", "zonnebloem"]),
    ("rapeseed", "Rapeseed", "Rapeseeds", None, ["rapeseed-oils", "colza-oils"], ["rapeseed", "colza", "canola", "raps", "koolzaad"]),
    ("olives", "Olives", "Olives for oil production", "Olives, Canned", ["olive-oils", "extra-virgin-olive-oils", "olives", "virgin-olive-oils"], ["olive", "azeite", "azeitona", "aceite de oliva", "aceituna", "olio d'oliva", "oliv"]),
    ("palm", "Oil palm", "Oil palms fruits", None, ["palm-oils"], ["palm oil", "oleo de palma", "aceite de palma", "huile de palme", "palmol", "olio di palma", "palmolie"]),
    ("cocoa", "Cocoa", "Cocoa beans and similar-", None, ["chocolates", "dark-chocolates", "milk-chocolates", "cocoa-powders", "cocoa-and-hazelnuts-spreads"], ["cocoa", "cacau", "cacao", "kakao"]),
    ("coffee", "Coffee", "Coffee beans, green", None, ["coffees", "ground-coffees", "coffee-beans", "instant-coffees", "coffee-capsules"], ["coffee", "cafe", "kaffee", "caffe", "koffie"]),
    ("tea", "Tea", "Teas leaves, dry and/or fermented, and similar", None, ["teas", "green-teas", "black-teas", "iced-teas"], ["tea", " cha ", " te ", " the ", "tee", "thee"]),
    ("sugar-beet", "Sugar beet", "Sugar beet roots", None, ["sugars", "white-sugars"], []),
    ("parsley", "Parsley", "Parsley", None, ["parsley"], ["parsley", "salsa", "perejil", "persil", "petersil", "prezzemol", "peterselie"]),
    ("basil", "Basil", "Basil", "Basil", ["basil", "pestos"], ["basil", "manjeric", "albahaca", "basilic", "basilikum", "basilico", "basilicum"]),
    ("almonds", "Almonds", None, "Almonds", ["almonds"], ["almond", "amendoa", "almendra", "amande", "mandel", "mandorl", "amandel"]),
    ("honey", "Honey", None, "Honey", ["honeys"], []),
    ("milk", "Milk", None, "Milk", ["milks", "butters", "creams"], []),
]

# Per name, the unprocessed product with the most samples (the list is sorted by samples, largest first).
efsa = {}
for x in load("pesticides/eu-efsa-2017-per-product.json")["products"]:
    n = x.get("product")
    if n and (n not in efsa or (efsa[n]["processed"] and not x["processed"])): efsa[n] = x
pdp = {}
for x in load("pesticides/usda-pdp-2016-2025.json")["summaries"]:
    c = x["commodity"]
    if c not in pdp or x["year"] > pdp[c]["year"]: pdp[c] = x
def eu_row(name):
    x = efsa.get(name)
    if not x: return None
    g = lambda k: [x[k]["samples"], x[k]["quantified_residue_pct"], x[k]["above_mrl_pct"]] if x.get(k) and x[k].get("samples") else None
    return {"name": name, "not_organic": g("not_organic"), "organic": g("organic")}
def us_row(name):
    x = pdp.get(name)
    if not x: return None
    g = lambda k: [x[k]["samples"], x[k]["with_any_residue_pct"], x[k]["over_us_limit_or_no_tolerance_pct"]] if x.get(k) and x[k].get("samples") else None
    base = x.get("not_organic") or x["all"]
    # EFSA values copied unchanged (CC BY-ND): [kind, qualifier, value, unit, year evaluated, DOI].
    ref = lambda v, kind: [kind, v.get("qualifier"), v["value"], v["unit"], (v.get("evaluated") or "")[:4], v.get("opinion_doi")] if v and v.get("value") is not None else None
    top = [{"n": t["pesticide"], "pct": t["found_in_pct"], "adi": ref(t.get("eu_adi"), "ADI"), "arfd": ref(t.get("eu_arfd"), "ARfD")}
           for t in base.get("top_residues", [])[:8]]
    return {"name": name, "year": x["year"], "not_organic": g("not_organic"), "organic": g("organic"),
            "median": base.get("median_residues_per_sample"), "imported": base.get("imported_pct"), "top": top}
crops = []
for key, label, eu, us, cats, words in CROPS:
    e, u = eu and eu_row(eu), us and us_row(us)
    if not e and not u: print("no data", key); continue
    crops.append({"key": key, "label": label, "cats": cats, "words": words, "eu": e, "us": u})
pest = {"built": "EFSA EU monitoring 2017 (CC BY 4.0) and USDA Pesticide Data Program 2016-2025 (public domain)", "crops": crops}
json.dump(pest, open(os.path.join(out, "pesticides.json"), "w"), ensure_ascii=False, separators=(",", ":"))

# Environment: product type -> AGRIBALYSE food (only the types the app knows)
agb = load("environment/agribalyse-foods.json")
amap = load("environment/off-category-to-agribalyse.json")["categories"]
types = set(json.load(open(os.path.join(out, "cat-typical.json")))["cats"])
foods, cats = {}, {}
for t in types:
    m = amap.get("en:" + t)
    if not m: continue
    if m.get("agb_code"):
        f = agb["foods"].get(m["agb_code"])
        if not f: continue
        foods[m["agb_code"]] = [f["name_en"], f["climate_kgco2e_per_kg"], f["ef_percentile_lower_is_better"], f["dqr"]]
        cats[t] = [m["agb_code"], m["match"], m["via"][3:]]
    elif m.get("percentile_median") is not None:
        cats[t] = [None, m["match"], m["via"][3:], m["percentile_median"], m.get("climate_median"), m.get("group_foods")]
env = {"built": "Source: ADEME, AGRIBALYSE v3.2 (Licence Ouverte 2.0); type links via the Open Food Facts taxonomy (ODbL)", "foods": foods, "cats": cats}
json.dump(env, open(os.path.join(out, "environment.json"), "w"), ensure_ascii=False, separators=(",", ":"))

# Additives: EFSA reference values, unchanged
ad = load("chemicals/additives-efsa-reference-values.json")["additives"]
adds = {}
for code, x in ad.items():
    v = x.get("latest_adi")
    if not v: continue
    adds[code] = {k: v.get(k) for k in ("kind", "value", "value_upper", "qualifier", "unit", "not_allocated", "evaluated", "opinion_title", "opinion_doi")}
json.dump({"built": "Source: EFSA OpenFoodTox 3.0 (CC BY-ND 4.0); values and wording unchanged", "additives": adds},
          open(os.path.join(out, "additives-efsa.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("crops", len(crops), "env types", len(cats), "env foods", len(foods), "additives", len(adds))
