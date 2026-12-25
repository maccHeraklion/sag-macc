// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 25/12/2026 · T-LEAFBAND-01, εύρημα «η διαφωνία αισθητήρα φύλλου αγνοεί και την υγρή μέτρηση».
// scope {"suffix":"<6 τελευταία ψηφία αγρού>","pages":2}: διαβάζει τα τελευταία pages × 500 ωριαία πακέτα field_bundle ΕΝΟΣ αγρού και μετρά,
// ανά ημέρα UTC: ώρες με ενεργό leaf_sensor_disagrees, πόσες από αυτές είχαν μέγιστο ώρας αισθητήρα > 15 %, και ποια πηγή διαβροχής
// έγραψε ο πυρήνας. Δεν γράφει τίποτα. Χωρίς ονόματα.
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "LD|";
let o = {};
try { o = JSON.parse(process.env.T_ANALYSIS_DATA || "{}"); if (Array.isArray(o)) o = o[0] || {}; } catch (e) { o = {}; }
const SUF = String(o.suffix || "").toLowerCase(), PAGES = Math.min(4, Math.max(1, Number(o.pages) || 2));
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
  return j.result;
}
const V = (x, k) => (x && x[k] && x[k].value !== undefined) ? x[k].value : undefined;
const unpack = (r) => JSON.parse(zlib.inflateRawSync(Buffer.from(String(r.metadata.data), "base64")).toString("utf8"));
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " | αγρός …" + SUF + " | σελίδες " + PAGES + " ===");
  if (!/^[0-9a-f]{6}$/.test(SUF)) { console.log(P + "ΑΚΥΡΟ: λείπει suffix"); return; }
  const devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  const f = devs.filter((d) => String(d.id).toLowerCase().endsWith(SUF));
  if (f.length !== 1) { console.log(P + "ΑΚΥΡΟ: βρέθηκαν " + f.length + " αγροί"); return; }
  let end = null, n = 0, bad = 0; const D = {}, det = [], src = {}, keys = {};
  for (let pg = 0; pg < PAGES; pg++) {
    const rr = await get(`/device/${f[0].id}/data?variables[]=field_bundle&qty=500` + (end ? "&end_date=" + encodeURIComponent(end) : ""));
    if (!rr.length) break;
    for (const r of rr) {
      if (end && r.time >= end) continue;
      n++;
      let b; try { b = unpack(r); } catch (e) { bad++; continue; }
      const c = (b.crops || [])[0]; if (!c) continue;
      const I = Object.assign({}, b.shared || {}, c.indicators || {});
      const day = String(r.time).slice(0, 10), d = (D[day] = D[day] || { h: 0, dis: 0, stuck: 0, wet15: 0, disWet: 0, disWetDry: 0, band: 0 });
      d.h++;
      const lx = Number(V(I, "leaf_moisture_prev_hour")), s = String(V(I, "leaf_wetness_source") || "—");
      const dis = V(I, "leaf_sensor_disagrees") !== undefined, stuck = V(I, "leaf_sensor_stuck_dry") !== undefined;
      if (n === 1) for (const k of Object.keys(I)) if (/^leaf_|^rh_instr|^ih_leaf/.test(k)) keys[k] = String(V(I, k)).slice(0, 40);
      if (dis) d.dis++; if (stuck) d.stuck++;
      if (Number.isFinite(lx) && lx > 15) d.wet15++;
      if (Number.isFinite(lx) && lx > 10 && lx <= 15) d.band++;
      if ((dis || stuck) && Number.isFinite(lx) && lx > 15) {
        d.disWet++; src[s] = (src[s] || 0) + 1;
        if (/Στεγν/.test(s)) { d.disWetDry++; if (det.length < 30) det.push(String(r.time).slice(0, 16) + " " + lx + "% " + s + (stuck ? " [κολλημένος]" : "")); }
      }
    }
    end = rr[rr.length - 1].time;
    if (rr.length < 500) break;
  }
  console.log(P + "K|δείκτες φύλλου στο νεότερο πακέτο|" + JSON.stringify(keys));
  const T = { h: 0, dis: 0, stuck: 0, wet15: 0, disWet: 0, disWetDry: 0, band: 0 };
  for (const day of Object.keys(D).sort()) { const d = D[day]; for (const k of Object.keys(T)) T[k] += d[k];
    if (d.dis || d.stuck || d.disWet) console.log(P + "D|" + day + "|ώρες " + d.h + "|διαφωνία " + d.dis + "|κολλημένος " + d.stuck + "|αισθητήρας>15 " + d.wet15 + "|από αυτές με διαφωνία " + d.disWet + "|κρίθηκαν στεγνές " + d.disWetDry + "|ζώνη10-15 " + d.band); }
  for (const x of det) console.log(P + "H|" + x);
  console.log(P + "ΣΥΝΟΛΟ|πακέτα " + n + "|άκυρα " + bad + "|από " + Object.keys(D).sort()[0] + " έως " + Object.keys(D).sort().pop() + "|" + JSON.stringify(T) + "|πηγές στις ώρες με διαφωνία και αισθητήρα>15: " + JSON.stringify(src));
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
