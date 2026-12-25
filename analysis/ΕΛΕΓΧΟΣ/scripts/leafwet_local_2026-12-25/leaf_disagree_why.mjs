// T-LEAFBAND-01 · 25/12/2026 · ΕΚΤΟΣ ΣΥΣΤΗΜΑΤΟΣ, ΜΟΝΟ ΑΝΑΓΝΩΣΗ. Γιατί μένει ενεργή η «διαφωνία αισθητήρα φύλλου» (T-LEAF-DISAGREE-01);
// Τρέχει τον πυρήνα του αποθετηρίου πάνω σε ωριαίο αρχείο και μετρά: τι έδειχνε ο αισθητήρας στις ώρες διαφωνίας, πώς έκρινε ο αέρας
// (στην οροφή του οργάνου ή κάτω από αυτήν), πόσες νύχτες διαφωνίας είχαν και υγρό αισθητήρα, τρεις παραλλαγές του κανόνα, και πόσο
// συχνά βρέχεται ο αισθητήρας ανά ωμή σχετική υγρασία (Οκτώβριος–Δεκέμβριος, νύχτα).
// ΠΡΟΣΟΧΗ: ο ζωντανός κανόνας κρίνει τον άνω διάμεσο της ώρας (leaf_moisture_hour_med)· η επανάληψη δεν τον έχει και κρίνει την
// τελευταία μέτρηση της ώρας (J). Το «υγρός την ίδια νύχτα» και ο πίνακας ανά RH χρησιμοποιούν το μέγιστο της ώρας (LX).
// Χρήση: node leaf_disagree_why.mjs <ωριαίο.json>:<gen>:<type>:<covered 0|1>:<οροφή RH> …   (βρόχος ίδιος με analysis/test/leafband_check.mjs)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../.."), KPATH = path.join(ROOT, "analysis/runPerTich.js");
const req = createRequire(KPATH), BASE = fs.readFileSync(KPATH, "utf8").replace(/\r\n/g, "\n");
const dp = (T, H) => { const a = 17.62, b = 243.12, g = Math.log(Math.max(1, Math.min(100, H)) / 100) + a * T / (b + T); return b * g / (a - g); };
const FILES = process.argv.slice(2).map((a) => { const p = a.split(":"); const n = p.length; return { file: p.slice(0, n - 4).join(":"), crop: p[n - 4] + ":" + p[n - 3], covered: p[n - 2] === "1", ceil: Number(p[n - 1]) || 0 }; });
function load(core) {
  const shim = (m) => (m === "@tago-io/sdk" ? req("./test/sdk-mock.js") : req(m));
  const tail = "\nreturn { calculate_InfectionHours, calculate_FIR, getPathogenMessages, _sagPathogenCases, SAG_KERNEL_VERSION, PATHOGEN_PROFILE,"
    + " setTick: (v) => { try { _SAG_TICK_MIN = v; } catch (e) {} }, setCovered: (v) => { try { _SAG_COVERED_ACTIVE = !!v; } catch (e) {} } };";
  return new Function("require", "module", "exports", "process", "console", "__dirname", "__filename", core + tail)(
    shim, { exports: {} }, {}, { env: { RPERTICH_TEST_MODE: "true" }, exit() {}, on() {} }, { log() {}, warn() {}, error() {} }, path.dirname(KPATH), KPATH);
}
function run(K, fx, o) {
  const [gen, typ] = o.crop.split(":");
  const CROP = { cultivation_type_general: gen, cultivation_type: typ, stage: "fruiting", name: "R", soil_type: "loam", area: 1000, irrigation_system: "dripIrrigation", covered_cultivation: !!o.covered };
  const all = []; let lastAir = null;
  for (const r0 of fx.rows.map((r) => Object.assign({ t: Date.parse(r.d + "T" + String(r.h).padStart(2, "0") + ":30:00Z") - 2 * 36e5 }, r)).sort((a, b) => a.t - b.t)) {
    if (Number.isFinite(r0.T) && Number.isFinite(r0.RH)) { lastAir = { T: r0.T, RH: r0.RH, t: r0.t }; all.push(Object.assign(r0, { airAge: 5 })); }
    else if (lastAir && r0.t - lastAir.t <= 24 * 36e5) all.push(Object.assign(r0, { T: lastAir.T, RH: lastAir.RH, airAge: Math.round((r0.t - lastAir.t) / 6e4) + 30 }));
  }
  const inv = o.ceil ? [{ t: "em320_th", rhc: { clip: true, top: o.ceil } }] : [];
  let state = {}, prevT = null; const out = [];
  for (const r of (o.limit ? all.slice(0, o.limit) : all)) {
    const win = all.filter((x) => x.t > r.t - 24 * 36e5 && x.t <= r.t && x.airAge <= 90);
    const data = Object.assign({}, state);
    data.air_temperature = [{ value: r.T }]; data.air_humidity = [{ value: r.RH }]; data.temperature = [{ value: r.T }]; data.humidity = [{ value: r.RH }];
    data.dew_point = [{ value: dp(r.T, r.RH) }]; data.air_temperature_avg = [{ value: win.reduce((a, x) => a + x.T, 0) / win.length }]; data.ipsi_avg = [{ value: 2 }];
    const hasL = Number.isFinite(r.LL) || Number.isFinite(r.LX);
    if (hasL) { data.leaf_moisture = [{ value: Number.isFinite(r.LL) ? r.LL : r.LX }]; if (Number.isFinite(r.LX)) data.leaf_moisture_hour_max = [{ value: r.LX }]; }
    if (Number.isFinite(r.LT)) data.leaf_temperature = [{ value: r.LT }];
    data._sagDevInv = inv;
    data._sagAges = { temperature: r.airAge, humidity: r.airAge, air_temperature: r.airAge, air_humidity: r.airAge, dew_point: r.airAge, leaf_temperature: Number.isFinite(r.LT) ? 5 : 999, leaf_moisture: hasL ? 5 : 999 };
    const meas = { timezone: "Europe/Athens", now: new Date(r.t), _prevBundleTime: new Date(prevT === null ? r.t - 36e5 : prevT).toISOString(), data };
    K.setTick(Math.round((prevT === null ? 36e5 : r.t - prevT) / 6e4)); K.setCovered(!!o.covered);
    const ih = K.calculate_InfectionHours(true, meas, CROP) || [];
    for (const x of ih) meas.data[x.variable] = [{ value: x.value }];
    const fir = K.calculate_FIR(true, r.h === 2, meas, [{ variable: "ipsi", value: 2 }], CROP) || [];
    const msgs = K.getPathogenMessages(fir, meas) || [];
    const cases = K._sagPathogenCases(meas, [...fir, ...msgs], null, null, r.t, NaN, null) || [];
    state = {};
    for (const x of cases) if (x && x.variable && x.variable.startsWith("case_")) state[x.variable] = [{ value: x.value }];
    for (const x of [...ih, ...fir]) if (x && x.variable && /^(infection_hours_counter_|leaf_|pei_)/.test(x.variable)) state[x.variable] = [{ value: x.value }];
    out.push({ t: r.t, LX: r.LX, ih, rest: JSON.stringify([fir, msgs, cases]) });
    prevT = r.t;
  }
  return out;
}
const KB = load(BASE);
const g = (ih, v) => { const x = ih.find(y => y.variable === v); return x ? x.value : undefined; };
const eff = (r, t) => { if (!t) return r; if (r >= t - 0.5) return 100; const lo = t - 8; if (r <= lo) return r; return Math.min(100, lo + (r - lo) * (100 - lo) / (t - 0.5 - lo)); };
const med = (a) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
for (const F of FILES) {
  const fx = JSON.parse(fs.readFileSync(F.file, "utf8")); const rb = run(KB, fx, F);
  const raw = {}; for (const r of fx.rows) raw[Date.parse(r.d + "T" + String(r.h).padStart(2, "0") + ":30:00Z") - 2 * 36e5] = r;
  let prevRing = {}, H = [], act = 0, tot = 0; const actM = {}, totM = {};
  for (const r of rb) {
    let ring = {}; try { for (const e of JSON.parse(g(r.ih, "leaf_disagree_ring") || "[]")) ring[e[0]] = e[1]; } catch (e) {}
    let inc = false; for (const k of Object.keys(ring)) if ((ring[k] || 0) > (prevRing[k] || 0)) inc = true;
    const x = raw[r.t] || {}; const m = new Date(r.t).toISOString().slice(5, 7);
    tot++; totM[m] = (totM[m] || 0) + 1; if (g(r.ih, "leaf_sensor_disagrees") !== undefined) { act++; actM[m] = (actM[m] || 0) + 1; }
    H.push({ t: r.t, m, nk: Object.keys(ring).pop(), dis: inc, LX: x.LX, J: Number.isFinite(x.LL) ? x.LL : x.LX, RH: x.RH, e: Number.isFinite(x.RH) ? eff(x.RH, F.ceil) : NaN, hr: (new Date(r.t).getUTCHours() + 2) % 24 });
    prevRing = ring;
  }
  console.log("\n##### " + path.basename(F.file) + " · οροφή RH " + F.ceil + " · ώρες " + tot + " · σημαία ενεργή " + act + " (" + Math.round(100 * act / tot) + " %) · ανά μήνα: " + Object.keys(totM).sort().map(m => m + ":" + Math.round(100 * (actM[m] || 0) / totM[m]) + "%").join(" "));
  const Dh = H.filter(h => h.dis), bL = {}, bR = {};
  for (const h of Dh) { const a = h.J <= 5 ? "0-5" : h.J <= 10 ? "5-10" : "πάνω από 10"; bL[a] = (bL[a] || 0) + 1; const k = h.e >= 100 ? "στην οροφή" : h.e >= 90 ? "κάτω από την οροφή (διορθωμένη ≥90)" : "δρόσος από αέρα"; bR[k] = (bR[k] || 0) + 1; }
  console.log("ώρες διαφωνίας: " + Dh.length + " · ένδειξη αισθητήρα " + JSON.stringify(bL) + " διάμεσος " + med(Dh.map(h => h.J)) + " · κρίση αέρα " + JSON.stringify(bR) + " · ωμή RH διάμεσος " + med(Dh.map(h => h.RH)) + " ελάχιστη " + Math.min(...Dh.map(h => h.RH)));
  const N = {}, order = [];
  for (const h of H) { if (!h.nk) continue; if (!N[h.nk]) { N[h.nk] = { dis: 0, dis10: 0, disTop: 0, disBoth: 0, wet: 0, mx: -1, m: h.nk.slice(0, 2) }; order.push(h.nk); } const n = N[h.nk];
    if (h.dis) { n.dis++; if (h.J <= 10) n.dis10++; if (h.e >= 100) n.disTop++; if (h.J <= 10 && h.e >= 100) n.disBoth++; }
    if (Number.isFinite(h.LX)) { if (h.LX > 15) n.wet++; n.mx = Math.max(n.mx, h.LX); } }
  const cnt = (f) => order.filter(k => f(N[k])).length;
  console.log("νύχτες " + order.length + " · νύχτες διαφωνίας (≥3 ώρες) " + cnt(n => n.dis >= 3) + " · από αυτές: αισθητήρας >15 % κάποια ώρα της ίδιας νύχτας " + cnt(n => n.dis >= 3 && n.wet >= 1) + ", ≥3 υγρές ώρες " + cnt(n => n.dis >= 3 && n.wet >= 3) + ", μέγιστο νύχτας ≤10 % " + cnt(n => n.dis >= 3 && n.mx <= 10));
  const share = (key) => { let a = 0; for (let i = 0; i < order.length; i++) if (order.slice(Math.max(0, i - 9), i + 1).filter(k => N[k][key] >= 3).length >= 2) a++; return a + " (" + Math.round(100 * a / order.length) + " %)"; };
  console.log("νύχτες με ενεργή σημαία (2 στις 10) · σημερινός κανόνας " + share("dis") + " · αν «στεγνό» = ≤10 % " + share("dis10") + " · αν «υγρός αέρας» = μόνο στην οροφή " + share("disTop") + " · και τα δύο " + share("disBoth"));
  const pm = {}; for (const k of order) { const n = N[k], p = (pm[n.m] = pm[n.m] || [0, 0, 0, 0, 0]); p[0]++; if (n.dis >= 3) p[1]++; if (n.dis10 >= 3) p[2]++; if (n.disTop >= 3) p[3]++; if (n.disBoth >= 3) p[4]++; }
  console.log("ανά μήνα (νύχτες/διαφωνίας σήμερα/στεγνό≤10/μόνο οροφή/και τα δύο): " + Object.keys(pm).sort().map(m => m + ": " + pm[m].join("/")).join(" · "));
  const B = {};
  for (const h of H) { if (h.m < "10" || !(h.hr >= 20 || h.hr < 8) || !Number.isFinite(h.LX) || !Number.isFinite(h.RH)) continue; const d = F.ceil - h.RH;
    const k = d <= 0.5 ? "a στην οροφή" : d <= 2 ? "b 0,5–2 κάτω" : d <= 4 ? "c 2–4 κάτω" : d <= 5.3 ? "d 4–5,3 κάτω (ως εδώ «υγρό»)" : d <= 8 ? "e 5,3–8 κάτω" : "f πάνω από 8 κάτω"; (B[k] = B[k] || []).push(h.LX); }
  console.log("νύχτες Οκτ–Δεκ, αισθητήρας ανά ωμή RH σε σχέση με την οροφή:");
  for (const k of Object.keys(B).sort()) { const a = B[k]; console.log("  " + k.slice(2).padEnd(30) + "ώρες " + String(a.length).padStart(5) + " · >15 %: " + String(Math.round(100 * a.filter(x => x > 15).length / a.length)).padStart(3) + " % · >10 %: " + String(Math.round(100 * a.filter(x => x > 10).length / a.length)).padStart(3) + " % · διάμεσος " + med(a)); }
}
