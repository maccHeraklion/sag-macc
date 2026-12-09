// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · 9/12/2026 · ποιες εξαγωγές έγιναν 4/12 (αιχμή αναγνώσεων 10–11 και 12–13 UTC). Διαβάζει export_log
// (T-EXPORT-BUDGET-01) στις 5 συσκευές φόρμας εξαγωγής: ώρα, αγρός, διάστημα, κατάσταση, αναγνώσεις. Δεν τυπώνει email. Πολιτική 6aa2e0cf.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "EL|";
const FORMS = { "6af31f4f73474a000c51095c": "CSS Boost", "6a884c6b89410e000bf5e7fd": "Topalidou", "6af5834c609061000c85dc6f": "ΕΠΑΛ", "6af5834d310da1000cc15ec5": "ΚΑΜΠΑΝΗΣ", "6adfa2da726ecb000cd0fa12": "Σκουλά" };
async function get(path) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 120)); return j.result; }
(async () => {
  for (const [id, label] of Object.entries(FORMS)) {
    try {
      const rows = await get(`/device/${id}/data?variables[]=export_log&start_date=2026-12-01T00:00:00Z&qty=100`);
      if (!rows.length) { console.log(P + label + "|καμία εξαγωγή 1–9/12"); continue; }
      for (const r of rows.sort((a, b) => Date.parse(a.time) - Date.parse(b.time))) { const m = r.metadata || {};
        console.log(P + `${label}|${String(r.time).slice(0, 16)}|${r.value}|${String(m.start || "").slice(0, 10)}→${String(m.end || "").slice(0, 10)}|${m.status}|αναγνώσεις ${m.reads}|εκτίμηση ${m.estimate}`); }
    } catch (e) { console.log(P + label + "|σφάλμα " + e.message); }
  }
  console.log(P + "ΤΕΛΟΣ");
})();
