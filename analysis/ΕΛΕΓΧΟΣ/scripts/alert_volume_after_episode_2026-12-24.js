// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 24/12/2026 · πόσες ειδοποιήσεις (push_alert) γράφονται μετά τον v50.198
// (μία ανά επεισόδιο), ανά αγρό και είδος, και τι θα διάβαζε καθένας από τους 3 ενεργούς παραγωγούς. Δεν στέλνει και δεν γράφει
// τίποτα. Πολιτική 6aa2e0cf. Αγροί μόνο με τα 6 τελευταία ψηφία.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "AV|";
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
  return j.result;
}
const AFTER = Date.parse("2026-12-20T12:00:00Z"), ENGAGED = ["a67124", "afec9f", "7fb3aa"];
(async () => {
  const now = Date.now(), daysAfter = (now - AFTER) / 864e5;
  console.log(P + "=== " + new Date(now).toISOString() + " · ημέρες από τη διόρθωση " + daysAfter.toFixed(1) + " ===");
  const devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  const tot = { before: {}, after: {} }; let fieldsAfter = 0; const perField = [];
  for (const d of devs) {
    const s6 = String(d.id).slice(-6);
    let a = [];
    try { a = (await get(`/device/${d.id}/data?variables[]=push_alert&qty=600&start_date=2026-11-20T00%3A00%3A00Z`)) || []; } catch (e) { console.log(P + "E|" + s6 + "|" + e.message); continue; }
    let n = 0;
    for (const r of a) {
      const k = (r.metadata && r.metadata.kind) || "?", when = Date.parse(r.time) >= AFTER ? "after" : "before";
      tot[when][k] = (tot[when][k] || 0) + 1;
      if (when === "after") n++;
    }
    if (n) { fieldsAfter++; perField.push(s6 + ":" + n); }
    if (ENGAGED.includes(s6)) {
      const mine = a.filter((r) => Date.parse(r.time) >= AFTER).sort((x, y) => (String(x.time) < String(y.time) ? -1 : 1));
      console.log(P + "F|" + s6 + "|ειδοποιήσεις μετά τη διόρθωση " + mine.length + " · τον μήνα πριν " + (a.length - mine.length));
      for (const r of mine) console.log(P + "T|" + s6 + "|" + String(r.time).slice(5, 16) + "|" + ((r.metadata && r.metadata.kind) || "?") + "|" + String(r.value).replace(/^\[[^\]]*\]\s*/, "").slice(0, 170));
    }
  }
  console.log(P + "ΠΡΙΝ|20/11–20/12 ανά είδος " + JSON.stringify(tot.before));
  console.log(P + "ΜΕΤΑ|από 20/12 ανά είδος " + JSON.stringify(tot.after) + " · αγροί με ειδοποίηση " + fieldsAfter + "/" + devs.length);
  console.log(P + "ΑΝΑ ΑΓΡΟ|" + perField.sort((x, y) => Number(y.split(":")[1]) - Number(x.split(":")[1])).join(" "));
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
