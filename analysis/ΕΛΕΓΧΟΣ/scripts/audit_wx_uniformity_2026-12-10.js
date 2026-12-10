// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · 10/12/2026 · ΕΝΙΑΙΑ ΔΙΑΧΕΙΡΙΣΗ ΜΕΤΕΩΡΟΛΟΓΙΚΩΝ ΣΤΑΘΜΩΝ (Μιχάλης: «όλα τα επίπεδα: parsers, χρονισμοί,
// ανταπόκριση, λειτουργία»). Για ΚΑΘΕ σταθμό (ετικέτα type=s2120 ή topalidouType=weatherStation ή ίδιος connector με αυτούς ή όνομα
// s2120/weather/σταθμ/καιρ) γράφει μία γραμμή WX| με: connector, δίκτυο, parser συσκευής, ετικέτες επιλογής κάθε ανάλυσης, βήμα
// (διάμεσος/μέγιστο κενό 24ω), καθυστέρηση λήψης (created_at − time), μεταβλητές του τελευταίου πακέτου, τρόπο βροχής, πίεση,
// διπλές εγγραφές, φρεσκάδα παραγόμενων (βροχή v34, KBDI, υγεία) και αγρούς. Πολιτική 6aa2e0cf. ΔΕΝ γράφει τίποτα. ~6 χιλ. αναγνώσεις.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "WX|";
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
const q = (a, p) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const r1 = (x) => (x == null || !Number.isFinite(x) ? "—" : Math.round(x * 10) / 10);
const ago = (t, now) => (t ? r1((now - Date.parse(t)) / 3600000) + "ω" : "ποτέ");
(async () => {
  const now = Date.now();
  const all = await get(`/device?amount=1000&fields[]=id&fields[]=name&fields[]=tags&fields[]=connector&fields[]=network&fields[]=last_input&fields[]=active`);
  const core = all.filter((d) => tag(d, "type").toLowerCase() === "s2120" || tag(d, "topalidouType") === "weatherStation");
  const conns = new Set(core.map((d) => d.connector).filter(Boolean));
  const cand = all.filter((d) => core.includes(d) || conns.has(d.connector) || /s2120|weather|σταθμ|καιρ|meteo/i.test(d.name || ""));
  const fields = all.filter((d) => tag(d, "isField") === "yes");
  const fieldOf = new Map();
  for (const f of fields) { let m = {}; try { m = JSON.parse(tag(f, "devices") || "{}"); } catch (e) {} const nm = tag(f, "name") || f.name;
    for (const v of Object.values(m)) for (const id of [].concat(v)) if (typeof id === "string") fieldOf.set(id, (fieldOf.has(id) ? fieldOf.get(id) + "+" : "") + nm); }
  const connCount = {}; for (const d of cand) connCount[d.connector || "—"] = (connCount[d.connector || "—"] || 0) + 1;
  console.log(P + `ΣΥΝΟΛΟ|συσκευές ${all.length}|σταθμοί ${cand.length} (πυρήνας ετικετών ${core.length})|connectors ${JSON.stringify(connCount)}`);
  const one = async (d0) => {
    try {
      const d = await get(`/device/${d0.id}`);
      const pd = d.payload_decoder ? String(d.payload_decoder).length : 0;
      const sel = [];
      if (tag(d, "type").toLowerCase() === "s2120") sel.push("βροχή" + (tag(d, "storage") === "yes" ? "" : "+υγεία"));
      if (tag(d, "topalidouType") === "weatherStation") sel.push("KBDI");
      if (tag(d, "project")) sel.push("project=" + tag(d, "project"));
      if (tag(d, "storage") === "yes") sel.push("storage");
      const T = await get(`/device/${d.id}/data?variables[]=air_temperature&start_date=${new Date(now - 86400000).toISOString()}&qty=400`);
      const tt = T.map((x) => Date.parse(x.time)).sort((a, b) => a - b), gaps = [];
      for (let i = 1; i < tt.length; i++) gaps.push((tt[i] - tt[i - 1]) / 60000);
      const lag = T.map((x) => (Date.parse(x.created_at) - Date.parse(x.time)) / 1000).filter(Number.isFinite);
      const dup = gaps.filter((g) => g < 0.05).length;
      const L = await get(`/device/${d.id}/data?qty=60`);
      const lastT = L.length ? L.reduce((m, x) => (x.time > m ? x.time : m), "") : null;
      const pkt = [...new Set(L.filter((x) => x.time === lastT).map((x) => x.variable))].sort();
      const has = (v) => L.some((x) => x.variable === v);
      const rain = has("rain_height_acc") ? "ΜΕΤΡΗΤΗΣ" : has("rain_height") ? "ΡΥΘΜΟΣ" : has("rain_gauge") ? "rain_gauge" : "—";
      const pr = L.find((x) => x.variable === "barometric_pressure_hpa");
      const der = {};
      for (const v of ["rain_height_hourly", "kbdi1", "station_health"]) {
        const r = await get(`/device/${d.id}/data?variables[]=${v}&qty=1`);
        der[v] = r.length ? ago(r[0].time, now) + (v === "rain_height_hourly" ? "·" + ((r[0].metadata || {}).version || "?").split(" ")[0] + ((r[0].metadata || {}).step_factor != null ? "·×" + r[0].metadata.step_factor : "") : v === "station_health" ? "·" + r[0].value : "") : "—";
      }
      console.log(P + [d.name, d.id.slice(-4), "conn " + (d.connector || "—").slice(-6), "net " + (d.network || "—").slice(-6), "parseConn " + d.connector_parse,
        "devParser " + pd, "active " + d.active, "επιλογή " + (sel.join(",") || "ΚΑΜΙΑ"), "αγρός " + (fieldOf.get(d.id) || "—"),
        "τελευταίο " + ago(d.last_input, now), "δείγματα24ω " + T.length, "βήμα " + r1(q(gaps, 0.5)) + "΄", "p90 " + r1(q(gaps, 0.9)) + "΄", "maxκενό " + r1(gaps.length ? Math.max(...gaps) : null) + "΄",
        "διπλές " + dup, "καθυστέρηση " + r1(q(lag, 0.5)) + "s/" + r1(q(lag, 0.9)) + "s", "βροχή " + rain, "πίεση " + (pr ? r1(Number(pr.value)) : "—"),
        "πακέτο " + pkt.length + ":" + pkt.join(","), "βροχή_ώρας " + der.rain_height_hourly, "kbdi " + der.kbdi1, "υγεία " + der.station_health].join("|"));
    } catch (e) { console.log(P + d0.name + "|σφάλμα " + e.message); }
  };
  for (let i = 0; i < cand.length; i += 6) await Promise.all(cand.slice(i, i + 6).map(one));   // 6 παράλληλα (όριο χρόνου εκτέλεσης)
  console.log(P + "ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
