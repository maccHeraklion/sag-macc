// Ελεγκτής T-RAIN-STEP-01 (10/12/2026) · βροχή v34.6 + πυρήνας v50.197.
// Ο parser S2120 γράφει rain_height = ένταση(mm/h) × 5/60 (βροχή ενός 5λέπτου) ό,τι κι αν είναι το βήμα του σταθμού.
// Η διόρθωση: άθροισμα × βήμα/5, βήμα = διάμεσος 12 διαστημάτων σε ακέραια λεπτά.
//  S1 10΄ → ×2 · S2 5,04΄ → ×1 ακριβώς · S3 5΄ με χαμένα πακέτα → ×1 · S4 < 3 διαστήματα → ×1 · S5 45΄ → ×1 (εκτός ορίων)
//  S6 ανάλυση: σταθμός 10΄ σταθερής έντασης → ώρα = ένταση × 1 h · S7 σταθμός 5΄ → ίδιο αποτέλεσμα με πριν
//  S8 σταθμός με μετρητή: καμία ανάγνωση βήματος · S9 πυρήνας: ίδιος βοηθός, ίδια απάντηση, καλωδιωμένος σε 24ω και ώρα
// Κάθε μετάλλαξη πρέπει να σκοτώνεται.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url));
const anPath = path.join(here, "..", "calculate_old_rainHeightSums.js");
const corePath = path.join(here, "..", "runPerTich.js");
const AN = fs.readFileSync(anPath, "utf8").replace(/\r\n/g, "\n");
const CORE = fs.readFileSync(corePath, "utf8").replace(/\r\n/g, "\n");
const req = createRequire(corePath);

function load(src) {
  const mock = { Analysis: { use() {} }, Resources: {}, Account: class {}, Device: class {} };
  const shim = (m) => (m === "@tago-io/sdk" ? mock : req(m));
  const mod = { exports: {} };
  new Function("require", "module", "exports", "console", src)(shim, mod, mod.exports, { log: () => {} });
  return mod.exports;
}
function loadCoreHelper(src) {   // μόνο ο βοηθός του πυρήνα, αυτούσιος
  const a = src.indexOf("const _SAG_RATE_NOMINAL_MIN = 5;");
  const b = src.indexOf("async function _sagRainFromCounter(", a);
  if (a < 0 || b < 0) throw new Error("ο βοηθός λείπει από τον πυρήνα");
  return new Function(src.slice(a, b) + "\nreturn _sagRateStepFactor;")();
}
function fakeDevice(series) {
  const S = {}; for (const [k, arr] of Object.entries(series)) S[k] = arr.map(x => ({ ...x }));
  const sent = [], calls = [];
  return {
    sent, S, calls,
    async getData(q) {
      calls.push(q);
      const vars = q.variables || [q.variable];
      let rows = [];
      for (const v of vars) rows = rows.concat((S[v] || []).map(x => ({ variable: v, value: x.v, time: new Date(x.t).toISOString(), metadata: x.metadata })));
      const s = q.start_date ? Date.parse(q.start_date) : -Infinity, e = q.end_date ? Date.parse(q.end_date) : Infinity;
      rows = rows.filter(r => { const t = Date.parse(r.time); return t >= s && t < e; });   // ανοιχτό τέλος, όπως το SDK v11
      if (q.query === "sum") return [{ id: "none", value: rows.reduce((a, r) => a + Number(r.value), 0) }];
      rows.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
      if ((q.ordination || "descending") === "descending") rows.reverse();
      return rows.slice(0, q.qty || 15);
    },
    async sendData(arr) { for (const x of [].concat(arr)) { sent.push(x); (S[x.variable] = S[x.variable] || []).push({ t: Date.parse(x.time), v: x.value, metadata: x.metadata }); } },
  };
}
const Z = (s) => Date.parse(s);
const END = "2026-12-10T09:00:00.001Z";   // +1 ms: το τελευταίο δείγμα (09:00) μέσα στο ανοιχτό τέλος
const series = (stepMs, n, v, endMs) => { const o = []; for (let i = n - 1; i >= 0; i--) o.push({ t: (endMs || Z(END)) - i * stepMs, v }); return o; };

async function run(srcAn, srcCore) {
  const f = []; const ok = (c, m) => { if (!c) f.push(m); };
  let A, KH;
  try { A = load(srcAn); KH = loadCoreHelper(srcCore); } catch (e) { return ["φόρτωση: " + e.message]; }
  ok(A.RAIN_VERSION === "v34.6 · 2026-12-10", "S0 έκδοση βροχής " + A.RAIN_VERSION);
  ok(srcCore.includes("const SAG_KERNEL_VERSION = 'v50.197 · 2026-12-10';"), "S0 έκδοση πυρήνα v50.197");
  const H = A._sagRateStepFactor;
  if (typeof H !== "function") return f.concat(["ο βοηθός δεν εξάγεται από την ανάλυση"]);

  const s1 = await H(fakeDevice({ rain_height: series(600000, 20, 0.1) }), END);
  ok(s1.stepMin === 10 && s1.factor === 2, "S1 10΄ → ×2 (" + JSON.stringify(s1) + ")");
  const s2 = await H(fakeDevice({ rain_height: series(302400, 20, 0.1) }), END);
  ok(s2.stepMin === 5 && s2.factor === 1, "S2 5,04΄ → ×1 ακριβώς (" + JSON.stringify(s2) + ")");
  const lost = series(300000, 13, 0.1).filter((x, i) => i !== 4 && i !== 9);   // 2 χαμένα πακέτα: 8×5΄ + 2×10΄
  const s3 = await H(fakeDevice({ rain_height: lost }), END);
  ok(s3.stepMin === 5 && s3.factor === 1, "S3 5΄ με χαμένα πακέτα → ×1 (" + JSON.stringify(s3) + ")");
  const s4 = await H(fakeDevice({ rain_height: series(600000, 3, 0.1) }), END);
  ok(s4.factor === 1 && s4.stepMin === null, "S4 2 διαστήματα → άγνωστο βήμα ×1 (" + JSON.stringify(s4) + ")");
  const s5 = await H(fakeDevice({ rain_height: series(45 * 60000, 20, 0.1) }), END);
  ok(s5.factor === 1 && s5.stepMin === null, "S5 45΄ εκτός ορίων → ×1 (" + JSON.stringify(s5) + ")");
  const s5b = await H(fakeDevice({ rain_height: series(600000, 20, 0.1).concat(series(600000, 20, 0.1)) }), END);   // διπλές εγγραφές ίδιας ώρας
  ok(s5b.stepMin === 10, "S5β διπλές εγγραφές ίδιας στιγμής αγνοούνται στο βήμα (" + JSON.stringify(s5b) + ")");
  // ο βοηθός του πυρήνα δίνει ΤΑ ΙΔΙΑ
  for (const [n, d] of [["10΄", series(600000, 20, 0.1)], ["5,04΄", series(302400, 20, 0.1)], ["χαμένα", lost], ["λίγα", series(600000, 3, 0.1)], ["45΄", series(45 * 60000, 20, 0.1)], ["διπλές", series(600000, 20, 0.1).concat(series(600000, 20, 0.1))]]) {
    const a = await H(fakeDevice({ rain_height: d }), END), b = await KH(fakeDevice({ rain_height: d }), END);
    ok(JSON.stringify(a) === JSON.stringify(b), "S9 πυρήνας ≡ ανάλυση (" + n + "): " + JSON.stringify(a) + " / " + JSON.stringify(b));
  }

  // S6/S7 · ανάλυση από άκρη σε άκρη: σταθερή ένταση 6 mm/h για 3 ώρες → κάθε κλειστή ώρα 6 mm
  const runAt = async (dev, nowIso) => {
    const real = Date.now; Date.now = () => Z(nowIso); const n0 = dev.sent.length;
    try { await A.computeForDevice(dev, "δοκιμή", { TZ: "Europe/Athens", cutMs: Z("2026-10-04T21:00:00.000Z"), forceFull: true }); } finally { Date.now = real; }
    return dev.sent.slice(n0);
  };
  const I = 6, per5 = I * 5 / 60;   // ό,τι γράφει ο parser σε κάθε δείγμα
  const mk = (stepMs) => { const o = []; for (let t = Z("2026-12-10T04:00:00Z"); t <= Z("2026-12-10T08:58:00Z"); t += stepMs) o.push({ t, v: (t > Z("2026-12-10T05:00:00Z") && t <= Z("2026-12-10T08:00:00Z")) ? per5 : 0 }); return o; };
  for (const [n, stepMs, fac] of [["S6 10΄", 600000, 2], ["S7 5΄", 300000, 1]]) {
    const dv = fakeDevice({ rain_height: mk(stepMs) });
    const out = await runAt(dv, "2026-12-10T09:02:00Z");
    const h = out.filter(x => x.variable === "rain_height_hourly" && x.metadata.period_start_utc === "2026-12-10T06:00:00.000Z")[0];
    ok(h && Math.abs(h.value - I) < 1e-9, n + " ώρα 06–07 UTC = " + I + " mm (" + (h && h.value) + ")");
    ok(h && h.metadata.step_factor === fac && h.metadata.step_min === stepMs / 60000 && h.metadata.status === "estimate", n + " metadata βήματος (" + JSON.stringify(h && [h.metadata.step_min, h.metadata.step_factor, h.metadata.status]) + ")");
    const stepReads = dv.calls.filter(q => q.qty === 13 && q.variables && q.variables[0] === "rain_height").length;
    ok(stepReads === 1, n + " μία ανάγνωση βήματος ανά εκτέλεση (" + stepReads + ")");
  }
  // S8 · σταθμός με μετρητή: ούτε ανάγνωση βήματος ούτε πεδία βήματος
  const acc = []; let a0 = 100; for (let t = Z("2026-12-10T04:00:00Z"); t <= Z("2026-12-10T08:58:00Z"); t += 300000) { if (t > Z("2026-12-10T05:00:00Z") && t <= Z("2026-12-10T08:00:00Z")) a0 = Math.round((a0 + 0.254) * 1000) / 1000; acc.push({ t, v: a0 }); }
  const dc = fakeDevice({ rain_height_acc: acc, rain_height: mk(600000) });
  const oc = await runAt(dc, "2026-12-10T09:02:00Z");
  const hc = oc.filter(x => x.variable === "rain_height_hourly" && x.metadata.period_start_utc === "2026-12-10T06:00:00.000Z")[0];
  ok(hc && Math.abs(hc.value - 0.254 * 12) < 1e-9 && hc.metadata.status === "measured" && hc.metadata.step_factor === undefined, "S8 μετρητής αμετάβλητος (" + JSON.stringify(hc && [hc.value, hc.metadata.status, hc.metadata.step_factor]) + ")");
  ok(!dc.calls.some(q => q.qty === 13), "S8 καμία ανάγνωση βήματος σε σταθμό με μετρητή");

  // S9 · καλωδίωση στον πυρήνα (24ω και ωριαίο, μόνο χωρίς μετρητή)
  ok(srcCore.includes("        const _rateStep = _accEnd ? null : await _sagRateStepFactor(device, now);"), "S9 πυρήνας: βήμα μόνο χωρίς μετρητή");
  ok(srcCore.includes("            totalRain = [{ ...totalRain[0], value: Number(totalRain[0].value) * _rateStep.factor }];"), "S9 πυρήνας: 24ω × βήμα/5");
  ok(srcCore.includes("            deviceData.rain_height_hourly = Math.min(60, _h1v * (_rateStep ? _rateStep.factor : 1));"), "S9 πυρήνας: ώρα × βήμα/5");
  return f;
}

const base = await run(AN, CORE);
if (base.length) { console.log("ΑΠΟΤΥΧΙΑ ΒΑΣΗΣ:\n  " + base.join("\n  ")); process.exit(1); }
console.log("βάση ✔ (S0–S9)");
const MUT = [
  ["m1 ο συντελεστής αγνοείται (ανάλυση)", "  const sum = raw * f;", "  const sum = raw;", "a"],
  ["m2 χωρίς στρογγύλευση λεπτών", "    const stepMin = Math.round(med);", "    const stepMin = med;", "both"],
  ["m3 μέσος αντί διαμέσου", "    const med = D.length % 2 ? D[(D.length - 1) / 2] : (D[D.length / 2 - 1] + D[D.length / 2]) / 2;", "    const med = D.reduce((x, y) => x + y, 0) / D.length;", "both"],
  ["m4 χωρίς ελάχιστο πλήθος", "    if (D.length < 3) return { factor: 1, stepMin: null, n: D.length };", "    if (D.length < 1) return { factor: 1, stepMin: null, n: D.length };", "both"],
  ["m5 χωρίς άνω όριο βήματος", "    if (!(stepMin >= 1 && stepMin <= 30)) return", "    if (!(stepMin >= 1)) return", "both"],
  ["m6 το βήμα δεν περνά στο παράθυρο", "await rainRateWindow(device, iso(sMs), iso(eMs), step);", "await rainRateWindow(device, iso(sMs), iso(eMs));", "a"],
  ["m7 βήμα και σε σταθμό με μετρητή", "  const step = (counter || !rateLast) ? null : await _sagRateStepFactor(device, iso(now));", "  const step = await _sagRateStepFactor(device, iso(now));", "a"],
  ["m8 πυρήνας: ώρα χωρίς βήμα", "Math.min(60, _h1v * (_rateStep ? _rateStep.factor : 1));", "Math.min(60, _h1v);", "c"],
  ["m9 πυρήνας: 24ω χωρίς βήμα", "value: Number(totalRain[0].value) * _rateStep.factor }];", "value: Number(totalRain[0].value) }];", "c"],
  ["m10 διπλές εγγραφές μετρούν", "if (d > 0.5) D.push(d);", "D.push(d);", "both"],
  ["m11 metadata χωρίς βήμα", "    }, (res.step_factor != null) ? { step_min: res.step_min, step_factor: res.step_factor } : {}, extra || {}),", "    }, extra || {}),", "a"],
];
let k = 0;
for (const [n, a, b, where] of MUT) {
  const inA = AN.includes(a), inC = CORE.includes(a);
  if ((where === "a" && !inA) || (where === "c" && !inC) || (where === "both" && !(inA && inC))) { console.log("ΑΝΕΦΑΡΜΟΣΤΗ " + n); process.exit(1); }
  const sa = (where === "a" || where === "both") ? AN.replace(a, b) : AN;
  const sc = (where === "c" || where === "both") ? CORE.replace(a, b) : CORE;
  // «both»: μεταλλάσσεται ΜΟΝΟ η ανάλυση και μετά ΜΟΝΟ ο πυρήνας — η καθεμία πρέπει να πιαστεί
  const variants = where === "both" ? [[sa, CORE], [AN, sc]] : [[sa, sc]];
  let killed = 0, why = "";
  for (const [x, y] of variants) { let r; try { r = await run(x, y); } catch (e) { r = ["εξαίρεση: " + e.message]; } if (r.length) { killed++; why = r[0]; } }
  if (killed === variants.length) { k++; console.log("  σκοτώθηκε " + n + " <- " + why.slice(0, 110)); } else console.log("  ΕΠΕΖΗΣΕ    " + n + " (" + killed + "/" + variants.length + ")");
}
console.log("ΜΕΤΑΛΛΑΞΕΙΣ " + k + "/" + MUT.length);
process.exit(k === MUT.length ? 0 : 1);
