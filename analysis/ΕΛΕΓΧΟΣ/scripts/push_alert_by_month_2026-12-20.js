// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 20/12/2026 · T-FEEDBACK-01 (συμπλήρωμα)
// push_alert των τελευταίων 70 ημερών ανά καλλιέργεια και μήνα, για άρδευση / βλάβη οργάνου / παγετό,
// και η μέγιστη συχνότητα ειδοποιήσεων κινδύνου ανά ημέρα. Πολιτική 6aa2e0cf. Δεν γράφει τίποτα. Χωρίς ονόματα αγρών.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "PM|";
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
  return j.result;
}
function crop(dev) {
  try {
    const j = JSON.parse(((dev.tags || []).find((t) => t.key === "configuration") || {}).value);
    const a = Array.isArray(j.crops) && j.crops.length ? j.crops : [j];
    return a.map((x) => x.cultivation_type || "?").join("+") + (j.covered_cultivation ? " (καλυμμένη)" : "");
  } catch (e) { return "χωρίς ρύθμιση"; }
}
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " ===");
  const devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  const since = new Date(Date.now() - 70 * 864e5).toISOString();
  const agg = {}; let n = 0; const perDayMax = [];
  for (const d of devs) {
    let push = [];
    try { push = await get(`/device/${d.id}/data?variables=push_alert&qty=1000&start_date=${encodeURIComponent(since)}&ordination=ascending`); } catch (e) { push = []; }
    if (!push.length) continue;
    n++;
    const c = crop(d), a = (agg[c] = agg[c] || { f: 0, irr: {}, sensor: {}, frost: {}, lit: [] });
    a.f++;
    const riskDay = {};
    for (const r of push) {
      const k = (r.metadata && r.metadata.kind) || "?", m = String(r.time).slice(5, 7);
      if (k === "risk") { const day = String(r.time).slice(0, 10); riskDay[day] = (riskDay[day] || 0) + 1; continue; }
      const key = k === "irrigation" ? "irr" : k;
      if (!a[key]) continue;
      a[key][m] = (a[key][m] || 0) + 1;
      if (k === "irrigation" && m === "12") { const x = String(r.value).match(/:\s*([\d.]+)\s*λίτρα/); if (x) a.lit.push(Number(x[1].replace(/\./g, ""))); }
    }
    const v = Object.values(riskDay);
    if (v.length) perDayMax.push(c + ": ημέρες=" + v.length + " μέγ/ημέρα=" + Math.max(...v) + " ημέρες με ≥3=" + v.filter((x) => x >= 3).length);
  }
  for (const [c, a] of Object.entries(agg)) {
    const med = a.lit.length ? a.lit.sort((x, y) => x - y)[Math.floor(a.lit.length / 2)] : null;
    console.log(P + c + " | αγροί=" + a.f + " | άρδευση/μήνα=" + JSON.stringify(a.irr) + (med != null ? " διάμεσος Δεκ=" + med + " λίτρα (ν=" + a.lit.length + ")" : "") + " | βλάβη=" + JSON.stringify(a.sensor) + " | παγετός=" + JSON.stringify(a.frost));
  }
  for (let i = 0; i < perDayMax.length; i += 6) console.log(P + "ΚΙΝΔ|" + perDayMax.slice(i, i + 6).join(" ║ "));
  console.log(P + "=== ΤΕΛΟΣ · αγροί με ειδοποιήσεις " + n + "/" + devs.length + " ===");
})();
