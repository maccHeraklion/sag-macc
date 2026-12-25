// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 25/12/2026 · έλεγχος στόλου μετά τον v50.205 (SC-0058, T-PESTCARRY-01). Δεν γράφει τίποτα.
// scope {"since":"<ISO UTC>"}: όλοι οι αγροί έγραψαν πακέτο v50.204· άλλαξε μήνυμα ή λίτρα άρδευσης έναντι του προηγούμενου
// πακέτου; ποιες καλλιέργειες έχουν κλειδί φύτευσης εντόμων (gdd_pest_plant_key) και ποιες κάρτες ασθενειών/εντόμων άλλαξαν (καμία επιπλέον ανάγνωση). Χωρίς ονόματα (6 τελευταία ψηφία).
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "FC|";
let o = {};
try { o = JSON.parse(process.env.T_ANALYSIS_DATA || "{}"); if (Array.isArray(o)) o = o[0] || {}; } catch (e) { o = {}; }
const SINCE = String(o.since || ""), WANT = "v50.205";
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
  const T = { sq: {}, fields: devs.length, bundle: 0, fresh: 0, want: 0, otherVer: {}, stale: 0, err: 0, crops: 0, sameMsg: 0, msgChanged: 0, bigDL: 0, noPrev: 0, pk: 0, pkNotCovered: 0, carried: 0, replanted: 0, firSame: 0, firChanged: 0, notStartedBefore: 0, notStartedNow: 0, maxB64: 0 };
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
      T.maxB64 = Math.max(T.maxB64, String(r0.metadata.data).length);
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
        const pc = prevB && (prevB.crops || []).find((x) => String(x.id || "").toLowerCase() === cid);
        if (!pc) { T.noPrev++; continue; }
        const I1 = c.indicators || {}, I0 = pc.indicators || {};
        { // T-PESTCARRY-01: κλειδί φύτευσης, δείκτες, και κάθε κάρτα ασθένειας/εντόμου (κλειδί fir_message_* ή κωδικός i##) πριν → μετά
          const cov = c.covered_cultivation === true || /covered_cultivation[\\"':\s]+(true|ναι|θερμοκ[ήη]πιο|greenhouse|1)/i.test(JSON.stringify((b.shared || {}).configuration || ""));
          const pk = V(I1, "gdd_pest_plant_key"), yc = V(I1, "gdd_pest_year_carried"), rp = V(I1, "gdd_pest_replanted");
          if (pk !== undefined) { T.pk++; if (!cov) T.pkNotCovered++; }
          if (yc !== undefined) T.carried++; if (rp !== undefined) T.replanted++;
          if (pk !== undefined || yc !== undefined || rp !== undefined) console.log(P + "K|" + s6 + "|" + cid.split(":")[1] + "|καλυμμένος " + cov + "|κλειδί " + pk + "|προηγ. κλειδί " + V(I0, "gdd_pest_plant_key") + "|κράτησαν " + yc + "|ξανάρχισαν " + rp);
          for (const k of Object.keys(I1)) {
            if (!/^(i\d\d|fir_message_.+)$/.test(k)) continue;
            const a1 = String(V(I1, k) || ""), a0 = String(V(I0, k) || "");
            if (/Δεν ξεκίνησε/.test(a0)) T.notStartedBefore++; if (/Δεν ξεκίνησε/.test(a1)) T.notStartedNow++;
            if (a1 === a0) T.firSame++; else { T.firChanged++; console.log(P + "F|" + s6 + "|" + cid.split(":")[1] + "|καλυμμένος " + cov + "|" + k + "|" + cut(a0, 30) + " → " + cut(a1, 30)); }
          }
        }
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
