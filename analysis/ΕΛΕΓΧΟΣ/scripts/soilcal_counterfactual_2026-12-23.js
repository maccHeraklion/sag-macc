// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 23/12/2026 · T-SOILCAL-CF-01
// Ποιοι αγροί έχουν σήμερα όρια υγρασίας από την αυτόματη βαθμονόμηση και με ποια δεδομένα βγαίνει η κάρτα άρδευσης.
// Διαβάζει ΜΟΝΟ την τελευταία field_bundle κάθε αγρού. Δεν γράφει τίποτα. Έξοδος χωρίς ονόματα (6 τελευταία ψηφία id).
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "CF|";
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
  return j.result;
}
const SECRET = /name|^lat|^lon|coord|mail|phone|address|note|user|contact|owner|crops|devices|zones|gateway|key|token/i;
const KEEP = ["soil_moisture_lower_limit", "soil_moisture_upper_limit", "soil_moisture_rootzone", "soil_moisture_limits_status",
  "irrigation_message", "grossIrrigationLiters", "irrigationDurationHours", "irrigation_start_moisture", "etc_mm_day",
  "ipsi_stress_type", "plant_stress", "ipsi", "irrigation_config_error", "irrigation_inhibited_by_rain"];
const strip = (o) => { const out = {}; for (const [k, v] of Object.entries(o || {})) if (!SECRET.test(k) && v !== "" && v != null) out[k] = v; return out; };
function say(tag, obj) {
  const s = JSON.stringify(obj);
  for (let i = 0, n = 0; i < s.length; i += 1600, n++) console.log(P + tag + "|" + n + "|" + s.slice(i, i + 1600));
}
async function one(f) {
  const id = String(f.id).slice(-6);
  let cfg = {}; try { cfg = JSON.parse(((f.tags || []).find((t) => t.key === "configuration") || {}).value); } catch (e) {}
  const r0 = (await get(`/device/${f.id}/data?variables[]=field_bundle&qty=1`))[0];
  if (!r0 || !r0.metadata || !r0.metadata.data) return { id, none: true };
  const b = JSON.parse(zlib.inflateRawSync(Buffer.from(String(r0.metadata.data), "base64")).toString("utf8"));
  const sh = b.shared || {};
  const csRaw = sh.soilcal_state ? (sh.soilcal_state.value !== undefined ? sh.soilcal_state.value : sh.soilcal_state) : null;
  let cs = null; try { cs = typeof csRaw === "string" ? JSON.parse(csRaw) : csRaw; } catch (e) {}
  const ready = !!cs && ["s", "d"].some((k) => cs[k] && Number.isFinite(Number(cs[k].f)) && Number(cs[k].n) >= 3);
  const crops = (b.crops || []).map((c) => {
    const ind = c.indicators || {};
    const pick = {};
    for (const k of KEEP) {
      const e = ind[k] !== undefined ? ind[k] : sh[k];
      if (e === undefined) continue;
      const v = e && typeof e === "object" && "value" in e ? e.value : e;
      pick[k] = v;
      if (k === "soil_moisture_lower_limit" && e.metadata) pick._src = [e.metadata.source, e.metadata.soil, String(e.metadata.text || "").slice(0, 60)];
      if (k === "irrigation_message" && e.metadata) pick._txt = String(e.metadata.text || "").slice(0, 200);
    }
    return { crop: c.cultivation_type, gen: c.cultivation_type_general, pick };
  });
  const applied = crops.some((c) => c.pick._src && (c.pick._src[0] === "SOILCAL" || /βαθμονομ/.test(c.pick._src[2])));
  const { crops: cc, ...root } = cfg;
  return { id, t: String(r0.time).slice(5, 16), cs, ready, applied, root: strip(root), ccfg: (Array.isArray(cc) ? cc : []).map(strip), crops };
}
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " ===");
  const devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  const res = [];
  for (let i = 0; i < devs.length; i += 6) {
    res.push(...(await Promise.all(devs.slice(i, i + 6).map((f) => one(f).catch((e) => ({ id: String(f.id).slice(-6), err: String(e.message).slice(0, 80) }))))));
  }
  const has = res.filter((r) => !r.none && !r.err);
  console.log(P + "SUM|εγγραφές αγρών " + devs.length + " · με field_bundle " + has.length + " · χωρίς " + res.filter((r) => r.none).length + " · σφάλματα " + res.filter((r) => r.err).length
    + " · με ιστορία βαθμονόμησης " + has.filter((r) => r.cs).length + " · έτοιμη (f,n>=3) " + has.filter((r) => r.ready).length + " · ΕΦΑΡΜΟΖΕΤΑΙ " + has.filter((r) => r.applied).length);
  for (const r of has.filter((x) => x.applied || x.ready)) {
    say(r.id + "|HEAD", { t: r.t, applied: r.applied, cs: r.cs, root: r.root });
    r.crops.forEach((c, i) => say(r.id + "|C" + i, { crop: c.crop, gen: c.gen, cfg: r.ccfg.find((x) => x.cultivation_type === c.crop) || {}, pick: c.pick }));
  }
  for (const r of res.filter((x) => x.err)) console.log(P + "ERR|" + r.id + " " + r.err);
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
