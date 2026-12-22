// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ, ΚΑΜΙΑ ΕΓΓΡΑΦΗ) · 22/12/2026 · Απογραφή αγρών και οργάνων (Μιχάλης 22/12:
// «πίνακας με όλους τους αγρούς και για κάθε αγρό όλα τα στοιχεία κάθε οργάνου … όχι παρεμβάσεις, απλή καταγραφή»).
// Πολιτική 6aa2e0cf. Scope: {part:"F"} αγροί · {part:"D", from:0, to:140} όργανα (όλες οι συσκευές του προφίλ).
// Ανά αγρό: πελάτης, είδος/σκοπός, κάλυψη, συνδρομή, δηλωμένα όργανα (ρόλος→id), ρύθμιση, τελευταίο field_bundle (ώρα,
//   έκδοση πυρήνα, πλήθος καλλιεργειών), διατήρηση.
// Ανά όργανο: τύπος, connector, δίκτυο, immutable/mutable, διατήρηση, δικός του parser (μήκος, φίλτρο SAG_DROP, σήμανση),
//   παράμετροι συσκευής (downlink σε εκκρεμότητα), εγγραφές 24ω/7ημ, αποθηκευμένες, μεταβλητές ανά πακέτο, κενά
//   μεταξύ πακέτων (διάμεσος/ελάχ./μέγ. των τελευταίων 6), ώρες από τελευταίο σήμα, ποιοι αγροί το δηλώνουν.
// ΔΕΝ τυπώνει appkey/eui/τηλέφωνα. Κόστος ≈ 280×3 + ζωντανά×(30+7) + αγροί×1 ≈ 7–8 χιλ. αναγνώσεις.
const TOKEN = process.env.T_ANALYSIS_TOKEN; const API = "https://api.us-e1.tago.io"; const P = "INV|";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) { for (let k = 0; k < 5; k++) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); if (r.status === 429) { await sleep(2000 * (k + 1)); continue; } const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 100)); return j.result; } throw new Error("429"); }
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch((e) => ({ err: e.message })); } })); return out; }
const num = (v) => { if (Array.isArray(v)) v = v[0] && v[0].value; return Number(v); };
const tags = (d, k) => (d.tags || []).filter((t) => t.key === k).map((t) => String(t.value));
const tagOf = (d, k) => tags(d, k)[0] || "";
const isField = (d) => tags(d, "isField").includes("yes") || tagOf(d, "subscriptionSandbox") === "yes";
const clean = (s, n) => String(s == null ? "" : s).replace(/[|~¦\n\r]/g, "/").slice(0, n);
function scopeOf() { try { let s = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); if (Array.isArray(s)) s = s[0]; return s || {}; } catch (e) { return {}; } }
function decodeParser(b64) { if (!b64) return ""; try { return Buffer.from(b64, "base64").toString("utf8"); } catch (e) { try { return atob(b64); } catch (e2) { return ""; } } }
function med(a) { if (!a.length) return ""; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }
(async () => {
  const t0 = Date.now(); const sc = scopeOf(); const part = String(sc.part || "F");
  const devs = []; for (let page = 1; page <= 10; page++) { const c = await get(`/device?amount=100&page=${page}&fields[]=id&fields[]=name&fields[]=connector&fields[]=network&fields[]=last_input&fields[]=tags&fields[]=type&fields[]=chunk_retention&fields[]=chunk_period&fields[]=created_at&fields[]=active&fields[]=payload_decoder`); devs.push(...c); if (c.length < 100) break; }
  devs.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const fields = devs.filter(isField);
  const declBy = {}; // όργανο → [αγροί]
  const devMap = (f) => { try { return JSON.parse(tagOf(f, "devices") || "{}") || {}; } catch (e) { return {}; } };
  for (const f of fields) for (const id of Object.values(devMap(f))) if (typeof id === "string") (declBy[id] = declBy[id] || []).push(String(f.id).slice(-6));
  const ret = (d) => d.type === "mutable" ? "mut" : String(d.chunk_retention == null ? "?" : d.chunk_retention) + (d.chunk_period ? d.chunk_period[0] : "");
  const ageH = (d) => d.last_input ? ((Date.now() - Date.parse(d.last_input)) / 36e5).toFixed(1) : "ποτέ";
  console.log(P + "=== " + new Date().toISOString() + "|part " + part + "|συσκευές " + devs.length + "|αγροί " + fields.length);
  if (part === "F") {
    const res = await pool(fields, 6, async (f) => {
      let b = null; try { b = (await get(`/device/${f.id}/data?variable=field_bundle&qty=1`))[0] || null; } catch (e) { b = { err: e.message }; }
      return b;
    });
    fields.forEach((f, i) => {
      const b = res[i] || {}; const m = (b && b.metadata) || {}; const js = JSON.stringify(m).slice(0, 60000);
      const ver = (js.match(/v50\.\d{3}/) || [""])[0]; const crops = Array.isArray(m.crops) ? m.crops.length : "";
      let cfg = {}; try { cfg = JSON.parse(tagOf(f, "configuration") || "{}") || {}; } catch (e) { cfg = {}; }
      const dm = devMap(f); const roles = Object.entries(dm).map(([k, v]) => clean(k, 24) + "=" + String(v).slice(-6)).join(",");
      const ccrops = Array.isArray(cfg.crops) ? cfg.crops.map((c) => c.cultivation_type).join("+") : (cfg.cultivation_type || "");
      console.log(P + "F|" + f.id + "|" + clean(f.name, 40) + "|" + clean(tagOf(f, "clientName"), 30) + "|purpose=" + clean(tagOf(f, "field_purpose"), 12) + "|ftype=" + clean(tagOf(f, "field_type"), 16)
        + "|covered=" + clean(cfg.covered_cultivation, 5) + "|sub=" + clean(tagOf(f, "subscriptionActive"), 4) + "→" + clean(tagOf(f, "subscriptionEnd"), 10) + "|dash=" + clean(tagOf(f, "fieldId"), 24)
        + "|isFieldTags=" + tags(f, "isField").length + "|ret=" + ret(f) + "|age_h=" + ageH(f) + "|crops=" + clean(ccrops, 60) + "|depths=" + clean(cfg.soil_depth_count, 2) + "/port" + clean(cfg.soil_depth_port, 2)
        + "|irr=" + clean(cfg.irrigation_system, 16) + "|area=" + clean(cfg.area, 8) + "|devs=" + Object.keys(dm).length + "|" + roles
        + "|bundle=" + (b && b.time ? String(b.time).slice(0, 16) : (b && b.err ? "ΣΦΑΛΜΑ" : "κανένα")) + "|ver=" + ver + "|bcrops=" + crops);
    });
  } else {
    const from = Number(sc.from || 0), to = Number(sc.to || devs.length);
    const slice = devs.slice(from, to);
    const now = new Date(); const d1 = new Date(now.getTime() - 864e5).toISOString(), d7 = new Date(now.getTime() - 7 * 864e5).toISOString(), nowS = now.toISOString();
    const res = await pool(slice, 8, async (d) => {
      const o = {};
      o.c24 = num(await get(`/device/${d.id}/data?query=count&start_date=${d1}&end_date=${nowS}`));
      o.c7 = num(await get(`/device/${d.id}/data?query=count&start_date=${d7}&end_date=${nowS}`));
      o.amt = num(await get(`/device/${d.id}/data_amount`));
      try { const pr = await get(`/device/${d.id}/params`); o.params = (pr || []).filter((p) => !p.sent).map((p) => clean(p.key, 12) + "=" + clean(p.value, 24)).join(",").slice(0, 80); o.np = (pr || []).length; } catch (e) { o.params = "?"; }
      const live = d.last_input && (Date.now() - Date.parse(d.last_input)) < 2 * 864e5;
      if (live && !isField(d)) {
        const rec = await get(`/device/${d.id}/data?qty=30`);
        if (rec.length) {
          const t0r = rec[0].time; const pkt = rec.filter((x) => x.time === t0r);
          o.vpp = pkt.length;
          const core = ["air_temperature", "soil_moisture", "soil_moisture1", "temperature", "leaf_moisture", "humidity", "water_soil", "temp_soil"];
          const v = (core.find((c) => rec.some((x) => x.variable === c))) || rec[0].variable; o.v = v;
          const r6 = await get(`/device/${d.id}/data?variable=${encodeURIComponent(v)}&qty=7`);
          const t = r6.map((x) => Date.parse(x.time)).sort((a, b) => a - b); const g = t.slice(1).map((x, i) => Math.round((x - t[i]) / 1000));
          o.gmed = med(g); o.gmin = g.length ? Math.min(...g) : ""; o.gmax = g.length ? Math.max(...g) : "";
        }
      }
      return o;
    });
    let line = [];
    slice.forEach((d, i) => {
      const o = res[i] || {}; const src = decodeParser(d.payload_decoder);
      const pars = src ? (src.length + "c" + (src.includes("SAG_DROP") ? "+DROP" : "") + ((src.match(/T-PARSER-[A-Z-]+-\d+/) || [""])[0] ? "+" + (src.match(/T-PARSER-[A-Z-]+-\d+/) || [""])[0] : "")) : "—";
      const s = [String(d.id), clean(d.name, 34), clean(tagOf(d, "type") || tagOf(d, "device_type"), 14), String(d.connector || "").slice(0, 8), String(d.network || "").slice(0, 8),
        ret(d), d.active ? "on" : "OFF", ageH(d), pars, "p" + (o.np == null ? "?" : o.np) + (o.params ? "[" + o.params + "]" : ""),
        "24h=" + (o.c24 ?? "?"), "7d=" + (o.c7 ?? "?"), "st=" + (o.amt ?? "?"), "vpp=" + (o.vpp ?? ""), "v=" + clean(o.v || "", 16), "gap=" + (o.gmed ?? "") + "/" + (o.gmin ?? "") + "-" + (o.gmax ?? ""),
        "hw=" + clean(tagOf(d, "hw_version"), 8) + "/fw=" + clean(tagOf(d, "fw_version") || tagOf(d, "firmware"), 8), "sh=" + clean(tagOf(d, "shared_instrument"), 3), "decl=" + (declBy[d.id] || []).join("+"),
        "fld=" + (isField(d) ? "Y" : ""), "cr=" + String(d.created_at || "").slice(0, 10), o.err ? "ERR=" + clean(o.err, 40) : ""].join("~");
      line.push(s); if (line.length === 3) { console.log(P + "D|" + line.join(" ¦ ")); line = []; }
    });
    if (line.length) console.log(P + "D|" + line.join(" ¦ "));
  }
  console.log(P + "=== ΤΕΛΟΣ|part " + part + "|s " + Math.round((Date.now() - t0) / 1000));
})().catch((e) => console.log(P + "FATAL|" + e.message));
