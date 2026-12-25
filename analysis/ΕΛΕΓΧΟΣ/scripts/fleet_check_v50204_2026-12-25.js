// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 25/12/2026 · έλεγχος στόλου μετά τον v50.204 (SC-0057, T-LEAFBAND-01). Δεν γράφει τίποτα.
// scope {"since":"<ISO UTC>"}: όλοι οι αγροί έγραψαν πακέτο v50.204· άλλαξε μήνυμα ή λίτρα άρδευσης έναντι του προηγούμενου
// πακέτου; ποιες καλλιέργειες έχουν τον εσωτερικό δείκτη leaf_band_shadow μέσα στο πακέτο και τι γράφει (καμία επιπλέον ανάγνωση). Χωρίς ονόματα (6 τελευταία ψηφία).
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "FC|";
let o = {};
try { o = JSON.parse(process.env.T_ANALYSIS_DATA || "{}"); if (Array.isArray(o)) o = o[0] || {}; } catch (e) { o = {}; }
const SINCE = String(o.since || ""), WANT = "v50.204";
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
  const T = { sq: {}, fields: devs.length, bundle: 0, fresh: 0, want: 0, otherVer: {}, stale: 0, err: 0, crops: 0, sameMsg: 0, msgChanged: 0, bigDL: 0, noPrev: 0, lb: 0, lbNotCovered: 0, lbBad: 0 };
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
      const q = String(V(b.shared || {}, "sensor_quality") || "—").replace(/^\d+/, "N"); T.sq[q] = (T.sq[q] || 0) + 1;
      for (const c of (b.crops || [])) {
        const cid = String(c.id || "").toLowerCase();
        T.crops++;
        { const lbv = V(c.indicators || {}, "leaf_band_shadow");
          if (lbv !== undefined) { T.lb++; const cov = c.covered_cultivation === true || /covered_cultivation[\\"':\s]+(true|ναι|θερμοκ[ήη]πιο|greenhouse|1)/i.test(JSON.stringify((b.shared || {}).configuration || ""));
            if (!cov) T.lbNotCovered++; let x = null; try { x = JSON.parse(lbv); } catch (e) { T.lbBad++; }
            console.log(P + "L|" + s6 + "|" + cid.split(":")[1] + "|" + String(r0.time).slice(0, 16) + "|καλυμμένος " + cov + "|" + (x ? "f " + x.f + "|μετρητές " + Object.keys(x.c || {}).length + "|βραδινή " + cut(JSON.stringify(x.ew), 60) + "|δακτύλιος " + cut(JSON.stringify(x.dr), 90) + "|ενεργή(σκιά) " + x.da + "|tz " + x.tz : "ΜΗ ΕΓΚΥΡΟ JSON")
              + "|κανονική σημαία " + V(c.indicators || {}, "leaf_sensor_disagrees") + "|κανονικός δακτύλιος " + cut(JSON.stringify(V(c.indicators || {}, "leaf_disagree_ring")), 90) + "|bytes " + String(lbv).length); } }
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
    } catch (e) { T.err++; console.log(P + "E|" + s6 + "|" + cut(e.message, 100)); }
  }
  console.log(P + "ΣΥΝΟΛΟ|" + JSON.stringify(T));
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
