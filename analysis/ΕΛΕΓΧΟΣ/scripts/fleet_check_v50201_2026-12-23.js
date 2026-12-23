// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 23/12/2026 · έλεγχος στόλου μετά τον v50.201 (T-ZONECARD-01). Δεν γράφει τίποτα.
// scope {"since":"<ISO UTC>"}: όλοι οι αγροί έγραψαν πακέτο v50.201; άλλαξε μήνυμα ή λίτρα άρδευσης έναντι του προηγούμενου
// πακέτου; η zonecard_shadow υπάρχει μόνο σε καλυμμένους αγρούς; Χωρίς ονόματα (6 τελευταία ψηφία).
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "FC|";
let o = {};
try { o = JSON.parse(process.env.T_ANALYSIS_DATA || "{}"); if (Array.isArray(o)) o = o[0] || {}; } catch (e) { o = {}; }
const SINCE = String(o.since || ""), WANT = "v50.201";
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
  return j.result;
}
const V = (x, k) => (x && x[k] && x[k].value !== undefined) ? x[k].value : undefined;
const cut = (s, n) => { s = String(s == null ? "" : s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; };
const unpack = (r) => JSON.parse(zlib.inflateRawSync(Buffer.from(String(r.metadata.data), "base64")).toString("utf8"));
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " | since " + SINCE + " | want " + WANT + " ===");
  if (!Number.isFinite(Date.parse(SINCE))) { console.log(P + "ΑΚΥΡΟ: λείπει since"); return; }
  const devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  const T = { covered: 0, shadow: 0, shadowNotCovered: 0, coveredNoShadow: 0, fields: devs.length, bundle: 0, fresh: 0, want: 0, otherVer: {}, stale: 0, err: 0, crops: 0, sameMsg: 0, msgChanged: 0, bigDL: 0, noPrev: 0 };
  let i = 0;
  for (const f of devs) {
    i++;
    const s6 = String(f.id).slice(-6);
    try {
      const rr = await get(`/device/${f.id}/data?variables[]=field_bundle&qty=4`);
      const r0 = rr[0];
      if (!r0 || !r0.metadata || !r0.metadata.data) continue;
      T.bundle++;
      const fresh = Date.parse(r0.time) >= Date.parse(SINCE);
      if (!fresh) { T.stale++; console.log(P + "S|" + s6 + "|τελευταίο πακέτο " + String(r0.time).slice(0, 16) + " (πριν από το since)"); continue; }
      T.fresh++;
      const b = unpack(r0);
      const ver = String(V(b.shared || {}, "kernel_version") || "—").slice(0, 7);
      if (ver === WANT) T.want++; else T.otherVer[ver] = (T.otherVer[ver] || 0) + 1;
      let prevB = null, prevT = "";
      for (const rx of rr.slice(1)) {
        if (Date.parse(rx.time) >= Date.parse(SINCE) || !rx.metadata || !rx.metadata.data) continue;
        try { prevB = unpack(rx); prevT = rx.time; } catch (e) { prevB = null; }
        break;
      }
      for (const c of (b.crops || [])) {
        const cid = String(c.id || "").toLowerCase();
        T.crops++;
        const pc = prevB && (prevB.crops || []).find((x) => String(x.id || "").toLowerCase() === cid);
        if (!pc) { T.noPrev++; continue; }
        const I1 = c.indicators || {}, I0 = pc.indicators || {};
        const m1 = String(V(I1, "irrigation_message") || ""), m0 = String(V(I0, "irrigation_message") || "");
        const L1 = Number(V(I1, "grossIrrigationLiters")), L0 = Number(V(I0, "grossIrrigationLiters"));
        const same = m1 === m0; if (same) T.sameMsg++; else T.msgChanged++;
        const big = Number.isFinite(L1) && Number.isFinite(L0) && Math.abs(L1 - L0) > Math.max(500, 0.2 * Math.max(L0, L1));
        if (big) T.bigDL++;
        if (!same || big) console.log(P + "C|" + s6 + "|" + cid.split(":")[1] + "|" + String(prevT).slice(11, 16) + "→" + String(r0.time).slice(11, 16)
          + "|L " + L0 + "→" + L1 + "|" + cut(m0, 34) + " → " + cut(m1, 34));
      }
      let cov = false, sub = false;
      for (const t of (f.tags || [])) {
        const v = String(t.value || "");
        if (/covered_cultivation"?\s*[:=]\s*"?(true|1|yes)/i.test(v) || (t.key === "covered_cultivation" && /true|1|yes/i.test(v))) cov = true;
        if (/substrate"?\s*[:=]\s*"?(true|1|coir|yes)/i.test(v)) sub = true;
      }
      if (V(b.shared || {}, "configuration") && /covered_cultivation/.test(String(V(b.shared, "configuration")))) cov = true;
      const zr = (await get(`/device/${f.id}/data?variables[]=zonecard_shadow&qty=2`)) || [];
      if (cov) T.covered++;
      if (zr.length) {
        T.shadow++;
        if (!cov) T.shadowNotCovered++;
        const z = zr[0], m = z.metadata || {};
        console.log(P + "Z|" + s6 + "|" + String(z.time).slice(11, 16) + "|" + z.value + "|m " + m.m + "|thr " + m.thr + "|όριο " + m.limit + "|ενεργή " + m.active
          + "|ζώνη " + JSON.stringify(m.zone) + "|κάρτα " + cut(m.card, 30) + "|ιστορικό " + m.seeded + "|κατάσταση " + JSON.stringify(m.state || {}).length + "B|εγγραφές " + zr.length);
      } else if (cov) {
        T.coveredNoShadow++;
        const I = ((b.crops || [])[0] || {}).indicators || {};
        console.log(P + "Z|" + s6 + "|ΧΩΡΙΣ σκιώδες|υπόστρωμα " + sub + "|ριζόστρωμα " + V(I, "soil_moisture_rootzone") + "|όριο " + V(I, "irrigation_start_moisture") + "/" + V(I, "soil_moisture_lower_limit") + "|βλάβη " + cut(V(I, "irrigation_sensor_fault"), 40));
      }
    } catch (e) { T.err++; console.log(P + "E|" + s6 + "|" + cut(e.message, 100)); }
  }
  console.log(P + "ΣΥΝΟΛΟ|" + JSON.stringify(T));
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
