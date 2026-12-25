// SAG — DEPLOY PROBE · SC-0062: δήλωση δείγματος νηματωδών (T-NEMLAB-01) + αρχική λίστα ταμπλό (W-NEMLIST-01): sync v20 → πυρήνας v50.207 → φόρμα v31 → ταμπλό → ημερολόγιο.
// Χωρίς scope = DRY RUN· {dry:false} = ανέβασμα. Η πρώτη ασυμφωνία σταματά τα επόμενα. Επαναφορά: τα αρχεία του commit 84ab5a0.
const zlib = require("zlib"), crypto = require("crypto");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io";
const PUB = "https://api.tago.io/file/67934c48e8e573000ae5964b/";
const RAW = "https://raw.githubusercontent.com/maccHeraklion/sag-macc/c0ac55108f35f1b7790a3d9fb49f266569db78df/";
let DRY = true;
try { const s = JSON.parse(process.env.T_ANALYSIS_DATA || "null"), o = Array.isArray(s) ? s[0] : s; if (o && String(o.dry) === "false") DRY = false; } catch (e) { /* dry */ }
const TASKS = [
  { id: "68fe925b3607df0010ef833c", path: "analysis/setFieldParametersFromDeviceData.js", eol: "\n", want: "1831fec10cf50ea78ac7ca70894fb4cbb30d57c9acaed1a6d4d6830ec1095f29", before: "5f4e0d25bc022562fa973bcf4aa3fa2cbbd465b787ac57bf85f33a3852214507" },
  { id: "6898958ea9fc0d000a382484", path: "analysis/runPerTich.js", eol: "\r\n", want: "3fb9e2f80b3a64575b5e4f9ed50ad7ea64834e7f5dc7dc23638b7537bdc0dc5a", before: "c86bbbf1c002d1bccdf7fabd0911c1106311b0d71885b2de951b62a6b1258bea" },
  { file: "html_files/configuration.html", ct: "text/html", path: "custom_html_files/configuration.html", eol: "\n", want: "cf40018ca6dea31682bfe806db4c8013c49d465fd8cd32a5b63243c5492c565c", before: "4aa40722debff8252d0f47a5ace6e107cde823d9ef22e882e1609b9060f7831d" },
  { file: "storage/sagMain/index-7cbd9a4e.js", ct: "text/javascript", path: "_dist-sagMain/index-7cbd9a4e.js", eol: "\n", want: "3feb80edf5e5471c70c757591ce24e1fdf193f99ad560f322d4e9679817443c6", before: "d1c52a4154089dd9b033b38f9491caa7d8644304d29e43dd0dc43a5832a7ced0" },
  { file: "html_files/sag-changelog.json", ct: "application/json", path: "changelog/system_changelog.json", eol: "\n", want: "75efd0bfd9e97e4208e160295c6b8f91adeb8cd4f6df58aa1ce8366204c42bd2", before: "490dafddfb931ee743c92f824ee326a7bfc91b50b811372984f14c6364c9175b" },
];
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex"), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(path, body) {
  const headers = { Authorization: TOKEN }; if (typeof body === "string") headers["Content-Type"] = "application/json";
  const j = await (await fetch(API + path, body ? { method: "POST", headers, body } : { headers })).json().catch(() => ({}));
  if (!j.status) throw new Error(path + " -> " + JSON.stringify(j.message || j).slice(0, 200));
  return j.result;
}
async function live(t) {
  if (t.file) { const r = await fetch(PUB + t.file + "?n=" + Date.now() + Math.random(), { cache: "no-store" }); return { b: Buffer.from(await r.arrayBuffer()), ct: String(r.headers.get("content-type")) }; }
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
  const min = new Date().getUTCMinutes(), hr = new Date().getUTCHours();
  if (!DRY && ((min > 15 && min < 25) || (hr === 0 && min >= 10 && min <= 30))) { console.log("DP|STOP|εκτός παραθύρου ανεβάσματος (ο πυρήνας τρέχει στο :21)"); return; }
  for (const t of TASKS) {
    try {
      const g = await fetch(RAW + t.path); if (!g.ok) throw new Error("GitHub " + g.status);
      const body = Buffer.from((await g.text()).replace(/\r\n/g, "\n").replace(/\n/g, t.eol), "utf8"), b = await live(t), hb = sha(b.b);
      if (sha(body) !== t.want) { console.log(`DP|STOP|${t.path}|το αρχείο του git δεν είναι το αναμενόμενο ${sha(body).slice(0, 12)}`); return; }
      if (hb !== t.before) { console.log(`DP|STOP|${t.path}|το ζωντανό δεν είναι το αναμενόμενο: ${hb.slice(0, 12)} ${b.b.length} bytes ${b.ct}`); return; }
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
