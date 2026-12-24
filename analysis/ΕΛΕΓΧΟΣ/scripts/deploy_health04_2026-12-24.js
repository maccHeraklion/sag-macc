// SAG — DEPLOY PROBE · T-HEALTH-04 (SC-0055): stationHealth v1.3, gatewayLiveness, δημόσιο ημερολόγιο.
// Πολιτικές 6aad48f0 και 6b0aa334 ΕΝΕΡΓΕΣ μόνο κατά το ανέβασμα. Χωρίς scope = DRY RUN· {dry:false} = ανέβασμα.
const zlib = require("zlib"), crypto = require("crypto");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io";
const RAW = "https://raw.githubusercontent.com/maccHeraklion/sag-macc/1d533402c3e3ea42a41e5a258ca36dad473b0c51/";
const FILE = "html_files/sag-changelog.json", PUB = "https://api.tago.io/file/67934c48e8e573000ae5964b/" + FILE, CT = "application/json";
const TASKS = [
  { id: "6b0a07adb7ab66000c5c2404", path: "analysis/stationHealth.js", want: "2a76613afc043f3c49c5b6d13702eb07636b0e44765307c965546f4d713db194", before: "3887c9f17c2840d30ac983591cabeb92c1c82127ffd63a7e61b9c6ba64957f7f" },
  { id: "6aaec78ecaa1f0000cb2064c", path: "analysis/gatewayLiveness.js", want: "6228132a57b1e24a13bfd4bfae8994401038df7ce72bd8748704d9f400220937", before: "9496fba9ad82b124f1dc1ba0add30c7c7b9d014d9339d3a5e4d0a90c7b50d59e" },
  { path: "changelog/system_changelog.json", want: "91b9f1b070f1cfab3fd9f435db54225f7d7f3bd30a3ff409f48562d4175487fe", before: "dc166332cbe15f33b5fa4bfcdfda72fa8d0b87dc4ebb4ef6bd17872c588b5926" },
];
let DRY = true;
try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"), o = Array.isArray(sc) ? sc[0] : sc; if (o && String(o.dry) === "false") DRY = false; } catch (e) { /* dry */ }
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const lf = (b) => Buffer.from(b.toString("utf8").replace(/\r\n/g, "\n"), "utf8");
async function api(p, body) {
  const headers = { Authorization: TOKEN }; if (body && !(body instanceof FormData)) headers["Content-Type"] = "application/json";
  const j = await (await fetch(API + p, body ? { method: "POST", headers, body } : { headers })).json();
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 200)); return j.result;
}
async function live(t) {
  if (t.id) { const m = await api("/analysis/" + t.id + "/download"); const b = Buffer.from(await (await fetch(m.url)).arrayBuffer()); return b[0] === 0x1f && b[1] === 0x8b ? zlib.gunzipSync(b) : b; }
  const r = await fetch(PUB + "?nocache=" + Date.now() + Math.random().toString(36).slice(2), { cache: "no-store" }); t.ct = String(r.headers.get("content-type") || ""); return Buffer.from(await r.arrayBuffer());
}
async function upload(t, body) {
  if (t.id) return api("/analysis/" + t.id + "/upload", JSON.stringify({ file: body.toString("base64"), file_name: "script.js", language: "node" }));
  const fd = (o) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.append(k, v); return f; };
  const id = await api("/files", fd({ multipart_action: "start", filename: FILE, public: "true", contentType: CT }));
  const f = fd({ multipart_action: "upload", filename: FILE, public: "true", upload_id: id, part: "1" }); f.append("file", new Blob([body], { type: CT }), FILE);
  const part = await api("/files", f);
  return api("/files", JSON.stringify({ multipart_action: "end", filename: FILE, public: true, upload_id: id, parts: [{ ETag: part.ETag, PartNumber: 1 }] }));
}
(async () => {
  console.log("D4|=== " + (DRY ? "DRY RUN" : "ΑΝΕΒΑΣΜΑ") + " " + new Date().toISOString());
  const plan = [];
  for (const t of TASKS) {
    const body = lf(Buffer.from(await (await fetch(RAW + t.path)).arrayBuffer())), b = lf(await live(t));
    const ok = sha(body) === t.want && sha(b) === t.before;
    console.log("D4|" + (ok ? "ΕΤΟΙΜΟ" : "STOP") + "|" + t.path + "|git " + sha(body).slice(0, 12) + "|ζωντανό " + sha(b).slice(0, 12));
    plan.push([t, body, ok]);
  }
  if (DRY || plan.some((x) => !x[2])) return console.log("D4|=== ΤΕΛΟΣ χωρίς ανέβασμα");
  for (const [t, body] of plan) {
    await upload(t, body); let good = false;
    for (let k = 0; k < 5 && !good; k++) { if (k) await new Promise((r) => setTimeout(r, 12000)); good = sha(await live(t)) === t.want && (t.id || t.ct.startsWith(CT)); }
    console.log("D4|" + (good ? "OK" : "FAIL") + "|" + t.path); if (!good) break;
  }
  console.log("D4|=== ΤΕΛΟΣ");
})().catch((e) => console.log("D4|ERR|" + e.message));
