// SAG — DEPLOY PROBE · T-ZONECARD-01: πυρήνας v50.201 (6898958e) + δημόσιο ημερολόγιο αλλαγών και περιγραφή δεδομένων.
// Πολιτική 6aad48f0 ΕΝΕΡΓΗ μόνο κατά το ανέβασμα. Χωρίς scope = DRY RUN· {dry:false, only:"<κομμάτι διαδρομής>"} = μόνο αυτό.
// Ο v50.201 προσθέτει μόνο τη σκιώδη «ζώνη του παραγωγού» (zonecard_shadow), που εκτελείται μετά την εγγραφή της κάρτας.
// Σε ανέβασμα, STOP/ERR/FAIL σταματά τα επόμενα.
const zlib = require("zlib");
const crypto = require("crypto");

const TOKEN = process.env.T_ANALYSIS_TOKEN;
const API = "https://api.us-e1.tago.io";
const PUBLIC_FILE_BASE = "https://api.tago.io/file/67934c48e8e573000ae5964b/";
const REPO_RAW = "https://raw.githubusercontent.com/maccHeraklion/sag-macc";

let DRY_RUN = true, ONLY = "";
try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); const o = Array.isArray(sc) ? sc[0] : sc; if (o && (o.dry === false || String(o.dry) === "false")) DRY_RUN = false; if (o && typeof o.only === "string") ONLY = o.only; } catch (e) { /* dry */ }
const TASKS = [   // expectLiveBefore: ζωντανός πυρήνας v50.200 (c08488fa) · δημόσιο ημερολόγιο SC-0047 (112f7c34) · περιγραφή (a5ddd5d7)
  { kind: "analysis", id: "6898958ea9fc0d000a382484", path: "analysis/runPerTich.js", eol: "crlf", language: "node", commit: "5a32401418493c16a3ea17074d28d6bfc7c016b7",
    sha256: "1c1d8351e8b699e7c6c208d52a95e2aac9abcf0cdf72da9f972148c60060e12f", expectLiveBefore: "c08488fa03596627acb858b41328058caf92a4ee246502edbc3cfcdbb068039f" },
  { kind: "file", target: "html_files/sag-changelog.json", path: "changelog/system_changelog.json", eol: "lf", contentType: "application/json", commit: "a996197fbe8751d5f3be6a59291f68ea8fbedede",
    sha256: "0d3b124b5524ecee58e4c1fe99d2f16eca1f97e4a1d983e4021531ba58a74f59", expectLiveBefore: "112f7c34713987ef2b6fcaa9f0d6abf1a62b9a72db73ec9076f617e8513e7ed6" },
  { kind: "file", target: "html_files/sag-data-dictionary.json", path: "changelog/data_dictionary.json", eol: "lf", contentType: "application/json", commit: "a996197fbe8751d5f3be6a59291f68ea8fbedede",
    sha256: "54dd9f694e0a8dcaeeaccb7d7eefe1e035a666854d98528da9f853237f5ab6d7", expectLiveBefore: "a5ddd5d79173566e050ed57594034cd2fe09e1aa60232483e982fabd4cef4994" },
];

const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const normalize = (buf, eol) => {
  let s = buf.toString("utf8");
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
  s = s.replace(/\r\n/g, "\n");
  if (eol === "crlf") s = s.replace(/\n/g, "\r\n");
  return Buffer.from(s, "utf8");
};
async function api(path, opts = {}) {
  const headers = { Authorization: TOKEN, ...(opts.headers || {}) };
  if (!(opts.body instanceof FormData)) headers["Content-Type"] = "application/json";
  const r = await fetch(API + path, { ...opts, headers });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(path + " -> " + JSON.stringify(j.message || j).slice(0, 300));
  return j.result;
}
async function fetchGithub(path, commit) {
  const url = `${REPO_RAW}/${commit}/${path}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error("GitHub " + r.status + " " + url);
  return Buffer.from(await r.arrayBuffer());
}
async function downloadAnalysis(id) {
  const meta = await api(`/analysis/${id}/download`);
  const buf = Buffer.from(await (await fetch(meta.url)).arrayBuffer());
  return (buf[0] === 0x1f && buf[1] === 0x8b) ? zlib.gunzipSync(buf) : buf;
}
async function fetchPublicFile(target) {
  const r = await fetch(PUBLIC_FILE_BASE + target + "?nocache=" + Date.now() + Math.random().toString(36).slice(2), { redirect: "follow", cache: "no-store" });
  return { buf: Buffer.from(await r.arrayBuffer()), ct: String(r.headers.get("content-type") || "") };
}
async function uploadFileMultipart(target, body, contentType, isPublic = true) {
  const fdStart = new FormData();
  fdStart.append("multipart_action", "start"); fdStart.append("filename", target); fdStart.append("public", JSON.stringify(isPublic)); fdStart.append("contentType", contentType);
  const uploadID = await api("/files", { method: "POST", body: fdStart });
  const fdPart = new FormData();
  fdPart.append("multipart_action", "upload"); fdPart.append("filename", target); fdPart.append("public", JSON.stringify(isPublic));
  fdPart.append("upload_id", uploadID); fdPart.append("part", "1"); fdPart.append("file", new Blob([body], { type: contentType }), target);
  const part = await api("/files", { method: "POST", body: fdPart });
  const done = await api("/files", { method: "POST", body: JSON.stringify({ multipart_action: "end", filename: target, public: isPublic, upload_id: uploadID, parts: [{ ETag: part.ETag, PartNumber: 1 }] }) });
  return { uploadID, done };
}
async function verifyPublicFile(target, body, contentType) {
  let v = null;
  for (let attempt = 1; attempt <= 5; attempt++) {
    const { buf: got, ct } = await fetchPublicFile(target);
    const okBytes = got.length === body.length && sha(got) === sha(body);
    const okType = ct.toLowerCase().startsWith(contentType.toLowerCase());
    v = { okBytes, okType, ct, bytes: got.length, attempt };
    if (okBytes && okType) return v;
    console.log(`WAIT|file ${target}|δοκιμή ${attempt}: bytes=${got.length}/${body.length} — πιθανό CDN cache, ξανά σε 15 s`);
    await sleep(15000);
  }
  return v;
}

(async () => {
  console.log(`=== DEPLOY PROBE · ${DRY_RUN ? "DRY RUN" : "ΑΝΕΒΑΣΜΑ"} · ${new Date().toISOString()} ===`);
  let halted = false;
  for (const t of TASKS) {
    if (ONLY && !(t.path.includes(ONLY) || String(t.target || "").includes(ONLY))) { console.log(`SKIP|${t.path}|εκτός only`); continue; }
    if (/^__/.test(String(t.commit)) || /^__/.test(String(t.sha256))) { console.log(`SKIP|${t.path}|δεν έχει οριστεί commit/sha ακόμη`); continue; }
    if (halted) { console.log(`HALT|${t.path}|δεν ανεβαίνει: προηγούμενο βήμα δεν επιβεβαιώθηκε`); continue; }
    try {
      const body = normalize(await fetchGithub(t.path, t.commit), t.eol);
      const h = sha(body);
      console.log(`GH|${t.path}|bytes=${body.length}|sha256=${h}`);
      if (t.sha256 && h !== t.sha256) { console.log(`STOP|${t.path}|sha256 ΔΙΑΦΕΡΕΙ από το αναμενόμενο ${t.sha256.slice(0, 12)}… — ΔΕΝ ανεβαίνει`); if (!DRY_RUN) halted = true; continue; }
      if (t.kind === "analysis") {
        const liveBefore = await downloadAnalysis(t.id);
        const hb = sha(liveBefore), hbn = sha(normalize(liveBefore, "lf"));
        console.log(`LIVE_BEFORE|analysis ${t.id}|bytes=${liveBefore.length}|sha256=${hb}|lf=${hbn}`);
        if (t.expectLiveBefore && hb !== t.expectLiveBefore && hbn !== t.expectLiveBefore) { console.log(`STOP|analysis ${t.id}|ο ζωντανός ΔΕΝ είναι ο αναμενόμενος (${t.expectLiveBefore.slice(0, 12)}…) — ΔΕΝ ανεβαίνει`); if (!DRY_RUN) halted = true; continue; }
        if (DRY_RUN) { console.log(`DRY|analysis ${t.id}`); continue; }
        await api(`/analysis/${t.id}/upload`, { method: "POST", body: JSON.stringify({ file: body.toString("base64"), file_name: "script.js", language: t.language || "node" }) });
        let ha = "";   // 20/12: η άμεση λήψη έδωσε τον παλιό κώδικα — ξαναδοκιμή έως 5 φορές ανά 10 s πριν δηλωθεί αποτυχία
        for (let k = 1; k <= 5; k++) { ha = sha(await downloadAnalysis(t.id)); if (ha === h) break; console.log(`WAIT|analysis ${t.id}|δοκιμή ${k}: η λήψη δίνει ακόμη ${ha.slice(0, 12)}…`); await sleep(10000); }
        if (ha !== h) halted = true;
        console.log(`${ha === h ? "OK" : "FAIL"}|analysis ${t.id}|μετά=${ha.slice(0, 16)}|αναμενόμενο=${h.slice(0, 16)}`);
      } else {
        const before = await fetchPublicFile(t.target);
        const hb = sha(before.buf);
        console.log(`LIVE_BEFORE|file ${t.target}|bytes=${before.buf.length}|sha256=${hb}|content-type=${before.ct}`);
        if (t.expectLiveBefore && hb !== t.expectLiveBefore) { console.log(`STOP|file ${t.target}|το ζωντανό ΔΕΝ είναι το αναμενόμενο — ΔΕΝ ανεβαίνει`); if (!DRY_RUN) halted = true; continue; }
        if (DRY_RUN) { console.log(`DRY|file ${t.target}`); continue; }
        await uploadFileMultipart(t.target, body, t.contentType, true);
        const v = await verifyPublicFile(t.target, body, t.contentType);
        if (!(v.okBytes && v.okType)) halted = true;
        console.log(`${v.okBytes && v.okType ? "OK" : "FAIL"}|file ${t.target}|bytes=${v.bytes}/${body.length}|content-type=${v.ct}|δοκιμές=${v.attempt}`);
      }
    } catch (e) { console.log(`ERR|${t.path}|${e.message}`); if (!DRY_RUN) halted = true; }
  }
  console.log("=== ΤΕΛΟΣ ===");
})();
