// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · 10/12/2026 · T-STATIONPOS-01 (Μιχάλης: «διόρθωσε και τις θέσεις των σταθμών»).
// Για κάθε S2120 με έγκυρη πίεση (διάμεσος ≥ 540 hPa) που ανήκει σε αγρό: ΟΛΕΣ οι υποψήφιες θέσεις —
//   φόρμα (configuration.latitude/longitude) · ετικέτα coordinates · ιστορικό μεταβλητής location (πινέζα) — κάθε αγρού που τον δηλώνει,
//   και οι ενεργές θέσεις των αγρών σε ακτίνα 40 km (για ανταλλαγές σταθμού↔αγρού).
// Για κάθε υποψήφια: Open-Meteo surface_pressure 48 ω έναντι του ωριαίου μέσου του σταθμού (πριν 2026-12-10T10:16Z −5,5 hPa, SC-0024·
// η ώρα 10:00 παραλείπεται) → μέση διαφορά, σ, και υψόμετρο σταθμού από την πίεση (υψομετρικός τύπος, Τ του Open-Meteo).
// Η ενεργή θέση = φόρμα, αλλιώς ετικέτα (όπως πρόγνωση v10 / πυρήνας). Συντεταγμένες τυπώνονται ΜΟΝΟ στην κονσόλα TagoIO (ιδιωτική).
// Πολιτική 6aa2e0cf. Δεν γράφει τίποτα. Scope (προαιρετικό): {"codes":["0514",...],"top":4} — μόνο αυτοί οι σταθμοί, έως top γειτονικές γραμμές
// (η κονσόλα κρατά μόνο τις τελευταίες 200 γραμμές).
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "POS|", PMIN = 540;
const T0 = Date.parse("2026-12-10T10:16:00Z"), H10 = Date.parse("2026-12-10T10:00:00Z"), OFF = 5.5;
let SCOPE = {}; try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); SCOPE = (Array.isArray(sc) ? sc[0] : sc) || {}; } catch (e) { SCOPE = {}; }
const ONLY = Array.isArray(SCOPE.codes) ? SCOPE.codes.map((c) => String(c).toLowerCase()) : null, TOP = Number(SCOPE.top) > 0 ? Number(SCOPE.top) : 1e9;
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
const tagAll = (d, k) => (d.tags || []).filter((t) => t.key === k).map((t) => String(t.value || ""));
function pt(a, b) {
  a = Number(String(a).replace(",", ".")); b = Number(String(b).replace(",", "."));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (Math.abs(a) > 90 && Math.abs(b) <= 90) [a, b] = [b, a];
  if (!(Math.abs(a) <= 90 && Math.abs(b) <= 180) || (a === 0 && b === 0)) return null;
  return { lat: Math.round(a * 1e5) / 1e5, lon: Math.round(b * 1e5) / 1e5 };
}
const parsePair = (raw) => { const m = String(raw).match(/(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)/); return m ? pt(m[1], m[2]) : null; };
function km(p, q) {
  const R = 6371, d = Math.PI / 180;
  const x = Math.sin(((q.lat - p.lat) * d) / 2) ** 2 + Math.cos(p.lat * d) * Math.cos(q.lat * d) * Math.sin(((q.lon - p.lon) * d) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const r1 = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : "—");
const r0 = (x) => (Number.isFinite(x) ? Math.round(x) : "—");

function fieldCands(f, locHist) {
  const out = [];
  const add = (src, p) => { if (!p) return; const o = out.find((q) => km(q, p) < 0.05); if (o) { if (!o.src.includes(src)) o.src.push(src); } else out.push({ ...p, src: [src] }); };
  let form = null;
  try { const c = JSON.parse(tagAll(f, "configuration")[0] || "{}"); form = pt(c.latitude, c.longitude); } catch (e) { /* */ }
  add("φόρμα", form);
  for (const raw of tagAll(f, "coordinates")) add("ετικέτα", parsePair(raw));
  for (const x of locHist || []) {
    let p = null;
    const c = x.location && x.location.coordinates;
    if (Array.isArray(c)) p = pt(c[1], c[0]); else p = parsePair(x.value);
    add("location@" + String(x.time).slice(0, 10), p);
  }
  const active = form ? out.find((q) => q.src.includes("φόρμα")) : out.find((q) => q.src.includes("ετικέτα"));
  return { out, active: active || null };
}

(async () => {
  const now = Date.now(), from = now - 48 * 3600000;
  const st = await get(`/device?amount=200&fields[]=id&fields[]=name&fields[]=tags&filter[tags][0][key]=type&filter[tags][0][value]=s2120`);
  const fields = await get(`/device?amount=300&fields[]=id&fields[]=name&fields[]=tags&filter[tags][0][key]=isField&filter[tags][0][value]=yes`);
  const fOf = new Map();
  for (const f of fields) { let m = {}; try { m = JSON.parse(tagAll(f, "devices")[0] || "{}"); } catch (e) {}
    for (const v of Object.values(m)) for (const id of [].concat(v)) if (typeof id === "string") { if (!fOf.has(id)) fOf.set(id, []); if (!fOf.get(id).includes(f)) fOf.get(id).push(f); } }
  // ενεργές θέσεις όλων των αγρών (για γείτονες) — χωρίς ιστορικό
  const actAll = fields.map((f) => ({ f, a: fieldCands(f, []).active })).filter((x) => x.a);
  const locCache = new Map();
  const locHist = async (f) => {
    if (!locCache.has(f.id)) {
      let h = []; try { h = await get(`/device/${f.id}/data?variables[]=location&qty=40`); } catch (e) { h = []; }
      locCache.set(f.id, h);
    }
    return locCache.get(f.id);
  };
  const one = async (d) => {
    const code = d.name.replace(/^sensecap_s?2120_/i, "");
    if (ONLY && !ONLY.includes(code.toLowerCase())) return;
    try {
      const fl = fOf.get(d.id) || [];
      if (!fl.length) { console.log(P + code + "|χωρίς αγρό"); return; }
      const agg = await get(`/device/${d.id}/data?variables[]=barometric_pressure_hpa&query=aggregate&interval=hour&function=avg&start_date=${new Date(from).toISOString()}&end_date=${new Date(now).toISOString()}`);
      const S = new Map();
      for (const x of agg || []) { const h = Math.floor(Date.parse(x.time) / 3600000) * 3600000; const v = Number(x.value); if (!Number.isFinite(v) || h === H10) continue; S.set(h, h < T0 ? v - OFF : v); }
      if (S.size < 12) { console.log(P + code + "|πίεση λίγες ώρες " + S.size); return; }
      const med = [...S.values()].sort((a, b) => a - b)[Math.floor(S.size / 2)];
      if (med < PMIN) { console.log(P + code + "|ΑΔΥΝΑΤΗ πίεση " + r1(med) + " — δεν κρίνει θέση"); return; }
      const cands = [];
      for (const f of fl) {
        const { out, active } = fieldCands(f, await locHist(f));
        for (const c of out) cands.push({ ...c, who: f.name, own: true, active: c === active });
      }
      const ownAct = cands.filter((c) => c.active);
      for (const { f, a } of actAll) {
        if (fl.includes(f)) continue;
        if (!ownAct.some((o) => km(o, a) < 40)) continue;
        if (cands.some((c) => km(c, a) < 0.05)) continue;
        cands.push({ ...a, src: ["γείτονας"], who: f.name, own: false, active: false });
      }
      const lat = cands.map((c) => c.lat).join(","), lon = cands.map((c) => c.lon).join(",");
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=surface_pressure,temperature_2m&past_days=3&forecast_days=1&timezone=GMT`;
      let om = await (await fetch(u)).json();
      if (!Array.isArray(om)) om = [om];
      const res = cands.map((c, i) => {
        const o = om[i]; if (!o || !o.hourly) return { c, n: 0 };
        const dd = [], zz = [];
        o.hourly.time.forEach((ts, k) => {
          const h = Date.parse(ts + ":00Z"); if (!S.has(h)) return;
          const ps = Number(o.hourly.surface_pressure[k]), T = Number(o.hourly.temperature_2m[k]) + 273.15;
          if (!Number.isFinite(ps) || !Number.isFinite(T)) return;
          const s = S.get(h); dd.push(s - ps); zz.push(Number(o.elevation) + (287.05 * T / 9.80665) * Math.log(ps / s));
        });
        return { c, n: dd.length, d: dd.length ? mean(dd) : NaN, s: dd.length ? sd(dd) : NaN, zom: Number(o.elevation), zst: zz.length ? mean(zz) : NaN };
      });
      const act = res.find((r) => r.c.active) || res.find((r) => r.c.own);
      const verdict = !act || !act.n ? "?" : Math.abs(act.d) <= 2.5 ? "ΣΥΜΦΩΝΕΙ" : "ΔΙΑΦΩΝΕΙ";
      console.log(P + [code, "ΕΝΕΡΓΗ " + verdict, "αγροί " + fl.map((f) => f.name).join(" + "), "ώρες " + S.size,
        "διαφορά " + r1(act && act.d) + " hPa", "υψόμετρο_θέσης " + r0(act && act.zom) + " m", "υψόμετρο_από_πίεση " + r0(act && act.zst) + " m"].join("|"));
      res.sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
      let nb = 0;
      for (const r of res) {
        if (!r.c.own && ++nb > TOP) continue;
        console.log(P + "  " + [code, r.c.own ? "ΔΙΚΗ" : "ΓΕΙΤ", r.c.active ? "ΕΝΕΡΓΗ" : "", r.c.who, r.c.src.join("+"), r.c.lat + "," + r.c.lon,
          act ? r1(km(act.c, r.c)) + " km" : "", "Δp " + r1(r.d), "σ " + r1(r.s), "z_θέσης " + r0(r.zom), "z_πίεσης " + r0(r.zst)].join("|"));
      }
    } catch (e) { console.log(P + code + "|σφάλμα " + e.message); }
  };
  for (const d of st) { await one(d); await sleep(300); }
  console.log(P + "ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
