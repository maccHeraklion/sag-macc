// Ελεγκτής T-DRYAIR-01 (SC-0056): σκιώδης δείκτης «ξηρός αέρας» σε καλυμμένους αγρούς — πυρήνας v50.203.
// Χρήση: node analysis/test/dryair_check.mjs [<αρχείο VP| με ωριαίες τιμές πυρήνα> …]   (χωρίς παραμέτρους τρέχει όλα εκτός από το Δ)
// Προαιρετικά --base=<πυρήνας v50.202> για τον έλεγχο Α (μόνο προσθήκες)· χωρίς αυτό ο Α1/Α2 παραλείπεται.
// Ελέγχει: (Α) η αλλαγή είναι ΜΟΝΟ προσθήκες πάνω στον πυρήνα του αποθετηρίου, (Κ) τους κανόνες, (Σ) ότι η σκιώδης
// εκτέλεση γράφει ΜΟΝΟ τη dryair_shadow, μία φορά την ημέρα, (Δ) συμφωνία με ανεξάρτητο υπολογισμό σε πραγματικές ώρες,
// (Μ) ότι κάθε σκόπιμη βλάβη πιάνεται.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url));
const KPATH = path.join(here, "..", "runPerTich.js");
const ARGS = process.argv.slice(2), BARG = ARGS.find(a => a.startsWith("--base="));
const PREP = KPATH;
const BASE = BARG ? fs.readFileSync(BARG.slice(7), "utf8").replace(/\r\n/g, "\n") : null;
const RAW = fs.readFileSync(PREP);
const CORE0 = RAW.toString("utf8").replace(/\r\n/g, "\n");
const req = createRequire(KPATH);
function load(core) {
  const shim = (m) => { if (m === "@tago-io/sdk") { class S { constructor() {} } return { Analysis: S, Resources: S, Account: S, Services: S, Device: S, Utils: { getTokenByName: async () => null } }; } return req(m); };
  const quiet = { log() {}, warn() {}, error() {}, info() {}, debug() {} };
  return new Function("require", "module", "exports", "process", "console", "__dirname", "__filename", core
    + "\n;return { _sagDryAirRows, _sagDryAirDay, _sagDryAirWater, _sagDryAirPresent, _sagDryAirClass, _sagDryAirShadow, _SAG_DRYAIR, _SAG_DRYAIR_LIMITS, SAG_KERNEL_VERSION,"
    + " _stage: (id, s) => { _SAG_DRYAIR_STAGE[id] = s; }, _sagZoneShadow };")(
    shim, { exports: {} }, {}, { env: {}, on() {}, exit() {} }, quiet, path.dirname(KPATH), KPATH);
}
const H = 36e5, DAY = 864e5;
const U = (y, mo, d, h, mi = 21) => Date.UTC(y, mo - 1, d, h, mi);
const row = (t, vpd, o = {}) => ({ t, vpd, ipsi: o.ipsi ?? 0, fm: o.fm ?? 0, rz: o.rz ?? NaN });
// Ημέρα 2026-07-10 (θερινή, UTC+3): τοπικές ώρες 08..18 = UTC 05..15.
const dayRows = (vals, y = 2026, mo = 7, d = 10, off = 3) => vals.map((v, i) => row(U(y, mo, d, 8 + i - off), v));
function bundle(t, vpd, rz, o = {}) {
  const payload = { shared: { vpd: { value: vpd, metadata: {} } }, crops: [{ id: o.cropId || "c1", indicators: {
    ipsi: { value: o.ipsi ?? 0, metadata: {} }, ipsi_f_M_base: { value: o.fm ?? 0, metadata: {} },
    soil_moisture_rootzone: { value: rz, metadata: o.stale ? { _s: 1 } : {} } } }] };
  return { time: new Date(t).toISOString(), metadata: o.plain ? payload
    : { schema: { compression: "deflate-raw-base64" }, data: zlib.deflateRawSync(Buffer.from(JSON.stringify(payload), "utf8")).toString("base64") } };
}
function dev(store) {
  const log = { reads: [], writes: [] };
  return { log, getData: async (q) => { log.reads.push(q); const v = q.variables[0]; if (store.fail === v) throw new Error("ανάγνωση");
      const s = q.start_date ? Date.parse(q.start_date) : -Infinity;
      return (store[v] || []).filter(r => !r.time || Date.parse(r.time) >= s).slice(0, q.qty); },
    sendData: async (rows) => { const arr = Array.isArray(rows) ? rows : [rows]; log.writes.push(...arr); for (const r of arr) store[r.variable] = [r, ...(store[r.variable] || [])]; } };
}
// Ιστορικό: ημέρες d0..d1 του Ιουλίου 2026, ωριαία. Πότισμα 06 UTC (+2) τις ημέρες wet. vpdOf(ώρα Ελλάδας).
function history(d0, d1, wet, vpdOf, o = {}) {
  const out = [];
  for (let d = d0; d <= d1; d++) for (let h = 0; h < 24; h++) {
    const rz = wet.includes(d) ? (h < 6 ? 30 : 32 - (h - 6) * 0.11) : 30;
    out.push(bundle(U(2026, 7, d, h), vpdOf((h + 3) % 24, d), rz, o));
  }
  return out.reverse();                                           // το TagoIO επιστρέφει νεότερα πρώτα
}
const COV = { covered_cultivation: true }, TOM = [{ id: "c1", cultivation_type: "tomato" }];
const NOW = U(2026, 7, 10, 17, 21);                               // 20:21 ώρα Ελλάδας
const flat = (v) => () => v;

async function run(core, vpFiles) {
  const f = []; const ok = (c, m) => { if (!c) f.push(m); };
  try {
    const K = load(core);
    ok(K.SAG_KERNEL_VERSION === "v50.206 · 2026-12-25", "Ε έκδοση (" + K.SAG_KERNEL_VERSION + ")");
    // ── Κ: βαθμίδες ──
    ok(K._sagDryAirClass(1.6) === "normal" && K._sagDryAirClass(1.61) === "dry", "Κ1 όριο 1,6");
    ok(K._sagDryAirClass(2.2) === "dry" && K._sagDryAirClass(2.21) === "very_dry", "Κ2 όριο 2,2");
    ok(K._sagDryAirClass(null) === null && K._sagDryAirClass(NaN) === null, "Κ3 χωρίς τιμή δεν δίνει βαθμίδα");
    // ── Κ: ημέρα ──
    const L = { ok: 1.5, opt: 1.43 };
    const v11 = [0.5, 0.8, 1.2, 1.6, 2.0, 2.4, 2.6, 2.2, 1.8, 1.45, 0.9];
    let d = K._sagDryAirDay(dayRows(v11), "2026-07-10", L);
    ok(d.n_hours === 11 && d.dry6 === 2.1, "Κ4 dry6 = μέσος των 6 ξηρότερων (" + JSON.stringify(d) + ")");
    ok(d.vpd_max === 2.6 && d.h_above_ok === 6 && d.h_above_opt === 7 && d.soil_wet_hours === 6, "Κ5 ώρες πάνω από τα όρια (" + JSON.stringify(d) + ")");
    d = K._sagDryAirDay(dayRows(v11.slice(0, 7)), "2026-07-10", L);
    ok(d.n_hours === 7 && d.dry6 === null && d.vpd_max === 2.6, "Κ6 με 7 ώρες δεν βγαίνει dry6");
    d = K._sagDryAirDay(dayRows(v11.slice(0, 8)), "2026-07-10", L);
    ok(d.n_hours === 8 && d.dry6 !== null, "Κ7 με 8 ώρες βγαίνει dry6");
    // ώρες εκτός 08–18 αγνοούνται (07:21 και 19:21 τοπική)
    d = K._sagDryAirDay(dayRows(v11).concat([row(U(2026, 7, 10, 4), 9), row(U(2026, 7, 10, 16), 9)]), "2026-07-10", L);
    ok(d.n_hours === 11 && d.vpd_max === 2.6, "Κ8 ώρες εκτός 08–18 αγνοούνται (" + JSON.stringify(d) + ")");
    // η τελευταία εγγραφή της ώρας
    d = K._sagDryAirDay(dayRows(v11).concat([row(U(2026, 7, 10, 10, 50), 5.0)]), "2026-07-10", L);
    ok(d.n_hours === 11 && d.vpd_max === 5.0, "Κ9 μετρά η τελευταία εγγραφή της ώρας");
    d = K._sagDryAirDay([row(U(2026, 7, 10, 10, 50), 5.0)].concat(dayRows(v11)), "2026-07-10", L);
    ok(d.vpd_max === 5.0, "Κ9β ανεξάρτητα από τη σειρά των εγγραφών");
    // άλλη ημέρα δεν μετρά
    ok(K._sagDryAirDay(dayRows(v11), "2026-07-11", L).n_hours === 0, "Κ10 άλλη ημέρα δεν μετρά");
    // χειμερινή ώρα (UTC+2): 08 τοπική = 06 UTC· η 05 UTC είναι 07 τοπική
    d = K._sagDryAirDay(dayRows(v11, 2026, 12, 10, 2).concat([row(U(2026, 12, 10, 5), 9)]), "2026-12-10", L);
    ok(d.n_hours === 11 && d.vpd_max === 2.6, "Κ11 χειμερινή ώρα (" + JSON.stringify(d) + ")");
    // υγρό έδαφος: μόνο ώρες με fm = 0
    d = K._sagDryAirDay(dayRows(v11).map(x => ({ ...x, fm: 3 })), "2026-07-10", L);
    ok(d.h_above_ok === 6 && d.soil_wet_hours === 0, "Κ12 υγρό έδαφος θέλει f_M_base = 0");
    d = K._sagDryAirDay(dayRows(v11), "2026-07-10", null);
    ok(d.dry6 === 2.1 && d.h_above_ok === null && d.h_above_opt === null, "Κ13 χωρίς όρια καλλιέργειας: μόνο dry6");
    ok(K._sagDryAirDay(dayRows(v11).map(x => ({ ...x, vpd: NaN })), "2026-07-10", L).n_hours === 0, "Κ14 μη αριθμητικό VPD παραλείπεται");
    // ── Κ: πότισμα και παρουσία ──
    const S6 = 216e5, t0 = U(2026, 7, 1, 0);
    const w = (seq, prev = null) => K._sagDryAirWater(prev, seq.map(([k, rz, mi]) => ({ t: t0 + k * S6 + (mi || 0) * 6e4, rz })));
    ok(w([[0, 30], [1, 31]]).wd.length === 1, "Π1 άνοδος 1,0 μεταξύ διαδοχικών εξαώρων = πότισμα");
    ok(w([[0, 30], [1, 30.9]]).wd.length === 0, "Π2 άνοδος 0,9 δεν είναι πότισμα");
    ok(w([[0, 30], [2, 35]]).wd.length === 0, "Π3 κενό εξαώρου: δεν κρίνεται");
    ok(w([[0, 30], [1, 30, 0], [1, 40, 60]]).wd.length === 0, "Π4 μόνο το πρώτο δείγμα του εξαώρου");
    ok(w([[0, 30], [1, NaN], [1, 31, 30]]).wd.length === 1, "Π5 μη αριθμητική τιμή παραλείπεται");
    const a = w([[0, 30], [1, 32]]); const b = w([[2, 31], [3, 33]], a);
    ok(a.wd.length === 1 && b.wd.length === 1 && b.s === Math.floor(t0 / S6) + 3, "Π6 η κατάσταση συνεχίζει χωρίς διπλή μέτρηση");
    ok(w([[1, 5], [2, 31]], a).wd.length === 1, "Π6β παλιό δείγμα δεν ξαναμετρά");
    const many = []; for (let i = 0; i < 14; i++) { many.push([i * 4, 30]); many.push([i * 4 + 1, 32]); }
    ok(w(many).wd.length === 10, "Π7 κρατά τις τελευταίες 10 ημέρες με πότισμα");
    const P = (wd, day) => K._sagDryAirPresent({ wd }, day);
    ok(P(["2026-07-09", "2026-07-10"], "2026-07-10") === true, "Π8 2 ημέρες στις 10 = υπάρχει καλλιέργεια");
    ok(P(["2026-07-10"], "2026-07-10") === false, "Π9 1 ημέρα δεν αρκεί");
    ok(P(["2026-07-01", "2026-07-10"], "2026-07-10") === true && P(["2026-06-30", "2026-07-10"], "2026-07-10") === false, "Π10 παράθυρο ακριβώς 10 ημερών");
    ok(P(["2026-07-11", "2026-07-12"], "2026-07-10") === false && P(null, "2026-07-10") === false, "Π11 μελλοντικές ημέρες ή κενή κατάσταση");
    // ── Κ: ανάγνωση εγγραφών ──
    let rows = K._sagDryAirRows([bundle(U(2026, 7, 2, 5), 1.9, 31), bundle(U(2026, 7, 2, 4), 1.2, 30, { plain: true }), { time: "x" }, { time: new Date(NOW).toISOString(), metadata: { schema: { compression: "deflate-raw-base64" }, data: "!!" } }], "c1");
    ok(rows.length >= 2 && rows[0].vpd === 1.2 && rows[1].vpd === 1.9 && rows[1].rz === 31 && rows[1].fm === 0, "Ρ1 συμπιεσμένη και απλή εγγραφή, κατά χρόνο (" + JSON.stringify(rows.slice(0, 2)) + ")");
    rows = K._sagDryAirRows([bundle(U(2026, 7, 2, 5), 1.9, 31, { stale: true })], "c1");
    ok(rows.length === 1 && Number.isNaN(rows[0].rz) && rows[0].vpd === 1.9, "Ρ2 μεταφερμένη παλιά υγρασία δεν είναι μέτρηση");
    // ── Σ: σκιώδης εκτέλεση ──
    const wetAll = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const hot = (h) => (h >= 8 && h <= 18) ? 2.5 : 0.6;
    let st = { field_bundle: history(1, 10, wetAll, hot) }, dv = dev(st);
    K._stage("c1", "flowering");
    ok(await K._sagDryAirShadow(dv, COV, "Α", TOM, NOW) === true, "Σ1 γράφει");
    ok(dv.log.writes.length === 1 && dv.log.writes[0].variable === "dryair_shadow", "Σ2 γράφει ΜΟΝΟ dryair_shadow (" + dv.log.writes.map(x => x.variable) + ")");
    let m = dv.log.writes[0] && dv.log.writes[0].metadata || {};
    ok(dv.log.writes[0].value === "very_dry" && m.dry6 === 2.5 && m.n_hours === 11 && m.crop_present === 1 && m.shadow === true && m.day === "2026-07-10" && m.tz === "Europe/Athens", "Σ3 τιμές (" + dv.log.writes[0].value + " " + JSON.stringify({ ...m, state: 0 }) + ")");
    ok(m.lim_ok === 1.5 && m.lim_opt === 1.43 && m.h_above_ok === 11 && m.soil_wet_hours === 11 && m.seeded === true && m.stage === "flowering", "Σ4 όρια ντομάτας στην άνθηση");
    ok(dv.log.reads.length === 2 && dv.log.reads[0].qty === 1 && dv.log.reads[0].variables[0] === "dryair_shadow" && dv.log.reads[1].variables[0] === "field_bundle", "Σ5 δύο αναγνώσεις");
    ok(JSON.stringify(dv.log.writes[0]).length < 2000, "Σ5β μικρή εγγραφή (" + JSON.stringify(dv.log.writes[0]).length + ")");
    // δεύτερη εκτέλεση την ίδια ημέρα: 1 ανάγνωση, καμία εγγραφή
    dv.log.reads.length = 0; dv.log.writes.length = 0;
    ok(await K._sagDryAirShadow(dv, COV, "Α", TOM, NOW + H) === false && dv.log.writes.length === 0 && dv.log.reads.length === 1, "Σ6 μία εγγραφή την ημέρα");
    // επόμενη ημέρα: συνεχίζει από την κατάσταση, διαβάζει μόνο από χθες
    st.field_bundle = history(1, 11, wetAll.concat([11]), flat(1.0));
    dv.log.reads.length = 0; dv.log.writes.length = 0;
    ok(await K._sagDryAirShadow(dv, COV, "Α", TOM, NOW + DAY) === true, "Σ7 επόμενη ημέρα γράφει");
    m = dv.log.writes[0].metadata;
    ok(dv.log.writes[0].value === "normal" && m.seeded === false && m.dry6 === 1 && m.day === "2026-07-11" && m.state.wd.length === 10, "Σ8 συνέχεια κατάστασης (" + JSON.stringify(m.state) + ")");
    ok(dv.log.reads[1].qty === 200 && Date.parse(dv.log.reads[1].start_date) === Date.UTC(2026, 6, 9, 21), "Σ9 διαβάζει από χθες 00:00 ώρα Ελλάδας (" + dv.log.reads[1].start_date + ")");
    // ώρα εκτέλεσης: 18:59 και 23:00 όχι, 19:00 και 22:59 ναι· καμία ανάγνωση εκτός ωραρίου
    for (const [hh, mi, exp] of [[15, 59, false], [16, 0, true], [19, 59, true], [20, 0, false], [5, 0, false]]) {
      const s2 = { field_bundle: history(1, 10, wetAll, hot) }, d2 = dev(s2);
      const r = await K._sagDryAirShadow(d2, COV, "Α", TOM, U(2026, 7, 10, hh, mi));
      ok(r === exp && (exp || d2.log.reads.length === 0), "Σ10 ωράριο " + hh + ":" + mi + " UTC → " + r);
    }
    // μη καλυμμένος αγρός: τίποτα, ούτε ανάγνωση
    for (const cfg of [null, {}, { covered_cultivation: false }]) {
      const d2 = dev({ field_bundle: history(1, 10, wetAll, hot) });
      ok(await K._sagDryAirShadow(d2, cfg, "Α", TOM, NOW) === false && d2.log.reads.length === 0 && d2.log.writes.length === 0, "Σ11 μη καλυμμένος αγρός δεν αγγίζεται");
    }
    // αποτυχία ανάγνωσης: πετάει, καμία εγγραφή
    for (const v of ["dryair_shadow", "field_bundle"]) {
      const d2 = dev({ field_bundle: history(1, 10, wetAll, hot), fail: v }); let threw = false;
      try { await K._sagDryAirShadow(d2, COV, "Α", TOM, NOW); } catch (_e) { threw = true; }
      ok(threw && d2.log.writes.length === 0, "Σ12 αποτυχία ανάγνωσης " + v + ": καμία εγγραφή");
    }
    // άδειο θερμοκήπιο: no_crop, τα μεγέθη γράφονται
    let d3 = dev({ field_bundle: history(1, 10, [], hot) });
    await K._sagDryAirShadow(d3, COV, "Α", TOM, NOW);
    ok(d3.log.writes.length === 1 && d3.log.writes[0].value === "no_crop" && d3.log.writes[0].metadata.dry6 === 2.5 && d3.log.writes[0].metadata.crop_present === 0, "Σ13 χωρίς πότισμα: no_crop με καταγραμμένα μεγέθη");
    d3 = dev({ field_bundle: history(1, 10, [10], hot) });
    await K._sagDryAirShadow(d3, COV, "Α", TOM, NOW);
    ok(d3.log.writes[0].value === "no_crop", "Σ13β ένα πότισμα δεν αρκεί");
    // λίγες ώρες: no_data
    d3 = dev({ field_bundle: history(1, 10, wetAll, hot).filter(r => { const t = Date.parse(r.time); return t < U(2026, 7, 10, 9, 0) || t > U(2026, 7, 10, 16, 0); }) });
    await K._sagDryAirShadow(d3, COV, "Α", TOM, NOW);
    ok(d3.log.writes[0].value === "no_data" && d3.log.writes[0].metadata.dry6 === null && d3.log.writes[0].metadata.n_hours === 4, "Σ14 λίγες ώρες: no_data (" + d3.log.writes[0].value + " " + d3.log.writes[0].metadata.n_hours + ")");
    // καλλιέργεια χωρίς όρια: no_limit, dry6 γράφεται
    d3 = dev({ field_bundle: history(1, 10, wetAll, hot) });
    await K._sagDryAirShadow(d3, COV, "Α", [{ id: "c1", cultivation_type: "pepper" }], NOW);
    ok(d3.log.writes[0].value === "no_limit" && d3.log.writes[0].metadata.dry6 === 2.5 && d3.log.writes[0].metadata.h_above_ok === null, "Σ15 καλλιέργεια χωρίς όρια: no_limit");
    // αγγούρι και στάδιο ντομάτας
    d3 = dev({ field_bundle: history(1, 10, wetAll, flat(1.2)) });
    await K._sagDryAirShadow(d3, COV, "Α", [{ id: "c1", cultivation_type: "cucumber" }], NOW);
    ok(d3.log.writes[0].metadata.lim_opt === 1.1 && d3.log.writes[0].metadata.h_above_opt === 11 && d3.log.writes[0].metadata.h_above_ok === 0, "Σ16 όρια αγγουριού");
    K._stage("c1", "vegetative");
    d3 = dev({ field_bundle: history(1, 10, wetAll, flat(1.2)) });
    await K._sagDryAirShadow(d3, COV, "Α", TOM, NOW);
    ok(d3.log.writes[0].metadata.lim_opt === 1.07 && d3.log.writes[0].metadata.h_above_opt === 11, "Σ17 ντομάτα βλαστικό: άριστο 1,07");
    K._stage("c1", "αγνωστο");
    d3 = dev({ field_bundle: history(1, 10, wetAll, flat(1.2)) });
    await K._sagDryAirShadow(d3, COV, "Α", TOM, NOW);
    ok(d3.log.writes[0].metadata.lim_opt === 1.43, "Σ18 άγνωστο στάδιο: προεπιλογή 1,43");
    // κενό > 2 ημερών: ξαναχτίζει από ιστορικό
    const old = { variable: "dryair_shadow", value: "normal", metadata: { day: "2026-07-05", state: { v: 1, s: 1, m: 30, wd: ["2026-01-01", "2026-01-02"] } } };
    d3 = dev({ field_bundle: history(1, 10, [], hot), dryair_shadow: [old] });
    await K._sagDryAirShadow(d3, COV, "Α", TOM, NOW);
    ok(d3.log.writes[0].metadata.seeded === true && d3.log.writes[0].metadata.state.wd.length === 0, "Σ19 μετά από κενό ξαναχτίζει από ιστορικό");
    // χωρίς καλλιέργεια στη λίστα
    d3 = dev({ field_bundle: history(1, 10, wetAll, hot) });
    ok(await K._sagDryAirShadow(d3, COV, "Α", [], NOW) === false && d3.log.writes.length === 0, "Σ20 χωρίς δηλωμένη καλλιέργεια: τίποτα");
    // ── Δ: πραγματικές ώρες πυρήνα έναντι ανεξάρτητου υπολογισμού ──
    for (const vp of (vpFiles || [])) {
      const R = []; const DST = Date.UTC(2026, 9, 25, 1);
      for (const l of fs.readFileSync(vp, "utf8").split(/\r?\n/)) {
        if (!l.startsWith("VP|R|")) continue;
        for (const part of l.slice(5).split(" ## ")) {
          const p = part.split("|"); const [mo, dd] = p[0].split("-").map(Number);
          (p[1] || "").split(" ").forEach((s, h) => { if (s === "-" || !s) return; const q = s.split("/"); if (q[0] === "" || q[0] === undefined) return;
            R.push(row(U(2026, mo, dd, h), Number(q[0]), { fm: q[2] === "" ? NaN : Number(q[2]) })); });
        }
      }
      const ind = {};
      for (const x of R) { const lt = new Date(x.t + (x.t < DST ? 3 : 2) * H); const hh = lt.getUTCHours(); if (hh < 8 || hh > 18 || !Number.isFinite(x.vpd)) continue;
        const k = lt.toISOString().slice(0, 10); (ind[k] = ind[k] || {})[hh] = x.vpd; }
      let n = 0, bad = 0, c = [0, 0, 0];
      for (const [k, hv] of Object.entries(ind)) {
        const v = Object.values(hv).sort((p, q) => q - p); const exp = v.length >= 8 ? Math.round(v.slice(0, 6).reduce((p, q) => p + q, 0) / 6 * 100) / 100 : null;
        const got = K._sagDryAirDay(R, k, null); n++;
        if (got.dry6 !== exp || got.n_hours !== v.length) bad++;
        if (exp !== null) c[exp > 2.2 ? 2 : exp > 1.6 ? 1 : 0]++;
      }
      ok(n > 20 && bad === 0, "Δ " + path.basename(vp) + ": " + bad + " διαφορές σε " + n + " ημέρες");
      if (core === CORE0) console.log("  Δ " + path.basename(vp) + ": " + n + " ημέρες ίδιες · κανονικό/ξηρός/πολύ ξηρός = " + c.join("/"));
    }
  } catch (e) { f.push("ΕΞΑΙΡΕΣΗ " + (e && e.message)); }
  return f;
}

// ── Α: η αλλαγή είναι μόνο προσθήκες ──
const fa = [];
if (BASE) {
  const A = BASE.split("\n"), B = CORE0.split("\n"); let j = 0, changed = [];
  for (let i = 0; i < A.length; i++) {
    let k = j; while (k < B.length && B[k] !== A[i]) k++;
    if (k < B.length) j = k + 1; else changed.push(A[i]);
  }
  if (!(changed.length === 1 && changed[0].startsWith("const SAG_KERNEL_VERSION = 'v50.202"))) fa.push("Α1 αλλαγμένες γραμμές του πυρήνα: " + changed.length + " (επιτρέπεται μόνο η γραμμή έκδοσης)");
  const added = B.length - A.length;
  if (!(added > 100 && added < 160)) fa.push("Α2 πρόσθετες γραμμές " + added);
  console.log("  Α: " + added + " πρόσθετες γραμμές, " + changed.length + " αλλαγμένη");
}
{
  if (RAW.includes(Buffer.from([0xEF, 0xBB, 0xBF])) || RAW.includes(0)) fa.push("Α3 BOM/NUL");
  const s = RAW.toString("utf8"); if (s.split("\r\n").length !== s.split("\n").length || s.replace(/\r\n/g, "").includes("\r")) fa.push("Α4 όχι καθαρό CRLF");
  const blk = CORE0.slice(CORE0.indexOf("// ══ T-DRYAIR-01"), CORE0.indexOf("async function _sagZonesSend("));
  const writes = (blk.match(/sendData\(/g) || []).length;
  if (writes !== 1 || !/sendData\(\[\{ variable: C\.VAR,/.test(blk)) fa.push("Α5 ο νέος κώδικας πρέπει να γράφει μία φορά, μόνο τη δική του μεταβλητή (" + writes + ")");
  if (/push_alert|sendNotification|field_bundle_2|irrigation_|plant_stress|indicatorsForCrop/.test(blk)) fa.push("Α6 ο νέος κώδικας αγγίζει κάρτα/ειδοποίηση/άρδευση");
  if ((CORE0.match(/_SAG_DRYAIR_STAGE\[/g) || []).length !== 2) fa.push("Α7 το στάδιο γράφεται σε ένα σημείο και διαβάζεται σε ένα");
  if (!/catch \(_eDa\)/.test(CORE0) || !/if \(hourTich\) \{ try \{ await _sagDryAirShadow\(/.test(CORE0)) fa.push("Α8 η κλήση πρέπει να είναι ωριαία και μέσα σε try/catch");
}
const vps = ARGS.filter(a => !a.startsWith("--"));
const base = fa.concat(await run(CORE0, vps));
console.log(base.length ? "ΑΠΟΤΥΧΙΕΣ:\n  " + base.join("\n  ") : "ΒΑΣΗ: όλα πράσινα");
// ── Μ: μεταλλάξεις — κάθε βλάβη πρέπει να πιάνεται ──
const MUT = [
  ["m1 όριο 1,6→1,8", "C1: 1.6,", "C1: 1.8,"],
  ["m2 όριο 2,2→2,0", "C2: 2.2,", "C2: 2.0,"],
  ["m3 6 ώρες→5", "TOP: 6,", "TOP: 5,"],
  ["m4 ελάχιστες ώρες 8→6", "MINH: 8,", "MINH: 6,"],
  ["m5 αρχή ημέρας 8→7", "H0: 8,", "H0: 7,"],
  ["m6 τέλος ημέρας 18→19", "H1: 18,", "H1: 19,"],
  ["m7 πότισμα 1,0→0,5", "\n  RISE: _SAG_ZONE.RISE, SLOT_MS: _SAG_ZONE.SLOT_MS, WIN", "\n  RISE: 0.5, SLOT_MS: _SAG_ZONE.SLOT_MS, WIN"],
  ["m7β εξάωρο→τρίωρο", "RISE: _SAG_ZONE.RISE, SLOT_MS: _SAG_ZONE.SLOT_MS, WIN", "RISE: _SAG_ZONE.RISE, SLOT_MS: 108e5, WIN"],
  ["m8 παράθυρο 10→14", "WIN: 10,", "WIN: 14,"],
  ["m9 ελάχιστα ποτίσματα 2→1", "MINWET: 2,", "MINWET: 1,"],
  ["m10 ωράριο 19→18", "RUN_H0: 19,", "RUN_H0: 18,"],
  ["m11 ωράριο 22→23", "RUN_H1: 22,", "RUN_H1: 23,"],
  ["m12 ζώνη ώρας UTC", "TZ: 'Europe/Athens', H0", "TZ: 'UTC', H0"],
  ["m13 πρώτη εγγραφή της ώρας", "x.t >= byHour[h].t", "x.t < byHour[h].t"],
  ["m14 χωρίς πύλη καλυμμένου", "  if (!fieldConfig || !fieldConfig.covered_cultivation) return false;\n  const C = _SAG_DRYAIR, loc", "  const C = _SAG_DRYAIR, loc"],
  ["m15 χωρίς «έγινε ήδη σήμερα»", "if (lm && lm.day === day) return false;", ""],
  ["m16 κενό εξαώρου κρίνεται", "slot - st.s === 1 && x.rz - st.m >= C.RISE", "x.rz - st.m >= C.RISE"],
  ["m17 παλιά υγρασία ως μέτρηση", "rz: rzStale ? NaN : num(rzE)", "rz: num(rzE)"],
  ["m18 όριο αποδεκτού ντομάτας", "tomato:   { ok: 1.5,", "tomato:   { ok: 1.6,"],
  ["m19 άριστο αγγουριού", "optDefault: 1.10", "optDefault: 1.43 "],
  ["m20 βαθμίδα χωρίς καλλιέργεια", "const value = !present ? 'no_crop' : ", "const value = "],
  ["m21 υγρό έδαφος χωρίς έλεγχο", "x.vpd > lim.ok && x.fm === 0", "x.vpd > lim.ok"],
  ["m22 πάντα από ιστορικό", "const seeded = !prev || !(gapDays <= 2);", "const seeded = true;"],
  ["m23 ποτέ από ιστορικό μετά από κενό", "const seeded = !prev || !(gapDays <= 2);", "const seeded = !prev;"],
  ["m24 γράφει και στο bundle", "await dev.sendData([{ variable: C.VAR, value,", "await dev.sendData([{ variable: FIELD_BUNDLE_VAR, value: 0 }]);\n  await dev.sendData([{ variable: C.VAR, value,"],
  ["m25 κατάσταση χωρίς όριο ημερών", "st.wd = st.wd.sort().slice(-C.WIN);", "st.wd = st.wd.sort();"],
  ["m26 μέσος αντί για 6 ξηρότερες", "v.slice(0, C.TOP).reduce((a, b) => a + b, 0) / C.TOP", "v.reduce((a, b) => a + b, 0) / v.length"],
  ["m28 ημέρα χωρίς ζώνη", "day, tz: C.TZ, crop", "day, crop"],
  ["m27 διαβάζει από σήμερα", ".startOf('day').subtract(1, 'day')", ".startOf('day')"],
];
let alive = 0;
for (const [name, a, b] of MUT) {
  if (CORE0.split(a).length !== 2) { console.log("  ΜΕΤΑΛΛΑΞΗ ΑΚΑΛΩΔΙΩΤΗ: " + name); alive++; continue; }
  const r = await run(CORE0.replace(a, b), vps);
  if (!r.length) { console.log("  ΕΠΕΖΗΣΕ: " + name); alive++; }
}
console.log("ΜΕΤΑΛΛΑΞΕΙΣ: " + (MUT.length - alive) + "/" + MUT.length + " πιάστηκαν");
process.exit(base.length || alive ? 1 : 0);
