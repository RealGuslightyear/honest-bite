// When nobody has typed a product's ingredient list into Open Food Facts, its uploaded photos often still show it.
// Open Food Facts runs text recognition (Google Cloud Vision) on every photo and publishes the result next to the
// photo. We read that text and pick out the ingredient list. Only the barcode is used in the request.
const HOSTS = [
  (path, id) => `https://images.openfoodfacts.org/images/products/${path}/${id}.json`,
  (path, id) => `https://openfoodfacts-images.s3.eu-west-3.amazonaws.com/data/${path}/${id}.json.gz`,
];
export function imagePath(code) {
  const c = String(code);
  if (c.length <= 8) return c;
  const m = c.padStart(13, "0").match(/^(\d{3})(\d{3})(\d{3})(\d+)$/);
  return m ? m.slice(1).join("/") : c;
}
// Photo ids to try: the photo chosen as "ingredients" first, then the newest other photos.
export function photoIds(p) {
  const im = p.images || {};
  const up = im.uploaded || im;
  const sel = im.selected || im;
  const ids = [];
  const selIng = [];
  for (const [k, v] of Object.entries(sel)) {
    if (/^ingredients/.test(k) && v) { if (v.imgid) selIng.push(String(v.imgid)); else if (typeof v === "object") for (const x of Object.values(v)) if (x && x.imgid) selIng.push(String(x.imgid)); }
  }
  const raw = Object.keys(up).filter((k) => /^\d+$/.test(k)).sort((a, b) => Number(b) - Number(a));
  for (const id of [...selIng, ...raw]) if (!ids.includes(id)) ids.push(id);
  return ids.slice(0, 6);
}
const HEAD = /(ingredientes|ingredients|ingr[ée]dients|ingredienti|zutaten|ingredi[ëe]nten|ingredienser|sk[łl]adniki)\s*[:：.]?\s*/i;
const STOP = /\n\s*\n|informaci[oó]n nutricional|informa[cç][aã]o nutricional|valor(es)? (nutricional|energ)|nutrition(al)? (information|facts)|valeurs? nutritionnelles|n[äa]hrwert|modo de (empleo|uso|prepar)|preparaci[oó]n|conservaci[oó]n|conserva[cç][aã]o|consumir preferentemente|best before|à consommer|mindestens haltbar|instrucciones|aviso importante|advertencia|important:/i;
const LANG = { ingredientes: "es", ingredients: "en", "ingrédients": "fr", ingredients_fr: "fr", ingredienti: "it", zutaten: "de", "ingrediënten": "nl", ingredienten: "nl" };
export function ingredientsFromText(text) {
  if (!text) return null;
  const m = text.match(HEAD);
  if (!m) return null;
  let rest = text.slice(m.index + m[0].length);
  const stop = rest.search(STOP);
  if (stop > 0) rest = rest.slice(0, stop);
  rest = rest.slice(0, 1500).replace(/-\n/g, "").replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim();
  if (rest.length < 20 || (rest.match(/,/g) || []).length < 2) return null;
  const word = m[1].toLowerCase();
  const lang = /^ingredientes$/.test(word) ? (/\b(leite|a[cç]úcar|óleo|vitamina)\b/i.test(rest) && !/\b(leche|aceite)\b/i.test(rest) ? "pt" : "es") : LANG[word] || (/^ingr.dients$/.test(word) && /é/.test(m[1]) ? "fr" : "en");
  return { text: rest, lang };
}
async function fetchOcr(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error("HTTP " + res.status);
  let json;
  if (url.endsWith(".gz") && typeof DecompressionStream !== "undefined") {
    const buf = new Uint8Array(await res.arrayBuffer());
    // Some servers already decompress it for us; gzip starts with 1f 8b.
    if (buf[0] === 0x1f && buf[1] === 0x8b) json = JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
    else json = JSON.parse(new TextDecoder().decode(buf));
  } else json = await res.json();
  const r = (json.responses || [json])[0] || {};
  return r.fullTextAnnotation?.text || r.textAnnotations?.[0]?.description || "";
}
// Returns { text, lang, photo } or null. Never throws.
export async function readIngredientsFromPhotos(p, { timeout = 8000 } = {}) {
  const ids = photoIds(p);
  if (!ids.length) return null;
  const path = imagePath(p.code);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    for (const id of ids) {
      for (const host of HOSTS) {
        try {
          const found = ingredientsFromText(await fetchOcr(host(path, id), ctl.signal));
          if (found) return { ...found, photo: `https://images.openfoodfacts.org/images/products/${path}/${id}.jpg` };
          break; // this photo has readable text but no ingredient list: try the next photo
        } catch { if (ctl.signal.aborted) return null; }
      }
    }
    return null;
  } finally { clearTimeout(timer); }
}
