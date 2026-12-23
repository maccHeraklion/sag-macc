// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 23/12/2026 · T-RATES-CHECK-01
// Κάθε πότε στέλνει ΤΩΡΑ κάθε ζωντανό όργανο (στόχος 23/12: σταθμοί S2120 ανά 5′, όλα τα άλλα ανά 20′) και αν άλλαξε
// πρόσφατα. Για κάθε όργανο με σήμα τις τελευταίες 48 ώρες: τα κενά (λεπτά) μεταξύ των τελευταίων πακέτων μιας βασικής
// μεταβλητής, νεότερο πρώτο, και οι παράμετροι downlink που εκκρεμούν. Δεν γράφει τίποτα. Πολιτική 6aa2e0cf.
// Scope: {} όλα · {"from":0,"to":150} τμήμα. Κόστος ≈ 27 σταθμοί×40 + ~80 αισθητήρες×60 ≈ 6 χιλ. αναγνώσεις.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "RT|";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) { for (let k = 0; k < 5; k++) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); if (r.status === 429) { await sleep(3000 * (k + 1)); continue; } const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 100)); return j.result; } throw new Error("429"); }
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch((e) => ({ err: e.message })); } })); return out; }
const tagOf = (d, k) => String(((d.tags || []).find((t) => t.key === k) || {}).value || "");
const clean = (s, n) => String(s == null ? "" : s).replace(/[|~¦\n\r]/g, "/").slice(0, n);
const med = (a) => { if (!a.length) return ""; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const CORE = { s2120: ["air_temperature"], lse01: ["soil_moisture", "water_soil"], se0x: ["soil_moisture1"], lse02: ["soil_moisture1"], lms01_ls: ["leaf_moisture"], lms01: ["leaf_moisture"], em320_th: ["temperature"], em300_th: ["temperature"], em320: ["temperature"], em300: ["temperature"], sph01: ["soil_ph", "ph1_soil", "ph_soil"] };
(async () => {
  let sc = {}; try { sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); if (Array.isArray(sc)) sc = sc[0]; sc = sc || {}; } catch (e) { sc = {}; }
  const devs = []; for (let page = 1; page <= 10; page++) { const c = await get(`/device?amount=100&page=${page}&fields[]=id&fields[]=name&fields[]=last_input&fields[]=tags&fields[]=active`); devs.push(...c); if (c.length < 100) break; }
  devs.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const isField = (d) => tagOf(d, "isField") === "yes";
  const live = devs.filter((d) => !isField(d) && d.last_input && Date.now() - Date.parse(d.last_input) < 48 * 36e5 && (tagOf(d, "type") || /s2120|dragino|milesight|sensecap|em3|lse|lms|se0x|sph/i.test(d.name)));
  const slice = live.slice(Number(sc.from || 0), Number(sc.to || live.length));
  console.log(P + "=== " + new Date().toISOString() + "|συσκευές " + devs.length + "|ζωντανά όργανα 48ω " + live.length + "|τμήμα " + slice.length);
  const res = await pool(slice, 6, async (d) => {
    const type = (tagOf(d, "type") || "").toLowerCase(); const o = { type };
    const qty = type === "s2120" ? 40 : 60;
    let rows = [], v = "";
    for (const c of (CORE[type] || [])) { rows = await get(`/device/${d.id}/data?variable=${encodeURIComponent(c)}&qty=${qty}`); if (rows.length) { v = c; break; } }
    if (!rows.length) { const any = await get(`/device/${d.id}/data?qty=12`); if (any.length) { v = any[0].variable; rows = await get(`/device/${d.id}/data?variable=${encodeURIComponent(v)}&qty=${qty}`); } }
    o.v = v; const t = [...new Set(rows.map((x) => Date.parse(x.time)))].sort((a, b) => b - a);
    o.n = t.length; o.last = t[0]; o.first = t[t.length - 1];
    o.g = t.slice(0, -1).map((x, i) => Math.round((x - t[i + 1]) / 60000));
    try { const pr = await get(`/device/${d.id}/params`); o.pend = (pr || []).filter((p) => !p.sent).map((p) => clean(p.key, 14) + "=" + clean(p.value, 26)).join(",").slice(0, 90); } catch (e) { o.pend = "?"; }
    return o;
  });
  slice.forEach((d, i) => {
    const o = res[i] || {}; const g = o.g || [];
    console.log(P + "D|" + clean(d.name, 30) + "|" + clean(o.type, 9) + "|" + clean(o.v, 16) + "|n" + (o.n ?? "") + "|τώρα " + med(g.slice(0, 8)) + "′|πριν " + med(g.slice(-8)) + "′|ηλικία " + (o.last ? Math.round((Date.now() - o.last) / 60000) : "?") + "′|από " + (o.first ? new Date(o.first).toISOString().slice(5, 16) : "") + "|εκκρεμεί[" + (o.pend || "") + "]|" + g.join(" ") + (o.err ? "|ERR " + clean(o.err, 50) : ""));
  });
  console.log(P + "=== ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
