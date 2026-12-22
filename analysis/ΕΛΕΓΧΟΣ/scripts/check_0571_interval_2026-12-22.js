// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 22/12/2026 · (1) Ρυθμός του S2120 0571 (ΚΕΚ) μετά το downlink 5΄
// (sag_sensor_downlink 20:38:42 UTC, 00890011220500F037, FPort 2): ώρες/κενά των τελευταίων 25 air_temperature.
// (2) Ποιος έκανε τις εξαγωγές από 24/11 (export_log της φόρμας εξαγωγής): ανά αγρό, πλήθος και εκτίμηση αναγνώσεων,
// για να χρεωθούν οι αναγνώσεις των εξαγωγών σε όποιον τις ζήτησε. Πολιτική 6aa2e0cf. ~125 αναγνώσεις.
const TOKEN = process.env.T_ANALYSIS_TOKEN; const API = "https://api.us-e1.tago.io"; const P = "C571|";
const DEV = "680e8a1c40a654000ac660de"; const EXPORT_FORM = "6a884c6b89410e000bf5e7fd";
async function get(path) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 120)); return j.result; }
(async () => {
  console.log(P + "=== " + new Date().toISOString());
  try {
    const rows = await get(`/device/${DEV}/data?variable=air_temperature&qty=25&ordination=descending`);
    const t = rows.map((x) => Date.parse(x.time)).sort((a, b) => a - b);
    const gaps = t.slice(1).map((v, i) => Math.round((v - t[i]) / 1000));
    console.log(P + "ΩΡΕΣ|" + t.map((v) => new Date(v).toISOString().slice(11, 19)).join(" "));
    console.log(P + "ΚΕΝΑ_s|" + gaps.join(" "));
  } catch (e) { console.log(P + "0571_ΣΦΑΛΜΑ|" + e.message); }
  try {
    const ex = await get(`/device/${EXPORT_FORM}/data?variables[]=export_log&qty=100&start_date=2026-11-24T00:00:00Z`);
    if (ex[0]) console.log(P + "ΚΛΕΙΔΙΑ|" + Object.keys(ex[0].metadata || {}).join(","));
    const by = {};
    for (const x of ex) {
      const m = x.metadata || {};
      const f = String(m.field_id || m.field || m.device_id || m.device || m.dashboard || "?").slice(0, 40);
      const b = by[f] = by[f] || { n: 0, est: 0, days: new Set(), st: {} };
      b.n++; b.est += Number(m.estimate || m.estimated_reads || m.reads || 0) || 0; b.days.add(String(x.time).slice(5, 10));
      b.st[m.status || "?"] = (b.st[m.status || "?"] || 0) + 1;
    }
    console.log(P + "ΕΞΑΓΩΓΕΣ|" + ex.length + " από 24/11");
    for (const [f, b] of Object.entries(by).sort((a, c) => c[1].est - a[1].est)) console.log(P + "ΕΞΑΓ_ΑΓΡΟΣ|" + f + "|" + b.n + "×|εκτ " + b.est + "|ημέρες " + [...b.days].sort().join(",") + "|" + JSON.stringify(b.st));
    for (const x of ex.slice(0, 3)) console.log(P + "ΔΕΙΓΜΑ|" + String(x.time).slice(0, 16) + "|" + JSON.stringify(x.metadata || {}).slice(0, 300));
  } catch (e) { console.log(P + "ΕΞΑΓ_ΣΦΑΛΜΑ|" + e.message); }
  console.log(P + "=== ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
