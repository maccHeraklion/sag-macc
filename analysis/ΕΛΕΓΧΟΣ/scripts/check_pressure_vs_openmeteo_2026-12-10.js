// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · 10/12/2026 · ΠΡΙΝ αφαιρεθεί το +550 Pa (+5,5 hPa) από τον connector S2120 (Μιχάλης: «σύγκρινε αν οι
// νέες τιμές συμφωνούν με την εκτίμηση βαρομετρικής πίεσης του Open-Meteo στα ίδια σημεία»).
// Για κάθε S2120 με θέση (ετικέτα coordinates του αγρού ή της συσκευής): ωριαίος μέσος barometric_pressure_hpa 48 ω (aggregate) έναντι
// Open-Meteo surface_pressure στην ίδια ώρα (UTC). Αν ο αγρός/σταθμός δηλώνει υψόμετρο (ετικέτα με alt/elev/υψ), η πίεση του Open-Meteo
// μεταφέρεται από το υψόμετρο του μοντέλου στο δηλωμένο (υψομετρικός τύπος, Τ από το Open-Meteo). Τυπώνει ΜΟΝΟ κωδικούς και διαφορές —
// καμία συντεταγμένη. Οι συντεταγμένες πάνε στο Open-Meteo από το TagoIO, όπως στην ανάλυση πρόγνωσης. Πολιτική 6aa2e0cf. Δεν γράφει τίποτα.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "PR|", OFF = 5.5, PMIN = 540;
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
async function get(path) {
  for (let k = 0; k < 5; k++) {
    const r = await fetch(API + path, { headers: { Authorization: TOKEN } });
    if (r.status === 429) { await sleep(1500 * (k + 1)); continue; }
    const j = await r.json().catch(() => ({}));
    if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 90));
    return j.result;
  }
  throw new Error("429");
}
const tag = (d, k) => { const x = (d.tags || []).find((t) => t.key === k); return x ? String(x.value) : ""; };
function coords(tags) {
  const raw = ((tags || []).find((y) => y.key === "coordinates") || {}).value || "";
  const m = String(raw).match(/(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)/);
  if (!m) return null;
  let a = Number(m[1]), b = Number(m[2]);
  if (Math.abs(a) > 90 && Math.abs(b) <= 90) [a, b] = [b, a];
  if (!(Math.abs(a) <= 90 && Math.abs(b) <= 180) || (a === 0 && b === 0)) return null;
  return { lat: a, lon: b };
}
function elevTag(tags) {
  for (const t of tags || []) if (/alt|elev|υψ/i.test(t.key)) { const v = Number(String(t.value).replace(",", ".").replace(/[^\d.\-]/g, "")); if (Number.isFinite(v) && v > -50 && v < 3000) return { key: t.key, v }; }
  return null;
}
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const r1 = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : "—");
(async () => {
  const now = Date.now(), from = now - 48 * 3600000;
  const st = await get(`/device?amount=200&fields[]=id&fields[]=name&fields[]=tags&filter[tags][0][key]=type&filter[tags][0][value]=s2120`);
  const fields = await get(`/device?amount=300&fields[]=id&fields[]=name&fields[]=tags&filter[tags][0][key]=isField&filter[tags][0][value]=yes`);
  const fOf = new Map();
  for (const f of fields) { let m = {}; try { m = JSON.parse(tag(f, "devices") || "{}"); } catch (e) {}
    for (const v of Object.values(m)) for (const id of [].concat(v)) if (typeof id === "string" && !fOf.has(id)) fOf.set(id, f); }
  const keys = new Set(); for (const f of fields) for (const t of f.tags || []) if (/alt|elev|υψ/i.test(t.key)) keys.add(t.key);
  console.log(P + "ετικέτες υψομέτρου στους αγρούς: " + ([...keys].join(", ") || "καμία"));
  const rows = [];
  const one = async (d) => {
    const code = d.name.replace(/^sensecap_s?2120_/i, "");
    try {
      const f = fOf.get(d.id);
      const c = coords(d.tags) || (f ? coords(f.tags) : null);
      if (!c) { console.log(P + code + "|χωρίς θέση"); return; }
      const agg = await get(`/device/${d.id}/data?variables[]=barometric_pressure_hpa&query=aggregate&interval=hour&function=avg&start_date=${new Date(from).toISOString()}&end_date=${new Date(now).toISOString()}`);
      const S = new Map(); for (const x of agg || []) { const t = Date.parse(x.time); const h = Math.floor(t / 3600000) * 3600000; const v = Number(x.value); if (Number.isFinite(v)) S.set(h, v); }
      if (!S.size) { console.log(P + code + "|καμία πίεση 48ω"); return; }
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&hourly=surface_pressure,pressure_msl,temperature_2m&past_days=3&forecast_days=1&timezone=GMT`;
      const om = await (await fetch(u)).json();
      if (!om || !om.hourly) { console.log(P + code + "|Open-Meteo χωρίς απάντηση"); return; }
      const et = elevTag(d.tags) || (f ? elevTag(f.tags) : null);
      const zom = Number(om.elevation);
      const dr = [], dc = [], dmsl = [];
      om.hourly.time.forEach((ts, i) => {
        const h = Date.parse(ts + ":00Z"); if (!S.has(h)) return;
        let ps = Number(om.hourly.surface_pressure[i]); const T = Number(om.hourly.temperature_2m[i]) + 273.15;
        if (!Number.isFinite(ps)) return;
        if (et && Number.isFinite(zom) && Number.isFinite(T)) ps = ps * Math.exp(-(et.v - zom) * 9.80665 / (287.05 * T));
        const s = S.get(h); dr.push(s - ps); dc.push(s - OFF - ps);
      });
      const med = [...S.values()].sort((a, b) => a - b)[Math.floor(S.size / 2)];
      const bad = med < PMIN;
      const row = { code, n: dr.length, raw: mean(dr), corr: mean(dc), sd: sd(dr), zom, et, bad, field: !!f };
      rows.push(row);
      console.log(P + [code, f ? "αγρός" : "χωρίς αγρό", "ώρες " + dr.length, "πίεση_σταθμού " + r1(med), "υψόμετρο_OM " + r1(zom) + "m",
        "δηλωμένο " + (et ? et.key + "=" + et.v + "m" : "—"), "διαφορά_ωμή " + r1(row.raw), "διαφορά_−5,5 " + r1(row.corr), "σ " + r1(row.sd), bad ? "ΑΔΥΝΑΤΗ ΤΙΜΗ (<540)" : ""].join("|"));
    } catch (e) { console.log(P + code + "|σφάλμα " + e.message); }
  };
  for (let i = 0; i < st.length; i += 5) await Promise.all(st.slice(i, i + 5).map(one));
  const ok = rows.filter((r) => !r.bad && r.n >= 12);
  const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
  const decl = ok.filter((r) => r.et);
  console.log(P + `ΣΥΝΟΨΗ|έγκυροι σταθμοί ${ok.length}|διάμεση διαφορά ωμή ${r1(med(ok.map((r) => r.raw)))} hPa|διάμεση μετά −5,5 ${r1(med(ok.map((r) => r.corr)))} hPa|` +
    `μέση |ωμή| ${r1(mean(ok.map((r) => Math.abs(r.raw))))}|μέση |−5,5| ${r1(mean(ok.map((r) => Math.abs(r.corr))))}|` +
    `με δηλωμένο υψόμετρο ${decl.length}: ωμή ${r1(med(decl.map((r) => r.raw)))} · −5,5 ${r1(med(decl.map((r) => r.corr)))}|πιο κοντά με −5,5: ${ok.filter((r) => Math.abs(r.corr) < Math.abs(r.raw)).length}/${ok.length}`);
  console.log(P + "ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
