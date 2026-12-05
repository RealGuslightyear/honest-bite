// Products the app couldn't find (or could only read from the person's own label photo) are reported in the background,
// so they can be researched and added. Only product details are sent: barcode, country, reason, label text, app version.
// Reports wait on the phone until they can be sent (offline, or before the form below is set up).
const FORM = {
  url: "", // Google Form "formResponse" address
  fields: { code: "", country: "", reason: "", text: "", version: "" }, // its entry.NNN ids
};
const KEY = "fc.reports";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
const write = (q) => { try { localStorage.setItem(KEY, JSON.stringify(q.slice(-200))); } catch {} };

export function reportProduct({ code, country, reason, text = "", version = "" }) {
  const q = read().filter((r) => !(r.code === code && r.reason === reason));
  q.push({ code, country: country || "", reason, text: String(text).slice(0, 4000), version, ts: Date.now() });
  write(q);
  flushReports();
}

let busy = false;
export async function flushReports(fetchFn = fetch) {
  if (busy || !FORM.url || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
  busy = true;
  try {
    for (const r of read()) {
      const body = new URLSearchParams();
      for (const [k, id] of Object.entries(FORM.fields)) if (id) body.set(id, String(r[k] ?? ""));
      try {
        // Google Forms doesn't answer cross-site requests readably, so a sent request counts as delivered.
        await fetchFn(FORM.url, { method: "POST", mode: "no-cors", body });
        write(read().filter((x) => !(x.code === r.code && x.reason === r.reason)));
      } catch { break; }
    }
  } finally { busy = false; }
}
export const pendingReports = () => read().length;
