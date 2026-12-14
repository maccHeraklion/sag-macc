// T-ERP-STOCK-01 (14/12/2026, Κώστας, Βήμα 4): Απόθεμα και Μονάδες του ERP μέσα στο TagoIO, από το warehouse_chunk του
// warehouseSnapshot. Κρύβονται οι στήλες χωρίς πηγή (δεσμεύσεις, RMA, παραγγελίες, ελάχιστο)· κάθε όργανο έχει κατάσταση
// Στην αποθήκη / Σε αγρό · παλιά ετικέτα / Εκπέμπει στην αποθήκη / Ανενεργό. Μόνο προβολή: καμία εντολή προς το TagoIO.
// Εκτέλεση: node analysis/test/erp_stock_check.js  (συνθετικά δεδομένα, δεν καλεί το TagoIO)
const fs = require('fs');
const SRC = fs.readFileSync(__dirname + '/../../reports/demo/kentro_diaxeirisis_demo.html', 'utf8').match(/<script>([\s\S]*)<\/script>/)[1].replace('"use strict";', '');
const now = new Date().toISOString(), old = new Date(Date.now() - 30 * 864e5).toISOString();
const rows = [
  { variable: 'subs_summary', group: 'G', time: '2026-12-14T09:00:00Z', metadata: { parts: 1 } },
  { variable: 'subs_chunk', group: 'G', metadata: { part: 0, parts: 1, items: [{ k: 'c', i: 'c1', n: 'Πελάτης Α' },
    { k: 'f', i: 'aaaaaa111111', n: 'Αγρός 1', c: 'c1', s: 'active', e: '2027-03-01', cat: 'field', sg: [['lse01', 2, 3, 3], ['s2120', 1, 8, 8]] }] } },
  { variable: 'warehouse_summary', group: 'W', time: '2026-12-14T09:00:00Z', metadata: { parts: 1 } },
  { variable: 'warehouse_chunk', group: 'W', metadata: { part: 0, parts: 1, items: [
    { i: 'w1', n: 'dragino_se0x_aaaa', t: 'se0x', c: '2026-10-01', l: old },
    { i: 'w2', n: 'milesight_uc511_bbbb', t: 'uc511', c: '2026-10-02', l: now, f: [{ f: 'Αγρός 1', c: 'Πελάτης Α' }] },
    { i: 'w3', n: 'dragino_se0x_cccc', t: 'se0x', c: '2026-10-03', l: now },
    { i: 'w4', n: 'dragino_se0x_dddd', t: 'se0x', c: '2026-10-04', x: 1 },
    { i: 'w5', n: 'dragino_lse01_eeee', t: 'lse01', c: '2026-10-05' }] } },
];
let bad = 0;
const ok = (name, cond, extra) => { console.log((cond ? 'ok  ' : 'ΛΑΘΟΣ ') + name + (cond || extra === undefined ? '' : ' · ' + extra)); if (!cond) bad++; };
async function run(src) {
  const el = () => ({ innerHTML: '', textContent: '', value: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, style: {}, dataset: {} });
  const EE = {}, sent = [], opened = [];
  global.document = { querySelector: (s) => EE[s] || (EE[s] = el()), querySelectorAll: () => [], documentElement: { dataset: {} }, addEventListener() {} };
  global.matchMedia = () => ({ matches: false }); global.parent = {};
  global.TagoIO = { sendData: (a) => sent.push(a[0]), onStart() {}, onRealtime() {}, ready() {} };
  global.window = { scrollTo() {}, TagoIO: global.TagoIO, open: (u) => { opened.push(u); return {}; } };
  global.confirm = () => true; global.localStorage = { getItem: () => null, setItem() {} };
  const res = {};
  await eval(src + `;(async()=>{
    res.nav = navView().flatMap(([g, it]) => it.map(x => x[0])).join();
    await liveAll([{ id: 'w', data: __ROWS }]);
    go('stock'); res.stock = $('#content').innerHTML;
    go('units'); res.units = $('#content').innerHTML;
    const g = k => { ST.f.us = k; go('units'); return $('#content').innerHTML; };
    res.free = g('free'); res.field = g('field'); res.odd = g('odd'); res.off = g('off'); ST.f.us = '';
    unitsOfKind(liveKey('se0x')); res.kind = $('#content').innerHTML;
    openWhBoard();
  })()`);
  return { res, sent, opened };
}
global.__ROWS = rows;
const devs = (h) => ['aaaa', 'bbbb', 'cccc', 'dddd', 'eeee'].filter((x) => h.indexOf('_' + x + '<') >= 0).join();
(async () => {
  const { res, sent, opened } = await run(SRC);
  ok('μενού: η σελίδα Μονάδες φαίνεται μέσα στο TagoIO', /stock,units/.test(res.nav), res.nav);
  ok('Απόθεμα: χωρίς τις κενές στήλες της Φάσης 2', !/Δεσμ\.|>RMA<|Εισερχ\.|Ελάχ\./.test(res.stock));
  ok('Απόθεμα: «Στην αποθήκη» = 2 (w1, w5· όχι το σε αγρό, όχι αυτό που εκπέμπει, όχι το ανενεργό)', /Στην αποθήκη<\/div><div class="v ok">2</.test(res.stock));
  ok('Απόθεμα: «Σε αγρό με παλιά ετικέτα» = 1 και «Εκπέμπουν» = 1', /Σε αγρό με παλιά ετικέτα<\/div><div class="v warn">1</.test(res.stock) && /Εκπέμπουν στην αποθήκη<\/div><div class="v bad">1</.test(res.stock));
  ok('Απόθεμα: εγκατεστημένα από τις εγκαταστάσεις = 3', /Εγκατεστημένα σε πελάτες<\/div><div class="v ">3</.test(res.stock));
  ok('Απόθεμα: κλικ σε είδος → Μονάδες του είδους', /unitsOfKind\('/.test(res.stock));
  ok('Μονάδες: πρώτα όσα θέλουν έλεγχο', devs(res.units) && res.units.indexOf('_cccc<') < res.units.indexOf('_bbbb<') && res.units.indexOf('_bbbb<') < res.units.indexOf('_aaaa<') && res.units.indexOf('_aaaa<') < res.units.indexOf('_dddd<'));
  ok('φίλτρο στην αποθήκη', devs(res.free) === 'aaaa,eeee', devs(res.free));
  ok('φίλτρο σε αγρό', devs(res.field) === 'bbbb', devs(res.field));
  ok('φίλτρο εκπέμπουν, με κόκκινο σήμα', devs(res.odd) === 'cccc' && /class="b bad ">Εκπέμπει στην αποθήκη</.test(res.odd), devs(res.odd));
  ok('φίλτρο ανενεργές', devs(res.off) === 'dddd', devs(res.off));
  ok('φίλτρο είδους (se0x): 3 μονάδες και σήμα με ✕', devs(res.kind) === 'aaaa,cccc,dddd' && /✕/.test(res.kind), devs(res.kind));
  ok('κουμπί → «Αποθήκη · Επισκόπηση»', opened.length === 1 && /6ae0887a968254000c99d538$/.test(opened[0]));
  ok('καμία εντολή προς το TagoIO', sent.length === 0);
  ok('χωρίς undefined/NaN', !/undefined|NaN|object Object/.test(res.stock + res.units + res.kind));
  const MUT = [["odd:!own.length&&last>recent?1:0,", ''], ["'stock', 'units', 'catalog'", "'stock', 'catalog'"],
    ["u.odd ? ['Εκπέμπει στην αποθήκη', 'bad'] : ", ''], ["const U_GRP = u => u.st === 'Εγκατεστημένο' ? 'field' : u.odd ? 'odd' : u.off ? 'off' : 'free';", "const U_GRP = u => u.st === 'Εγκατεστημένο' ? 'field' : u.odd ? 'odd' : 'free';"],
    ["(!kf || u.k === kf)", 'true']];
  let k = 0;
  for (const [x, y] of MUT) {
    if (SRC.indexOf(x) < 0) { console.log('ΑΚΥΡΗ', x); bad++; continue; }
    let pass = false;
    try { const r = (await run(SRC.replace(x, y))).res; pass = /stock,units/.test(r.nav) && devs(r.free) === 'aaaa,eeee' && devs(r.odd) === 'cccc' && devs(r.off) === 'dddd' && devs(r.kind) === 'aaaa,cccc,dddd' && /class="b bad ">Εκπέμπει στην αποθήκη</.test(r.odd); } catch (e) { pass = false; }
    if (!pass) k++; else { console.log('ΕΠΕΖΗΣΕ', x); bad++; }
  }
  console.log('μεταλλάξεις ' + k + '/' + MUT.length);
  console.log(bad ? 'ΑΠΟΤΥΧΙΑ' : 'erp_stock_check: όλα εντάξει'); if (bad) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
