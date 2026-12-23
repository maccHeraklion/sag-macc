// SAG — PROBE · T-PARSER-UNIFY-01 (23/12/2026, ΑΠΟΚΛΙΣΕΙΣ_ΑΠΟ_ΟΔΗΓΙΕΣ Ο3) · Ενιαίος parser ΣΥΣΚΕΥΗΣ.
// Στις 28/11 όσα όργανα είχαν δικό τους parser τον κράτησαν και ο πρότυπος (T-PARSER-SLIM-02) μπήκε στο τέλος. Τρία όργανα
// έμειναν έτσι (LSE01 0671, LSE01 0670, LMS01 0677): το παλιό τους κομμάτι βάζει σταθερή θέση στις μετρήσεις, κόβει τα
// πεδία σήματος που ο υπόλοιπος στόλος κρατά, και στον 0671 γράφει μια σταθερή εγγραφή χάρτη σε κάθε πακέτο. Εδώ ο parser
// γίνεται ΑΚΡΙΒΩΣ ο πρότυπος. Γράφει ΜΟΝΟ στα ids της λίστας ALLOW και μόνο αν ο τωρινός κώδικας τελειώνει με τον πρότυπο.
// Scope: {mode:"dry"|"apply", ids:[…]}. Προσωρινή πολιτική device access+edit στα ids. Επαναφορά: αντίγραφο του παλιού
// κώδικα στο deploy/backup/device_parsers_before_unify_2026-12-23/ (εκτός git).
const TOKEN = process.env.T_ANALYSIS_TOKEN; const API = "https://api.us-e1.tago.io"; const P = "UNI|";
const RAW = "https://raw.githubusercontent.com/maccHeraklion/sag-macc/01e9580/payload_parsers/";
const ALLOW = ["6853ff9d13af9d000a28bf26", "6853ff9cff3054000acaaeae", "679791f44c1a960009574564"];
const crypto = require("crypto"); const sha = (s) => crypto.createHash("sha256").update(s, "utf8").digest("hex").slice(0, 16);
const nl = (s) => String(s).replace(/\r\n/g, "\n");
async function api(method, path, body) {
  const r = await fetch(API + path, { method, headers: { Authorization: TOKEN, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(r.status + " " + JSON.stringify(j.message || j).slice(0, 140));
  return j.result;
}
(async () => {
  let sc = {}; try { const s = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); sc = (Array.isArray(s) ? s[0] : s) || {}; } catch (e) {}
  const mode = sc.mode === "apply" ? "apply" : "dry";
  const ids = (Array.isArray(sc.ids) ? sc.ids : []).map(String);
  console.log(P + "=== " + new Date().toISOString() + "|" + mode + "|" + ids.length);
  const v2 = nl(await (await fetch(RAW + "device_slim_filter_v2_2026-11-28.js")).text()).trim();
  if (sha(v2) !== "5c25496d6d33a4c3") { console.log(P + "FATAL|v2 sha " + sha(v2) + " ≠ αναμενόμενο"); return; }
  let ok = 0, none = 0, err = 0;
  for (const id of ids) {
    const s6 = id.slice(-6);
    try {
      if (ALLOW.indexOf(id) < 0) throw new Error("εκτός λίστας");
      const d = await api("GET", "/device/" + id);
      const raw = d.payload_decoder ? Buffer.from(d.payload_decoder, "base64").toString("utf8") : ""; const code = nl(raw).trim();
      if (code === v2) { none++; console.log(P + "ΗΔΗ ΠΡΟΤΥΠΟΣ|" + d.name + "|" + code.length); continue; }
      if (!code.endsWith(v2)) throw new Error("ο κώδικας δεν τελειώνει με τον πρότυπο (" + code.length + " χαρ, " + sha(code) + ")");
      const line = d.name + "|" + code.length + "→" + v2.length + " χαρ|φεύγουν " + (code.length - v2.length) + "|" + sha(raw) + "→" + sha(v2);
      if (mode === "dry") { ok++; console.log(P + "DRY|" + line); continue; }
      await api("PUT", "/device/" + id, { payload_decoder: Buffer.from(v2, "utf8").toString("base64") });
      const back = await api("GET", "/device/" + id);
      const got = back.payload_decoder ? Buffer.from(back.payload_decoder, "base64").toString("utf8") : "";
      if (got !== v2) {
        await api("PUT", "/device/" + id, { payload_decoder: d.payload_decoder });
        throw new Error("ΑΠΟΚΛΙΣΗ μετά την εγγραφή — έγινε επαναφορά του παλιού κώδικα");
      }
      ok++; console.log(P + "OK|" + line);
    } catch (e) { err++; console.log(P + "ERR|" + s6 + "|" + String(e && e.message ? e.message : e).slice(0, 200)); }
  }
  console.log(P + "=== ΤΕΛΟΣ " + mode + "|εντάξει " + ok + "|ήδη " + none + "|σφάλματα " + err);
})().catch((e) => console.log(P + "FATAL|" + e.message));
