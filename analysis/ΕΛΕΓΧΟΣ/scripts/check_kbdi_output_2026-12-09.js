// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · 9/12/2026 · (3) KBDI 167/158 mm στους 0445/06e9 τον Δεκέμβριο · (4) +2,9 εκατ. αναγνώσεις στις 4/12.
// Α. Για κάθε σταθμό topalidouType=weatherStation: άθροισμα rain_height_daily από 1/10 (ημέρες, mm, μέγιστη ημέρα), τελευταίο kbdi1
//    (τιμή, cum_rain_mm, annual_rain_mm), και αν ο μετρητής βροχής (rain_height_acc) αλλάζει τον Νοέμβριο (min/max/πλήθος).
// Β. read_guard της «SAG Εποπτεία» 3/12 22:00Z – 5/12 02:00Z: ωριαία αναγνώσεις λογαριασμού (μετρητής του μήνα), για την ώρα της αιχμής.
// Πολιτική 6aa2e0cf (ανάγνωση συσκευών, ήδη ενεργή). Δεν γράφει τίποτα. Κόστος: ~3 χιλ. αναγνώσεις.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "KO|", OVERSEER = "6a98855ca06e41000bfae024";
async function get(path) { for (let k = 0; k < 4; k++) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); if (r.status === 429) { await new Promise((s) => setTimeout(s, 1500 * (k + 1))); continue; } const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 120)); return j.result; } throw new Error("429"); }
const r1 = (x) => Math.round(x * 10) / 10;
(async () => {
  const ws = await get(`/device?amount=100&fields[]=id&fields[]=name&filter[tags][0][key]=topalidouType&filter[tags][0][value]=weatherStation`);
  for (const d of ws) {
    try {
      const daily = await get(`/device/${d.id}/data?variables[]=rain_height_daily&start_date=2026-10-01T00:00:00Z&qty=200`);
      const by = new Map(); for (const r of daily) { const k = (r.metadata || {}).period_key; if (k && !by.has(k)) by.set(k, Number(r.value) || 0); }
      const vals = [...by.values()]; const sum = vals.reduce((a, b) => a + b, 0); const mx = vals.length ? Math.max(...vals) : 0;
      const kb = (await get(`/device/${d.id}/data?variables[]=kbdi1&qty=1`))[0];
      const acc = await get(`/device/${d.id}/data?variables[]=rain_height_acc&start_date=2026-11-01T00:00:00Z&qty=2000`);
      const av = acc.map((r) => Number(r.value)).filter(Number.isFinite);
      const gauge = await get(`/device/${d.id}/data?variables[]=rain_gauge&start_date=2026-11-01T00:00:00Z&qty=1&query=max`).catch(() => []);
      const km = (kb && kb.metadata) || {};
      console.log(P + `${d.name}|ημέρες βροχής ${by.size} από 1/10 · άθροισμα ${r1(sum)} mm · μέγιστη ${r1(mx)} mm|KBDI ${kb ? kb.value : "—"} (${km.period_key || "—"}) cum ${km.cum_rain_mm} annual ${km.annual_rain_mm}|μετρητής acc Νοε: ${av.length} τιμές, ${av.length ? r1(Math.min(...av)) + "→" + r1(Math.max(...av)) : "—"}|rain_gauge max Νοε ${gauge[0] ? gauge[0].value : "—"}`);
    } catch (e) { console.log(P + d.name + "|σφάλμα " + e.message); }
  }
  const rg = await get(`/device/${OVERSEER}/data?variables[]=read_guard&start_date=2026-12-03T22:00:00Z&end_date=2026-12-05T02:00:00Z&qty=60`);
  const rows = rg.map((r) => ({ t: r.time, out: ((r.metadata || {}).used || {}).output, lh: (r.metadata || {}).last_hour })).sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  console.log(P + "ΑΝΑΓΝΩΣΕΙΣ ΩΡΑ (UTC → μετρητής μήνα / τελευταία ώρα)|" + rows.map((x) => x.t.slice(5, 13).replace("T", " ") + "=" + Math.round((x.out || 0) / 1000) + "k/" + Math.round((x.lh || 0) / 1000) + "k").join(" "));
  console.log(P + "ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
