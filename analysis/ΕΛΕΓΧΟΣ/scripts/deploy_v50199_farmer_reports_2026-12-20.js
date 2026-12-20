// SAG — DEPLOY PROBE · T-FARMER-REPORT-01: πυρήνας v50.199 (6898958e) + δημόσιο ημερολόγιο SC-0037 + widget sagMain · commit 355682b.
// Πολιτική 6aad48f0 ΕΝΕΡΓΗ μόνο κατά το ανέβασμα. Χωρίς scope = DRY RUN· {dry:false} = ανέβασμα· {dry:false, only:"<κομμάτι διαδρομής>"} = μόνο αυτό.
// Σειρά ΥΠΟΧΡΕΩΤΙΚΗ: πυρήνας → ημερολόγιο → widget. Ο πυρήνας πρώτος, γιατί ο παλιός προσπερνά τις νέες δηλώσεις
// και προχωρά τον δείκτη τους (θα χάνονταν). Σε ανέβασμα, ΟΠΟΙΟΔΗΠΟΤΕ STOP/ERR/FAIL σταματά τα επόμενα (το widget δεν ανεβαίνει
// αν ο πυρήνας δεν επιβεβαιώθηκε). Επαναφορά widget: το ίδιο probe με το blob του d82a30c (sha 9a69f0a5…).
const zlib = require("zlib");
const crypto = require("crypto");

const TOKEN = process.env.T_ANALYSIS_TOKEN;
const API = "https://api.us-e1.tago.io";
const PUBLIC_FILE_BASE = "https://api.tago.io/file/67934c48e8e573000ae5964b/";
const REPO_RAW = "https://raw.githubusercontent.com/maccHeraklion/sag-macc";

const COMMIT = "355682bfb47fd55ad94b5eb03da29239e7b0b369";
let DRY_RUN = true, ONLY = "";
try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); const o = Array.isArray(sc) ? sc[0] : sc; if (o && (o.dry === false || String(o.dry) === "false")) DRY_RUN = false; if (o && typeof o.only === "string") ONLY = o.only; } catch (e) { /* dry */ }
const TASKS = [   // expectLiveBefore: ζωντανός πυρήνας v50.198 (704b3bb6) · δημόσιο SC-0036 (2eb10e93) · widget του d82a30c (9a69f0a5)
  { kind: "analysis", id: "6898958ea9fc0d000a382484", path: "analysis/runPerTich.js", eol: "crlf", language: "node",
    sha256: "a373ef2dbcce20b1b0b4b39a20e1d3ebbc45676e9b3bdb1c2b8ff0b041d2d09c", expectLiveBefore: "704b3bb64fe111d6d4821338761ffa954afa08b7e56b632d92cc7dbd87cb8e63" },
  { kind: "file", target: "html_files/sag-changelog.json", path: "changelog/system_changelog.json", eol: "lf", contentType: "application/json",
    sha256: "37e9a10c4526202da060a215d2b53ea23429c6582fc33aabb3ab393b7dd10262", expectLiveBefore: "2eb10e93a2b5b2fd4d2cfa152b19ea2510d30c307b7238034bc48d202cf50e9a" },
  { kind: "file", target: "storage/sagMain/index-7cbd9a4e.js", path: "_dist-sagMain/index-7cbd9a4e.js", eol: "lf", contentType: "text/javascript",
    sha256: "d1c52a4154089dd9b033b38f9491caa7d8644304d29e43dd0dc43a5832a7ced0", expectLiveBefore: "9a69f0a5e6fe2dc03f331f1583feb9de53816bf7414df07f8353316ca1c78f2a" },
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
async function fetchGithub(path) {
  const url = `${REPO_RAW}/${COMMIT}/${path}`;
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
  console.log(`=== DEPLOY PROBE · commit ${COMMIT.slice(0, 10)} · ${DRY_RUN ? "DRY RUN" : "ΑΝΕΒΑΣΜΑ"} · ${new Date().toISOString()} ===`);
  let halted = false;
  for (const t of TASKS) {
    if (ONLY && !(t.path.includes(ONLY) || String(t.target || "").includes(ONLY))) { console.log(`SKIP|${t.path}|εκτός only`); continue; }
    if (halted) { console.log(`HALT|${t.path}|δεν ανεβαίνει: προηγούμενο βήμα δεν επιβεβαιώθηκε`); continue; }
    try {
      const body = normalize(await fetchGithub(t.path), t.eol);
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
        const ha = sha(await downloadAnalysis(t.id));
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
