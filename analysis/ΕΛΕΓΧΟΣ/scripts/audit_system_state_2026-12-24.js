// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · T-COMPLIANCE-02 · 24/12/2026. Συμπλήρωμα του fleet_compliance_check.js.
// Α ορφανές αναφορές σε συσκευές που δεν υπάρχουν · Β φρεσκάδα πινάκων Εποπτείας · Γ πυρήνας ανά αγρό και sha ·
// Δ χώρος και εγγραφές 24ώρου ανά κατηγορία · Ε περιττές μεταβλητές που γράφονται ακόμη · ΣΤ σιωπηλά/αταξινόμητα. Δεν γράφει τίποτα.
const zlib = require("zlib"), crypto2 = require("crypto");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "SS|";
const OV = "6a98855ca06e41000bfae024", CORE = "6898958ea9fc0d000a382484";
const DROP = ["adrbit", "basestationdata", "customerdxprofileid", "customerrealmid", "devlrrcnt", "downlinkurl", "drivercfg", "fcntdn", "fcntup", "frequency", "ismband", "lostuplinksas", "lrcid", "lrralt", "lrresp", "lrruuid", "mic_hex", "modelcfg", "mtype", "nbtrans", "payloadencryption", "spfact", "subband", "txpower", "wind_speed_kmh2", "message_type", "interrupt_flag", "tempc_ds18b20", "payload", "late", "channel", "time", "fport", "deveui", "i_flag", "mod", "ds18b20", "payloaddecodederror"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) {
  for (let k = 0; k < 5; k++) {
    const r = await fetch(API + path, { headers: { Authorization: TOKEN } });
    if (r.status === 429) { await sleep(1500 * (k + 1)); continue; }
    const j = await r.json().catch(() => ({}));
    if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 90));
    return j.result;
  }
  throw new Error("429");
}
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = { err: e.message }; } } })); return out; }
const tag = (d, k) => String(((d.tags || []).find((t) => t.key === k) || {}).value || "");
const s6 = (id) => String(id).slice(-6);
const ageH = (t) => t ? (Date.now() - Date.parse(t)) / 36e5 : null;
const V = (x, k) => (x && x[k] && x[k].value !== undefined) ? x[k].value : undefined;
const log = (s) => console.log(P + s);
const lines = (h, l, n = 12) => { if (!l.length) log(h + "|0|"); for (let i = 0; i < l.length; i += n) log(h + "|" + l.length + "|" + l.slice(i, i + n).join("  ")); };
(async () => {
  const t0 = Date.now();
  log("=== " + new Date().toISOString());
  const devs = [];
  for (let page = 1; page <= 10; page++) { const c = await get(`/device?amount=100&page=${page}&fields[]=id&fields[]=name&fields[]=connector&fields[]=last_input&fields[]=tags&fields[]=type&fields[]=chunk_retention&fields[]=created_at`); devs.push(...c); if (c.length < 100) break; }
  const by = new Map(devs.map((d) => [d.id, d]));
  const cat = (d) => { const k = tag(d, "type").toLowerCase(); if (d.id === OV) return "εποπτεία"; if ((d.tags || []).some((t) => t.key === "isField" && t.value === "yes")) return "αγρός"; if (tag(d, "isClient") === "yes") return "πελάτης"; if (/^(sg50|outdoor_dlos8n)$/.test(k)) return "πύλη"; if (tag(d, "project") === "hotel_volta") return "όργανο ξενοδοχείου"; if (/^(dragino|milesight|sensecap|makerfabs|em3)/i.test(d.name || "") || /^(s2120|lse0|se0x|lms01|em3|sph01|uc5)/.test(k)) return "όργανο " + (k || "χωρίς τύπο"); return "λοιπά"; };
  // Α — ορφανές αναφορές στις ετικέτες
  const orph = [];
  for (const d of devs) for (const t of d.tags || []) { if (!/devices|device_map|fieldId|clientId|client_id|field_id|deviceId/i.test(t.key)) continue; const miss = [...new Set(String(t.value).match(/[0-9a-f]{24}/g) || [])].filter((id) => !by.has(id)); if (miss.length) orph.push(s6(d.id) + "[" + cat(d) + "]." + t.key + "→" + miss.map(s6).join(",")); }
  lines("Α ορφανές ετικέτες", orph, 6);
  // Β — πίνακες Εποπτείας
  const OVV = ["fleet_field", "fleet_summary", "map_field", "gateway_row", "gateway_roster", "gateway_summary", "tp_network", "tp_device_chunk", "warehouse_chunk", "warehouse_summary", "subs_chunk", "subs_summary", "consumption_chunk", "consumption_summary", "tech_tasks", "read_guard", "sag_hour_packet", "sag_shadow_hourly", "erp_customers"];
  const ov = await pool(OVV, 6, async (v) => ({ v, n: Number(await get(`/device/${OV}/data?query=count&variable=${v}&start_date=${new Date(Date.now() - 25 * 864e5).toISOString()}`)), r: await get(`/device/${OV}/data?variable=${v}&qty=${/fleet_field|map_field/.test(v) ? 60 : 12}`) }));
  ov.forEach((o, i) => {
    if (o.err) return log("Β|" + OVV[i] + "|σφάλμα " + o.err);
    if (!o.r.length) return log("Β|" + o.v + "|καμία εγγραφή");
    const last = Date.parse(o.r[0].time), rows = o.r.filter((x) => last - Date.parse(x.time) < 10 * 6e4), txt = JSON.stringify(rows);
    const ids = [...new Set(txt.match(/\b[0-9a-f]{24}\b/g) || [])];
    const fieldIds = [...new Set(rows.map((x) => (x.metadata || {}).field_id || (x.metadata || {}).device_id || (x.metadata || {}).fieldId).filter(Boolean))];
    log("Β|" + o.v + "|πριν " + ageH(o.r[0].time).toFixed(1) + "ω|25 ημ. " + o.n + "|τρέχουσες " + rows.length + "|ids " + ids.length + " άγνωστα ως συσκευές " + ids.filter((x) => !by.has(x)).length + "|αγροί που λείπουν: " + fieldIds.filter((x) => !by.has(x)).map(s6).join(","));
  });
  // Γ — πυρήνας
  try { const dl = await get(`/analysis/${CORE}/download`); const u = dl.url || dl; let b = Buffer.from(await (await fetch(u)).arrayBuffer()); if (b[0] === 0x1f && b[1] === 0x8b) b = zlib.gunzipSync(b); log("Γ|πυρήνας|" + b.length + "B|sha256 " + crypto2.createHash("sha256").update(b).digest("hex")); } catch (e) { log("Γ|πυρήνας|σφάλμα " + e.message); }
  const fields = devs.filter((d) => cat(d) === "αγρός");
  const fb = await pool(fields, 6, async (f) => (await get(`/device/${f.id}/data?variable=field_bundle&qty=1`))[0] || null);
  fields.forEach((f, i) => {
    const r = fb[i]; let s = "χωρίς πακέτο";
    if (r && r.metadata && r.metadata.data) { try { const b = JSON.parse(zlib.inflateRawSync(Buffer.from(String(r.metadata.data), "base64")).toString("utf8")), sh = b.shared || {}; s = "πριν " + ageH(r.time).toFixed(1) + "ω|" + String(V(sh, "kernel_version") || "—").slice(0, 8) + "|" + String(V(sh, "sensor_quality") || "—").slice(0, 60) + "|" + (b.crops || []).map((c) => String(c.id).split(":")[1] + ":" + String(V(c.indicators, "irrigation_message") || "—").slice(0, 40) + ":" + V(c.indicators, "grossIrrigationLiters") + "L").join(";"); } catch (e) { s = "σφάλμα " + e.message; } }
    log("Γ|" + s6(f.id) + "|" + f.type + "|" + (tag(f, "field_purpose") || "—") + "|όργανα " + new Set((tag(f, "devices").match(/[0-9a-f]{24}/g) || [])).size + "|" + s);
  });
  // Δ — χώρος και εγγραφές τελευταίων 3 ωρών (μετά τις διαγραφές), ανηγμένες σε ημέρα
  const S3 = new Date(Date.now() - 3 * 36e5).toISOString();
  const st = await pool(devs, 12, async (d) => ({ a: Number(await get(`/device/${d.id}/data_amount`)), c: Number(await get(`/device/${d.id}/data?query=count&start_date=${S3}`)) }));
  const g = {}; let ta = 0, tc = 0, er = 0;
  devs.forEach((d, i) => { const x = st[i], k = cat(d); if (x.err) { er++; return; } const o = g[k] = g[k] || { n: 0, a: 0, c: 0, quiet: 0, qa: 0 }; o.n++; o.a += x.a; o.c += x.c * 8; ta += x.a; tc += x.c * 8; const h = ageH(d.last_input); if (h === null || h > 720) { o.quiet++; o.qa += x.a; } });
  log("Δ|ΣΥΝΟΛΟ|αποθηκευμένες " + ta + "|εγγραφές/ημ. ≈ " + tc + "|σφάλματα " + er);
  for (const [k, o] of Object.entries(g).sort((a, b) => b[1].a - a[1].a)) log("Δ|" + k + "|πλήθος " + o.n + "|αποθ. " + o.a + "|/ημ. ≈ " + o.c + "|χωρίς είσοδο > 30 ημ.: " + o.quiet + " με " + o.qa);
  lines("Δ μεγαλύτερες σε χώρο", devs.map((d, i) => ({ d, a: st[i].a || 0, c: st[i].c || 0 })).sort((a, b) => b.a - a.a).slice(0, 16).map((x) => String(x.d.name).slice(0, 26) + "=" + Math.round(x.a / 1e3) + "k"), 8);
  lines("Δ μεγαλύτερες σε εγγραφές/ημ.", devs.map((d, i) => ({ d, c: (st[i].c || 0) * 8 })).sort((a, b) => b.c - a.c).slice(0, 16).map((x) => String(x.d.name).slice(0, 26) + "=" + x.c), 8);
  // Ε — μεταβλητές που γράφονται τώρα (1 ώρα)
  const S1 = new Date(Date.now() - 36e5).toISOString();
  const act = devs.filter((d, i) => st[i].c > 0);
  const raw = await pool(act, 10, (d) => get(`/device/${d.id}/data?start_date=${S1}&qty=500`));
  const drop = [], vars = {};
  act.forEach((d, i) => { const r = Array.isArray(raw[i]) ? raw[i] : []; const k = cat(d), vs = [...new Set(r.map((x) => String(x.variable)))]; const bad = vs.filter((v) => DROP.includes(v.toLowerCase())); if (bad.length) drop.push(String(d.name).slice(-14) + "[" + k + "] " + bad.length + ":" + bad.slice(0, 5).join(",")); const m = vars[k] = vars[k] || {}; r.forEach((x) => { m[x.variable] = (m[x.variable] || 0) + 1; }); });
  lines("Ε όργανα που γράφουν ακόμη περιττά", drop, 5);
  for (const [k, m] of Object.entries(vars)) log("Ε|" + k + "|" + Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 34).map(([v, c]) => v + "=" + c).join(" "));
  // ΣΤ — λοιπές συσκευές και σιωπηλές πύλες
  lines("ΣΤ λοιπές συσκευές", devs.map((d, i) => ({ d, i })).filter((x) => cat(x.d) === "λοιπά").map((x) => String(x.d.name).slice(0, 34) + "=" + (st[x.i].a || 0) + "/" + (ageH(x.d.last_input) === null ? "ποτέ" : Math.round(ageH(x.d.last_input) / 24) + "ημ")), 6);
  lines("ΣΤ πελάτης χωρίς αγρό", devs.filter((d) => cat(d) === "πελάτης" && !fields.some((f) => (f.tags || []).some((t) => String(t.value).includes(d.id))) && !(JSON.stringify(d.tags).match(/[0-9a-f]{24}/g) || []).some((id) => fields.some((f) => f.id === id))).map((d) => s6(d.id)));
  log("=== ΤΕΛΟΣ " + Math.round((Date.now() - t0) / 1000) + "s");
})().catch((e) => log("FATAL|" + e.message));
