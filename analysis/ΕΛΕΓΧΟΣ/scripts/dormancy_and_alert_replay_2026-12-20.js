// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 20/12/2026 · T-DORMANT-IRR-01 / T-ALERT-EPISODE-01
// Δύο μετρήσεις πριν από την αλλαγή του πυρήνα, σε ΟΛΟΥΣ τους αγρούς (isField). Πολιτική 6aa2e0cf. Δεν γράφει τίποτα.
//  part "dorm"  : αγροί με φυλλοβόλα — καλλιέργεια, δηλωμένες περίοδοι, στάδιο, λίτρα, μήνυμα άρδευσης/καταπόνησης (τελευταίο bundle).
//  part "replay": ειδοποιήσεις κινδύνου/οργάνου των τελευταίων N ημερών ανά αγρό — πόσες γράφτηκαν και πόσες θα γράφονταν με
//                 «μία ανά ασθένεια/όργανο ανά επεισόδιο» (επεισόδιο κλείνει μετά από G ημέρες χωρίς την ασθένεια/το όργανο).
// Scope: {"part":"dorm"} ή {"part":"replay","days":70,"gap":7}. Κόστος: dorm ≈ 60 αναγνώσεις· replay ≈ όσες οι ειδοποιήσεις (~1.100).
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "DR|";
let SCOPE = {}; try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); SCOPE = (Array.isArray(sc) ? sc[0] : sc) || {}; } catch (e) { SCOPE = {}; }
const PART = String(SCOPE.part || "dorm"), DAYS = Math.min(Number(SCOPE.days) || 70, 90), GAP = Number(SCOPE.gap) || 7;
const DECID = { vineCrops: 1, stoneFruits: 1, pomeFruits: 1, nutCrops: 1, subTropicalFruits: 1 };
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
  return j.result;
}
const cut = (s, n) => { s = String(s == null ? "" : (typeof s === "object" ? JSON.stringify(s) : s)).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; };
const nameOf = (d) => String(d.name || ((d.tags || []).find((t) => t.key === "name") || {}).value || "").slice(0, 22);
const V = (o, k) => (o && o[k] && o[k].value !== undefined) ? o[k].value : undefined;
// Αναπαραγωγή: ο παλιός κανόνας γράφει σε κάθε αλλαγή συνόλου· ο νέος μόνο για στοιχείο που δεν εμφανίστηκε τις τελευταίες G ημέρες.
function replay(rows, splitRe) {
  const last = {}; let oldN = 0, newN = 0; const perDayNew = {};
  for (const r of rows) {
    oldN++;
    const t = Date.parse(r.time), day = String(r.time).slice(0, 10);
    const body = String(r.value || "").replace(/^\[[^\]]*\]\s*/, "").replace(splitRe.head, "").replace(splitRe.tail, "");
    const items = body.split(", ").map((x) => x.trim()).filter(Boolean);
    let fresh = 0;
    for (const it of items) { if (!(it in last) || (t - last[it]) > GAP * 864e5) fresh++; last[it] = t; }
    if (fresh) { newN++; perDayNew[day] = (perDayNew[day] || 0) + 1; }
  }
  const mx = Object.values(perDayNew).reduce((m, x) => Math.max(m, x), 0);
  return { oldN, newN, days: Object.keys(perDayNew).length, mx };
}
(async () => {
  console.log(P + "=== " + PART + " · " + new Date().toISOString() + " ===");
  const devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  console.log(P + "αγροί: " + devs.length);
  if (PART === "dorm") {
    let n = 0;
    for (const f of devs) {
      let cfg = {}; try { cfg = JSON.parse(((f.tags || []).find((t) => t.key === "configuration") || {}).value); } catch (e) {}
      const crops = Array.isArray(cfg.crops) && cfg.crops.length ? cfg.crops : [cfg];
      const dec = crops.filter((c) => c && (DECID[c.cultivation_type_general] || c.cultivation_type === "currants"));
      if (!dec.length) continue;
      n++;
      const cov = ((f.tags || []).find((t) => t.key === "covered_cultivation") || {}).value || cfg.covered_cultivation || "";
      console.log(P + "F" + n + "|" + nameOf(f) + "|lat " + (Number(cfg.latitude) || 0).toFixed(1) + " υψ " + (cfg.elevation_m ?? cfg.elevation ?? "—") + "|κάλυψη=" + cov
        + "|" + dec.map((c) => c.cultivation_type + " περίοδοι=" + cut(JSON.stringify(c.periods || {}), 160)).join(" ¦ ")
        + "|παλιές περίοδοι: " + cut(Object.keys(cfg).filter((k) => /_period$/.test(k)).map((k) => k + "=" + cfg[k]).join(","), 160));
      try {
        const r0 = (await get(`/device/${f.id}/data?variables[]=field_bundle&qty=1`))[0];
        if (!r0 || !r0.metadata || !r0.metadata.data) { console.log(P + "   ΧΩΡΙΣ bundle"); continue; }
        const b = JSON.parse(zlib.inflateRawSync(Buffer.from(String(r0.metadata.data), "base64")).toString("utf8"));
        (b.crops || []).forEach((c) => {
          const cid = String(c.id || "").toLowerCase();   // το bundle κρατά μόνο το id «κατηγορία:καλλιέργεια:ν»
          if (!/^(vinecrops|stonefruits|pomefruits|nutcrops|subtropicalfruits):|:currants:/.test(cid)) return;
          const I = c.indicators || {};
          console.log(P + "   " + cut(cid.split(":")[1], 12) + "|" + String(r0.time).slice(5, 16) + "|στάδιο=" + cut(V(I, "crop_stage"), 22) + "|gdd=" + cut(V(I, "gdd_crop_accumulated"), 8)
            + "|L=" + cut(V(I, "grossIrrigationLiters"), 9) + "|άρδ=" + cut(V(I, "irrigation_message"), 40) + "|καταπ=" + cut(V(I, "plant_stress"), 30)
            + "|ipsi=" + cut(V(I, "ipsi"), 5) + " " + cut(V(I, "ipsi_stress_type"), 26) + "|rz=" + cut(V(I, "soil_moisture_rootzone"), 6) + " όρια " + cut(V(I, "soil_moisture_lower_limit"), 6) + "–" + cut(V(I, "soil_moisture_upper_limit"), 6)
            + "|etc=" + cut(V(I, "etc_mm_day"), 5) + "|bpi=" + cut(V(I, "bpi_message"), 30));
        });
      } catch (e) { console.log(P + "   ERR " + cut(e.message, 120)); }
    }
    console.log(P + "αγροί με φυλλοβόλα: " + n);
  } else {
    const since = new Date(Date.now() - DAYS * 864e5).toISOString();
    const T = { risk: { o: 0, n: 0 }, sensor: { o: 0, n: 0 } }; let i = 0, withAny = 0;
    for (const f of devs) {
      i++;
      try {
        const push = await get(`/device/${f.id}/data?variables=push_alert&qty=1500&start_date=${encodeURIComponent(since)}&ordination=ascending`);
        if (!push.length) continue;
        const risk = push.filter((r) => r.metadata && r.metadata.kind === "risk"), sens = push.filter((r) => r.metadata && r.metadata.kind === "sensor");
        if (!risk.length && !sens.length) continue;
        withAny++;
        const a = replay(risk, { head: /^Σοβαρός κίνδυνος:\s*/, tail: /\s*— δείτε το ταμπλό.*$/ });
        const s = replay(sens, { head: /^Όργανο εκτός λειτουργίας:\s*/, tail: /\s*— χρειάζεται επιτόπιος.*$/ });
        T.risk.o += a.oldN; T.risk.n += a.newN; T.sensor.o += s.oldN; T.sensor.n += s.newN;
        console.log(P + "A" + i + "|κίνδυνος " + a.oldN + "→" + a.newN + " (ημέρες " + a.days + ", μέγ/ημέρα " + a.mx + ")|όργανο " + s.oldN + "→" + s.newN + " (ημέρες " + s.days + ", μέγ/ημέρα " + s.mx + ")");
      } catch (e) { console.log(P + "A" + i + "|ERR " + cut(e.message, 100)); }
    }
    console.log(P + "ΣΥΝΟΛΟ " + DAYS + " ημ., κενό " + GAP + " ημ. · αγροί με ειδοποιήσεις " + withAny + " · κίνδυνος " + T.risk.o + "→" + T.risk.n + " · όργανο " + T.sensor.o + "→" + T.sensor.n);
  }
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
