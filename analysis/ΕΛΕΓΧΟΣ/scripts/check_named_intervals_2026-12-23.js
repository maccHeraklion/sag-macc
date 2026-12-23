// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 23/12/2026 · T-RATES-APPLY-01
// Έλεγχος μετά από εντολή ρυθμού: για ΣΥΓΚΕΚΡΙΜΕΝΑ όργανα (ακριβή ονόματα), οι ώρες UTC των τελευταίων πακέτων μιας
// βασικής μεταβλητής και τα κενά σε λεπτά, νεότερο πρώτο. Δεν γράφει τίποτα. Πολιτική 6aa2e0cf.
// Scope: {"names":["milesight_em320_th_6361"],"qty":10}. Κόστος = qty αναγνώσεις ανά όργανο.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "RN|";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) { for (let k = 0; k < 5; k++) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); if (r.status === 429) { await sleep(3000 * (k + 1)); continue; } const j = await r.json(); if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120)); return j.result; } throw new Error("429"); }
const tagOf = (d, k) => String(((d.tags || []).find((t) => t.key === k) || {}).value || "");
const CORE = { s2120: ["air_temperature"], lse01: ["soil_moisture", "water_soil"], se0x: ["soil_moisture1"], lse02: ["soil_moisture1"], lms01_ls: ["leaf_moisture"], em320_th: ["temperature"], em300_th: ["temperature"], sph01: ["soil_ph", "ph1_soil"] };
(async () => {
  let sc = {}; try { sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); if (Array.isArray(sc)) sc = sc[0]; sc = sc || {}; } catch (e) { sc = {}; }
  const names = Array.isArray(sc.names) ? sc.names.map(String) : []; const qty = Math.min(40, Math.max(3, Number(sc.qty) || 10));
  console.log(P + "=== " + new Date().toISOString() + "|όργανα " + names.length + "|qty " + qty);
  for (const nm of names) {
    try {
      const list = await get("/device?filter[name]=" + encodeURIComponent(nm) + "&amount=20&fields[]=id&fields[]=name&fields[]=tags");
      const d = (list || []).filter((x) => String(x.name).toLowerCase() === nm.toLowerCase());
      if (d.length !== 1) { console.log(P + nm + "|ΣΦΑΛΜΑ|" + d.length + " αντιστοιχίες"); continue; }
      const type = tagOf(d[0], "type").toLowerCase().replace(/^lse01.*/, "lse01"); let rows = [], v = "";
      for (const c of (CORE[type] || [])) { rows = await get("/device/" + d[0].id + "/data?variable=" + encodeURIComponent(c) + "&qty=" + qty); if (rows.length) { v = c; break; } }
      const t = [...new Set(rows.map((x) => Date.parse(x.time)))].sort((a, b) => b - a);
      const g = t.slice(0, -1).map((x, i) => Math.round((x - t[i + 1]) / 60000));
      console.log(P + nm + "|" + type + "|" + v + "|ηλικία " + (t.length ? Math.round((Date.now() - t[0]) / 60000) : "?") + "′|κενά " + g.join(" ") + "|ώρες " + t.map((x) => new Date(x).toISOString().slice(11, 16)).join(" "));
    } catch (e) { console.log(P + nm + "|ΣΦΑΛΜΑ|" + String(e.message).slice(0, 120)); }
  }
  console.log(P + "=== ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
