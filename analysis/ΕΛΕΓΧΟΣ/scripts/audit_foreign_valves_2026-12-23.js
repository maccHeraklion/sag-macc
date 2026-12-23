// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ (πολιτική 6ac171e0) · 23/12/2026 · ποια ταμπλό δείχνουν στις καρτέλες βανών ελεγκτή που δεν
// υπάρχει στο sagMain του ίδιου ταμπλό (κανόνας R9). Δεν γράφει τίποτα. Τα ονόματα βγαίνουν μόνο στο ιδιωτικό console.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "VX|";
const CTL = /^(valve_\d+|valve_\d+_(time_)?command|rule\d+(_set|_enable)?)$/;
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
  const jobs = []; let err = 0;
  await pool(dashes, async (d) => {
    try { const info = await get(`/dashboard/${d.id}`); for (const wid of new Set((info.arrangement || []).map((a) => a.widget_id))) jobs.push({ d, wid }); } catch (e) { err++; }
  });
  const by = new Map();
  await pool(jobs, async ({ d, wid }) => {
    try { const w = await get(`/dashboard/${d.id}/widget/${wid}`); if (!by.has(d.id)) by.set(d.id, { d, widgets: [] }); by.get(d.id).widgets.push(w); } catch (e) { err++; }
  });
  const ids = new Set(); let withValves = 0, bad = 0;
  const ctl = (w) => (w.data || []).filter((e) => e.origin && (e.variables || []).some((v) => CTL.test(v))).map((e) => e.origin);
  for (const { d, widgets } of by.values()) {
    const url = (w) => String((w.display || {}).url || "");
    const sag = widgets.filter((w) => /storage\/sagMain[^/]*\/index\.html/.test(url(w)));
    const valves = widgets.filter((w) => /valvesControl|valvesRules/.test(url(w)));
    const shown = [...new Set(valves.flatMap(ctl))];
    if (!shown.length) continue;
    withValves++;
    const own = [...new Set(sag.flatMap(ctl))];
    const foreign = shown.filter((x) => !own.includes(x));
    if (!foreign.length) continue;
    bad++;
    const run = valves.filter((w) => w.analysis_run).length;
    foreign.concat(own).forEach((x) => ids.add(x));
    console.log(P + "D|" + d.label + "|" + String(d.id).slice(-6) + "|ξένοι " + foreign.join(",") + "|δικοί " + (own.join(",") || "κανένας") + "|κουμπί_εντολής " + run);
  }
  for (const id of ids) {
    try { const dv = await get(`/device/${id}`); console.log(P + "N|" + id + "|" + dv.name); } catch (e) { console.log(P + "N|" + id + "|? " + e.message); }
  }
  console.log(P + "ΣΥΝΟΛΟ|ταμπλό " + dashes.length + " · widgets " + jobs.length + " · με ελεγκτή σε καρτέλα βανών " + withValves + " · με ξένους " + bad + " · σφάλματα " + err);
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
