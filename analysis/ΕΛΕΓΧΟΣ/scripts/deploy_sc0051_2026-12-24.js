// SAG — DEPLOY PROBE · SC-0051, SC-0052: μόνο το δημόσιο ημερολόγιο αλλαγών (html_files/sag-changelog.json).
// Πολιτική 6aad48f0 ΕΝΕΡΓΗ μόνο κατά το ανέβασμα. Χωρίς scope = DRY RUN· {dry:false} = ανέβασμα.
const crypto = require("crypto");
const TOKEN = process.env.T_ANALYSIS_TOKEN;
const API = "https://api.us-e1.tago.io";
const TARGET = "html_files/sag-changelog.json";
const PUB = "https://api.tago.io/file/67934c48e8e573000ae5964b/" + TARGET;
const SRC = "https://raw.githubusercontent.com/maccHeraklion/sag-macc/1aad0af12fa4c5198daa0d5c7cb132c191aaabad/changelog/system_changelog.json";
const WANT = "32d105b481d62a5ebbc261d9fc020505c8008d2466b46363445f88ef4d83466e";
const BEFORE = "6f0deeeebaf177cb3a3f8600df8d5f47dff1f062ef1697cf273ef249e50e7a61";
const CT = "application/json";
let DRY = true;
try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); const o = Array.isArray(sc) ? sc[0] : sc; if (o && String(o.dry) === "false") DRY = false; } catch (e) { /* dry */ }
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
async function api(body) {
  const headers = { Authorization: TOKEN };
  if (!(body instanceof FormData)) headers["Content-Type"] = "application/json";
  const j = await (await fetch(API + "/files", { method: "POST", headers, body })).json();
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 300));
  return j.result;
}
async function live() {
  const r = await fetch(PUB + "?nocache=" + Date.now() + Math.random().toString(36).slice(2), { cache: "no-store" });
  return { buf: Buffer.from(await r.arrayBuffer()), ct: String(r.headers.get("content-type") || "") };
}
(async () => {
  console.log(`=== SC-0052 · ${DRY ? "DRY RUN" : "ΑΝΕΒΑΣΜΑ"} · ${new Date().toISOString()} ===`);
  const body = Buffer.from((await (await fetch(SRC)).text()).replace(/\r\n/g, "\n"), "utf8");
  if (sha(body) !== WANT) return console.log(`STOP|GitHub sha ${sha(body)} διαφέρει`);
  const b = await live();
  console.log(`LIVE_BEFORE|bytes=${b.buf.length}|sha256=${sha(b.buf)}`);
  if (sha(b.buf) !== BEFORE) return console.log("STOP|το ζωντανό δεν είναι το αναμενόμενο");
  if (DRY) return console.log("DRY|δεν ανεβαίνει");
  const s = new FormData();
  s.append("multipart_action", "start"); s.append("filename", TARGET); s.append("public", "true"); s.append("contentType", CT);
  const id = await api(s);
  const u = new FormData();
  u.append("multipart_action", "upload"); u.append("filename", TARGET); u.append("public", "true"); u.append("upload_id", id); u.append("part", "1");
  u.append("file", new Blob([body], { type: CT }), TARGET);
  const part = await api(u);
  await api(JSON.stringify({ multipart_action: "end", filename: TARGET, public: true, upload_id: id, parts: [{ ETag: part.ETag, PartNumber: 1 }] }));
  for (let k = 1; k <= 5; k++) {
    const a = await live();
    if (sha(a.buf) === WANT && a.ct.startsWith(CT)) return console.log(`OK|bytes=${a.buf.length}|content-type=${a.ct}|δοκιμή ${k}`);
    console.log(`WAIT|δοκιμή ${k}: ${a.buf.length}/${body.length}`);
    await new Promise((r) => setTimeout(r, 15000));
  }
  console.log("FAIL|το ζωντανό δεν ταιριάζει");
})().catch((e) => console.log("ERR|" + e.message));
