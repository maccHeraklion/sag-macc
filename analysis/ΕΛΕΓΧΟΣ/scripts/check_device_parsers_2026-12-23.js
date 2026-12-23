// SAG — PROBE · T-PARSER-UNIFY-01 (23/12/2026, ΑΠΟΚΛΙΣΕΙΣ_ΑΠΟ_ΟΔΗΓΙΕΣ Ο3) · ΜΟΝΟ ΑΝΑΓΝΩΣΗ
// Για κάθε συσκευή του scope: μήκος και sha1 του parser συσκευής (πρότυπος T-PARSER-SLIM-02 = 1626 χαρ., sha1 c3106b3009…)
// και οι τελευταίες εγγραφές (μεταβλητή@ώρα UTC, αν έχει location), για σύγκριση πριν/μετά την ενοποίηση.
// scope: {"ids":["<24hex>",…],"qty":24}. Θέλει πολιτική device/access (+get_data για τις εγγραφές).
const API = "https://api.us-e1.tago.io";
const STD = "c3106b3009";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(token, path) {
  await sleep(150);
  const r = await fetch(API + path, { headers: { Authorization: token } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(r.status + " " + JSON.stringify(j.message || j).slice(0, 140));
  return j.result;
}
async function sha1(s) {
  const b = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
}
(async () => {
  const token = process.env.T_ANALYSIS_TOKEN;
  let o = {};
  try { o = JSON.parse(process.env.T_ANALYSIS_DATA || "{}"); } catch (e) { o = {}; }
  if (Array.isArray(o)) o = o[0] || {};
  const ids = (Array.isArray(o.ids) ? o.ids : []).map(String).filter((x) => /^[0-9a-f]{24}$/i.test(x));
  const qty = Math.min(60, Math.max(1, Number(o.qty) || 24));
  console.log("PCHK|=== " + new Date().toISOString() + " | συσκευές " + ids.length + " | qty " + qty);
  for (const id of ids) {
    const s6 = id.slice(-6);
    try {
      const d = await api(token, "/device/" + id);
      const src = d.payload_decoder ? Buffer.from(String(d.payload_decoder), "base64").toString("utf8") : "";
      const h = src ? (await sha1(src)).slice(0, 10) : "-";
      console.log("PCHK|" + s6 + "|" + d.name + "|parser " + src.length + " χαρ|sha1 " + h + "|" + (h === STD ? "ΠΡΟΤΥΠΟΣ" : "ΑΛΛΟΣ") + "|τελευταίο " + (d.last_input || "-"));
      try {
        const rows = await api(token, "/device/" + id + "/data?qty=" + qty + "&ordination=descending");
        const by = {};
        for (const r of rows || []) { const t = String(r.time).slice(11, 19); (by[t] = by[t] || []).push(r.variable + (r.location ? "*" : "") + "=" + String(r.value).slice(0, 8)); }
        for (const t of Object.keys(by).slice(0, 6)) console.log("PCHK|" + s6 + "|" + t + "|" + by[t].length + " μετ|" + by[t].sort().join(","));
      } catch (e) { console.log("PCHK|" + s6 + "|εγγραφές δεν διαβάστηκαν: " + String(e && e.message ? e.message : e).slice(0, 100)); }
    } catch (e) { console.log("PCHK|FAIL|" + s6 + "|" + String(e && e.message ? e.message : e).slice(0, 160)); }
  }
  console.log("PCHK|=== ΤΕΛΟΣ");
})().catch((e) => console.log("PCHK|FATAL|" + (e && e.message ? e.message : e)));
