// T-ERP-SYNC-01 (14/12/2026, Κώστας): η σελίδα Πελάτες μέσα στο TagoIO συγκρίνει το μητρώο με τις συσκευές-πελάτες του TagoIO
// (λίστα `tago` στο στιγμιότυπο erp_customers, erpRegistry v1.4): καρτέλα χωρίς πελάτη στο TagoIO → «Αρχειοθέτηση» με αιτία,
// πελάτης TagoIO χωρίς καρτέλα → «Δημιουργία καρτέλας» (customer.link_device). Παλιό στιγμιότυπο χωρίς `tago` → καμία κάρτα.
// Εκτέλεση: node analysis/test/erp_sync_check.js  (συνθετικά δεδομένα, δεν καλεί το TagoIO)
const fs = require('fs'), zlib = require('zlib');
const SRC = fs.readFileSync(__dirname + '/../../reports/demo/kentro_diaxeirisis_demo.html', 'utf8').match(/<script>([\s\S]*)<\/script>/)[1].replace('"use strict";', '');
const D = (n) => String(n).repeat(24).slice(0, 24);
const cust = (code, name, dev, st) => ({ id: 'r' + code, code: 'Π-000' + code, name, kind: 'client', status: st || 'active', legacy_device_id: dev, version: 1, contacts: [], labels: [] });
function snap(withTago) {
  const p = { v: 'x', customers: [cust(1, 'Μένει', D(1)), cust(2, 'Σβήστηκε', D(2)), cust(3, 'Ήδη στο αρχείο', D(3), 'archived'), cust(4, 'Νέος χωρίς συσκευή', ''), cust(6, 'Αρχείο και σβησμένος', D(6), 'archived')], offers: [], audit: [] };
  if (withTago) p.tago = [{ id: D(1), name: 'Μένει' }, { id: D(5), name: 'Καινούριος', vat: '090000045', email: 'k@x.gr', created_at: '2026-11-10T12:50:43Z' }, { id: D(3), name: 'Ήδη στο αρχείο' }];
  return [{ variable: 'erp_customers', time: withTago ? '2026-12-14T10:00:00Z' : '2026-12-14T09:00:00Z', metadata: { z: zlib.deflateRawSync(Buffer.from(JSON.stringify(p))).toString('base64') } }];
}
let bad = 0;
const ok = (name, cond, extra) => { console.log((cond ? 'ok  ' : 'ΛΑΘΟΣ ') + name + (cond || extra === undefined ? '' : ' · ' + extra)); if (!cond) bad++; };
async function run(src, quiet) {
  const el = () => ({ innerHTML: '', textContent: '', value: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, style: {}, dataset: {} });
  const EE = {}, sent = [];
  global.document = { querySelector: (s) => EE[s] || (EE[s] = el()), querySelectorAll: () => [], documentElement: { dataset: {} }, addEventListener() {} };
  global.matchMedia = () => ({ matches: false }); global.parent = {};
  global.TagoIO = { sendData: (a) => sent.push(a[0]), onStart() {}, onRealtime() {}, ready() {} }; global.window = { scrollTo() {}, TagoIO: global.TagoIO };
  global.confirm = () => true; global.localStorage = { getItem: () => null, setItem() {} };
  const res = {};
  await eval(src + `;(async()=>{
    await liveRegistry([{ data: __S(false) }]); go('customers'); res.old = $('#content').innerHTML;
    await liveRegistry([{ data: __S(true) }]); go('customers'); res.h = $('#content').innerHTML;
    res.gone = (regSync() || { gone: [] }).gone.map(c => c.code).join(); res.fresh = (regSync() || { fresh: [] }).fresh.map(t => t.name).join();
    custArchive('r2', true, 'Ο πελάτης δεν υπάρχει πια στο TagoIO'); custLink('${D(5)}');
    dCust('r2'); res.card = $('#dbd').innerHTML;
  })()`);
  return { res, sent };
}
global.__S = snap;
(async () => {
  const { res, sent } = await run(SRC);
  ok('παλιό στιγμιότυπο χωρίς λίστα TagoIO → καμία κάρτα συγχρονισμού', res.old.indexOf('Συγχρονισμός με το TagoIO') < 0);
  ok('καρτέλα χωρίς πελάτη στο TagoIO: μόνο η ενεργή με συσκευή (όχι αρχείο, όχι νέα χωρίς συσκευή)', res.gone === 'Π-0002', res.gone);
  ok('πελάτης TagoIO χωρίς καρτέλα: μόνο ο καινούριος (ο αρχειοθετημένος έχει καρτέλα)', res.fresh === 'Καινούριος', res.fresh);
  ok('η κάρτα δείχνει και τα δύο με κουμπιά', /Συγχρονισμός με το TagoIO/.test(res.h) && /1 καρτέλες χωρίς πελάτη στο TagoIO · 1 πελάτες TagoIO χωρίς καρτέλα/.test(res.h) && /custLink\('5{24}'\)/.test(res.h) && /custArchive\('r2',true,/.test(res.h));
  ok('στη λίστα: σήμα «εκτός TagoIO» μόνο στη σβησμένη', (res.h.match(/εκτός TagoIO/g) || []).length === 1);
  const a = sent.find((x) => x.value === 'customer.archive'), l = sent.find((x) => x.value === 'customer.link_device');
  ok('αρχειοθέτηση στέλνει αιτία και έκδοση', a && a.metadata.id === 'r2' && a.metadata.base_version === 1 && /δεν υπάρχει πια/.test(a.metadata.note), JSON.stringify(a));
  ok('δημιουργία καρτέλας στέλνει μόνο τη συσκευή', l && l.metadata.device_id === D(5) && !l.metadata.data, JSON.stringify(l));
  ok('καρτέλα πελάτη: «δεν υπάρχει πια στο TagoIO»', /δεν υπάρχει πια στο TagoIO/.test(res.card));
  ok('χωρίς undefined/NaN', !/undefined|NaN|object Object/.test(res.h + res.card));
  // μεταλλάξεις
  const MUT = [["c.status !== 'archived' && c.legacy_device_id && !ids.has", "c.legacy_device_id && !ids.has"],
    ["fresh: T.filter(t => !all.some(c => String(c.legacy_device_id) === String(t.id)))", "fresh: T"],
    ["base_version: c.version || 1, note: note || ''", "base_version: c.version || 1"],
    ["const T = REG && Array.isArray(REG.tago) ? REG.tago : null;", "const T = REG && Array.isArray(REG.tago) ? REG.tago : [];"]];
  let k = 0; const save = bad;
  for (const [x, y] of MUT) {
    if (SRC.indexOf(x) < 0) { console.log('ΑΚΥΡΗ', x); bad++; continue; }
    const m = await run(SRC.replace(x, y)), r = m.res, aa = m.sent.find((q) => q.value === 'customer.archive');
    const pass = r.old.indexOf('Συγχρονισμός με το TagoIO') < 0 && r.gone === 'Π-0002' && r.fresh === 'Καινούριος' && aa && /δεν υπάρχει/.test(aa.metadata.note || '');
    if (!pass) k++; else { console.log('ΕΠΕΖΗΣΕ', x); bad++; }
  }
  console.log('μεταλλάξεις ' + k + '/' + MUT.length);
  console.log(bad ? 'ΑΠΟΤΥΧΙΑ' : 'erp_sync_check: όλα εντάξει'); if (bad) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
