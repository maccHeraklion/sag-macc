// T-SOILCAL-CF-01 · ΤΟΠΙΚΑ, καμία κλήση δικτύου. Τρέχει τις ΙΔΙΕΣ συναρτήσεις του πυρήνα με και χωρίς soilcal_state.
// Χρήση: node soilcal_counterfactual_local_2026-12-23.js <runPerTich.js> <cf_data.json> <cs_data.json>
// Τα δύο json βγαίνουν από την κονσόλα των probe (δεν μπαίνουν στο αποθετήριο).
const fs = require('fs');
const [kpath, cfpath, cspath] = process.argv.slice(2);
let src = fs.readFileSync(kpath, 'utf8');
// Μόνο στο αντίγραφο μνήμης: η ETc της κάρτας δίνεται από έξω (η εγγραφή δεν κρατά τις θερμοκρασίες 24ώρου).
const HOOK = "const _p56 = _sagFao56P(parameters?.cultivation_type, ETc);";
if (src.split(HOOK).length !== 2) throw new Error('δεν βρέθηκε το σημείο ETc');
src = src.replace(HOOK, "const _p56 = _sagFao56P(parameters?.cultivation_type, (globalThis.__ETC != null ? globalThis.__ETC : ETc));");
const dummy = new Proxy(function () { return dummy; }, { get: (t, p) => p === Symbol.toPrimitive ? () => 0 : (p === 'prototype' ? t.prototype : dummy), apply: () => dummy, construct: () => dummy });
const req = (n) => (['zlib', 'crypto', 'https', 'http', 'util'].includes(n)) ? require(n) : dummy;
const mod = { exports: {} };
const fake = { env: {}, on() {}, once() {}, exit() {}, nextTick: process.nextTick, memoryUsage: process.memoryUsage, hrtime: process.hrtime };
const K = new Function('require', 'module', 'exports', 'process', 'console',
  src + "\n;return {computeSoilMoistureLimits, calculate_IrrigationVolume, setCovered:(v)=>{_SAG_COVERED_ACTIVE=v;}, setDepth:(p)=>{_SAG_DEPTH1_ACTIVE=_sagDepth1Of(p);_SAG_DEPTH1_PORT=_sagDepth1PortOf(p);_SAG_SUBSTRATE_ACTIVE=_sagSubstrateOf(p);}};")(req, mod, mod.exports, fake, { log() {}, warn() {}, error() {} });
const cf = JSON.parse(fs.readFileSync(cfpath, 'utf8')), cs = JSON.parse(fs.readFileSync(cspath, 'utf8'));
const ETC = Number(process.env.CF_ETC || 1.1); // χειμερινή ETc όπως στα αποθηκευμένα δείγματα (0,6–1,45 mm/ημ.)
const num = (x) => Number(x).toLocaleString('el-GR', { maximumFractionDigits: 2 });
function run(p, rz, cal, etc) {
  globalThis.__ETC = etc;
  const data = { soil_moisture1: [{ value: rz }], soil_moisture2: [{ value: rz }], air_temperature_max: [{ value: 18 }], air_temperature_min: [{ value: 10 }], air_temperature_avg: [{ value: 14 }] };
  if (cal) data.soilcal_state = [{ value: JSON.stringify(cal) }];
  const m = { data, timezone: 'Europe/Athens', now: new Date() };
  K.setCovered(!!p.covered_cultivation); K.setDepth(p);
  const lim = K.computeSoilMoistureLimits(p, null, m);
  const out = K.calculate_IrrigationVolume(true, m, [{ variable: 'ipsi_stress_type', value: 'NORMAL' }], p) || [];
  const g = (k) => (out.find((x) => x.variable === k) || {}).value;
  return { lim, msg: g('irrigation_message'), L: g('grossIrrigationLiters'), h: g('irrigationDurationHours'), start: g('irrigation_start_moisture') };
}
for (const id of Object.keys(cs)) {
  const c = JSON.parse(cs[id].CFG);
  const crop = c.crops[0] || {};
  const p = Object.assign({}, c.root, crop, { area: Number(crop.area_m2) > 0 ? Number(crop.area_m2) : c.root.area, plants: crop.plants });
  const cal = cf[id].HEAD.cs;
  const ser = cs[id].SER.split(';').filter(Boolean).map((x) => x.split(','));
  console.log('\n===== ' + id + ' · ' + crop.cultivation_type);
  // Έλεγχος αναπαραγωγής: δοκίμασε τα στάδια ώσπου να βγουν τα ζωντανά όρια.
  const nowS = ser[0];
  const stages = [undefined, 'initial', 'vegetative', 'flowering', 'fruit_set', 'fruit_development', 'maturation', 'ripening', 'full_canopy', 'germination', 'transplantation', 'development', 'mid_season', 'late_season', 'harvest'];
  let stage = null;
  for (const s of stages) { const r = run(Object.assign({}, p, { stage: s }), Number(nowS[1]), cal, null); if (r.lim.ok && Math.abs(r.lim.real_lower_limit - Number(nowS[2])) < 0.015 && Math.abs(r.lim.real_upper_limit - Number(nowS[3])) < 0.015) { stage = s; break; } }
  console.log('στάδιο που αναπαράγει τα ζωντανά όρια:', stage === null ? 'ΚΑΝΕΝΑ' : String(stage));
  const pp = Object.assign({}, p, { stage: stage === null ? undefined : stage });
  const A = run(pp, Number(nowS[1]), cal, ETC), B = run(pp, Number(nowS[1]), null, ETC);
  for (const [t, r] of [['ΣΗΜΕΡΑ (με βαθμονόμηση)', A], ['ΧΩΡΙΣ βαθμονόμηση', B]]) console.log(t.padEnd(26), 'όρια', num(r.lim.real_lower_limit), '–', num(r.lim.real_upper_limit), r.lim.source, '| υγρασία', num(nowS[1]), '|', r.msg, '| λίτρα', num(r.L), '| ώρες', num(r.h || 0), '| έναρξη', num(r.start), '| περιορ.', r.lim.cal ? r.lim.cal.like : '-');
  console.log('ζωντανή κάρτα: όρια', nowS[2], '–', nowS[3], 'μήνυμα', nowS[5], 'λίτρα', nowS[6]);
  // Αναπαραγωγή ιστορικών δειγμάτων με όρια πίνακα (ελέγχει τα λίτρα).
  const tab = ser.filter((x) => x[4] === 'T' && x[5] === 'A');
  let ok = 0, worst = 0;
  for (const x of tab) { const r = run(pp, Number(x[1]), null, Number(x[8]) || null); const d = Math.abs(r.L - Number(x[6])) / Number(x[6]); worst = Math.max(worst, d); if (d < 0.02) ok++; }
  console.log('αναπαραγωγή ιστορικών λίτρων (όρια πίνακα):', ok + '/' + tab.length, 'εντός 2 %, μέγιστη απόκλιση', num(worst * 100) + ' %');
  // Το ίδιο 30ήμερο, όλα τα δείγματα, χωρίς βαθμονόμηση.
  const firstC = ser.filter((x) => x[4] === 'C').map((x) => x[0]).sort()[0];
  const inCal = ser.filter((x) => x[4] === 'C');
  const res = inCal.map((x) => run(pp, Number(x[1]), null, ETC));
  const due = res.filter((r) => /^Απαιτείται/.test(r.msg || ''));
  const L = due.map((r) => r.L).sort((a, b) => a - b);
  console.log('από ' + firstC + ' (ώρα UTC) με βαθμονόμηση:', inCal.length, 'δείγματα ·', inCal.filter((x) => x[5] === 'A').length, '«Απαιτείται» ζωντανά · χωρίς βαθμονόμηση «Απαιτείται» σε', due.length, L.length ? ('· λίτρα ' + num(L[0]) + ' – ' + num(L[L.length - 1]) + ', διάμεσος ' + num(L[Math.floor(L.length / 2)])) : '');
  const rz = inCal.map((x) => Number(x[1])); console.log('υγρασία σε αυτό το διάστημα', num(Math.min(...rz)), '–', num(Math.max(...rz)));
}
