// SAG — DEPLOY PROBE · SC-0065 (T-CONTROL-01): σελίδα «Κέντρο Διαχείρισης» (νέο αρχείο) → ημερολόγιο. Δεν αγγίζει πυρήνα.
// Χωρίς scope = DRY RUN· {dry:false} = ανέβασμα. Η πρώτη ασυμφωνία σταματά τα επόμενα.
const zlib = require("zlib"), crypto = require("crypto");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io";
const PUB = "https://api.tago.io/file/67934c48e8e573000ae5964b/";
const RAW = "https://raw.githubusercontent.com/maccHeraklion/sag-macc/4c78ad81d6bf26f40d8fed4878b1fbb6d2a4f922/";
let DRY = true;
try { const s = JSON.parse(process.env.T_ANALYSIS_DATA || "null"), o = Array.isArray(s) ? s[0] : s; if (o && String(o.dry) === "false") DRY = false; } catch (e) { /* dry */ }
const TASKS = [
  { file: "html_files/control-center.html", ct: "text/html", path: "custom_html_files/control-center.html", eol: "\n", want: "e74b2ade6509c65bd4facdbe610151241aaade4fac10da2e173bc3b8980b254d", before: "ABSENT" },
  { file: "html_files/sag-changelog.json", ct: "application/json", path: "changelog/system_changelog.json", eol: "\n", want: "25e26da2a9703b269196f568f2572f67ed91120d6412b085caa45fbe07439090", before: "fdd9be7971a15d1c654b53c95de0ea73319d073990037dee65a8acd058238824" },
];
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex"), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(path, body) {
  const headers = { Authorization: TOKEN }; if (typeof body === "string") headers["Content-Type"] = "application/json";
  const j = await (await fetch(API + path, body ? { method: "POST", headers, body } : { headers })).json().catch(() => ({}));
  if (!j.status) throw new Error(path + " -> " + JSON.stringify(j.message || j).slice(0, 200));
  return j.result;
}
async function live(t) {
  if (t.file) { const r = await fetch(PUB + t.file + "?n=" + Date.now() + Math.random(), { cache: "no-store" }); return { absent: r.status === 403 || r.status === 404, b: Buffer.from(await r.arrayBuffer()), ct: String(r.headers.get("content-type")) }; }
  const m = await api(`/analysis/${t.id}/download`), b = Buffer.from(await (await fetch(m.url)).arrayBuffer());
  return { b: b[0] === 0x1f && b[1] === 0x8b ? zlib.gunzipSync(b) : b, ct: "" };
}
async function put(t, body) {
  if (t.id) return api(`/analysis/${t.id}/upload`, JSON.stringify({ file: body.toString("base64"), file_name: "script.js", language: "node" }));
  const ct = t.ct, form = (o) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.append(k, v); return f; };
  const up = await api("/files", form({ multipart_action: "start", filename: t.file, public: "true", contentType: ct }));
  const f = form({ multipart_action: "upload", filename: t.file, public: "true", upload_id: up, part: "1" }); f.append("file", new Blob([body], { type: ct }), t.file);
  const p = await api("/files", f);
  return api("/files", JSON.stringify({ multipart_action: "end", filename: t.file, public: true, upload_id: up, parts: [{ ETag: p.ETag, PartNumber: 1 }] }));
}
(async () => {
  console.log(`DP|${DRY ? "DRY RUN" : "ΑΝΕΒΑΣΜΑ"}|${new Date().toISOString()}`);
  for (const t of TASKS) {
    try {
      const g = await fetch(RAW + t.path); if (!g.ok) throw new Error("GitHub " + g.status);
      const body = Buffer.from((await g.text()).replace(/\r\n/g, "\n").replace(/\n/g, t.eol), "utf8"), b = await live(t), hb = sha(b.b);
      if (sha(body) !== t.want) { console.log(`DP|STOP|${t.path}|το αρχείο του git δεν είναι το αναμενόμενο ${sha(body).slice(0, 12)}`); return; }
      if (t.before === "ABSENT" ? !b.absent : hb !== t.before) { console.log(`DP|STOP|${t.path}|το ζωντανό δεν είναι το αναμενόμενο: ${hb.slice(0, 12)} ${b.b.length} bytes ${b.ct}`); return; }
      console.log(`DP|ΕΛΕΓΧΘΗΚΕ|${t.path}|bytes=${b.b.length}→${body.length}|πριν=${hb.slice(0, 12)}`);
      if (DRY) continue;
      await put(t, body);
      let a = null, ok = false;
      for (let k = 0; k < 6 && !ok; k++) { if (k) await sleep(10000); a = await live(t); ok = sha(a.b) === t.want && (!t.file || a.ct.startsWith(t.ct)); }
      console.log(`DP|${ok ? "OK" : "FAIL"}|${t.path}|μετά=${sha(a.b).slice(0, 12)}|${a.ct}`);
      if (!ok) return;
    } catch (e) { console.log(`DP|ERR|${t.path}|${e.message}`); return; }
  }
  console.log("DP|ΤΕΛΟΣ");
})();
