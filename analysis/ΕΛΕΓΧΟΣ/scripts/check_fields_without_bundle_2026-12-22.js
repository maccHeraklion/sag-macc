// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 22/12/2026 · Επαλήθευση: αγροί χωρίς field_bundle στην απογραφή 22/12.
// Για κάθε αγρό (isField=yes ή subscriptionSandbox=yes): τελευταίο field_bundle (με start_date 60 ημερών), τελευταίο
// field_bundle_2, και οι διακριτές μεταβλητές των 40 πιο πρόσφατων εγγραφών (τι γράφεται τελικά στον αγρό).
// Πολιτική 6aa2e0cf. ~58×(3 κλήσεις, ≤42 εγγραφές) ≈ 2,5 χιλ. αναγνώσεις.
const TOKEN = process.env.T_ANALYSIS_TOKEN; const API = "https://api.us-e1.tago.io"; const P = "NOB|";
async function get(path) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 80)); return j.result; }
const tags = (d, k) => (d.tags || []).filter((t) => t.key === k).map((t) => String(t.value));
const isField = (d) => tags(d, "isField").includes("yes") || (tags(d, "subscriptionSandbox")[0] || "") === "yes";
(async () => {
  const devs = []; for (let page = 1; page <= 10; page++) { const c = await get(`/device?amount=100&page=${page}&fields[]=id&fields[]=name&fields[]=tags`); devs.push(...c); if (c.length < 100) break; }
  const fields = devs.filter(isField); const since = new Date(Date.now() - 60 * 864e5).toISOString();
  console.log(P + "=== " + new Date().toISOString() + "|αγροί " + fields.length);
  const out = [];
  await Promise.all(fields.map(async (f) => {
    let b1 = "", b2 = "", vars = "";
    try { const r = await get(`/device/${f.id}/data?variable=field_bundle&qty=1&start_date=${since}`); b1 = r[0] ? String(r[0].time).slice(0, 16) : "—"; } catch (e) { b1 = "ERR " + e.message; }
    try { const r = await get(`/device/${f.id}/data?variable=field_bundle_2&qty=1&start_date=${since}`); b2 = r[0] ? String(r[0].time).slice(0, 16) : "—"; } catch (e) { b2 = "ERR"; }
    try { const r = await get(`/device/${f.id}/data?qty=40`); const m = {}; for (const x of r) if (!m[x.variable]) m[x.variable] = String(x.time).slice(5, 13); vars = Object.entries(m).map(([k, v]) => k + "@" + v).join(",").slice(0, 400); } catch (e) { vars = "ERR"; }
    out.push(String(f.id).slice(-6) + "~" + String(f.name).slice(0, 30) + "~fb=" + b1 + "~fb2=" + b2 + "~" + vars);
  }));
  out.sort();
  for (let i = 0; i < out.length; i += 4) console.log(P + out.slice(i, i + 4).join(" ¦ "));
  console.log(P + "=== ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
