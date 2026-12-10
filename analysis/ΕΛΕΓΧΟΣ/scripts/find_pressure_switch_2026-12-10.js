// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · 10/12/2026 · T-PRESSURE-OFF-01: πότε άρχισαν οι τιμές πίεσης χωρίς +5,5 hPa;
// Ο connector 67adaf5b σώθηκε ~10:16 UTC. Για σταθμούς με πυκνή αποστολή τυπώνει τις τιμές barometric_pressure_hpa 09:50–τώρα
// (χρόνος μέτρησης + χρόνος λήψης). Η ώρα αλλαγής = η μεγαλύτερη ώρα λήψης με +5,5 και η μικρότερη χωρίς. Πολιτική 6aa2e0cf.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "SW|";
const NAMES = ["sensecap_s2120_0571", "sensecap_s2120_0514", "sensecap_s2120_01db", "sensecap_s2120_0503", "sensecap_s2120_0089", "sensecap_s2120_0068", "sensecap_s2120_03A4"];
async function get(path) {
  const r = await fetch(API + path, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 90));
  return j.result;
}
(async () => {
  const all = await get(`/device?amount=200&fields[]=id&fields[]=name&filter[tags][0][key]=type&filter[tags][0][value]=s2120`);
  for (const n of NAMES) {
    const d = all.find((x) => x.name === n); if (!d) { console.log(P + n + "|δεν βρέθηκε"); continue; }
    try {
      const r = await get(`/device/${d.id}/data?variables[]=barometric_pressure_hpa&start_date=2026-12-10T09:50:00Z&qty=80&ordination=ascending`);
      console.log(P + n.slice(-4) + "|" + r.map((x) => `${x.time.slice(11, 19)}/${String(x.created_at || "").slice(11, 19)}=${Math.round(Number(x.value) * 10) / 10}`).join(" "));
    } catch (e) { console.log(P + n + "|σφάλμα " + e.message); }
  }
  console.log(P + "ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
