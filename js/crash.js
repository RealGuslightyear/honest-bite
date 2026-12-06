// Crash reporting, in the background like missing-product reports, to the same Google Form (reason "crash").
// Sent: the error message, where in our code it happened, the screen (route), app version and a rough device type
// ("iPhone, Safari"). Nothing about the person. Each different error is sent once per app version per phone, at most 5 a day.
import { reportProduct } from "./report.js";

const KEY = "fc.crashes";
const MAX_PER_DAY = 5;
const IGNORE = /ResizeObserver loop|Failed to fetch|Load failed|NetworkError|network error|AbortError|The operation was aborted|^Script error\.?$/i;

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
const write = (x) => { try { localStorage.setItem(KEY, JSON.stringify(x)); } catch {} };

// Short stable id for an error, so repeats group together in the sheet.
export function fingerprint(msg, where) {
  let h = 5381;
  for (const ch of `${msg}|${where}`) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

// "https://x.github.io/honest-bite/js/app.js?v=1:120:7" -> "js/app.js:120:7". Frames outside the app are dropped.
export function ourFrames(stack, origin) {
  return String(stack || "").split("\n")
    .map((l) => { const m = l.match(/(https?:\/\/[^\s)]+?):(\d+):(\d+)/); return m && (!origin || m[1].startsWith(origin)) ? `${m[1].replace(/^https?:\/\/[^/]+\/(honest-bite\/)?/, "").replace(/\?.*$/, "")}:${m[2]}:${m[3]}` : null; })
    .filter(Boolean).slice(0, 6);
}

export function deviceType(ua = "") {
  const os = /iPhone|iPad|iPod/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "other";
  const br = /SamsungBrowser/.test(ua) ? "Samsung Internet" : /EdgA?\//.test(ua) ? "Edge" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "other";
  return `${os}, ${br}`;
}

// Report one error. Returns true when it was queued for sending.
export function reportCrash(err, { version = "", route = "", ua = "", origin = "", now = Date.now() } = {}) {
  const msg = String((err && (err.message || err.reason?.message)) || err || "unknown error").slice(0, 300);
  if (IGNORE.test(msg)) return false;
  const frames = ourFrames(err && (err.stack || err.reason?.stack), origin);
  if (origin && err && err.stack && !frames.length) return false; // thrown by a browser extension or another site
  const id = fingerprint(msg, frames[0] || "");
  const seen = read();
  const day = new Date(now).toISOString().slice(0, 10);
  if (seen[`${version}|${id}`]) return false;
  if ((seen[`day|${day}`] || 0) >= MAX_PER_DAY) return false;
  for (const k of Object.keys(seen)) if (k.startsWith("day|") && k !== `day|${day}`) delete seen[k];
  seen[`${version}|${id}`] = 1; seen[`day|${day}`] = (seen[`day|${day}`] || 0) + 1;
  write(seen);
  const text = [`Error: ${msg}`, frames.length ? `Where: ${frames.join(" < ")}` : "", `Screen: ${String(route).replace(/[?&].*$/, "").slice(0, 60) || "#/"}`, `Device: ${deviceType(ua)}`].filter(Boolean).join("\n");
  reportProduct({ code: `crash-${id}`, country: "", reason: "crash", text, version });
  return true;
}

export function watchCrashes(version) {
  const ctx = () => ({ version, route: location.hash, ua: navigator.userAgent, origin: location.origin });
  window.addEventListener("error", (e) => { try { reportCrash(e.error || e.message, ctx()); } catch {} });
  window.addEventListener("unhandledrejection", (e) => { try { reportCrash(e.reason, ctx()); } catch {} });
  return (err) => { try { reportCrash(err, ctx()); } catch {} };
}
