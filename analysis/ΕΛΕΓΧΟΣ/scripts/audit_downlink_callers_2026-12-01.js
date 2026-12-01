// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 01/12/2026 · Κώστας · Ποια ταμπλό/widgets καλούν τις 6 αναλύσεις downlink που
// προτείνεται να καταργηθούν (ΠΡΟΣ_ΚΩΣΤΑ_ΑΝΑΛΥΣΕΙΣ_DOWNLINK_2026-11-28.md). Διαβάζει μόνο ρυθμίσεις ταμπλό/widgets, όχι δεδομένα.
// Ψάχνει το id της ανάλυσης ΟΠΟΥΔΗΠΟΤΕ στο JSON του ταμπλό και κάθε widget (analysis_run κουμπιών/φορμών, events κ.λπ.).
// Θετικός έλεγχος: η UC511_downlink (68deb0d4…) πρέπει να βρεθεί σε πολλά widgets. Δεν γράφει τίποτα.
const TOKEN = process.env.T_ANALYSIS_TOKEN; const API = "https://api.us-e1.tago.io"; const P = "DL|";
const TARGETS = {
  "68fba3548838f9000a60c6f3": "UC511_downlink_development",
  "6797647e9960e00009c5cfbc": "Innodays - UC511 Downlink",
  "67976478a5cc530008cb5e43": "MACC - UC511 - Downlink for setting schedule",
  "6797647b61a81600084c01a7": "MACC - T-Valve Downlink",
  "6913accfee5954000a31434d": "makeUC511DevicesToUpdateRules",
  "695a6d0db57019000a31790a": "Makefabs_AGVWFLC01_downlink",
  "68deb0d47a8161000a558867": "UC511_downlink (ΘΕΤΙΚΟΣ ΕΛΕΓΧΟΣ)",
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) { for (let k = 0; k < 4; k++) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); if (r.status === 429) { await sleep(1500 * (k + 1)); continue; } const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 120)); return j.result; } throw new Error("429"); }
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch((e) => ({ err: e.message })); } })); return out; }
(async () => {
  const t0 = Date.now(); console.log(P + "=== " + new Date().toISOString());
  const dbs = []; for (let page = 1; page <= 5; page++) { const c = await get(`/dashboard?amount=100&page=${page}&fields[]=id&fields[]=label`); dbs.push(...c); if (c.length < 100) break; }
  const info = await pool(dbs, 8, (d) => get(`/dashboard/${d.id}`));
  const hits = {}; for (const id of Object.keys(TARGETS)) hits[id] = [];
  const wjobs = []; let dErr = 0;
  dbs.forEach((d, k) => { const i = info[k]; if (!i || i.err) { dErr++; return; }
    const s = JSON.stringify(i); for (const id of Object.keys(TARGETS)) if (s.includes(id)) hits[id].push("ΤΑΜΠΛΟ " + String(d.label).slice(0, 40) + " (" + d.id + ")");
    for (const a of i.arrangement || []) if (a.widget_id) wjobs.push({ d, wid: a.widget_id }); });
  console.log(P + "ΤΑΜΠΛΟ|" + dbs.length + "|σφάλματα " + dErr + "|widgets " + wjobs.length);
  const ws = await pool(wjobs, 10, (j) => get(`/dashboard/${j.d.id}/widget/${j.wid}`));
  let wErr = 0, firstErr = "";
  wjobs.forEach((j, k) => { const w = ws[k]; if (!w || w.err) { wErr++; firstErr = firstErr || (w && w.err); return; }
    const s = JSON.stringify(w); for (const id of Object.keys(TARGETS)) if (s.includes(id)) hits[id].push(String(j.d.label).slice(0, 40) + " (" + j.d.id + ") / " + String(w.label || "").slice(0, 30) + " [" + (w.type || "") + "]"); });
  console.log(P + "WIDGETS|διαβάστηκαν " + (wjobs.length - wErr) + "|σφάλματα " + wErr + (firstErr ? "|" + firstErr : "") + "|" + Math.round((Date.now() - t0) / 1000) + "s");
  for (const [id, name] of Object.entries(TARGETS)) { console.log(P + "ΑΝΑΛΥΣΗ|" + name + "|" + id + "|αναφορές " + hits[id].length); for (const h of hits[id].slice(0, 25)) console.log(P + "  ↳ " + h); }
  console.log(P + "=== ΤΕΛΟΣ|" + Math.round((Date.now() - t0) / 1000) + "s");
})().catch((e) => console.log(P + "FATAL|" + e.message));
