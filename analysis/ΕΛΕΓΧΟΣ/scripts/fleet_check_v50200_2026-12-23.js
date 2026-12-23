// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 23/12/2026 · έλεγχος στόλου (πολιτική 6aa2e0cf). Δεν γράφει τίποτα.
// Δύο χρήσεις με το ίδιο σενάριο, scope {"since":"<ISO UTC>","want":"v50.199"|"v50.200"}:
//  α) μετά την αφαίρεση της ετικέτας accuweather_LocationKey (T-ACCU-CLEAN-01): ο παλμός μετά το since έγραψε πακέτο σε όλους;
//  β) μετά τον v50.200 (T-MONITOR-01, σκοπός «μόνο μετρήσεις»): ΚΑΘΕ καλλιέργεια έχει ίδιο μήνυμα άρδευσης και ίδια λίτρα με το
//     τελευταίο πακέτο πριν από το since (η αλλαγή αφορά μόνο τον πίνακα στόλου), και οι 4 αγροί δείχνουν σκοπό monitoring χωρίς κενά.
// Χωρίς ονόματα αγρών στην έξοδο (μόνο 6 τελευταία ψηφία). Κόστος ≈ 1 ανάγνωση 4 εγγραφών ανά αγρό + 1 ανάγνωση του πίνακα στόλου.
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "FC|";
const FLEET = "6a98855ca06e41000bfae024";
const MON = ["71f6a0", "e0aa50", "a2fa5f", "e17d3c"];
let o = {};
try { o = JSON.parse(process.env.T_ANALYSIS_DATA || "{}"); if (Array.isArray(o)) o = o[0] || {}; } catch (e) { o = {}; }
const SINCE = String(o.since || ""), WANT = String(o.want || "v50.200");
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
  const T = { fields: devs.length, bundle: 0, fresh: 0, want: 0, otherVer: {}, stale: 0, err: 0, crops: 0, sameMsg: 0, msgChanged: 0, bigDL: 0, noPrev: 0 };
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
    } catch (e) { T.err++; console.log(P + "E|" + s6 + "|" + cut(e.message, 100)); }
  }
  console.log(P + "ΣΥΝΟΛΟ|" + JSON.stringify(T));
  // Πίνακας στόλου: κεφαλίδα και οι 4 αγροί «μόνο μετρήσεις»
  try {
    const rows = await get(`/device/${FLEET}/data?variables[]=fleet_field&variables[]=fleet_summary&qty=140`);
    const sum = rows.find((r) => r.variable === "fleet_summary");
    if (sum) console.log(P + "ΠΙΝΑΚΑΣ|" + String(sum.time).slice(0, 16) + "|" + sum.value + "|αγροί " + ((sum.metadata || {}).fields));
    const seen = {};
    for (const r of rows) {
      if (r.variable !== "fleet_field" || !r.metadata) continue;
      let t = null; try { t = JSON.parse(String(r.metadata.text || "null")); } catch (e) { t = null; }
      if (!t || MON.indexOf(String(t.i)) < 0 || seen[t.i]) continue;
      seen[t.i] = 1;
      console.log(P + "M|" + t.i + "|" + String(r.time).slice(11, 16) + "|σκοπός " + t.p + "|κατάσταση " + (r.metadata.state || "?") + "|κενά " + JSON.stringify(t.g || []) + "|όργανα " + (t.d || []).length + "|χωρίς ρύθμιση " + (t.nc ? 1 : 0));
    }
    for (const m of MON) if (!seen[m]) console.log(P + "M|" + m + "|δεν βρέθηκε γραμμή στον πίνακα");
  } catch (e) { console.log(P + "ΠΙΝΑΚΑΣ|σφάλμα ανάγνωσης: " + cut(e.message, 100)); }
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
