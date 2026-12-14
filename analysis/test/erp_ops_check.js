// T-ERP-OPS-01 (14/12/2026, Κώστας, Βήμα 5): Εγκαταστάσεις, Εποπτεία στόλου και Πύλες του ERP μέσα στο TagoIO.
// Εγκαταστάσεις: όργανα από subs_chunk, υγεία/αιτία από fleet_field, χωρίς το πλασματικό «+ Νέα εγκατάσταση».
// Εποπτεία: φίλτρο κατάστασης, πελάτης, κλικ → εγκατάσταση. Πύλες: gateway_row/gateway_summary (νεότερη ομάδα μόνο).
// Εκτέλεση: node analysis/test/erp_ops_check.js  (συνθετικά δεδομένα, δεν καλεί το TagoIO)
const fs = require('fs');
const SRC = fs.readFileSync(__dirname + '/../../reports/demo/kentro_diaxeirisis_demo.html', 'utf8').match(/<script>([\s\S]*)<\/script>/)[1].replace('"use strict";', '');
const F = (i, n, x) => Object.assign({ k: 'f', i: i.repeat(12), n, c: 'c1', s: 'active', e: '2027-06-01', cat: 'field', sg: [['lse01', 2, 3, 3], ['s2120', 1, 8, 8]] }, x || {});
const fl = (i, st, sev, g, grp, tm) => ({ variable: 'fleet_field', group: grp || 'R2', time: tm || '2026-12-14T09:00:00Z', metadata: { severity: sev, state: st, text: JSON.stringify({ i: i.repeat(6), f: 'Αγρός ' + i, g, d: ['x', 'y'] }) } });
const gw = (id, color, age, grp) => ({ variable: 'gateway_row', value: id, group: grp, time: '2026-12-14T09:50:00Z', metadata: { color, age_h: age, sensors: 2, state: 'x', location: { lat: 35.1, lng: 25.2 }, fields: [{ f: 'Αγρός a', k: 2, s: ['s1'], silent: color === 'red' ? ['s2'] : [] }] } });
const rows = [
  { variable: 'subs_summary', group: 'G', time: '2026-12-14T09:00:00Z', metadata: { parts: 1 } },
  { variable: 'subs_chunk', group: 'G', metadata: { part: 0, parts: 1, items: [{ k: 'c', i: 'c1', n: 'Πελάτης Α' },
    F('a', 'Αγρός a'), F('b', 'Αγρός b', { cat: 'landscape' }), F('d', 'Αγρός d'), F('t', 'Δοκιμές', { tst: 1 })] } },
  fl('a', 'ΕΠΙΣΚΕΨΗ', 3, ['σιωπηλό lse01']), fl('b', 'ΓΡΑΦΕΙΟ', 1, ['χωρίς καλλιέργεια']), fl('d', 'ΕΝΤΑΞΕΙ', 0, []),
  fl('d', 'ΕΠΙΣΚΕΨΗ', 3, ['παλιό'], 'R1', '2026-12-13T09:00:00Z'), fl('e', 'ΕΠΙΣΚΕΨΗ', 3, ['καταργημένος'], 'R1', '2026-12-13T09:00:00Z'),
  { variable: 'gateway_summary', group: 'GW2', time: '2026-12-14T09:50:00Z', metadata: { alive: 1, suspect: 1, dead: 1, sensors_seen: 62, sensors_total: 139 } },
  { variable: 'gateway_summary', group: 'GW1', time: '2026-12-14T08:50:00Z', metadata: { alive: 9, suspect: 0, dead: 0 } },
  gw('GREEN001', 'green', 0.2, 'GW2'), gw('ORANGE01', 'orange', 30, 'GW2'), gw('RED00001', 'red', 200, 'GW2'), gw('OLDGW001', 'green', 0.1, 'GW1'),
];
let bad = 0;
const ok = (name, cond, extra) => { console.log((cond ? 'ok  ' : 'ΛΑΘΟΣ ') + name + (cond || extra === undefined ? '' : ' · ' + extra)); if (!cond) bad++; };
async function run(src, inTago = true) {
  const el = () => ({ innerHTML: '', textContent: '', value: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, style: {}, dataset: {} });
  const EE = {}, sent = [], opened = [];
  global.document = { querySelector: (s) => EE[s] || (EE[s] = el()), querySelectorAll: () => [], documentElement: { dataset: {} }, addEventListener() {} };
  global.matchMedia = () => ({ matches: false }); global.parent = {};
  global.TagoIO = { sendData: (a) => sent.push(a[0]), onStart() {}, onRealtime() {}, ready() {} };
  global.window = inTago ? { scrollTo() {}, TagoIO: global.TagoIO, open: (u) => { opened.push(u); return {}; } } : { scrollTo() {} };
  global.confirm = () => true; global.localStorage = { getItem: () => null, setItem() {} };
  const res = {};
  await eval(src + `;(async()=>{
    res.nav = navView().flatMap(([g, it]) => it.map(x => x[0])).join();
    if (${inTago}) await liveAll([{ id: 'w', data: __ROWS }]);
    const pg = (p, k, v) => { if (k) ST.f[k] = v; go(p); const h = $('#content').innerHTML; if (k) ST.f[k] = ''; return h; };
    res.inst = pg('installs'); res.instVisit = pg('installs', 'ih', '3'); res.instOk = pg('installs', 'ih', '0');
    res.fleet = pg('fleet'); res.fleetOk = pg('fleet', 'fh', '0');
    res.gw = pg('gateways'); res.gwRed = pg('gateways', 'gw', 'red');
    if (${inTago}) openOpsBoard();
  })()`);
  return { res, sent, opened };
}
global.__ROWS = rows;
const has = (h, ...xs) => xs.every((x) => h.indexOf(x) >= 0);
const order = (h, ...xs) => xs.every((x, i) => i === 0 || h.indexOf(xs[i - 1]) < h.indexOf(x));
(async () => {
  const { res, sent, opened } = await run(SRC);
  ok('μενού: Εγκαταστάσεις, Εποπτεία, Πύλες μέσα στο TagoIO', /installs,(tickets,)?fleet,gateways/.test(res.nav), res.nav);
  ok('Εγκαταστάσεις: χωρίς το πλασματικό «+ Νέα εγκατάσταση» και χωρίς Onboarding/0/0', !/wizard\(\)|Onboarding|0\/0/.test(res.inst));
  ok('Εγκαταστάσεις: 3 πραγματικές (όχι η δοκιμαστική)', has(res.inst, '<b>Αγρός a</b>', '<b>Αγρός b</b>', '<b>Αγρός d</b>') && !has(res.inst, '<b>Δοκιμές</b>'));
  ok('Εγκαταστάσεις: όργανα = 3 ανά αγρό', (res.inst.match(/<td class="num">3<\/td>/g) || []).length === 3);
  ok('Εγκαταστάσεις: πρώτα όσες θέλουν επίσκεψη', order(res.inst, 'Αγρός a</b>', 'Αγρός b</b>', 'Αγρός d</b>'));
  ok('Εγκαταστάσεις: υγεία από τη ΝΕΟΤΕΡΗ εκτέλεση (d = ΕΝΤΑΞΕΙ, όχι το παλιό ΕΠΙΣΚΕΨΗ)', has(res.instOk, 'Αγρός d') && !has(res.instVisit, 'Αγρός d') && has(res.instVisit, 'σιωπηλό lse01'));
  ok('Εποπτεία: προεπιλογή «Θέλουν ενέργεια» (a, b· όχι d)', has(res.fleet, 'Αγρός a', 'Αγρός b', 'Θέλουν ενέργεια (2)') && !/<td>Αγρός d<\/td>/.test(res.fleet) && !has(res.fleet, 'Αγρός e'));
  ok('Εποπτεία: πελάτης και κλικ → εγκατάσταση', has(res.fleet, 'Πελάτης Α', "dInst('aaaaaaaaaaaa')"));
  ok('Εποπτεία: φίλτρο Εντάξει → μόνο d', /<td>Αγρός d<\/td>/.test(res.fleetOk) && !/<td>Αγρός a<\/td>/.test(res.fleetOk));
  ok('Πύλες: μόνο η νεότερη ομάδα (όχι OLDGW)', has(res.gw, 'GREEN001', 'ORANGE01', 'RED00001') && !has(res.gw, 'OLDGW001'));
  ok('Πύλες: κάρτες από το νεότερο summary (1/1/1, 62/139)', has(res.gw, 'Λειτουργούν</div><div class="v ok">1<', '62 / 139'));
  ok('Πύλες: πρώτα οι χωρίς μάρτυρα, με σιωπηλά', order(res.gw, 'RED00001', 'ORANGE01', 'GREEN001') && has(res.gw, '1 σιωπηλά', 'πριν 8 ημ.', 'πριν 30 ώρ.', 'πριν 12′'));
  ok('Πύλες: φίλτρο χωρίς μάρτυρα', has(res.gwRed, 'RED00001') && !has(res.gwRed, 'GREEN001'));
  ok('κουμπί → «Εποπτεία Συστήματος»', opened.length === 1 && /6a988679239762000cdc97b9$/.test(opened[0]));
  ok('καμία εντολή προς το TagoIO', sent.length === 0);
  ok('χωρίς undefined/NaN', !/undefined|NaN|object Object/.test(res.inst + res.fleet + res.gw));
  const demo = (await run(SRC, false)).res;
  ok('επίδειξη εκτός TagoIO: Εγκαταστάσεις όπως πριν (με «+ Νέα εγκατάσταση»), Πύλες με σημείωση', /wizard\(\)/.test(demo.inst) && /μόνο μέσα στο TagoIO/.test(demo.gw));
  const MUT = [["if (GW && String(GW.tm) > String(sm.time || '')) return;\n  const rows = findAll(src, 'gateway_row').filter(r => String(r.group) === String(sm.group));", "const rows = findAll(src, 'gateway_row');"],
    ["return all.filter(x => x.grp === last.grp)", 'return all'], ["'gateways', 'training'", "'training'"], ["all = INST.filter(x => !x.tst);\n  const lv", "all = INST;\n  const lv"],
    ["const L = cur.filter(x => fh === '' ? x.lv > 0 : String(x.lv) === fh)", 'const L = cur'], ["readGw(src); ", '']];
  let k = 0;
  for (const [x, y] of MUT) {
    if (SRC.indexOf(x) < 0) { console.log('ΑΚΥΡΗ', x.slice(0, 60)); bad++; continue; }
    let pass = false;
    try { const r = (await run(SRC.replace(x, y))).res;
      pass = /installs,(tickets,)?fleet,gateways/.test(r.nav) && !has(r.gw, 'OLDGW001') && has(r.gw, 'GREEN001') && has(r.instOk, 'Αγρός d') && !has(r.inst, '<b>Δοκιμές</b>') && !/<td>Αγρός d<\/td>/.test(r.fleet) && !has(r.fleet, 'Αγρός e'); } catch (e) { pass = false; }
    if (!pass) k++; else { console.log('ΕΠΕΖΗΣΕ', x.slice(0, 60)); bad++; }
  }
  console.log('μεταλλάξεις ' + k + '/' + MUT.length);
  console.log(bad ? 'ΑΠΟΤΥΧΙΑ' : 'erp_ops_check: όλα εντάξει'); if (bad) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
