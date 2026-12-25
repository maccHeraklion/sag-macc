// SAG — PROBE · ΜΟΝΟ ΑΝΑΓΝΩΣΗ · T-METNO-SHADOW-01: MET Norway έναντι Open-Meteo, με κριτή τους σταθμούς S2120.
// Τρέχει μετά τη συλλογή του analysis/metnoShadow.js. Διαβάζει τις εγγραφές `metno_shadow` της «SAG Δοκιμή πρόγνωσης MET» και, για κάθε σταθμό,
// ωριαίους μέσους (συνάθροιση) και την ημερήσια βροχή. Δεν γράφει τίποτα. Στην κονσόλα: μόνο 6 τελευταία ψηφία σταθμού.
//
// ΚΑΝΟΝΕΣ ΣΥΓΚΡΙΣΗΣ (γράφτηκαν ΠΡΙΝ υπάρξουν δεδομένα, για να μη διαλέξουμε κριτήριο εκ των υστέρων):
//  · Μετρά μόνο ώρα/ημέρα όπου υπάρχουν ΚΑΙ ΟΙ ΔΥΟ προγνώσεις και η μέτρηση. Ορίζοντες: ώρες 1–24 και 25–48.
//  · Θερμοκρασία, υγρασία, άνεμος: μέτρηση = μέσος της ώρας [t, t+1)· πρόγνωση = μέσος των στιγμιαίων τιμών t και t+1.
//  · Άνεμος: η πρόγνωση είναι στα 10 m· ανάγεται στα 2 m με 0,748 (FAO-56 εξ. 47). Το ύψος των οργάνων ΔΕΝ είναι δηλωμένο, άρα ο άνεμος
//    δίνεται ως ένδειξη και ΔΕΝ μετρά στην κρίση.
//  · Βροχή: ημέρα UTC με κάλυψη ≥ 80 %. Βροχερή = ≥ 1 mm. Σταθμός με < 1 mm συνολικά ενώ ΚΑΙ οι δύο προγνώσεις δίνουν ≥ 20 mm
//    θεωρείται ύποπτο βροχόμετρο: μένει έξω και αναφέρεται.
//  · Αβεβαιότητα: επαναδειγματοληψία ΗΜΕΡΩΝ (όχι ωρών, γιατί οι ώρες και οι σταθμοί της ίδιας ημέρας μοιάζουν), διάστημα 95 %.
//  · «Ισάξιο» = το άνω άκρο του διαστήματος της διαφοράς σφάλματος (MET − Open-Meteo) δεν ξεπερνά τα όρια MARGIN, σε ≥ MIN_DAYS ημέρες.
//    Τα όρια είναι ΠΡΟΤΑΣΗ δική μας, όχι βιβλιογραφία· τα εγκρίνει ο Μιχάλης πριν ξεκινήσει η συλλογή.
"use strict";
const API = "https://api.us-e1.tago.io", STORE = "6b2ed08a80d28a000b934899", H = 3600000, D = 24 * H;
const MARGIN = { T: 0.2, RH: 1.5, rain: 0.05 }, MIN_DAYS = 25, RAIN_MM = 1, W10TO2 = 0.748;
let calls = 0, rows = 0;
const ok = (v) => typeof v === "number" && Number.isFinite(v);
const key = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Σφάλματα ανά ορίζοντα (0/1): γραμμές { lead, day, k, om, mn } με υπογεγραμμένη διαφορά πρόγνωση − μέτρηση. */
function hourlyErrors(rec, obs) {
  const out = [], t0 = Date.parse(rec.t0);
  for (const [k, f] of [["T", 1], ["RH", 1], ["W", W10TO2]]) {
    const a = (rec.om || {})[k] || [], b = (rec.mn || {})[k] || [], O = obs[k]; if (!O) continue;
    for (let i = 0; i < 48; i++) {
      const o = O.get(t0 + i * H);
      if (![a[i], a[i + 1], b[i], b[i + 1], o].every(ok)) continue;
      out.push({ lead: i < 24 ? 0 : 1, day: key(t0 + i * H), k, om: f * (a[i] + a[i + 1]) / 2 - o, mn: f * (b[i] + b[i + 1]) / 2 - o });
    }
  }
  return out;
}
/** Βροχή ημέρας [a, b): P[i] καλύπτει την ώρα που ΤΕΛΕΙΩΝΕΙ στο t0 + i. Θέλει όλες τις ώρες και στις δύο. */
function rainDay(rec, a, b) {
  const t0 = Date.parse(rec.t0), n = Math.round((b - a) / H); let om = 0, mn = 0;
  for (let q = 1; q <= n; q++) { const i = (a + q * H - t0) / H; const x = rec.om.P[i], y = rec.mn.P[i]; if (!ok(x) || !ok(y)) return null; om += x; mn += y; }
  return { om, mn };
}
/** Ημέρα που αρχίζει έως 12 ώρες μετά το t0 = επόμενη (0)· 24–36 ώρες μετά = μεθεπόμενη (1)· αλλιώς δεν μετρά. */
const rainLead = (a, t0) => { const g = (a - t0) / H; return g >= 0 && g < 12 ? 0 : g >= 24 && g < 36 ? 1 : null; };
function bestRain(list) {
  const m = new Map();
  for (const x of list || []) {
    const md = x.metadata || {}, a = Date.parse(md.period_start_utc), b = Date.parse(md.period_end_utc), v = Number(x.value);
    const cov = md.alg === "v34" ? (md.coverage != null && Number.isFinite(Number(md.coverage)) ? Number(md.coverage) : 0) : 1;
    if (![a, b].every(Number.isFinite) || x.value == null || !Number.isFinite(v) || b - a !== D || cov < 0.8) continue;
    const rank = (md.alg === "v34" ? 2 : 1) + cov, p = m.get(a); if (!p || rank > p.rank) m.set(a, { a, b, v, rank });
  }
  return [...m.values()];
}
const suspectGauge = (o, om, mn) => o < 1 && om >= 20 && mn >= 20;
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Μέσος της f στις γραμμές, με διάστημα 95 % από επαναδειγματοληψία ημερών (αθροίσματα ανά ημέρα: ίδιο αποτέλεσμα, γρήγορα). */
function bootDays(lines, f, B = 2000) {
  const by = new Map(); for (const l of lines) { const p = by.get(l.day) || { s: 0, n: 0 }; p.s += f(l); p.n++; by.set(l.day, p); }
  const days = [...by.values()], r = rng(20261225), v = [];
  for (let b = 0; b < B && days.length; b++) { let s = 0, n = 0; for (let i = 0; i < days.length; i++) { const p = days[Math.floor(r() * days.length)]; s += p.s; n += p.n; } v.push(s / n); }
  v.sort((x, y) => x - y);
  return { days: days.length, d: mean(lines, f), lo: v.length ? v[Math.floor(0.025 * (v.length - 1))] : null, hi: v.length ? v[Math.ceil(0.975 * (v.length - 1))] : null };
}
const mean = (a, f) => (a.length ? a.reduce((s, x) => s + f(x), 0) / a.length : null);
const dMae = (x) => Math.abs(x.mn) - Math.abs(x.om);
/** Μερίδιο ημερών με λάθος κρίση βροχερή/στεγνή. */
const wrong = (x, w) => ((x.o >= RAIN_MM) !== (x[w] >= RAIN_MM) ? 1 : 0);
const dRain = (x) => wrong(x, "mn") - wrong(x, "om");
function verdict(b, margin) {
  if (!ok(b.d) || !ok(b.hi) || b.days < MIN_DAYS) return "ΔΕΝ ΑΡΚΟΥΝ ΤΑ ΔΕΔΟΜΕΝΑ";
  if (b.hi < 0) return "ΤΟ MET ΕΙΝΑΙ ΚΑΛΥΤΕΡΟ";
  if (b.hi <= margin) return "ΙΣΑΞΙΟ";
  if (b.lo > margin) return "ΤΟ MET ΕΙΝΑΙ ΧΕΙΡΟΤΕΡΟ";
  return "ΑΚΡΙΤΟ";
}
const n2 = (v) => (ok(v) ? v.toFixed(2).replace(".", ",") : "—");
function report(E, R, suspects, log) {
  const lab = { T: "θερμοκρασία °C", RH: "υγρασία %", W: "άνεμος m/s (ένδειξη)" };
  for (const lead of [0, 1]) {
    log(`MS|— Ώρες ${lead ? "25–48" : "1–24"} μετά την έκδοση —`);
    for (const k of ["T", "RH", "W"]) {
      const l = E.filter((x) => x.k === k && x.lead === lead), b = bootDays(l, dMae);
      log(`MS|${lab[k]}|ώρες ${l.length}, ημέρες ${b.days}|μέσο σφάλμα Open-Meteo ${n2(mean(l, (x) => Math.abs(x.om)))}, MET ${n2(mean(l, (x) => Math.abs(x.mn)))}|απόκλιση ${n2(mean(l, (x) => x.om))} / ${n2(mean(l, (x) => x.mn))}|διαφορά ${n2(b.d)} (${n2(b.lo)} έως ${n2(b.hi)})|${k === "W" ? "δεν κρίνεται" : verdict(b, MARGIN[k])}`);
    }
    const l = R.filter((x) => x.lead === lead), b = bootDays(l, dRain), c = (w) => { const h = l.filter((x) => x.o >= RAIN_MM && x[w] >= RAIN_MM).length, m = l.filter((x) => x.o >= RAIN_MM).length, f = l.filter((x) => x.o < RAIN_MM && x[w] >= RAIN_MM).length; return `βρήκε ${h} από ${m} βροχερές, ${f} ψευδείς, ${n2(l.reduce((s, x) => s + x[w], 0))} mm`; };
    log(`MS|βροχή|ημέρες-σταθμού ${l.length}, μετρημένα ${n2(l.reduce((s, x) => s + x.o, 0))} mm|Open-Meteo: ${c("om")}|MET: ${c("mn")}|διαφορά μεριδίου λάθους ${n2(b.d)} (${n2(b.lo)} έως ${n2(b.hi)})|${verdict(b, MARGIN.rain)}`);
  }
  log(`MS|εκτός βροχής λόγω ύποπτου βροχομέτρου: ${suspects.join(", ") || "κανένας"}`);
}
async function get(token, path) {
  for (let k = 0; k < 4; k++) {
    calls++;
    const r = await fetch(API + path, { headers: { Authorization: token } });
    if (r.status === 429) { await new Promise((z) => setTimeout(z, 1500 * (k + 1))); continue; }
    const j = await r.json().catch(() => ({})); if (!j.status) throw new Error("TagoIO " + r.status);
    if (Array.isArray(j.result)) rows += j.result.length; return j.result || [];
  }
  throw new Error("TagoIO 429 επανειλημμένα");
}
async function run(token, nowMs, log = console.log) {
  const from = nowMs - 40 * D, recs = [];
  for (let s = from; s < nowMs; s += 5 * D) recs.push(...await get(token, `/device/${STORE}/data?variables[]=metno_shadow&qty=1000&start_date=${new Date(s).toISOString()}&end_date=${new Date(Math.min(nowMs, s + 5 * D) - 1).toISOString()}`));
  const by = new Map(); for (const r of recs) { const m = r.metadata; if (!m || !m.st || !m.om || !m.mn) continue; if (!by.has(m.st)) by.set(m.st, []); by.get(m.st).push(m); }
  if (!by.size) { log("MS|καμία εγγραφή metno_shadow"); return; }
  const E = [], R = [], suspects = [], failed = [];
  for (const [st, list] of by) {
    try {
      const a = Math.min(...list.map((m) => Date.parse(m.t0))), b = Math.min(nowMs, Math.max(...list.map((m) => Date.parse(m.t0))) + 2 * D), obs = {};
      for (const [k, v, f] of [["T", "air_temperature", 1], ["RH", "air_humidity", 1], ["W", "wind_speed_kmh", 1 / 3.6]]) {
        obs[k] = new Map();
        for (let s = a; s < b; s += 7 * D) for (const x of await get(token, `/device/${st}/data?variable=${v}&query=aggregate&interval=hour&function=avg&start_date=${new Date(s).toISOString()}&end_date=${new Date(Math.min(b, s + 7 * D) - 1).toISOString()}`)) if (x.value != null && Number.isFinite(Number(x.value))) obs[k].set(Math.floor(Date.parse(x.time) / H) * H, Number(x.value) * f);
      }
      const rain = bestRain(await get(token, `/device/${st}/data?variables[]=rain_height_daily&qty=120&start_date=${new Date(a).toISOString()}&end_date=${new Date(Math.min(nowMs, b + 2 * D)).toISOString()}`)), mine = [];
      for (const m of list) {
        E.push(...hourlyErrors(m, obs));
        const t0 = Date.parse(m.t0);
        for (const d of rain) { const lead = rainLead(d.a, t0); if (lead == null) continue; const p = rainDay(m, d.a, d.b); if (p) mine.push({ lead, day: key(d.a), o: d.v, om: p.om, mn: p.mn }); }
      }
      const s0 = (w) => mine.filter((x) => x.lead === 0).reduce((s, x) => s + x[w], 0);
      if (suspectGauge(s0("o"), s0("om"), s0("mn"))) suspects.push(st.slice(-6)); else R.push(...mine);
    } catch (e) { failed.push(st.slice(-6) + " " + e.message); }
  }
  log(`MS|σταθμοί ${by.size}, εγγραφές ${recs.length}|απέτυχαν: ${failed.join(", ") || "κανένας"}`);
  report(E, R, suspects, log);
  log(`MS|[T-READMETER] ${rows} γραμμές σε ${calls} κλήσεις`);
}
if (typeof module !== "undefined" && module.exports) module.exports = { hourlyErrors, rainDay, rainLead, bestRain, suspectGauge, bootDays, dMae, dRain, verdict, run, MARGIN, MIN_DAYS };
if (typeof process !== "undefined" && process.env && process.env.T_ANALYSIS_TOKEN) run(process.env.T_ANALYSIS_TOKEN, Date.now()).catch((e) => console.log("MS|ΣΦΑΛΜΑ " + ((e && e.message) || e)));
