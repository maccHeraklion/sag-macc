// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · 24/12/2026 · T-VPDCHECK-01 · ανά ώρα: VPD και δείκτης στρες όπως τα έγραψε ο πυρήνας στο field_bundle. Καμία εγγραφή.
// Scope: {"field":"a67124","start":"2026-09-01","end":"2026-12-25"} (το end προαιρετικό· 6 τελευταία ψηφία εγγραφής αγρού). Πολιτική 6aa2e0cf.
// Γραμμή VP|R|ΜΜ-ΗΗ|24 θέσεις ωρών UTC: VPD/στρες/συντελεστής εδάφους/υγρασία ριζοστρώματος/τύπος (πρώτο γράμμα) · «-» = καμία εγγραφή εκείνη την ώρα.
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "VP|", T0 = Date.now(), D = 864e5;
let S = {}; try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); S = (Array.isArray(sc) ? sc[0] : sc) || {}; } catch (e) { S = {}; }
const START = Date.parse(String(S.start || "2026-09-01") + "T00:00:00Z"), END = S.end ? Date.parse(String(S.end) + "T00:00:00Z") : Date.now(), BUDGET = 95000;
let calls = 0, read = 0;
async function get(p) {
  for (let k = 0; ; k++) {
    calls++;
    const r = await fetch(API + p, { headers: { Authorization: TOKEN } }), j = await r.json().catch(() => ({}));
    if (j.status) return j.result || [];
    if (k >= 3) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
    await new Promise((q) => setTimeout(q, r.status === 429 ? 10000 : 2000));
  }
}
const val = (x) => (x && typeof x === "object" && "value" in x ? x.value : x);
const n = (x, d) => (x !== null && x !== "" && Number.isFinite(Number(x)) ? String(Math.round(Number(x) * 10 ** d) / 10 ** d) : "");
function unpack(b) {
  const o = JSON.parse(zlib.inflateRawSync(Buffer.from(String(b.metadata.data), "base64")).toString("utf8"));
  const c = ((o.crops || [])[0] || {}).indicators || {}, sh = o.shared || {}, g = (k) => (k in c ? c[k] : sh[k]);
  return { o, c, sh, g };
}
async function dayRecords(id, t0) {
  let out = [];
  for (let k = 0; k < 5; k++) {
    const a = await get(`/device/${id}/data?variables[]=field_bundle&qty=300&skip=${k * 300}&start_date=${new Date(t0).toISOString()}&end_date=${new Date(t0 + D - 1).toISOString()}`);
    out = out.concat(a); if (a.length < 300) break;
  }
  read += out.length; return out;
}
(async () => {
  console.log(P + "=== " + S.field + " " + new Date().toISOString());
  const f = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")).find((d) => String(d.id).endsWith(String(S.field)));
  if (!f) return console.log(P + "δεν βρέθηκε");
  const days = []; for (let t = START; t < Math.min(END, Date.now()); t += D) days.push(t);
  const lines = new Array(days.length); let i = 0, stopped = -1, perDay = [], keysShown = false;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (i < days.length) {
      const k = i++; if (Date.now() - T0 > BUDGET) { if (stopped < 0 || k < stopped) stopped = k; return; }
      const recs = await dayRecords(f.id, days[k]); perDay.push(recs.length);
      const slot = new Array(24).fill("-"); let lo = "", st = "";
      for (const b of recs.sort((x, y) => Date.parse(x.time) - Date.parse(y.time))) {   // η τελευταία εγγραφή κάθε ώρας μένει
        if (!b.metadata || !b.metadata.data) continue;
        let u; try { u = unpack(b); } catch (e) { continue; }
        if (!keysShown) { keysShown = true; console.log(P + "KEYS|" + [...new Set([...Object.keys(u.sh), ...Object.keys(u.c)])].filter((q) => /ipsi|vpd|stress|moist|air_temp|^temperature|humid/i.test(q)).join(",").slice(0, 900)); }
        const g = u.g;
        slot[new Date(b.time).getUTCHours()] = [n(val(g("vpd")), 2), n(val(g("ipsi")), 2), n(val(g("ipsi_f_M_base")), 2), n(val(g("soil_moisture_rootzone")), 1), String(val(g("ipsi_stress_type")) || "").slice(0, 1)].join("/");
        lo = n(val(g("soil_moisture_lower_limit")), 1); st = n(val(g("irrigation_start_moisture")), 1);
      }
      if (!recs.length) continue;   // ημέρα χωρίς καμία εγγραφή: δεν τυπώνεται
      lines[k] = new Date(days[k]).toISOString().slice(5, 10) + "|" + slot.join(" ") + "|lo=" + lo + "|st=" + st;
    }
  }));
  const L = lines.filter(Boolean);
  for (let k = 0; k < L.length; k += 2) console.log(P + "R|" + L[k] + (L[k + 1] ? " ## " + L[k + 1] : ""));
  console.log(P + "=== ΤΕΛΟΣ|ημέρες " + lines.filter(Boolean).length + "/" + days.length + (stopped >= 0 ? "|ΣΤΑΜΑΤΗΣΕ στην ημέρα " + stopped : "") + "|εγγραφές " + read + "|μέγιστο ανά ημέρα " + Math.max(0, ...perDay) + "|κλήσεις " + calls + "|ms " + (Date.now() - T0));
})().catch((e) => console.log(P + "FATAL|" + e.message));
