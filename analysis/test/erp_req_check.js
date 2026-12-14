// T-ERP-REQ-01 (14/12/2026, Κώστας, Βήμα 6): Αιτήματα + Εκπαίδευση του ERP μέσα στο TagoIO.
// Εργασίες πεδίου από tech_tasks (νεότερη μόνο, ομαδοποίηση ανά εγκατάσταση), αιτήματα ανάπτυξης από request,
// σελίδα Εκπαίδευση με συνδέσμους. Εκτέλεση: node analysis/test/erp_req_check.js (συνθετικά δεδομένα)
const fs = require('fs');
const SRC = fs.readFileSync(__dirname + '/../../reports/demo/kentro_diaxeirisis_demo.html', 'utf8').match(/<script>([\s\S]*)<\/script>/)[1].replace('"use strict";', '');
const T = (field, kind, dev, sev, action) => ({ sev: sev ?? 3, kind, field, dev, title: 'x', why: 'y', action: action || (kind === 'site_silence' ? 'Έλεγχος πύλης (ρεύμα, internet) πριν από τους αισθητήρες' : 'Μπαταρία / κεραία / έλεγχος επιτόπου') });
const rows = [
  { variable: 'subs_summary', group: 'G', time: '2026-12-14T09:00:00Z', metadata: { parts: 1 } },
  { variable: 'subs_chunk', group: 'G', metadata: { part: 0, parts: 1, items: [{ k: 'c', i: 'c1', n: 'Πελάτης Α' },
    { k: 'f', i: 'a'.repeat(12), n: 'Αγρός  Α', c: 'c1', s: 'active', e: '2027-06-01', cat: 'field', sg: [] }] } },
  { variable: 'tech_tasks', time: '2026-12-14T09:50:00Z', metadata: { tasks: [T('Αγρός Α', 'silent_in_field', 'lse_1, em_2'), T('Αγρός Β', 'site_silence', 'uc_1, uc_1'), T('Αγρός Β', 'silent_in_field', 'uc_1, lse_9'), T('Αγρός Γ', 'silent_in_field', 'x_1', 2)] } },
  { variable: 'tech_tasks', time: '2026-12-13T09:50:00Z', metadata: { tasks: [T('Παλιός αγρός', 'silent_in_field', 'old_1')] } },
  { variable: 'request', id: 'r1', value: 'Πρόβλεψη καιρού', time: '2025-12-08T21:09:34Z', metadata: { user: 'Michael', text: 'να μπει άμεσα' } },
  { variable: 'request', id: 'r2', value: 'Βροχή <b>', time: '2025-12-22T13:50:36Z', metadata: { user: 'Nikos', text: 'φτιάξε τη μέτρηση' } },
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
    if (${inTago}) { await liveAll([{ id: 'w', data: __ROWS }]); await liveAll([{ id: 'w', data: [__ROWS[3]] }]); }
    const pg = (p, k, v) => { if (k) ST.f[k] = v; go(p); const h = $('#content').innerHTML; if (k) ST.f[k] = ''; return h; };
    res.tk = pg('tickets'); res.dev = pg('tickets', 'tk', 'dev'); res.edu = pg('training'); res.side = $('#side').innerHTML;
    if (${inTago}) { openBoard(REQ_BOARD, 'x'); openBoard(EDU_BOARD, 'y'); }
  })()`);
  return { res, sent, opened };
}
global.__ROWS = rows;
const has = (h, ...xs) => xs.every((x) => h.indexOf(x) >= 0);
const order = (h, ...xs) => xs.every((x, i) => i === 0 || h.indexOf(xs[i - 1]) < h.indexOf(x));
(async () => {
  const { res, sent, opened } = await run(SRC);
  ok('μενού: Αιτήματα και Εκπαίδευση μέσα στο TagoIO', /installs,tickets,fleet,gateways,training/.test(res.nav), res.nav);
  ok('εργασίες: 3 εγκαταστάσεις (Β ενωμένη), όχι η παλιά εκτέλεση', has(res.tk, 'Εργασίες πεδίου (3)', '<b>Αγρός Β</b>') && (res.tk.match(/<b>Αγρός Β<\/b>/g) || []).length === 1 && !has(res.tk, 'Παλιός αγρός'));
  ok('εργασίες: πρώτα όπου σίγησε όλος ο αγρός', order(res.tk, '<b>Αγρός Β</b>', '<b>Αγρός Α</b>', '<b>Αγρός Γ</b>'));
  ok('εργασίες: Β = Πύλη/ρεύμα + Σιωπηλά, όργανα χωρίς διπλά, ενέργεια πύλης', has(res.tk, 'uc_1, lse_9', 'Έλεγχος πύλης') && !has(res.tk, 'uc_1, uc_1'));
  ok('εργασίες: κάρτες 3 / 1 σίγησε / 5 όργανα', has(res.tk, 'Σίγησε όλος ο αγρός</div><div class="v bad">1<', 'Όργανα προς έλεγχο</div><div class="v ">5<'));
  ok('εργασίες: Α ταιριάζει με εγκατάσταση παρά τα κενά → πελάτης + κλικ', has(res.tk, "dInst('aaaaaaaaaaaa')", 'Πελάτης Α'));
  ok('πλευρικό μενού: 3 στα Αιτήματα', /Αιτήματα[^]*?<span class="cnt alert">3<\/span>/.test(res.side.slice(res.side.indexOf("go('tickets')"))));
  ok('αιτήματα ανάπτυξης: νεότερο πρώτο, με αποστολέα, ασφαλές HTML', order(res.dev, 'Βροχή &lt;b&gt;', 'Πρόβλεψη καιρού') && has(res.dev, 'Nikos', 'να μπει άμεσα', 'Αιτήματα ανάπτυξης (2)'));
  ok('εκπαίδευση: Σκονάκι + ημερολόγιο', has(res.edu, 'Σκονάκι Δεικτών Συστήματος', 'Ημερολόγιο αλλαγών'));
  ok('κουμπιά → παλιοί πίνακες', opened.length === 2 && /687bfad2fdf8b0000a0850ad$/.test(opened[0]) && /6982f1b2ad8ef1000a03d5f2$/.test(opened[1]));
  ok('καμία εντολή προς το TagoIO', sent.length === 0);
  ok('χωρίς undefined/NaN', !/undefined|NaN|object Object/.test(res.tk + res.dev + res.edu));
  const demo = (await run(SRC, false)).res;
  ok('επίδειξη εκτός TagoIO: Αιτήματα & RMA όπως πριν', /Αιτήματα &amp; RMA|Αιτήματα & RMA/.test(demo.tk) && /ΑΙΤ-118/.test(demo.tk));
  const MUT = [["if (TASKS && String(TASKS.tm) > String(r.time || '')) return;", ''], ["const r = findAll(src, 'tech_tasks').sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')))[0]", "const r = findAll(src, 'tech_tasks').slice(-1)[0]"],
    ['.forEach(d => g.dev.add(d))', '.forEach(d => g.dev.add(d + Math.random()))'], ["(b.site - a.site) || ", ''], ["replace(/\\s+/g, ' ').trim() === k", 'trim() === k'],
    ["'tickets', 'fleet'", "'fleet'"], ['readTasks(src); ', ''], ["c.tickets = TASKS ? taskGroups().length : 0;", '']];
  let k = 0;
  for (const [x, y] of MUT) {
    if (SRC.indexOf(x) < 0) { console.log('ΑΚΥΡΗ', x.slice(0, 60)); bad++; continue; }
    let pass = false;
    try { const r = (await run(SRC.replace(x, y))).res;
      pass = /installs,tickets,fleet/.test(r.nav) && !has(r.tk, 'Παλιός αγρός') && has(r.tk, "dInst('aaaaaaaaaaaa')", 'Όργανα προς έλεγχο</div><div class="v ">5<') && order(r.tk, '<b>Αγρός Β</b>', '<b>Αγρός Α</b>')
        && /<span class="cnt alert">3<\/span>/.test(r.side.slice(r.side.indexOf("go('tickets')"))); } catch (e) { pass = false; }
    if (!pass) k++; else { console.log('ΕΠΕΖΗΣΕ', x.slice(0, 60)); bad++; }
  }
  console.log('μεταλλάξεις ' + k + '/' + MUT.length);
  console.log(bad ? 'ΑΠΟΤΥΧΙΑ' : 'erp_req_check: όλα εντάξει'); if (bad) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
