// Ελεγκτής T-LEAFBAND-01: σκιώδης δείκτης «ζώνη 10–15 % + βραδινή διαβροχή» σε καλυμμένους αγρούς — πυρήνας v50.204 (ΠΡΟΕΤΟΙΜΑΣΙΑ).
// Χρήση: node analysis/test/leafband_check.mjs --prep=<προετοιμασμένος πυρήνας> [<ωριαίο.json>:<crop>:<covered 0|1>:<οροφή RH ή 0> …]
// Η βάση είναι το analysis/runPerTich.js του αποθετηρίου, εκτός αν δοθεί --base=<αρχείο> (από 25/12 το αποθετήριο είναι ο v50.204· βάση: git show 59162a6:analysis/runPerTich.js). Τα ωριαία αρχεία τα φτιάχνει το export_to_hourly.py.
// Ελέγχει: (Α) η αλλαγή είναι μόνο προσθήκες + η γραμμή έκδοσης, (Κ) τους κανόνες των καθαρών συναρτήσεων,
// (Σ) σε πραγματικές ώρες ΚΑΘΕ δείκτης του πυρήνα μένει ίδιος και προστίθεται μόνο ο leaf_band_shadow, μόνο σε καλυμμένο,
// (Δ) ο σκιώδης μετρητής συμφωνεί ώρα προς ώρα με την παραλλαγή Α της δοκιμής εκτός συστήματος, (Μ) κάθε σκόπιμη βλάβη πιάνεται.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url));
const KPATH = path.join(here, "..", "runPerTich.js");
const ARGS = process.argv.slice(2), PARG = ARGS.find(a => a.startsWith("--prep="));
if (!PARG) { console.log("λείπει --prep=<προετοιμασμένος πυρήνας>"); process.exit(2); }
const BARG = ARGS.find(a => a.startsWith("--base="));   // μετά το ανέβασμα: --base=<πυρήνας v50.203 από το git (commit 59162a6)>
const BASE = fs.readFileSync(BARG ? BARG.slice(7) : KPATH, "utf8").replace(/\r\n/g, "\n");
const PRAW = fs.readFileSync(PARG.slice(7)), PREP = PRAW.toString("utf8").replace(/\r\n/g, "\n");
const FILES = ARGS.filter(a => !a.startsWith("--")).map(a => { const p = a.split(":"); const covered = p[p.length - 2] === "1", ceil = Number(p[p.length - 1]) || null; const crop = p[p.length - 4] + ":" + p[p.length - 3]; return { file: p.slice(0, p.length - 4).join(":"), crop, covered, ceil }; });
const req = createRequire(KPATH);
function load(core) {
  const shim = (m) => (m === "@tago-io/sdk" ? req("./test/sdk-mock.js") : req(m));
  const tail = "\nreturn { calculate_InfectionHours, calculate_FIR, getPathogenMessages, _sagPathogenCases, SAG_KERNEL_VERSION, PATHOGEN_PROFILE,"
    + " LB: (typeof _SAG_LB !== 'undefined') ? { C: _SAG_LB, parse: _sagLeafBandParse, frac: _sagLeafBandFrac, next: _sagLeafBandNext, ew: _sagLeafBandEw, ring: (typeof _sagLeafBandRing !== 'undefined') ? _sagLeafBandRing : null } : null,"
    + " setTick: (v) => { try { _SAG_TICK_MIN = v; } catch (e) {} }, setCovered: (v) => { try { _SAG_COVERED_ACTIVE = !!v; } catch (e) {} } };";
  return new Function("require", "module", "exports", "process", "console", "__dirname", "__filename", core + tail)(
    shim, { exports: {} }, {}, { env: { RPERTICH_TEST_MODE: "true" }, exit() {}, on() {} }, { log() {}, warn() {}, error() {} }, path.dirname(KPATH), KPATH);
}
let fails = 0, passes = 0;
const ok = (c, name, extra) => { if (c) passes++; else { fails++; console.log("  ✗ " + name + (extra ? " — " + extra : "")); } return !!c; };
const sub = (s, a, b) => { if (s.split(a).length !== 2) throw new Error("όχι ακριβώς 1: " + a.slice(0, 60)); return s.replace(a, b); };
const dp = (T, H) => { const a = 17.62, b = 243.12, g = Math.log(Math.max(1, Math.min(100, H)) / 100) + a * T / (b + T); return b * g / (a - g); };
// Ίδιος βρόχος με το analysis/test/downy_field_replay.mjs· επιστρέφει ΟΛΟΥΣ τους δείκτες κάθε ώρας.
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
const VAR = "leaf_band_shadow";
const noLB = (ih) => JSON.stringify(ih.filter(x => x.variable !== VAR));
const getLB = (ih) => { const x = ih.find(y => y.variable === VAR); return x ? JSON.parse(x.value) : null; };
const ADD = "(conditionsOk ? parseFloat((prevCount + _sagTickHours()).toFixed(1)) : 0);";
function variantA(src0) {   // η παραλλαγή Α του replay_band.mjs, αυτούσια
  // Μόνο η ΚΥΡΙΑ κρίση υγρού φύλλου περνά από το περιτύλιγμα· ο έλεγχος διαφωνίας αισθητήρα–αέρα μένει όπως είναι.
  let s = sub(src0, "function _sagLeafWetness(o) {", "function _sagLeafWetnessA(o) {\n  const r = _sagLeafWetness(o); const x = (o && o.leafMoisture !== null && o.leafMoisture !== undefined && o.leafMoisture !== '') ? Number(o.leafMoisture) : NaN;\n"
    + "  if (!r.wet && x > 10 && x <= 15) { const b = (x - 10) / 5; return { wet: true, weight: 0.125 * b, source: 'sensor', confidence: 'LOW', lm: r.lm, band: b }; }\n  return r;\n}\nfunction _sagLeafWetness(o) {");
  s = sub(s, "const _lws = _sagLeafWetness({", "const _lws = _sagLeafWetnessA({");
  s = sub(s, "const leafIsWet = _lws.wet;", "const leafIsWet = _lws.wet; const __band = (typeof _lws.band === 'number') ? _lws.band : null;");
  return sub(s, ADD, "(conditionsOk ? parseFloat((prevCount + _sagTickHours() * (__band === null ? 1 : __band)).toFixed(2)) : 0);");
}

// ── Α · μόνο προσθήκες ──────────────────────────────────────────────────────────────────────────────
console.log("Α · η αλλαγή είναι μόνο προσθήκες");
{
  const b = BASE.split("\n"), p = PREP.split("\n"); let j = 0; const miss = [];
  for (const line of b) { let k = j; while (k < p.length && p[k] !== line) k++; if (k < p.length) j = k + 1; else miss.push(line); }
  ok(miss.length === 1 && miss[0].startsWith("const SAG_KERNEL_VERSION = 'v50.203"), "Α1 λείπει από τη βάση μόνο η γραμμή έκδοσης", "λείπουν " + miss.length);
  ok(p.length - b.length === 89, "Α2 89 γραμμές παραπάνω", String(p.length - b.length));
  ok(PRAW.toString("utf8").split("\r\n").length === p.length && !PRAW.toString("utf8").replace(/\r\n/g, "").includes("\n") && !PRAW.slice(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])), "Α3 καθαρό CRLF χωρίς BOM");
  ok(/const _SAG_LWS_WET        = 15;/.test(PREP), "Α4 το όριο υγρού φύλλου μένει 15");
  ok(PREP.split(VAR).length - 1 === 3, "Α5 το όνομα του δείκτη εμφανίζεται 3 φορές (σχόλια και σταθερά)", String(PREP.split(VAR).length - 1));
}
const KB = load(BASE), KP = load(PREP);
ok(KB.LB === null && KP.LB !== null && /^v50\.204/.test(KP.SAG_KERNEL_VERSION), "Α6 έκδοση v50.204 και συναρτήσεις μόνο στον προετοιμασμένο");

// ── Κ · κανόνες ─────────────────────────────────────────────────────────────────────────────────────
console.log("Κ · κανόνες");
function rules(L, tag = "") {
  const r = []; const t = (c, n) => r.push([c, tag + n]);
  t(L.frac(10, false) === null && L.frac(9.9, false) === null, "Κ1 έως 10 % εκτός ζώνης");
  t(Math.abs(L.frac(12, false) - 0.4) < 1e-9 && Math.abs(L.frac(15, false) - 1) < 1e-9 && Math.abs(L.frac(10.5, false) - 0.1) < 1e-9, "Κ2 κλάσμα (κάλυψη − 10)/5");
  t(L.frac(15.1, false) === null && L.frac(40, false) === null, "Κ3 πάνω από 15 % εκτός ζώνης");
  t(L.frac(12, true) === null, "Κ4 ώρα που ο πυρήνας έκρινε υγρή δεν είναι ζώνη");
  t(L.frac(null, false) === null && L.frac("", false) === null && L.frac(undefined, false) === null, "Κ5 χωρίς μέτρηση όχι ζώνη");
  const o = { lfHere: false, lfOk: false, frozen: false, rainInhibit: false, frac: null, bandOk: false, conditionsOk: false, tick: 1 };
  t(L.next(5, Object.assign({}, o, { conditionsOk: true })) === 6 && L.next(5, o) === 0, "Κ6 εκτός ζώνης όπως ο κανονικός μετρητής");
  t(L.next(5, Object.assign({}, o, { frac: 0.4, bandOk: true })) === 5.4, "Κ7 ώρα ζώνης προσθέτει το κλάσμα");
  t(L.next(5, Object.assign({}, o, { frac: 0.4, bandOk: false })) === 0, "Κ8 ώρα ζώνης με ακατάλληλη θερμοκρασία ή εποχή μηδενίζει");
  t(L.next(5, Object.assign({}, o, { frac: 0.4, bandOk: true, frozen: true })) === 5, "Κ9 παγωμένη μέτρηση: ο μετρητής μένει");
  t(L.next(5, Object.assign({}, o, { frac: 0.4, bandOk: true, rainInhibit: true })) === 0, "Κ10 αναστολή βροχής προηγείται");
  t(L.next(5, Object.assign({}, o, { lfHere: true, lfOk: true })) === 6 && L.next(5, Object.assign({}, o, { lfHere: true })) === 0, "Κ11 εφεδρεία θερμοκρασίας φύλλου όπως ο κανονικός");
  t(L.next(5, Object.assign({}, o, { frac: 0.4, bandOk: true, tick: 0.5 })) === 5.2, "Κ12 κλάσμα επί πραγματικές ώρες παλμού");
  // βραδινή διαβροχή — Δεκέμβριος, ώρα Ελλάδας = UTC+2
  const U = (d, h) => Date.UTC(2026, 11, d, h - 2, 30), tz = "Europe/Athens";
  const x = (d, h, now, prev, e = {}) => Object.assign({ now: U(d, h), hour: h, tz, lmNow: now, lmPrev: prev, leafTemp: 20, dp: 12, rain: false }, e);
  let s = L.ew(null, x(10, 19, 40, 8));
  t(s.o === U(10, 19) && s.on === 0, "Κ13 απότομη άνοδος στις 19:00 ανοίγει επεισόδιο χωρίς σημαία");
  s = L.ew(s, x(10, 23, 30, 35)); s = L.ew(s, x(11, 1, 28, 30));
  t(s.on === 0 && s.o === U(10, 19), "Κ14 πριν τις 02:00 καμία σημαία");
  s = L.ew(s, x(11, 2, 25, 28));
  t(s.on === 1 && s.n === "2026-12-10", "Κ15 υγρό ως τις 02:00: σημαία με νύχτα την ημέρα έναρξης");
  t(L.ew(s, x(11, 3, 14, 25)).o === null && L.ew(s, x(11, 3, 14, 25)).on === 0 && L.ew(s, x(11, 3, 14, 25)).n === "2026-12-10", "Κ16 στέγνωμα κλείνει το επεισόδιο, η τελευταία νύχτα μένει");
  t(L.ew(null, x(10, 15, 40, 8)).o === null, "Κ17 άνοδος πριν τις 17:00 δεν μετρά");
  t(L.ew(null, x(10, 19, 40, 32)).o === null, "Κ18 άνοδος κάτω από 10 μονάδες δεν μετρά");
  t(L.ew(null, x(10, 19, 40, 8, { leafTemp: 13 })).o === null, "Κ19 κοντά στο σημείο δρόσου δεν είναι απότομη διαβροχή");
  t(L.ew(null, x(10, 19, 40, 8, { rain: true })).o === null, "Κ20 με βροχή δεν μετρά");
  t(L.ew({ o: U(10, 19), n: null }, x(11, 2, NaN, 30)).o === U(10, 19) && L.ew({ o: U(10, 19), n: null }, x(11, 2, NaN, 30)).on === 0, "Κ21 χωρίς μέτρηση η κατάσταση μένει, χωρίς σημαία");
  t(L.ew({ o: U(9, 19), n: "2026-12-09" }, x(11, 2, 30, 30)).on === 0, "Κ22 επεισόδιο παλαιότερο από 18 ώρες δεν ξανασημαίνει");
  t(L.ew({ o: U(9, 19), n: "2026-12-09" }, x(10, 20, 60, 30)).o === U(10, 20), "Κ23 νέα απότομη άνοδος μετά από 18 ώρες ανοίγει νέο επεισόδιο");
  t(L.parse('{"v":1,"c":{"a":2}}').c.a === 2 && L.parse("σκουπίδια") === null && L.parse(null) === null && L.parse('{"v":2}') === null, "Κ24 ανάγνωση κατάστασης: άκυρη = καμία");
  // σκιώδης δακτύλιος διαφωνίας
  const R = L.ring || (() => []);
  t(JSON.stringify(R(null, "12-10", true, 8, 1)) === '[["12-10",1]]' && JSON.stringify(R("σκουπίδια", "12-10", false, 8, 1)) === '[["12-10",0]]', "Κ25 νέα νύχτα ανοίγει εγγραφή· ώρα διαφωνίας με ένδειξη έως 10 % μετρά");
  t(JSON.stringify(R([["12-10", 2]], "12-10", true, 12, 1)) === '[["12-10",2]]' && JSON.stringify(R([["12-10", 2]], "12-10", true, 10.1, 1)) === '[["12-10",2]]', "Κ26 ώρα διαφωνίας με ένδειξη πάνω από 10 % ΔΕΝ μετρά");
  t(JSON.stringify(R([["12-10", 2]], "12-10", true, 10, 0.5)) === '[["12-10",2.5]]' && JSON.stringify(R([["12-10", 2]], "12-10", false, 3, 1)) === '[["12-10",2]]', "Κ27 ακριβώς 10 % μετρά, με πραγματικές ώρες παλμού· ώρα χωρίς διαφωνία δεν μετρά");
  { const many = []; for (let i = 1; i <= 12; i++) many.push(["11-" + String(i).padStart(2, "0"), i]); const o2 = R(many, "11-13", false, 3, 1);
    t(o2.length === 10 && o2[9][0] === "11-13" && o2[0][0] === "11-04" && many.length === 12 && many[11][1] === 12, "Κ28 κρατά τις 10 τελευταίες νύχτες και δεν πειράζει την είσοδο"); }
  t(JSON.stringify(R('[["12-09",4]]', "12-10", true, 2, 1)) === '[["12-09",4],["12-10",1]]', "Κ29 διαβάζει την κατάσταση και ως κείμενο JSON");
  return r;
}
for (const [c, n] of rules(KP.LB)) ok(c, n);

// ── Σ + Δ · πραγματικές ώρες ────────────────────────────────────────────────────────────────────────
const KA = FILES.length ? load(variantA(BASE)) : null;
for (const F of FILES) {
  const fx = JSON.parse(fs.readFileSync(F.file, "utf8")), tag = path.basename(F.file) + (F.covered ? " (καλυμμένο)" : " (ακάλυπτο)");
  console.log("Σ · " + tag + " · " + fx.rows.length + " ώρες");
  const rb = run(KB, fx, F), rp = run(KP, fx, F);
  let same = 0, diff = 0, withLB = 0, baseLB = 0, restDiff = 0, band = 0, ewNights = {};
  for (let i = 0; i < rb.length; i++) {
    if (noLB(rp[i].ih) === JSON.stringify(rb[i].ih)) same++; else diff++;
    if (rp[i].rest !== rb[i].rest) restDiff++;
    if (rb[i].ih.some(x => x.variable === VAR)) baseLB++;
    const lb = getLB(rp[i].ih); if (lb) { withLB++; if (lb.f !== null) band++; if (lb.ew && lb.ew.on) ewNights[lb.ew.n] = 1; }
  }
  ok(rb.length === rp.length && rb.length > 1000, "Σ1 ίδιος αριθμός ωρών", rb.length + " / " + rp.length);
  ok(diff === 0, "Σ2 κάθε δείκτης ωρών μόλυνσης ίδιος με τη βάση σε κάθε ώρα", diff + " ώρες διαφέρουν");
  ok(restDiff === 0, "Σ3 FIR, μηνύματα και υποθέσεις ίδια σε κάθε ώρα", restDiff + " ώρες διαφέρουν");
  ok(baseLB === 0, "Σ4 η βάση δεν γράφει τον δείκτη");
  if (F.covered) {
    ok(withLB > 0.9 * rb.length, "Σ5 ο δείκτης γράφεται στις ώρες του καλυμμένου", withLB + " από " + rb.length);
    const ra = run(KA, fx, F); let cmp = 0, bad = 0, worst = 0;
    for (let i = 0; i < rp.length; i++) {
      const lb = getLB(rp[i].ih); if (!lb) continue;
      for (const [k, v] of Object.entries(lb.c || {})) {
        const a = ra[i].ih.find(x => x.variable === "infection_hours_counter_" + k); if (!a) continue;
        cmp++; const d = Math.abs(Number(a.value) - v); if (d > 0.051) { bad++; worst = Math.max(worst, d); }
      }
    }
    ok(cmp > 1000 && bad === 0, "Δ1 σκιώδης μετρητής = παραλλαγή Α ώρα προς ώρα", cmp + " συγκρίσεις, " + bad + " διαφέρουν (μέγιστη " + worst.toFixed(2) + ")");
    // Δ2 · σκιώδης δακτύλιος: αυξάνει ΑΚΡΙΒΩΣ όταν αυξάνει ο κανονικός και η ένδειξη της ώρας είναι έως 10 %
    { const ringOf = (ih) => { const x = ih.find(y => y.variable === "leaf_disagree_ring"); const m = {}; try { for (const e of JSON.parse(x ? x.value : "[]")) m[e[0]] = e[1]; } catch (e) {} return m; };
      // Ο κανόνας κρίνει τον άνω διάμεσο της ώρας (leaf_moisture_hour_med, v50.194)· η επανάληψη δεν τον δίνει, άρα ο πυρήνας
      // κρίνει εδώ την τελευταία μέτρηση της ώρας (LL) και, όταν λείπει, το μέγιστο (LX) — ό,τι βάζει ο βρόχος στο leaf_moisture.
      const judged = {}; for (const r of fx.rows) judged[Date.parse(r.d + "T" + String(r.h).padStart(2, "0") + ":30:00Z") - 2 * 36e5] = Number.isFinite(r.LL) ? r.LL : r.LX;
      let pr = {}, ps = {}, n2 = 0, bad2 = 0, realH = 0, shH = 0, actR = 0, actS = 0, over = 0;
      for (let i = 0; i < rp.length; i++) {
        const lb = getLB(rp[i].ih); const cr = ringOf(rp[i].ih), cs = {}; for (const e of ((lb && lb.dr) || [])) cs[e[0]] = e[1];
        const incR = Object.keys(cr).some(k => (cr[k] || 0) > (pr[k] || 0)), incS = Object.keys(cs).some(k => (cs[k] || 0) > (ps[k] || 0));
        if (incR) realH++; if (incS) shH++;
        if (lb) { n2++; if (incS !== (incR && !(judged[rp[i].t] > 10))) bad2++; if (lb.da) actS++; for (const k of Object.keys(cs)) if (cs[k] > (cr[k] || 0) + 1e-9) over++; }
        if (rp[i].ih.some(y => y.variable === "leaf_sensor_disagrees")) actR++;
        pr = cr; ps = cs;
      }
      ok(n2 > 1000 && bad2 === 0, "Δ2 σκιώδης δακτύλιος αυξάνει μόνο σε ώρα διαφωνίας με ένδειξη έως 10 %", n2 + " ώρες, " + bad2 + " διαφέρουν");
      ok(over === 0 && shH <= realH, "Δ3 ο σκιώδης δακτύλιος δεν ξεπερνά ποτέ τον κανονικό", over + " υπερβάσεις");
      console.log("    ώρες διαφωνίας: κανονικός " + realH + " · σκιώδης " + shH + " · ώρες με ενεργή σημαία: κανονική " + actR + " · σκιώδης " + actS + " (από " + rp.length + ")"); }
    const byM = {}; for (const n of Object.keys(ewNights)) byM[n.slice(5, 7)] = (byM[n.slice(5, 7)] || 0) + 1;
    console.log("    ώρες στη ζώνη 10–15 %: " + band + " · νύχτες με βραδινή διαβροχή ανά μήνα: " + JSON.stringify(byM));
  } else ok(withLB === 0, "Σ5 σε ακάλυπτο αγρό ο δείκτης δεν γράφεται ποτέ", String(withLB));
}

// ── Μ · σκόπιμες βλάβες ─────────────────────────────────────────────────────────────────────────────
console.log("Μ · σκόπιμες βλάβες");
const MUT = [
  ["m1 κάτω άκρο 12 αντί 10", "VAR: 'leaf_band_shadow', LO: 10,", "VAR: 'leaf_band_shadow', LO: 12,"],
  ["m2 η ζώνη φτάνει ως 50", "!(x <= _SAG_LWS_WET)) return null;", "!(x <= _SAG_LWS_HIGH)) return null;"],
  ["m3 ώρα ζώνης μετρά ολόκληρη", "r2(b + o.tick * o.frac)", "r2(b + o.tick)"],
  ["m4 ώρα ζώνης δεν μηδενίζει ποτέ", "return o.bandOk ? r2(b + o.tick * o.frac) : 0;", "return o.bandOk ? r2(b + o.tick * o.frac) : b;"],
  ["m5 το πάγωμα αγνοείται", "  if (o.frozen) return b;\n", ""],
  ["m6 βραδινή από τις 12:00", "EW_H0: 17,", "EW_H0: 12,"],
  ["m7 βραδινή χωρίς έλεγχο σημείου δρόσου", " && (x.leafTemp - x.dp) > C.EW_DT;", ";"],
  ["m8 σημαία πριν τις 02:00", "EW_END0: 2,", "EW_END0: 0,"],
  ["m9 υγρή ώρα του πυρήνα λογίζεται ζώνη", "if (wet || !Number.isFinite(x)", "if (!Number.isFinite(x)"],
  ["m10 το στέγνωμα δεν κλείνει το επεισόδιο", "{ st.o = null; return st; }", "{ return st; }"],
  ["m12 η ζώνη μετρά ως στεγνό και στον σκιώδη δακτύλιο", "if (disHour && !(Number(lm) > _SAG_LB.LO)) last[1]", "if (disHour) last[1]"],
  ["m13 ο σκιώδης δακτύλιος μετρά κάθε ώρα", "if (disHour && !(Number(lm) > _SAG_LB.LO)) last[1]", "if (!(Number(lm) > _SAG_LB.LO)) last[1]"],
  ["m14 ο σκιώδης δακτύλιος κρατά 3 νύχτες", "  return r.slice(-_SAG_LDIS_NIGHTS);\n}\n// Κατάσταση βραδινής", "  return r.slice(-3);\n}\n// Κατάσταση βραδινής"],
  ["m15 ο σκιώδης δακτύλιος αλλάζει την είσοδό του", "const r = _sagLeafDisRing(prev).map((e) => [e[0], Number(e[1])]);\n  let last = r[r.length - 1];\n  if (!last || last[0] !== nk) { last = [nk, 0]; r.push(last); }\n  if (disHour &&", "const r = Array.isArray(prev) ? prev : _sagLeafDisRing(prev);\n  let last = r[r.length - 1];\n  if (!last || last[0] !== nk) { last = [nk, 0]; r.push(last); }\n  if (disHour &&"],
];
for (const [name, a, b] of MUT) {
  let killed = false;
  try { const L = load(sub(PREP, a, b)).LB; killed = rules(L).some(([c]) => !c); } catch (e) { killed = true; }
  ok(killed, name + " πιάνεται");
}
// βλάβη καλωδίωσης: αν ο σκιώδης κλάδος έγραφε στον ΚΑΝΟΝΙΚΟ μετρητή, ο Σ2 πρέπει να το δει
if (FILES.some(f => f.covered)) {
  const F = FILES.find(f => f.covered), fx = JSON.parse(fs.readFileSync(F.file, "utf8"));
  const bad = load(sub(PREP, "        _lbC[pathogenKey] = _sagLeafBandNext(", "        indicators[indicators.length - 2].value = _lbC[pathogenKey] = _sagLeafBandNext("));
  const rb = run(KB, fx, Object.assign({ limit: 2500 }, F)), rx = run(bad, fx, Object.assign({ limit: 2500 }, F));
  ok(rb.some((r, i) => noLB(rx[i].ih) !== JSON.stringify(r.ih)), "m11 σκιώδης τιμή στον κανονικό μετρητή πιάνεται από τον Σ2");
}
console.log("\n" + (fails ? "ΑΠΟΤΥΧΙΑ: " + fails : "ΟΛΑ ΠΡΑΣΙΝΑ") + " · " + passes + " έλεγχοι πέρασαν" + (FILES.length ? "" : " · χωρίς ωριαία αρχεία οι Σ, Δ και m11 παραλείφθηκαν"));
process.exit(fails ? 1 : 0);
