// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 20/12/2026 · έλεγχος στόλου μετά τον v50.198 (SC-0036). Πολιτική 6aa2e0cf. Δεν γράφει τίποτα.
// Ανά αγρό (isField): ώρα και έκδοση του τελευταίου field_bundle, μορφή της κατάστασης ειδοποιήσεων (rk/fk, όχι risk/fault),
// μήνυμα άρδευσης/καταπόνησης για φυλλοβόλα, και push_alert από τη στιγμή του ανεβάσματος. Χωρίς ονόματα αγρών στην έξοδο.
// Και: για ΚΑΘΕ μη φυλλοβόλο σύγκριση της σύστασης άρδευσης του πρώτου πακέτου v50.198 με το τελευταίο v50.197 (ίδια καλλιέργεια).
// Κόστος ≈ 3 αναγνώσεις ανά αγρό + τα push_alert μετά τις 11:30 UTC.
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "FC|";
const SINCE = "2026-12-20T11:30:00Z";
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
  return j.result;
}
const V = (o, k) => (o && o[k] && o[k].value !== undefined) ? o[k].value : undefined;
const cut = (s, n) => { s = String(s == null ? "" : s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; };
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " ===");
  const devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  const T = { fields: devs.length, bundle: 0, fresh: 0, v198: 0, otherVer: {}, newState: 0, oldState: 0, noState: 0, dorm: 0, dormBad: 0, push: {}, err: 0, cmpCrops: 0, cmpSameMsg: 0, cmpMsgChanged: 0, cmpBigDL: 0, cmpNoPrev: 0 };
  let i = 0;
  for (const f of devs) {
    i++;
    try {
      const rr = await get(`/device/${f.id}/data?variables[]=field_bundle&qty=6`);
      const r0 = rr[0];
      if (!r0 || !r0.metadata || !r0.metadata.data) continue;
      T.bundle++;
      const fresh = Date.parse(r0.time) >= Date.parse(SINCE);
      if (fresh) T.fresh++;
      const b = JSON.parse(zlib.inflateRawSync(Buffer.from(String(r0.metadata.data), "base64")).toString("utf8"));
      const sh = b.shared || {};
      const ver = String(V(sh, "kernel_version") || "—").slice(0, 7);
      if (ver === "v50.198") T.v198++; else if (fresh) T.otherVer[ver] = (T.otherVer[ver] || 0) + 1;
      let st = V(sh, "last_alert_state"); try { if (typeof st === "string") st = JSON.parse(st); } catch (e) { st = null; }
      if (fresh) {
        if (!st || typeof st !== "object") T.noState++;
        else if (("risk" in st) || ("fault" in st)) T.oldState++;
        else T.newState++;
      }
      // σύγκριση με το τελευταίο πακέτο του v50.197 (πριν από 11:30 UTC)
      let prevB = null;
      for (const rx of rr.slice(1)) {
        if (Date.parse(rx.time) >= Date.parse(SINCE) || !rx.metadata || !rx.metadata.data) continue;
        try { prevB = JSON.parse(zlib.inflateRawSync(Buffer.from(String(rx.metadata.data), "base64")).toString("utf8")); prevB._t = rx.time; } catch (e) { prevB = null; }
        break;
      }
      if (fresh && ver === "v50.198") for (const c of (b.crops || [])) {
        const cid = String(c.id || "").toLowerCase();
        if (/^(vinecrops|stonefruits|pomefruits|nutcrops|subtropicalfruits):|:currants:/.test(cid)) continue;
        T.cmpCrops++;
        const pc = prevB && (prevB.crops || []).find((x) => String(x.id || "").toLowerCase() === cid);
        if (!pc) { T.cmpNoPrev++; continue; }
        const I1 = c.indicators || {}, I0 = pc.indicators || {};
        const m1 = String(V(I1, "irrigation_message") || ""), m0 = String(V(I0, "irrigation_message") || "");
        const L1 = Number(V(I1, "grossIrrigationLiters")), L0 = Number(V(I0, "grossIrrigationLiters"));
        const same = m1 === m0; if (same) T.cmpSameMsg++; else T.cmpMsgChanged++;
        const big = Number.isFinite(L1) && Number.isFinite(L0) && Math.abs(L1 - L0) > Math.max(500, 0.2 * Math.max(L0, L1));
        if (big) T.cmpBigDL++;
        if (!same || big || /Λήθαργος/.test(m1)) console.log(P + "C" + i + "|" + cid.split(":")[1] + "|" + String(prevB._t).slice(11, 16) + "→" + String(r0.time).slice(11, 16)
          + "|L " + L0 + "→" + L1 + "|" + cut(m0, 30) + " → " + cut(m1, 30) + (/Λήθαργος/.test(m1) ? "|ΛΗΘΑΡΓΟΣ ΣΕ ΜΗ ΦΥΛΛΟΒΟΛΟ" : ""));
      }
      for (const c of (b.crops || [])) {
        const cid = String(c.id || "").toLowerCase();
        if (!/^(vinecrops|stonefruits|pomefruits|nutcrops|subtropicalfruits):|:currants:/.test(cid)) continue;
        const I = c.indicators || {};
        const im = String(V(I, "irrigation_message") || ""), ps = String(V(I, "plant_stress") || ""), L = V(I, "grossIrrigationLiters");
        const ok = /^Λήθαργος/.test(im) ? (Number(L) === 0 && ps === "Λήθαργος") : /υπερβολικό νερό/.test(im) || /δεν υπολογίζεται/.test(im);
        if (/^Λήθαργος/.test(im)) T.dorm++;
        if (fresh && !ok) T.dormBad++;
        console.log(P + "D" + i + "|" + cid.split(":")[1] + "|" + String(r0.time).slice(11, 16) + "|ver " + ver + "|L=" + L + "|άρδ=" + cut(im, 36) + "|καταπ=" + cut(ps, 28) + (fresh && !ok ? "|ΠΡΟΣΟΧΗ" : ""));
      }
      const push = await get(`/device/${f.id}/data?variables=push_alert&qty=200&start_date=${encodeURIComponent(SINCE)}`);
      for (const p of push) { const k = (p.metadata && p.metadata.kind) || "?"; T.push[k] = (T.push[k] || 0) + 1; }
      const pr = push.filter((p) => p.metadata && (p.metadata.kind === "risk" || p.metadata.kind === "sensor"));
      if (pr.length) console.log(P + "P" + i + "|" + pr.map((p) => String(p.time).slice(11, 16) + " " + p.metadata.kind + ": " + cut(String(p.value).replace(/^\[[^\]]*\]\s*/, ""), 90)).join(" ¦ "));
    } catch (e) { T.err++; console.log(P + "E" + i + "|" + cut(e.message, 100)); }
  }
  console.log(P + "ΣΥΝΟΛΟ|" + JSON.stringify(T));
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
