// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 23/12/2026 · T-SOILCAL-CF-01 β
// Ρύθμιση και σειρά 30 ημερών (μία εγγραφή ανά 6 ώρες) των αγρών όπου εφαρμόζεται σήμερα η βαθμονόμηση. Δεν γράφει τίποτα.
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "CS|", IDS = ["a67124", "9d0887"];
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
  return j.result;
}
const SECRET = /^lat|^lon|coord|mail|phone|address|note|user|contact|owner|gateway|key|token/i;
const strip = (o) => { const out = {}; for (const [k, v] of Object.entries(o || {})) if (!SECRET.test(k) && v !== "" && v != null) out[k] = v; return out; };
const v1 = (e) => (e && typeof e === "object" && "value" in e ? e.value : e);
const code = (m) => !m ? "-" : /^Απαιτείται/.test(m) ? "A" : /^Δεν χρειάζεται/.test(m) ? "N" : /^ΜΗΝ/.test(m) ? "X" : /βροχή/.test(m) ? "R" : /Λήθαργος/.test(m) ? "D" : "?";
function say(tag, s) { for (let i = 0, n = 0; i < s.length; i += 1600, n++) console.log(P + tag + "|" + n + "|" + s.slice(i, i + 1600)); }
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " ===");
  const devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  for (const id of IDS) {
    const f = devs.find((d) => String(d.id).endsWith(id));
    if (!f) continue;
    let cfg = {}; try { cfg = JSON.parse(((f.tags || []).find((t) => t.key === "configuration") || {}).value); } catch (e) {}
    const { crops, devices, ...root } = cfg;
    say(id + "|CFG", JSON.stringify({ device: f.name, root: strip(root), crops: (crops || []).map(strip) }));
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const rows = await get(`/device/${f.id}/data?variables[]=field_bundle&qty=1000&start_date=${encodeURIComponent(since)}&ordination=descending`);
    const seen = new Set(), out = [];
    let first = true;
    for (const r of rows) {
      const slot = String(r.time).slice(5, 10) + "." + Math.floor(Number(String(r.time).slice(11, 13)) / 6);
      if (seen.has(slot) || !r.metadata || !r.metadata.data) continue;
      seen.add(slot);
      const b = JSON.parse(zlib.inflateRawSync(Buffer.from(String(r.metadata.data), "base64")).toString("utf8"));
      const sh = b.shared || {}, ind = ((b.crops || [])[0] || {}).indicators || {};
      const g = (k) => (ind[k] !== undefined ? ind[k] : sh[k]);
      if (first) { say(id + "|KEYS", Object.keys(ind).concat(Object.keys(sh)).filter((k) => /stage|irrig|soil|et0|etc|rain|gross/i.test(k)).join(",")); first = false; }
      const lo = g("soil_moisture_lower_limit"), m = g("irrigation_message");
      out.push([String(r.time).slice(5, 13), v1(g("soil_moisture_rootzone")), v1(lo), v1(g("soil_moisture_upper_limit")),
        lo && lo.metadata && lo.metadata.source === "SOILCAL" ? "C" : "T", code(v1(m)), v1(g("grossIrrigationLiters")), v1(g("irrigation_start_moisture")), v1(g("etc_mm_day"))].join(","));
    }
    say(id + "|SER", out.join(";"));
    console.log(P + id + "|εγγραφές 30 ημ: " + rows.length + " · δείγματα: " + out.length);
  }
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
