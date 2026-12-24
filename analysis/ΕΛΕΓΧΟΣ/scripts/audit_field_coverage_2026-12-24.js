// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · T-COMPLIANCE-03 · 24/12/2026. Ανά αγρό: τελευταία πραγματική μέτρηση κάθε δηλωμένου οργάνου,
// πακέτα 24 ωρών, τελευταία πρόγνωση, τελευταίο station_health. Αγροί με 6 ψηφία. Δεν γράφει τίποτα.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "FCV|";
async function get(p) { for (let k = 0; k < 5; k++) { const r = await fetch(API + p, { headers: { Authorization: TOKEN } }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 1500 * (k + 1))); continue; } const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 90)); return j.result; } throw new Error("429"); }
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = { err: e.message }; } } })); return out; }
const tags = (d, k) => (d.tags || []).filter((t) => t.key === k).map((t) => String(t.value)); const tag = (d, k) => tags(d, k)[0] || "";
const CORE = { s2120: ["air_temperature"], lse01: ["soil_moisture", "water_soil"], se0x: ["soil_moisture1", "soil_moisture2"], lse02: ["soil_moisture1"], lms01_ls: ["leaf_moisture"], em320_th: ["temperature"], em300_th: ["temperature"], sph01: ["soil_ph"], uc511: ["valve_1", "batterypct"], aglwpp01: ["pressure_adc_mv"] };
const H = (t) => t ? (Date.now() - Date.parse(t)) / 36e5 : null; const F = (h) => h === null ? "ποτέ" : h < 48 ? h.toFixed(1) + "ω" : Math.round(h / 24) + "ημ";
(async () => {
  console.log(P + "=== " + new Date().toISOString());
  const devs = []; for (let page = 1; page <= 10; page++) { const c = await get(`/device?amount=100&page=${page}&fields[]=id&fields[]=name&fields[]=last_input&fields[]=tags`); devs.push(...c); if (c.length < 100) break; }
  const by = new Map(devs.map((d) => [d.id, d])), D1 = new Date(Date.now() - 864e5).toISOString();
  const fields = devs.filter((d) => tags(d, "isField").length); console.log(P + "ετικέτες isField: " + JSON.stringify(fields.reduce((m, f) => { const k = tags(f, "isField").join("+"); m[k] = (m[k] || 0) + 1; return m; }, {})));
  const instr = devs.filter((d) => CORE[tag(d, "type").toLowerCase()] && tag(d, "project") !== "hotel_volta");
  const m = await pool(instr, 10, async (d) => { let best = null, n = 0; for (const v of CORE[tag(d, "type").toLowerCase()]) { const r = (await get(`/device/${d.id}/data?variable=${v}&qty=1`))[0]; if (r) { if (!best || r.time > best) best = r.time; n = Math.max(n, Number(await get(`/device/${d.id}/data?query=count&variable=${v}&start_date=${D1}`))); } } return { t: best, n }; });
  const M = new Map(instr.map((d, i) => [d.id, m[i]]));
  const sh = await pool(instr.filter((d) => /s2120/i.test(tag(d, "type"))), 8, async (d) => { const r = (await get(`/device/${d.id}/data?variable=station_health&qty=1`))[0]; return { d, r }; });
  const fc = await pool(fields, 8, async (f) => { const r = (await get(`/device/${f.id}/data?variable=forecast&qty=1`))[0]; return r ? H(r.time) : null; });
  const seen = new Set();
  fields.forEach((f, i) => { const ids = [...new Set((tags(f, "devices").join(" ").match(/[0-9a-f]{24}/g) || []))]; ids.forEach((x) => seen.add(x)); console.log(P + "ΑΓΡΟΣ|" + f.id.slice(-6) + "|πρόγνωση " + (typeof fc[i] === "number" ? F(fc[i]) : "—") + "|" + ids.map((x) => { const d = by.get(x); if (!d) return x.slice(-6) + "=ΔΕΝ ΥΠΑΡΧΕΙ"; const z = M.get(x); return String(d.name).slice(-12) + "=" + (z ? z.err || F(H(z.t)) + "/" + z.n : "—"); }).join("  ")); });
  console.log(P + "ΕΚΤΟΣ ΑΓΡΩΝ|" + instr.filter((d) => !seen.has(d.id)).map((d) => String(d.name).slice(-13) + "=" + F(H((M.get(d.id) || {}).t)) + "/" + ((M.get(d.id) || {}).n || 0) + (tag(d, "storage") === "yes" ? "(αποθήκη)" : "")).join("  "));
  for (const x of sh) { if (!x || !x.r) continue; const mt = x.r.metadata || {}; const bad = (mt.checks || []).map((c) => c.id || c.code || c.check || JSON.stringify(c).slice(0, 40)).join(","); if (String(x.r.value) !== "ok") console.log(P + "ΥΓΕΙΑ|" + String(x.d.name).slice(-4) + "|" + x.r.value + "|πριν " + F(H(x.r.time)) + "|" + bad); }
  console.log(P + "ΥΓΕΙΑ ok: " + sh.filter((x) => x && x.r && String(x.r.value) === "ok").length + " από " + sh.length);
  console.log(P + "=== ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
