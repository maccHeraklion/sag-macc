// SAG — DEPLOY PROBE · SC-0047: σελίδα «Χάρτης συστήματος» + δημόσιο ημερολόγιο. Πολιτική 6aad48f0 ενεργή μόνο κατά το ανέβασμα.
const crypto = require("crypto");
const TOKEN = process.env.T_ANALYSIS_TOKEN;
const API = "https://api.us-e1.tago.io";
const PUB = "https://api.tago.io/file/67934c48e8e573000ae5964b/";
const RAW = "https://raw.githubusercontent.com/maccHeraklion/sag-macc/4df034140a42389cdbbdb25a8fbd2318de81ae53/";
const TASKS = [
  { target: "html_files/system-map.html", path: "custom_html_files/system-map.html", type: "text/html",
    sha: "8f34f71a3fd160cb6433fa9fd84b733da92147c14ef8e0a8607835eaa3eadaee", before: "b952e06d91cf7bffbdec386c17639bb7bbdfd45442501da8a695e29dd92d5c0b" },
  { target: "html_files/sag-changelog.json", path: "changelog/system_changelog.json", type: "application/json",
    sha: "112f7c34713987ef2b6fcaa9f0d6abf1a62b9a72db73ec9076f617e8513e7ed6", before: "a3ed95dcce53066da9204e0b4b1faf3ca6f2733ae7a76b2e6420f0a39cf9ca9f" },
];
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pub = async (t) => { const r = await fetch(PUB + t + "?nocache=" + Date.now() + Math.random().toString(36).slice(2), { cache: "no-store" }); return { buf: Buffer.from(await r.arrayBuffer()), ct: String(r.headers.get("content-type") || "") }; };
async function files(body) {
  const headers = { Authorization: TOKEN };
  if (!(body instanceof FormData)) { headers["Content-Type"] = "application/json"; body = JSON.stringify(body); }
  const r = await fetch(API + "/files", { method: "POST", headers, body });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error("/files -> " + JSON.stringify(j.message || j).slice(0, 300));
  return j.result;
}
(async () => {
  console.log("=== DEPLOY SC-0047 " + new Date().toISOString() + " ===");
  for (const t of TASKS) {
    try {
      const gh = await fetch(RAW + t.path);
      if (!gh.ok) throw new Error("GitHub " + gh.status);
      const body = Buffer.from((await gh.text()).replace(/\r\n/g, "\n"), "utf8");
      if (sha(body) !== t.sha) { console.log("STOP|" + t.target + "|sha GitHub διαφέρει " + sha(body).slice(0, 12)); break; }
      const live = sha((await pub(t.target)).buf);
      if (live !== t.before) { console.log("STOP|" + t.target + "|ζωντανό μη αναμενόμενο " + live.slice(0, 12)); break; }
      const s = new FormData();
      s.append("multipart_action", "start"); s.append("filename", t.target); s.append("public", "true"); s.append("contentType", t.type);
      const id = await files(s);
      const p = new FormData();
      p.append("multipart_action", "upload"); p.append("filename", t.target); p.append("public", "true"); p.append("upload_id", id); p.append("part", "1");
      p.append("file", new Blob([body], { type: t.type }), t.target);
      const part = await files(p);
      await files({ multipart_action: "end", filename: t.target, public: true, upload_id: id, parts: [{ ETag: part.ETag, PartNumber: 1 }] });
      let ok = false, v = null;
      for (let k = 1; k <= 5 && !ok; k++) { v = await pub(t.target); ok = sha(v.buf) === t.sha && v.ct.toLowerCase().startsWith(t.type); if (!ok) await sleep(15000); }
      console.log((ok ? "OK|" : "FAIL|") + t.target + "|bytes=" + v.buf.length + "|" + v.ct);
      if (!ok) break;
    } catch (e) { console.log("ERR|" + t.target + "|" + e.message); break; }
  }
  console.log("=== ΤΕΛΟΣ ===");
})();
