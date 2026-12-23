// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 24/12/2026 · γιατί ένας αγρός μένει «Πότισμα απαιτείται» τον χειμώνα:
// ρύθμιση, ημερήσια υγρασία κάθε σόνδας του και ημερήσια βροχή του σταθμού του, ώστε να φανεί αν η σόνδα απαντά στη βροχή.
// Πολιτική 6aa2e0cf. Δεν γράφει τίποτα. Scope: {"match":"<κομμάτι ονόματος αγρού>","start":"2026-08-20"} — το όνομα δεν μπαίνει στο αποθετήριο.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "SP|";
let SCOPE = {}; try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); SCOPE = (Array.isArray(sc) ? sc[0] : sc) || {}; } catch (e) { SCOPE = {}; }
const MATCH = String(SCOPE.match || "").toLowerCase(), START = String(SCOPE.start || "2026-08-20");
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
  return j.result;
}
const cut = (s, n) => { s = String(s == null ? "" : s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; };
const r1 = (x) => Math.round(x * 10) / 10;
// Μία μεταβλητή ανά ερώτημα: με πολλές, το TagoIO μοιράζει το qty σε αυτές και κόβει σιωπηλά το ιστορικό.
async function series(id, v, start) {
  let out = [];
  for (let page = 0; page < 6; page++) {
    const a = (await get(`/device/${id}/data?variables[]=${v}&qty=10000&skip=${page * 10000}&start_date=${encodeURIComponent((start || START) + "T00:00:00Z")}`)) || [];
    out = out.concat(a); if (a.length < 10000) break;
  }
  return out;
}
const km = (a, b) => Math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 111.2 * Math.cos((a[0] * Math.PI) / 180));
// Οι S2120 δεν έχουν ετικέτα θέσης: η θέση τους βγαίνει από τη φόρμα του αγρού που τους δηλώνει.
const cfgPos = (f) => { try { const c = JSON.parse(((f.tags || []).find((t) => t.key === "configuration") || {}).value); const p = [Number(c.latitude), Number(c.longitude)]; return p[0] > 34 && p[1] > 19 ? p : null; } catch (e) { return null; } };
function daily(recs, fn) {
  const by = {};
  for (const r of recs) { const v = Number(r.value); if (!Number.isFinite(v)) continue; const d = String(r.time).slice(0, 10); ((by[r.variable] = by[r.variable] || {})[d] = by[r.variable][d] || []).push(v); }
  for (const variable of Object.keys(by).sort()) {
    const months = {};
    for (const d of Object.keys(by[variable]).sort()) (months[d.slice(0, 7)] = months[d.slice(0, 7)] || []).push(d.slice(8) + ":" + fn(by[variable][d]));
    for (const m of Object.keys(months)) console.log(P + variable + "|" + m + "|" + months[m].join(" "));
  }
}
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " ===");
  if (MATCH.length < 3) { console.log(P + "ΧΩΡΙΣ scope.match — τέλος"); return; }
  const fields = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  const f = fields.find((d) => String(d.name || "").toLowerCase().includes(MATCH));
  if (!f) { console.log(P + "δεν βρέθηκε αγρός"); return; }
  let cfg = {}; try { cfg = JSON.parse(((f.tags || []).find((t) => t.key === "configuration") || {}).value); } catch (e) {}
  console.log(P + "CFG|" + cut(JSON.stringify(cfg), 1500));
  const ids = [...new Set((f.tags || []).filter((t) => t.key !== "configuration").flatMap((t) => String(t.value).match(/\b[0-9a-f]{24}\b/g) || []).concat(JSON.stringify(cfg).match(/\b[0-9a-f]{24}\b/g) || []))];
  console.log(P + "TAGKEYS|" + (f.tags || []).map((t) => t.key).join(","));
  for (const id of ids) {
    let d; try { d = await get(`/device/${id}`); } catch (e) { continue; }
    const type = String(((d.tags || []).find((t) => t.key === "type") || {}).value || "");
    if (!type) continue;
    console.log(P + "DEV|" + d.name + "|type " + type + "|last " + d.last_input);
    if (/^(se0|lse0|se_?0)/i.test(type)) {
      for (const v of ["soil_moisture1", "soil_moisture2", "soil_moisture"]) {
        const recs = await series(id, v);
        if (!recs.length) continue;
        console.log(P + "DEV|" + d.name + "|" + v + " εγγραφές " + recs.length + " (μέσος ημέρας)");
        daily(recs, (a) => r1(a.reduce((s, x) => s + x, 0) / a.length));
      }
    }
  }
  // Βροχή των δύο κοντινότερων σταθμών: αύξηση του μετρητή rain_height_acc ανά ημέρα (rain_gauge = στιγμιαίος ρυθμός, όχι ύψος).
  const st = (await get("/device?filter[tags][0][key]=type&filter[tags][0][value]=s2120&amount=200")) || [];
  const here = cfgPos(f), near = {};
  for (const g of fields) {
    const p = cfgPos(g); if (!p || !here) continue;
    const dev = String(((g.tags || []).find((t) => t.key === "devices") || {}).value || "");
    for (const s of st) if (dev.includes(s.id)) { const d = km(here, p); if (!near[s.id] || d < near[s.id].d) near[s.id] = { s, d }; }
  }
  for (const x of Object.values(near).sort((a, b) => a.d - b.d).slice(0, 2)) {
    const recs = await series(x.s.id, "rain_height_acc", "2026-10-20");
    const by = {};
    for (const r of recs) { const d = String(r.time).slice(5, 10), v = Number(r.value); if (!Number.isFinite(v)) continue; const o = (by[d] = by[d] || [v, v]); o[0] = Math.min(o[0], v); o[1] = Math.max(o[1], v); }
    console.log(P + "RAIN|" + x.s.name + "|" + r1(x.d) + " km|δείγματα " + recs.length + "|" + (Object.keys(by).sort().filter((d) => by[d][1] > by[d][0]).map((d) => d + ":" + r1(by[d][1] - by[d][0])).join(" ") || "καμία βροχή"));
  }
  // Βροχή μοντέλου πάνω στον αγρό (αποθηκευμένη πρόγνωση, πρώτες 24 ώρες κάθε έκδοσης) και ημερήσιο μέγιστο φύλλου / υγρασίας αέρα.
  const fc = (await get(`/device/${f.id}/data?variables[]=forecast&qty=600&start_date=2026-11-20`)) || [];
  const hours = {}, rain = {};
  for (const r of fc.slice().sort((a, b) => String(a.time) < String(b.time) ? -1 : 1)) {
    const m = r.metadata || {}, t = m.hourly_epoch, q = m.hourly && m.hourly.precipitation;
    if (t && q) for (let i = 0; i < t.length; i++) if (t[i] * 1000 <= Date.parse(r.time) + 24 * 36e5) hours[t[i]] = Number(q[i]) || 0;
  }
  for (const k of Object.keys(hours)) { const d = new Date(Number(k) * 1000).toISOString().slice(5, 10); rain[d] = (rain[d] || 0) + hours[k]; }
  console.log(P + "FCRAIN|" + (Object.keys(rain).sort().filter((d) => rain[d] >= 0.5).map((d) => d + ":" + r1(rain[d])).join(" ") || "καμία βροχή"));
  for (const id of ids) {
    let d; try { d = await get(`/device/${id}`); } catch (e) { continue; }
    const v = /lms01/i.test(d.name) ? "leaf_moisture" : /em300/i.test(d.name) ? "humidity" : "";
    if (!v) continue;
    const a = await series(id, v), day = {};
    for (const r of a) { const k = String(r.time).slice(5, 10), x = Number(r.value); if (Number.isFinite(x)) day[k] = Math.max(day[k] == null ? -1 : day[k], x); }
    console.log(P + "MAX|" + d.name + "|" + v + "|" + Object.keys(day).sort().map((k) => k + ":" + Math.round(day[k])).join(" "));
  }
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
