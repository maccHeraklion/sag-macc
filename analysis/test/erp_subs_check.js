// T-ERP-SUBS-01 (14/12/2026, Κώστας, Βήμα 3): η σελίδα Συνδρομές του ERP μέσα στο TagoIO δείχνει τη ζωντανή εικόνα
// (subs_chunk του subscriptionManage) με παύση/διακοπή, και ΔΕΝ ανανεώνει μόνη της: το κουμπί «Ανανέωση» ανοίγει τη
// «Διαχείριση Συνδρομών» (εκεί ο υπεύθυνος ορίζει λήξη και ποσό). Καμία εντολή δεν φεύγει από το ERP για συνδρομές.
// Εκτέλεση: node analysis/test/erp_subs_check.js  (συνθετικά δεδομένα, δεν καλεί το TagoIO)
const fs = require('fs');
const SRC = fs.readFileSync(__dirname + '/../../reports/demo/kentro_diaxeirisis_demo.html', 'utf8').match(/<script>([\s\S]*)<\/script>/)[1].replace('"use strict";', '');
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const G = '1797000000000';
const F = (i, n, s, e, x) => Object.assign({ k: 'f', i: i.repeat(12).slice(0, 12), n, c: 'c1', s, e, cat: 'field', cost: '120', sg: [['lse01', 1, 3, 3]] }, x || {});
const fItems = [
  F('a', 'Λήγει αργά', 'active', day(200)),
  F('b', 'Λήγει σύντομα', 'active', day(10)),
  F('c', 'Έληξε', 'active', day(-5)),
  F('d', 'Σε παύση', 'paused', day(-40)),
  F('e', 'Σε διακοπή', 'stopped', day(-90)),
  F('f', 'Χωρίς λήξη', 'active', ''),
  F('g', 'Δοκιμές', 'active', day(300), { tst: 1 }),
];
const rows = [
  { variable: 'subs_summary', group: G, time: '2026-12-14T09:00:00Z', metadata: { parts: 2 } },
  { variable: 'subs_chunk', group: G, metadata: { part: 0, parts: 2, items: [{ k: 'c', i: 'c1', n: 'Πελάτης Α' }] } },
  { variable: 'subs_chunk', group: G, metadata: { part: 1, parts: 2, items: fItems } },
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
    res.inTago = IN_TAGO;
    await liveAll([{ id: 'w', data: __ROWS }]);
    go('subs'); res.all = $('#content').innerHTML;
    const grab = k => { ST.f.ss = k; go('subs'); return $('#content').innerHTML; };
    res.pause = grab('pause'); res.bad = grab('bad'); res.warn = grab('warn'); res.info = grab('info'); ST.f.ss = '';
    const a = inst('${'a'.repeat(12)}'), endBefore = a.end, invBefore = INV.length;
    renew(a.id); res.renewSame = a.end === endBefore && INV.length === invBefore;
    dInst('${'d'.repeat(12)}'); res.card = $('#dbd').innerHTML + $('#dft').innerHTML;
    res.stD = subSt(inst('${'d'.repeat(12)}'))[0]; res.stE = subSt(inst('${'e'.repeat(12)}'))[0];
  })()`);
  return { res, sent, opened };
}
global.__ROWS = rows;
const cnt = (h, re) => (h.match(re) || []).length;
const names = (h) => fItems.map((f) => f.n).filter((n) => h.indexOf('<b>' + n + '</b>') >= 0).sort((x, y) => h.indexOf('<b>' + x + '</b>') - h.indexOf('<b>' + y + '</b>'));
(async () => {
  const { res, sent, opened } = await run(SRC);
  ok('η σελίδα τρέχει ως «μέσα στο TagoIO»', res.inTago === true);
  ok('όλες: 6 συνδρομές, χωρίς τη δοκιμαστική', names(res.all).length === 6 && res.all.indexOf('<b>Δοκιμές</b>') < 0, names(res.all).join());
  ok('ταξινόμηση κατά λήξη (πρώτα η παλαιότερη)', names(res.all).join() === 'Σε διακοπή,Σε παύση,Έληξε,Λήγει σύντομα,Λήγει αργά,Χωρίς λήξη', names(res.all).join());
  ok('φίλτρο παύση/διακοπή: μόνο οι δύο', names(res.pause).join() === 'Σε διακοπή,Σε παύση', names(res.pause).join());
  ok('φίλτρο ληγμένες: μόνο η ενεργή που έληξε (όχι παύση/διακοπή)', names(res.bad).join() === 'Έληξε', names(res.bad).join());
  ok('φίλτρο λήγουν: μόνο η σε 10 ημέρες', names(res.warn).join() === 'Λήγει σύντομα', names(res.warn).join());
  ok('φίλτρο χωρίς λήξη', names(res.info).join() === 'Χωρίς λήξη', names(res.info).join());
  ok('κατάσταση: «Σε παύση» / «Σε διακοπή»', res.stD === 'Σε παύση' && res.stE === 'Σε διακοπή', res.stD + ' / ' + res.stE);
  ok('κάρτα ΚΡΙ «Σε παύση / διακοπή» = 2, εκ των οποίων 1 διακοπή', /Σε παύση \/ διακοπή<\/div><div class="v ">2<\/div><div class="d">1 σε διακοπή/.test(res.all));
  ok('η σελίδα δεν έχει κουμπί που ανανεώνει επί τόπου', res.all.indexOf('renew(') < 0 && cnt(res.all, /openSubsBoard\(\)/g) === 7, cnt(res.all, /openSubsBoard\(\)/g));
  ok('«Ανανέωση» μέσα στο TagoIO: δεν αλλάζει λήξη, δεν εκδίδει παραστατικό', res.renewSame);
  ok('… ανοίγει τη «Διαχείριση Συνδρομών»', opened.length === 1 && /dashboards\/6aed920f0120f0000ca8e92e$/.test(opened[0]), opened.join());
  ok('καρτέλα εγκατάστασης: «Σε παύση» και κουμπί ανανέωσης', /Σε παύση/.test(res.card) && /renew\('d{12}'\)/.test(res.card));
  ok('καμία εντολή προς το TagoIO από τη σελίδα', sent.length === 0, JSON.stringify(sent));
  ok('χωρίς undefined/NaN', !/undefined|NaN|object Object/.test(res.all + res.card));
  // μεταλλάξεις: κάθε μία πρέπει να πιαστεί
  const MUT = [
    ["ss:f.s||'active',", ''],
    ['const all = INST.filter(x => !x.tst)', 'const all = INST'],
    ["renew = function (id) { if (!IN_TAGO) return _renewDemo(id); openSubsBoard(); };", ''],
    ["if(x.ss==='paused')return['Σε παύση','bad'];", ''],
    [".sort((a, b) => String(a.end || '9999').localeCompare(String(b.end || '9999')))", ''],
    ["new Date(new Date().toISOString().slice(0,10)+'T12:00:00'):", "new Date('2026-11-08T12:00:00'):"],
  ];
  let k = 0;
  for (const [x, y] of MUT) {
    if (SRC.indexOf(x) < 0) { console.log('ΑΚΥΡΗ', x); bad++; continue; }
    let pass = false;
    try {
      const m = await run(SRC.replace(x, y)), r = m.res;
      pass = names(r.bad).join() === 'Έληξε' && names(r.warn).join() === 'Λήγει σύντομα' && names(r.all).join() === 'Σε διακοπή,Σε παύση,Έληξε,Λήγει σύντομα,Λήγει αργά,Χωρίς λήξη' && names(r.pause).join() === 'Σε διακοπή,Σε παύση' && r.renewSame && m.opened.length === 1 && r.stD === 'Σε παύση';
    } catch (e) { pass = false; }
    if (!pass) k++; else { console.log('ΕΠΕΖΗΣΕ', x); bad++; }
  }
  console.log('μεταλλάξεις ' + k + '/' + MUT.length);
  console.log(bad ? 'ΑΠΟΤΥΧΙΑ' : 'erp_subs_check: όλα εντάξει'); if (bad) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
