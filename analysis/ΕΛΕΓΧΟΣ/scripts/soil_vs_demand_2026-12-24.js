// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · 24/12/2026 · T-ETCHECK-01 · υγρασία εδάφους έναντι ζήτησης νερού, ανά ημέρα Ελλάδας. Καμία εγγραφή.
// Scope: {"field":"a67124","start":"2026-09-01"} (6 τελευταία ψηφία εγγραφής αγρού). Πολιτική 6aa2e0cf.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "ET|";
let S = {}; try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); S = (Array.isArray(sc) ? sc[0] : sc) || {}; } catch (e) { S = {}; }
const START = String(S.start || "2026-09-01"), H = 36e5;
async function get(p) {
  for (let k = 0; ; k++) {
    const r = await fetch(API + p, { headers: { Authorization: TOKEN } }), j = await r.json().catch(() => ({}));
    if (j.status) return j.result || [];
    if (k >= 3) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
    await new Promise((q) => setTimeout(q, 3000));
  }
}
let read = 0;
async function series(id, v) {   // μία μεταβλητή ανά ερώτημα, σελίδες των 10.000
  let out = [];
  for (let k = 0; k < 6; k++) { const a = await get(`/device/${id}/data?variables[]=${v}&qty=10000&skip=${k * 10000}&start_date=${START}T00:00:00Z`); out = out.concat(a); if (a.length < 10000) break; }
  read += out.length;
  return out.map((x) => [Date.parse(x.time), Number(x.value)]).filter((x) => Number.isFinite(x[1])).sort((a, b) => a[0] - b[0]);
}
const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" });
const f1 = (x) => (Number.isFinite(x) ? String(Math.round(x * 10) / 10) : "-");
const group = (s, key) => { const m = new Map(); for (const [t, v] of s) { const k = key(t); if (!m.has(k)) m.set(k, []); m.get(k).push(v); } return m; };
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
(async () => {
  console.log(P + "=== " + S.field + " " + new Date().toISOString());
  const f = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")).find((d) => String(d.id).endsWith(String(S.field)));
  if (!f) return console.log(P + "δεν βρέθηκε");
  const tag = (d, k) => String(((d.tags || []).find((t) => t.key === k) || {}).value || "");
  let c = {}; try { c = JSON.parse(tag(f, "configuration")); } catch (e) { /* κενό */ }
  const crop = (Array.isArray(c.crops) && c.crops[0]) || c;
  const pick = {}; for (const [k, v] of Object.entries({ ...c, ...crop })) if (/cultivation|stage|date|area|irrig|drip|emitter|cover|soil|depth|elevation|plants|substrate/i.test(k) && typeof v !== "object") pick[k] = v;
  console.log(P + "CFG|lat " + (Math.round(Number(c.latitude) * 10) / 10) + " lon " + (Math.round(Number(c.longitude) * 10) / 10) + "|" + JSON.stringify(pick).slice(0, 1500));
  const devs = (await Promise.all([...new Set(tag(f, "devices").match(/[0-9a-f]{24}/g) || [])].map((id) => get("/device/" + id).catch(() => null)))).filter(Boolean);
  const cols = [], hdr = [], jobs = [];
  for (const d of devs) {
    const ty = tag(d, "type"), n = String(d.name).slice(-4);
    console.log(P + "DEV|" + ty + "|" + n);
    if (/^(em3|s2120)/i.test(ty)) for (const v of ty === "s2120" ? ["air_temperature", "air_humidity"] : ["temperature", "humidity"]) jobs.push(series(d.id, v).then((s) => ({ s, k: /hum/.test(v) ? "RH" : "T", n })));
    if (/^(se0|lse)/i.test(ty)) for (const v of ["soil_moisture1", "soil_moisture2", "soil_moisture"]) jobs.push(series(d.id, v).then((s) => ({ s, k: "M" + (v.slice(13) || ""), n })));
  }
  for (const x of (await Promise.all(jobs)).filter((q) => q.s.length > 50)) {
    if (x.k[0] !== "M") { hdr.push(x.k + x.n + (x.k === "T" ? "(min/max/avg)" : "(avg)")); cols.push(new Map([...group(x.s, (t) => day.format(t))].map(([k, a]) => [k, x.k === "T" ? f1(Math.min(...a)) + "/" + f1(Math.max(...a)) + "/" + f1(avg(a)) : f1(avg(a))]))); continue; }
    // ωριαίος μέσος σόνδας → άθροισμα πτώσεων, άθροισμα ανόδων, ώρες με μέτρηση, επίπεδο 06:00
    const h = [...group(x.s, (t) => Math.floor(t / H))].map(([k, a]) => [k, avg(a)]).sort((a, b) => a[0] - b[0]), m = new Map();
    for (let i = 0; i < h.length; i++) {
      const k = day.format(h[i][0] * H), o = m.get(k) || { d: 0, u: 0, n: 0, a: h[i][1], lo: 999, hi: -999 }; m.set(k, o); o.n++; o.lo = Math.min(o.lo, h[i][1]); o.hi = Math.max(o.hi, h[i][1]);
      if (i && h[i][0] - h[i - 1][0] <= 3) { const q = h[i][1] - h[i - 1][1]; if (q < 0) o.d -= q; else o.u += q; }
    }
    hdr.push(x.k + "_" + x.n + "(αρχή/min/max/πτώση/άνοδος/ώρες)"); cols.push(new Map([...m].map(([k, o]) => [k, [o.a, o.lo, o.hi, o.d, o.u].map(f1).join("/") + "/" + o.n])));
  }
  console.log(P + "HDR|ημέρα;" + hdr.join(";"));
  const days = [...new Set(cols.flatMap((m) => [...m.keys()]))].sort();
  for (let i = 0; i < days.length; i += 5) console.log(P + "R|" + days.slice(i, i + 5).map((k) => k.slice(5) + ";" + cols.map((m) => m.get(k) || "-").join(";")).join(" # "));
  console.log(P + "=== ΤΕΛΟΣ|ημέρες " + days.length + "|εγγραφές " + read);
})().catch((e) => console.log(P + "FATAL|" + e.message));
