// SAG — DEPLOY PROBE · T-SYSMAP-01: gatewayLiveness (όργανα ThingPark ένα-ένα) + σελίδα καρτέλας «Χάρτης συστήματος» + δημόσιο ημερολόγιο αλλαγών.
// Πολιτική 6aad48f0 ΕΝΕΡΓΗ μόνο κατά το ανέβασμα. Χωρίς scope = DRY RUN· {dry:false, only:"<κομμάτι διαδρομής>"} = μόνο αυτό.
// Το gatewayLiveness αλλάζει ΜΟΝΟ προσθετικά: νέα εγγραφή tp_device_chunk ανά 6 ώρες (μετά τις κάρτες πυλών, σε δικό της try) και
// scope {"tp_devices":true}. Η ωριαία ροή πυλών/χάρτη δεν αλλάζει. Σε ανέβασμα, STOP/ERR/FAIL σταματά τα επόμενα.
const zlib = require("zlib");
const crypto = require("crypto");

const TOKEN = process.env.T_ANALYSIS_TOKEN;
const API = "https://api.us-e1.tago.io";
const PUBLIC_FILE_BASE = "https://api.tago.io/file/67934c48e8e573000ae5964b/";
const REPO_RAW = "https://raw.githubusercontent.com/maccHeraklion/sag-macc";

let DRY_RUN = true, ONLY = "", SC_COMMIT = "", SC_SHA = "";   // commit/sha256 από το scope: μόνο για εργασία που δεν τα έχει ακόμη (ημερολόγιο)
try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); const o = Array.isArray(sc) ? sc[0] : sc; if (o && (o.dry === false || String(o.dry) === "false")) DRY_RUN = false; if (o && typeof o.only === "string") ONLY = o.only; if (o && /^[0-9a-f]{40}$/.test(String(o.commit || "")) && /^[0-9a-f]{64}$/.test(String(o.sha256 || ""))) { SC_COMMIT = o.commit; SC_SHA = o.sha256; } } catch (e) { /* dry */ }
const TASKS = [   // 2ος γύρος 23/12: gatewayLiveness ΗΔΗ ανέβηκε 17:11 UTC (τρέχε με only:"system") · system-map.html: διόρθωση διατύπωσης · ημερολόγιο: SC-0045 → SC-0046
  { kind: "analysis", id: "6aaec78ecaa1f0000cb2064c", path: "analysis/gatewayLiveness.js", eol: "lf", language: "node", commit: "ccb985aa5cf8cc2027093aabb2cf7b35ea380439",
    sha256: "9496fba9ad82b124f1dc1ba0add30c7c7b9d014d9339d3a5e4d0a90c7b50d59e", expectLiveBefore: "c3a51bd6203781a61e8fddc54b388ac99ccffcc764394d4dd5a407805e513e35" },
  { kind: "file", target: "html_files/system-map.html", path: "custom_html_files/system-map.html", eol: "lf", contentType: "text/html", commit: "cdeb745b81b5778555f64de32cd3a57872e7f7b4",
    sha256: "b952e06d91cf7bffbdec386c17639bb7bbdfd45442501da8a695e29dd92d5c0b", expectLiveBefore: "89e9b4767eaffc3ccec2e9ec4180bbb8f9987e0fcc553b24f5f6019b0003e7be" },
  { kind: "file", target: "html_files/sag-changelog.json", path: "changelog/system_changelog.json", eol: "lf", contentType: "application/json", commit: "cdeb745b81b5778555f64de32cd3a57872e7f7b4",
    sha256: "a3ed95dcce53066da9204e0b4b1faf3ca6f2733ae7a76b2e6420f0a39cf9ca9f", expectLiveBefore: "7a90a74ee41f929e65d4db600615da350f0559f2dd3570ffc17308f3ce276e06" },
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
    if (/^__/.test(String(t.commit)) && SC_COMMIT && ONLY) { t.commit = SC_COMMIT; t.sha256 = SC_SHA; }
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
