// Product titles in English: "Brand: Name", using the product's real name rather than a word-for-word translation of a
// generic description. Order: the English name; the name in the language of the country that made it (from the barcode);
// the main name; any other language. Machine translation only for the non-English name that's left.
const NAME_LANGS = ["en", "pt", "es", "fr", "it", "de", "nl"];

// GS1 prefix -> main language of that country (only the ones the app reads).
export function originLang(code) {
  const c = String(code || "").padStart(13, "0"), n3 = Number(c.slice(0, 3));
  if (n3 >= 1 && n3 <= 139) return "en"; // USA, Canada
  if (n3 >= 300 && n3 <= 379) return "fr";
  if (n3 >= 400 && n3 <= 440) return "de";
  if (n3 >= 500 && n3 <= 509) return "en"; // UK
  if (n3 === 560) return "pt";
  if (n3 >= 800 && n3 <= 839) return "it";
  if (n3 >= 840 && n3 <= 849) return "es";
  if (n3 >= 870 && n3 <= 879) return "nl";
  if (n3 >= 930 && n3 <= 939) return "en"; // Australia
  return null;
}

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const fold = (s) => s.normalize("NFD").replace(/\p{Mn}/gu, "").toLowerCase();

// The brand once, at the front: "Super Bock Stout" with brand "Super Bock" -> "Stout".
export function stripBrand(name, brand) {
  name = clean(name); brand = clean(brand);
  if (!brand || !name) return name;
  const f = fold(name), b = fold(brand);
  let i = f.indexOf(b);
  if (i < 0) return name;
  const out = clean((name.slice(0, i) + " " + name.slice(i + brand.length)).replace(/^[\s\-–:·,]+|[\s\-–:·,]+$/g, ""));
  return out.length >= 2 ? out : name;
}

export function bestName(p) {
  const origin = originLang(p.code);
  for (const l of ["en", origin, p.lang].filter(Boolean)) {
    const v = clean(p["product_name_" + l]);
    if (v) return { name: v, lang: l };
  }
  if (clean(p.product_name)) return { name: clean(p.product_name), lang: p.lang || origin || "" };
  for (const l of NAME_LANGS) {
    const v = clean(p["product_name_" + l]);
    if (v) return { name: v, lang: l };
  }
  const v = clean(p.generic_name);
  return v ? { name: v, lang: p.lang || origin || "" } : { name: "", lang: "" };
}

export const brandOf = (p) => clean(String(p.brands || "").split(",")[0]);

// The title shown everywhere. `english` is a translated name, when we have one.
export function titleOf(p, english) {
  const brand = brandOf(p);
  const { name } = bestName(p);
  const n = stripBrand(english || name, brand);
  if (brand && n && fold(n) !== fold(brand)) return `${brand}: ${n}`;
  return n || brand || "Unnamed product";
}
