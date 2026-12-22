// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 22/12/2026 · Κατανάλωση ορίων TagoIO ανά συσκευή, για χρέωση (Μιχάλης 22/12:
// «πόση κατανάλωση κάνει κάθε συσκευή μας για να μπορώ να τη χρεώνω κατάλληλα»). Πολιτική 6aa2e0cf. Δεν γράφει τίποτα.
// Ανά συσκευή: εγγραφές 28 ημερών UTC (query=count) + αποθηκευμένες (data_amount) + διατήρηση + σιωπή.
// Ανά αγρό: ποια όργανα πληρώνει (ίδιος κανόνας με subscriptionManage.billingOwners: ένα όργανο χρεώνεται μία φορά,
// BILLING_PAYS / BILLING_TEST της 8/11). Τα ονόματα πελατών τυπώνονται ΜΟΝΟ στην κονσόλα (ιδιωτική) — όχι στο git.
// Κόστος ≈ 277 + 277 + ~5 αναγνώσεις.
const TOKEN = process.env.T_ANALYSIS_TOKEN; const API = "https://api.us-e1.tago.io"; const P = "DC|";
const CN = { "67adaf5b": "S2120", "614afaa5": "LMS01", "69293aaf": "LSE01", "685bafd3": "SE0X", "69a84538": "EM320", "62333bd3": "ξενοδ", "68e2531b": "UC511", "6544c9f1": "UC511b", "5f5a8f33": "custom" };
const BILLING_PAYS = {
  "693814a57efb7e000b0d0d25": ["684c342a13af9d000a77bef3"],
  "69b28228439c11000a7fb3aa": ["684c42522cbc3d000a4faae9"],
  "69277948c4e6a4000afcd3b4": ["684c2c4ddf4dd2000a10106a", "68d668ba47d533000a48f00e", "680e8a1c40a654000ac660de"],
};
const BILLING_TEST = new Set(["6a7462748acfb8000cd40c6e", "6a424cb4eb6593000ca19fd0", "6a842421052bf2000ce17d3c", "6a54d1d7022c1b000b71f6a0"]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) { for (let k = 0; k < 4; k++) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); if (r.status === 429) { await sleep(1500 * (k + 1)); continue; } const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 120)); return j.result; } throw new Error("429"); }
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch((e) => ({ err: e.message })); } })); return out; }
const num = (v) => { if (Array.isArray(v)) v = v[0] && v[0].value; return Number(v); };
const tagOf = (d, k) => String(((d.tags || []).find((t) => t.key === k) || {}).value || "");
const clientKeyOf = (f) => tagOf(f, "clientId_field") || tagOf(f, "clientName").trim();
function deviceIdsOf(f) { let m; try { m = JSON.parse(tagOf(f, "devices") || "{}") || {}; } catch (_) { m = {}; } return [...new Set(Object.values(m).filter((x) => typeof x === "string" && x))]; }
function billingOwners(fields) {
  const sets = fields.map((f) => ({ id: String(f.id), c: clientKeyOf(f), ids: deviceIdsOf(f) })).filter((a) => !BILLING_TEST.has(a.id)).sort((a, b) => a.id.localeCompare(b.id));
  const covered = new Set();
  for (const a of sets) { if (!a.ids.length) continue; for (const o of sets) { if (o === a || (a.c && o.c && a.c !== o.c) || o.ids.length < a.ids.length || !a.ids.every((x) => o.ids.includes(x))) continue; if (o.ids.length > a.ids.length || o.id < a.id) { covered.add(a.id); break; } } }
  const owner = {}; const decided = new Set();
  for (const a of sets) for (const x of BILLING_PAYS[a.id] || []) { if (!a.ids.includes(x) || decided.has(x)) continue; owner[x] = a.id; decided.add(x); covered.delete(a.id); }
  for (const pass of [false, true]) for (const a of sets) { if (covered.has(a.id) !== pass) continue; for (const x of a.ids) if (!owner[x]) owner[x] = a.id; }
  return owner;
}
(async () => {
  const t0 = Date.now();
  const END = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate())); const START = new Date(END.getTime() - 28 * 864e5);
  console.log(P + "=== " + new Date().toISOString() + "|παράθυρο " + START.toISOString().slice(0, 10) + "…" + END.toISOString().slice(0, 10) + " (28 ημέρες UTC)");
  const devs = []; for (let page = 1; page <= 10; page++) { const c = await get(`/device?amount=100&page=${page}&fields[]=id&fields[]=name&fields[]=connector&fields[]=last_input&fields[]=tags&fields[]=type&fields[]=chunk_retention&fields[]=chunk_period`); devs.push(...c); if (c.length < 100) break; }
  const fields = devs.filter((d) => tagOf(d, "isField") === "yes" || tagOf(d, "subscriptionSandbox") === "yes");
  const owner = billingOwners(fields);
  for (const f of fields) owner[String(f.id)] = owner[String(f.id)] || String(f.id);
  const fIdx = {}; fields.forEach((f, i) => { fIdx[String(f.id)] = i; });
  for (let i = 0; i < fields.length; i++) { const f = fields[i]; console.log(P + "FL|" + i + "|" + f.id + "|" + clientKeyOf(f).slice(0, 40) + "|" + (tagOf(f, "clientName") || "").slice(0, 40) + "|" + (BILLING_TEST.has(String(f.id)) ? "TEST" : "") + "|" + String(f.name || "").slice(0, 40)); }
  const grp = (d) => { const c = CN[String(d.connector || "?").slice(0, 8)]; if (c && c !== "custom") return c; if (tagOf(d, "isField") === "yes") return "αγρός"; const ty = tagOf(d, "type") || tagOf(d, "device_type") || "?"; return (c ? "c:" : "") + ty.slice(0, 12); };
  const res = await pool(devs, 10, async (d) => ({ c: num(await get(`/device/${d.id}/data?query=count&start_date=${START.toISOString()}&end_date=${END.toISOString()}`)), a: num(await get(`/device/${d.id}/data_amount`)) }));
  let line = []; let tc = 0, ta = 0, err = 0;
  devs.forEach((d, k) => {
    const r = res[k] || {}; if (r.err) err++; tc += r.c || 0; ta += r.a || 0;
    const ret = d.type === "mutable" ? "mut" : String(d.chunk_retention == null ? "?" : d.chunk_retention) + (d.chunk_period ? d.chunk_period[0] : "");
    const sil = d.last_input ? ((Date.now() - Date.parse(d.last_input)) / 864e5).toFixed(1) : "ποτέ";
    const o = owner[String(d.id)]; const oi = o != null && fIdx[o] != null ? fIdx[o] : "-";
    line.push([d.id, grp(d), oi, r.c || 0, r.a || 0, ret, sil].join(":"));
    if (line.length === 8) { console.log(P + "DV|" + line.join(";")); line = []; }
  });
  if (line.length) console.log(P + "DV|" + line.join(";"));
  console.log(P + "ΣΥΝΟΛΟ|συσκευές " + devs.length + "|αγροί " + fields.length + "|εγγραφές 28ημ " + tc + "|αποθηκευμένες " + ta + "|σφάλματα " + err + "|s " + Math.round((Date.now() - t0) / 1000));
  console.log(P + "=== ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
