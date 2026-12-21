// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 21/12/2026 · Πού καταναλώνουμε τα όρια του TagoIO (Μιχάλης 21/12: «πού υπάρχει σπατάλη
// και πώς μειώνουμε την κατανάλωση», πριν αυξηθούν οι συνδέσεις). Πολιτική 6aa2e0cf. Δεν γράφει τίποτα.
// Μετρά: (1) εγγραφές 7 ημερών UTC ανά συσκευή (query=count, ~1 ανάγνωση/ερώτημα) → σύνθεση εισόδου ανά είδος συσκευής,
// (2) αποθηκευμένες εγγραφές (data_amount) + διατήρηση → σταθερή κατάσταση χώρου, (3) ανά μεταβλητή για ένα δείγμα ανά είδος,
// (4) εξαγωγές από 1/12 (export_log της φόρμας εξαγωγής). Κόστος ≈ 277 + 277 + ~3.500 + ≤100 αναγνώσεις. Χωρίς ονόματα πελατών.
const TOKEN = process.env.T_ANALYSIS_TOKEN; const API = "https://api.us-e1.tago.io"; const P = "LD|";
const CN = { "67adaf5b": "S2120", "614afaa5": "LMS01", "69293aaf": "LSE01", "685bafd3": "SE0X", "69a84538": "EM320", "62333bd3": "ξενοδ.", "68e2531b": "UC511", "6544c9f1": "UC511β", "5f5a8f33": "custom" };
const EXPORT_FORM = "6a884c6b89410e000bf5e7fd";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) { for (let k = 0; k < 4; k++) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); if (r.status === 429) { await sleep(1500 * (k + 1)); continue; } const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 120)); return j.result; } throw new Error("429"); }
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch((e) => ({ err: e.message })); } })); return out; }
const num = (v) => { if (Array.isArray(v)) v = v[0] && v[0].value; return Number(v); };
const K = (x) => (x / 1e3).toFixed(1) + "k"; const M = (x) => (x / 1e6).toFixed(2) + "M";
(async () => {
  const t0 = Date.now();
  const END = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate())); const START = new Date(END.getTime() - 7 * 864e5);
  console.log(P + "=== " + new Date().toISOString() + "|παράθυρο " + START.toISOString().slice(0, 10) + "…" + END.toISOString().slice(0, 10) + " (7 ημέρες UTC)");
  const devs = []; for (let page = 1; page <= 10; page++) { const c = await get(`/device?amount=100&page=${page}&fields[]=id&fields[]=name&fields[]=connector&fields[]=last_input&fields[]=tags&fields[]=type&fields[]=chunk_retention&fields[]=chunk_period&fields[]=created_at`); devs.push(...c); if (c.length < 100) break; }
  const tag = (d, k) => ((d.tags || []).find((t) => t.key === k) || {}).value;
  const grp = (d) => { const c = CN[String(d.connector || "?").slice(0, 8)]; if (c && c !== "custom") return c; if (tag(d, "isField") === "yes") return "αγρός"; const ty = tag(d, "type") || tag(d, "device_type") || tag(d, "role") || "?"; return (c ? "custom:" : "") + String(ty).slice(0, 18); };
  const res = await pool(devs, 10, async (d) => {
    const c7 = num(await get(`/device/${d.id}/data?query=count&start_date=${START.toISOString()}&end_date=${END.toISOString()}`));
    const amt = num(await get(`/device/${d.id}/data_amount`));
    return { c7, amt };
  });
  const rows = devs.map((d, k) => ({ d, g: grp(d), c7: (res[k] && res[k].c7) || 0, amt: (res[k] && res[k].amt) || 0, err: res[k] && res[k].err, ret: d.type === "mutable" ? "mut" : String(d.chunk_retention == null ? "?" : d.chunk_retention) + (d.chunk_period ? d.chunk_period[0] : ""),
    silentD: d.last_input ? (Date.now() - Date.parse(d.last_input)) / 864e5 : 9999 }));
  const totC = rows.reduce((s, r) => s + r.c7, 0), totA = rows.reduce((s, r) => s + r.amt, 0);
  console.log(P + "ΣΥΝΟΛΟ|συσκευές " + devs.length + "|εγγραφές 7ημ " + M(totC) + " (= " + K(totC / 7) + "/ημέρα)|αποθηκευμένες " + M(totA) + "|σφάλματα " + rows.filter((r) => r.err).length + "|s " + Math.round((Date.now() - t0) / 1000));
  // Σταθερή κατάσταση χώρου: ρυθμός/ημέρα × ημέρες διατήρησης (μήνες × 30,4). mutable: όσο έχει (κόβει στο όριό της).
  const retDays = (r) => { const m = /^(\d+)m$/.exec(r.ret); return m ? Number(m[1]) * 30.4 : null; };
  const G = {};
  for (const r of rows) { const g = G[r.g] = G[r.g] || { n: 0, live: 0, silent: 0, c7: 0, amt: 0, ss: 0, rets: {} }; g.n++; if (r.silentD <= 2) g.live++; else if (r.silentD > 7) g.silent++; g.c7 += r.c7; g.amt += r.amt; const rd = retDays(r); g.ss += rd ? (r.c7 / 7) * rd : r.amt; g.rets[r.ret] = (g.rets[r.ret] || 0) + 1; }
  for (const [k, g] of Object.entries(G).sort((a, b) => b[1].c7 - a[1].c7)) {
    console.log(P + "ΟΜΑΔΑ|" + k + "|συσκ " + g.n + " (ζωντ " + g.live + ", σιωπ>7ημ " + g.silent + ")|ανά ημέρα " + K(g.c7 / 7) + " (" + (100 * g.c7 / Math.max(totC, 1)).toFixed(1) + "%)|ανά ζωντανή συσκ/ημέρα " + (g.live ? Math.round(g.c7 / 7 / g.live) : "-") + "|αποθ " + M(g.amt) + "|σταθ.κατ. " + M(g.ss) + "|διατ " + JSON.stringify(g.rets));
  }
  const ssAll = Object.values(G).reduce((s, g) => s + g.ss, 0);
  console.log(P + "ΣΤΑΘΕΡΗ_ΚΑΤΑΣΤΑΣΗ|" + M(ssAll) + " εγγραφές αν ο ρυθμός μείνει ίδιος (όριο 50M)");
  for (const r of rows.slice().sort((a, b) => b.c7 - a.c7).slice(0, 30)) console.log(P + "ΚΟΡΥΦΗ|" + r.d.id + "|" + r.g + "|…" + String(r.d.name || "").slice(-14) + "|" + K(r.c7 / 7) + "/ημ|αποθ " + K(r.amt) + "|διατ " + r.ret + "|σιωπή " + (r.silentD > 999 ? "ποτέ" : r.silentD.toFixed(1)) + "ημ");
  // Αποθηκευμένα σε σιωπηλές συσκευές (> 30 ημέρες) — χώρος χωρίς ροή
  const dead = rows.filter((r) => r.silentD > 30 && r.amt > 0);
  console.log(P + "ΣΙΩΠΗΛΕΣ>30ημ|" + dead.length + " συσκευές|" + M(dead.reduce((s, r) => s + r.amt, 0)) + " αποθηκευμένες|" + dead.sort((a, b) => b.amt - a.amt).slice(0, 12).map((r) => r.g + ":" + K(r.amt) + ":" + r.ret).join(" "));
  // (3) Ανά μεταβλητή: η πιο «φλύαρη» ζωντανή συσκευή κάθε ομάδας με ≥ 300/ημέρα
  const samples = Object.keys(G).map((k) => rows.filter((r) => r.g === k && r.silentD <= 2).sort((a, b) => b.c7 - a.c7)[0]).filter((r) => r && r.c7 / 7 >= 300).slice(0, 12);
  for (const s of samples) {
    try {
      const recent = await get(`/device/${s.d.id}/data?qty=400&start_date=${new Date(Date.now() - 6 * 3600e3).toISOString()}`);
      const vars = [...new Set(recent.map((x) => x.variable))];
      const cnt = await pool(vars, 8, (v) => get(`/device/${s.d.id}/data?query=count&variable=${encodeURIComponent(v)}&start_date=${START.toISOString()}&end_date=${END.toISOString()}`).then(num));
      const list = vars.map((v, i) => [v, typeof cnt[i] === "number" ? cnt[i] / 7 : -1]).sort((a, b) => b[1] - a[1]);
      console.log(P + "ΜΕΤΑΒΛ|" + s.g + "|" + K(s.c7 / 7) + "/ημ|" + list.length + " μεταβλ.|" + list.map(([v, n]) => v + ":" + Math.round(n)).join(" "));
    } catch (e) { console.log(P + "ΜΕΤΑΒΛ_ΣΦΑΛΜΑ|" + s.g + "|" + e.message); }
  }
  // (4) Εξαγωγές από 1/12
  try {
    const ex = await get(`/device/${EXPORT_FORM}/data?variables[]=export_log&qty=100&start_date=2026-12-01T00:00:00Z`);
    const byDay = {}; for (const x of ex) { const d = String(x.time).slice(0, 10); const m = x.metadata || {}; const b = byDay[d] = byDay[d] || { n: 0, est: 0, st: {} }; b.n++; b.est += Number(m.estimate || m.estimated_reads || 0) || 0; b.st[m.status || "?"] = (b.st[m.status || "?"] || 0) + 1; }
    console.log(P + "ΕΞΑΓΩΓΕΣ|" + ex.length + " από 1/12|" + Object.entries(byDay).sort().map(([d, b]) => d.slice(5) + ":" + b.n + "×,εκτ " + K(b.est) + "," + JSON.stringify(b.st)).join(" ¦ "));
    if (ex[0]) console.log(P + "ΕΞΑΓΩΓΗ_ΚΛΕΙΔΙΑ|" + Object.keys(ex[0].metadata || {}).join(","));
  } catch (e) { console.log(P + "ΕΞΑΓΩΓΕΣ_ΣΦΑΛΜΑ|" + e.message); }
  console.log(P + "=== ΤΕΛΟΣ|" + Math.round((Date.now() - t0) / 1000) + "s");
})().catch((e) => console.log(P + "FATAL|" + e.message));
