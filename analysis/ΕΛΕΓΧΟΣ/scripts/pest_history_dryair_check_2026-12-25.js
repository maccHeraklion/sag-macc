// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 25/12/2026 · μετά τον v50.205 (SC-0058). Δεν γράφει τίποτα.
// (α) Ιστορικό 40 ωρών της κάρτας ενός εντόμου σε έναν αγρό (scope {"field6":"<6 τελευταία ψηφία>","pest":"<κλειδί>"}):
//     (προαιρετικά "qty":N εγγραφές, "text":true για το πλήρες κείμενο της κάρτας)
//     ώρα, έκδοση πυρήνα, κείμενο κάρτας, άθροισμα βαθμοημερών — για να φανεί αν η αλλαγή τάξης είναι η συνήθης βραδινή.
// (β) Τελευταία εγγραφή dryair_shadow σε κάθε αγρό που έχει (πρέπει μόνο οι καλυμμένοι). Χωρίς ονόματα.
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "PH|";
let o = {};
try { o = JSON.parse(process.env.T_ANALYSIS_DATA || "{}"); if (Array.isArray(o)) o = o[0] || {}; } catch (e) { o = {}; }
const F6 = String(o.field6 || ""), PEST = String(o.pest || "");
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
  console.log(P + "=== " + new Date().toISOString() + " | αγρός " + F6 + " | " + PEST + " ===");
  if (!/^[0-9a-f]{6}$/.test(F6) || !/^[a-z_]+$/.test(PEST)) { console.log(P + "ΑΚΥΡΟ scope"); return; }
  const devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  let nD = 0;
  for (const f of devs) {
    const s6 = String(f.id).slice(-6);
    try {
      const da = (await get(`/device/${f.id}/data?variables[]=dryair_shadow&qty=1`))[0];
      if (da) { nD++; const m = da.metadata || {};
        console.log(P + "D|" + s6 + "|" + String(da.time).slice(0, 16) + "|" + da.value + "|ημέρα " + m.day + "|dry6 " + m.dry6 + "|ώρες " + m.n_hours + "|μέγιστο " + m.vpd_max
          + "|καλλιέργεια " + m.crop_present + "|" + m.crop + "/" + m.stage); }
      if (s6 !== F6) continue;
      const rr = await get(`/device/${f.id}/data?variables[]=field_bundle&qty=${Math.min(40, Number(o.qty) || 40)}`);
      for (const r of rr) {
        if (!r.metadata || !r.metadata.data) continue;
        let b; try { b = unpack(r); } catch (e) { continue; }
        const ver = String(V(b.shared || {}, "kernel_version") || "—").slice(0, 7);
        for (const c of (b.crops || [])) {
          const I = c.indicators || {};
          const find = (pre) => { for (const k of Object.keys(I)) { if (k === pre + PEST) return V(I, k); } return undefined; };
          // τα κλειδιά στο πακέτο είναι κωδικοποιημένα (γράμμα + δύο ψηφία)· τα περνάμε από scope για να μην αντιγράψουμε τον πίνακα
          const msg = V(I, String(o.code_msg || "")) !== undefined ? V(I, String(o.code_msg)) : find("fir_message_");
          const gdd = V(I, String(o.code_gdd || "")) !== undefined ? V(I, String(o.code_gdd)) : find("gdd_accumulated_");
          const at = V(b.shared || {}, "air_temperature");
          console.log(P + "H|" + String(r.time).slice(5, 16) + "|" + ver + "|" + cut(msg, 44) + "|βαθμοημέρες " + gdd + "|αέρας " + at
            + (o.text ? "|" + cut(JSON.stringify((I[String(o.code_msg || "")] || {}).metadata || {}), 420) : ""));
        }
      }
    } catch (e) { console.log(P + "E|" + s6 + "|" + cut(e.message, 100)); }
  }
  console.log(P + "ΣΥΝΟΛΟ|αγροί " + devs.length + "|με dryair_shadow " + nD);
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
