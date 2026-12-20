// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 20/12/2026 · T-FEEDBACK-01 → T-DORMANT-IRR-01
// Γιατί ένας αγρός παίρνει «Πότισμα σήμερα» κάθε μέρα: ρύθμιση άρδευσης, τελευταίο field_bundle (δείκτες άρδευσης, εδάφους,
// σταδίου, βροχής με τα κείμενά τους) και οι ειδοποιήσεις άρδευσης των τελευταίων 25 ημερών. Πολιτική 6aa2e0cf. Δεν γράφει τίποτα.
// Scope (υποχρεωτικό): {"match":"<κομμάτι ονόματος αγρού>"} — το όνομα ΔΕΝ γράφεται στο αποθετήριο.
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "FD|";
let SCOPE = {}; try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); SCOPE = (Array.isArray(sc) ? sc[0] : sc) || {}; } catch (e) { SCOPE = {}; }
const MATCH = String(SCOPE.match || "").toLowerCase();
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
  return j.result;
}
const cut = (s, n) => { s = String(s == null ? "" : (typeof s === "object" ? JSON.stringify(s) : s)).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; };
const WANT = /irrig|liters|soil_moist|moisture|rootzone|et0|etc_|kc|stage|rain|deplet|taw|raw_|deficit|ipsi$|ipsi_stress|ipsi_primary|plant_stress|sensor|fault|area|fw|dose/i;
function dump(tag, o) {
  const keys = Object.keys(o || {}).filter((k) => WANT.test(k)).sort();
  let line = "";
  for (const k of keys) {
    const e = o[k], v = e && typeof e === "object" && "value" in e ? e.value : e, m = e && e.metadata;
    const piece = k + "=" + cut(v, 70) + (m && (m.text || m.basis || m.label_el) ? " «" + cut(m.text || m.basis || m.label_el, 260) + "»" : "") + " ¦ ";
    if (line.length + piece.length > 1700) { console.log(P + tag + "|" + line); line = ""; }
    line += piece;
  }
  if (line) console.log(P + tag + "|" + line);
  console.log(P + tag + "|όλα τα κλειδιά (" + Object.keys(o || {}).length + "): " + cut(Object.keys(o || {}).join(","), 1500));
}
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " ===");
  if (MATCH.length < 3) { console.log(P + "ΧΩΡΙΣ scope.match — τέλος"); return; }
  const devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  const sel = devs.filter((d) => String(d.name || "").toLowerCase().includes(MATCH));
  console.log(P + "αγροί που ταιριάζουν: " + sel.length + "/" + devs.length);
  for (const f of sel.slice(0, 2)) {
    let cfg = {}; try { cfg = JSON.parse(((f.tags || []).find((t) => t.key === "configuration") || {}).value); } catch (e) {}
    const { crops, ...root } = cfg;
    console.log(P + "CFG|" + cut(JSON.stringify(root), 1700));
    (Array.isArray(crops) ? crops : []).forEach((c, i) => console.log(P + "CFG crop" + i + "|" + cut(JSON.stringify(c), 1700)));
    console.log(P + "TAGS|" + (f.tags || []).filter((t) => t.key !== "configuration").map((t) => t.key + "=" + cut(t.value, 60)).join(" · ").slice(0, 1700));
    for (const bv of ["field_bundle", "field_bundle_2"]) {
      try {
        const r0 = (await get(`/device/${f.id}/data?variables[]=${bv}&qty=1`))[0];
        if (!r0 || !r0.metadata || !r0.metadata.data) { console.log(P + bv + "|ΧΩΡΙΣ δεδομένα"); continue; }
        const b = JSON.parse(zlib.inflateRawSync(Buffer.from(String(r0.metadata.data), "base64")).toString("utf8"));
        console.log(P + bv + "|ώρα " + r0.time + " · κλειδιά ρίζας: " + Object.keys(b).join(",").slice(0, 300));
        dump(bv + " shared", b.shared || {});
        (b.crops || []).forEach((c, i) => dump(bv + " crop" + i + " " + (c.cultivation_type || "?"), c.indicators || {}));
        if (b.zones) console.log(P + bv + "|zones: " + cut(JSON.stringify(b.zones), 1500));
      } catch (e) { console.log(P + bv + "|ERR " + cut(e.message, 150)); }
    }
    try {
      const since = new Date(Date.now() - 25 * 864e5).toISOString();
      const push = await get(`/device/${f.id}/data?variables=push_alert&qty=400&start_date=${encodeURIComponent(since)}&ordination=ascending`);
      const irr = push.filter((r) => r.metadata && r.metadata.kind === "irrigation");
      console.log(P + "PUSH άρδευση 25ημ (" + irr.length + "): " + irr.map((r) => String(r.time).slice(5, 16).replace("T", " ") + " " + cut(String(r.value).replace(/^\[[^\]]*\]\s*Πότισμα σήμερα:\s*/, ""), 40)).join(" ¦ ").slice(0, 1700));
    } catch (e) { console.log(P + "PUSH|ERR " + cut(e.message, 120)); }
  }
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
