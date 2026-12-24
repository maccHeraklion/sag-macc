// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ (πολιτική 6ac171e0) · 25/12/2026 · T-PUBFILES-01: δείχνει κάποιο widget ταμπλό σε ένα από τα δημόσια
// αρχεία της λίστας FILES; Ψάχνει το όνομα αρχείου σε ολόκληρη τη ρύθμιση κάθε ταμπλό και widget. Δεν γράφει τίποτα. Χωρίς ονόματα ταμπλό (6 τελευταία ψηφία).
// CONTROL = αρχεία σε χρήση που ΠΡΕΠΕΙ να βρεθούν· αν βγουν 0, η σάρωση δεν βλέπει και το αποτέλεσμα δεν μετρά.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "PF|";
const FILES = ["dragino_se01_ls_0670.csv", "dragino_se01_ls_0671.csv", "milesight_uc511_3637.csv", "configurationBackup_07092026.html", "configuration_06_09_2026.html",
  "configuration_BACKUP.html", "configuration_BACKUP_09092026.html", "configuration_BACKUP_2026-08-16.html", "configuration_BACKUP_2026_08-21.html", "configuration_BACKUP_V5.html",
  "configuration_BACKUP_v16_09092026.html", "configuration_BACKUP_v17_09092026.html", "configuration_backup_06_09.html", "configuration_backup_07092026.html", "gateway-board_BACKUP_06_09_2026.html"];
const CONTROL = ["configuration.html", "sag_erp.html", "gateway-board.html"];
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 100));
  return j.result;
}
const pool = async (items, fn) => { let i = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (i < items.length) await fn(items[i++]); })); };
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " ===");
  let dashes = [];
  for (let page = 1; ; page++) { const a = await get(`/dashboard?amount=200&page=${page}&fields=id,label`); dashes = dashes.concat(a || []); if (!a || a.length < 200) break; }
  const jobs = []; let err = 0, widgets = 0;
  const hit = {}, ctl = {}; FILES.forEach((f) => hit[f] = []); CONTROL.forEach((f) => ctl[f] = 0);
  await pool(dashes, async (d) => {
    try { const info = await get(`/dashboard/${d.id}`); const s = JSON.stringify(info);
      for (const f of FILES) if (s.includes(f)) hit[f].push(String(d.id).slice(-6) + ":ταμπλό");
      for (const wid of new Set((info.arrangement || []).map((a) => a.widget_id))) jobs.push({ d, wid }); } catch (e) { err++; }
  });
  await pool(jobs, async ({ d, wid }) => {
    try { const w = await get(`/dashboard/${d.id}/widget/${wid}`); widgets++; const s = JSON.stringify(w);
      for (const f of FILES) if (s.includes(f)) hit[f].push(String(d.id).slice(-6) + ":" + String(wid).slice(-6));
      for (const f of CONTROL) if (s.includes("/" + f)) ctl[f]++; } catch (e) { err++; }
  });
  for (const f of FILES) console.log(P + "F|" + f + "|αναφορές " + hit[f].length + (hit[f].length ? "|" + hit[f].slice(0, 12).join(",") : ""));
  console.log(P + "ΜΑΡΤΥΡΕΣ|" + JSON.stringify(ctl));
  console.log(P + "ΣΥΝΟΛΟ|ταμπλό " + dashes.length + " · widgets που διαβάστηκαν " + widgets + " από " + jobs.length + " · σφάλματα " + err);
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
