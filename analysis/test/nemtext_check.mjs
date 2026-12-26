// Ελεγκτής T-NEMTEXT-01 (v50.208): σε καλυμμένο αγρό το κείμενο των νηματωδών δεν εξαρτάται από τον μήνα· τίποτα άλλο δεν αλλάζει.
// Χρήση: node analysis/test/nemtext_check.mjs --prep=<προετοιμασμένος v50.208> [--base=<v50.207>] [--show]
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url)), KP = path.join(here, "..", "runPerTich.js"), req = createRequire(KP);
const arg = (n) => { const a = process.argv.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : null; };
const rd = (p) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n"), repo = rd(KP), has = repo.includes("T-NEMTEXT-01");
const PREP = arg("prep") ? rd(arg("prep")) : has ? repo : null, BASE = arg("base") ? rd(arg("base")) : has ? null : repo;
if (!PREP) { console.log("nemtext_check: ο πυρήνας δεν έχει ακόμη την αλλαγή και δεν δόθηκε --prep · ΕΠΙΤΥΧΙΑ"); process.exit(0); }
function load(src) {
  const shim = (m) => (m === "@tago-io/sdk" ? req("./test/sdk-mock.js") : req(m)), q = { log() {}, warn() {}, error() {} };
  return new Function("require", "module", "exports", "process", "console", "__dirname", "__filename", src + "\nreturn { calculate_NematodeRisk };")(shim, { exports: {} }, {}, { env: { RPERTICH_TEST_MODE: "true" }, exit() {}, on() {} }, q, path.join(here, ".."), KP);
}
const ID = "meloidogyne_incognita", MSG = "fir_message_" + ID;
const FULL = { prior_infestation_last_3_years: true, solarization_applied_last_12mo: false, resistant_cultivar_planted: false };
function calc(K, o) {
  const d = { ["nematode_dd_accumulated_" + ID]: o.dd, ["nematode_generation_index_" + ID]: o.gen, soil_moisture2: [{ value: 25 }] };
  if (o.T !== null) d.soil_temperature2 = [{ value: o.T }];
  d.nematode_t14_hist = JSON.stringify(Array.from({ length: o.nh ?? 13 }, (_, i) => ({ d: "2020-01-" + (i + 10), t: o.T ?? 20 })));
  return K.calculate_NematodeRisk(true, { data: d, now: "2026-" + String(o.m).padStart(2, "0") + "-15T09:00:00Z", timezone: "Europe/Athens" },
    { cultivation_type_general: "vegetableCrops", cultivation_type: o.crop, soil_type: "silty_clay_loam", nematode_field_history: o.fh, covered_cultivation: o.cov });
}
const get = (r) => r.find((x) => x.variable === MSG) || {};
const rest = (r) => JSON.stringify(r.map((x) => (x.variable === MSG ? { ...x, metadata: { ...x.metadata, text: null } } : x)));
const SEASONAL = /αδράνεια|Ασυνήθιστη|αισθητήρα|Σπάνια|συγκομιδή|φύτευση|φυτέψετε|Τέλος εποχής|πεδίου/;
function run(src, base) {
  const f = new Set(), ok = (c, m) => { if (!c) f.add(m); }; let K; try { K = load(src); } catch (e) { return { f: ["φόρτωση: " + e.message] }; }
  const B = base ? load(base) : null, seen = new Set(); let n = 0, chg = 0;
  for (const crop of ["cucumber", "tomato"]) for (const fh of [{}, FULL, { ...FULL, lab_result: "found", lab_date: "2025-12-20" }]) for (const nh of [3, 13])
    for (const gen of [1, 2, 4]) for (const dd of [0, 125, 330]) for (const T of [null, 9, 14.5, 26]) {
      const texts = new Set();
      for (const m of [1, 4, 7, 10, 12]) {
        const o = { crop, fh, nh, gen, dd, T, m }, c = calc(K, { ...o, cov: true }), x = get(c), t = x.metadata?.text || ""; n++;
        texts.add(t); seen.add(x.value);
        if (T !== null && !fh.lab_result) {
          const cold = T === 9 && nh === 13;
          ok(!SEASONAL.test(t), "Α1 εποχική φράση σε καλυμμένο αγρό: " + t);
          ok(/έδαφος είναι κρύο/.test(t) === cold, "Α2 «κρύο έδαφος» μόνο όταν μετρήθηκε (T=" + T + ", ημέρες " + nh + "): " + t);
          if (cold) ok(t.includes("9,0 °C") && t.includes("14 ημερών"), "Α3 γράφει τη μέτρηση: " + t);
          if (/παρακολούθηση$/.test(x.value)) ok(/Μέτριος κίνδυνος/.test(t), "Α4 παρακολούθηση: " + t);
          if (/πάρτε δείγμα/.test(x.value)) ok(/Υψηλός κίνδυνος/.test(t), "Α5 δείγμα: " + t);
          if (/καμία ένδειξη/.test(x.value) && !cold) ok(/Χαμηλός κίνδυνος/.test(t), "Α6 καμία ένδειξη: " + t);
          if (/δεν αρκούν/.test(x.value)) ok(/δεν αρκούν/.test(t), "Α7 ελλιπή στοιχεία: " + t);
        }
        if (B) {
          const b = calc(B, { ...o, cov: true }); ok(rest(c) === rest(b), "Β1 σε καλυμμένο αλλάζει κάτι εκτός από το κείμενο"); if (t !== get(b).metadata?.text) chg++;
          for (const cov of [false, undefined]) ok(JSON.stringify(calc(K, { ...o, cov })) === JSON.stringify(calc(B, { ...o, cov })), "Β2 υπαίθριος αγρός άλλαξε");
        }
      }
      if (!fh.lab_result) ok(texts.size === 1, "Γ1 ίδια κατάσταση, άλλο κείμενο ανά μήνα: " + [...texts].join(" / "));
    }
  // χωρίς την προηγούμενη έκδοση: ο υπαίθριος αγρός κρατά τα κείμενά του και τα χρώματα μένουν
  const w = { crop: "cucumber", fh: { solarization_applied_last_12mo: true }, nh: 13, gen: 1, dd: 125, T: 14.5, m: 12 }, C = { "καμία ένδειξη": "grey", "παρακολούθηση": "blue", "πάρτε δείγμα εδάφους": "orange" };
  ok(/Ασυνήθιστη/.test(get(calc(K, { ...w, cov: false })).metadata.text), "Ε1 υπαίθριος: το κείμενο άλλαξε");
  for (const gen of [1, 2, 4]) for (const dd of [0, 125, 330]) { const x = get(calc(K, { ...w, gen, dd, cov: true })), k = Object.keys(C).find((q) => x.value.endsWith(q)); ok(k && x.metadata.color === C[k], "Ε2 χρώμα " + x.value + " " + x.metadata.color); }
  for (const v of ["καμία ένδειξη", "παρακολούθηση", "πάρτε δείγμα εδάφους", "βρέθηκαν στο δείγμα"]) ok([...seen].some((x) => String(x).endsWith(v)), "Δ1 το πλέγμα δεν πέρασε από «" + v + "»");
  return { f: [...f], n, chg };
}
const r = run(PREP, BASE); if (r.f.length) { console.log("ΑΠΟΤΥΧΙΑ " + r.f.length + "\n  " + r.f.slice(0, 10).join("\n  ")); process.exit(1); }
console.log("nemtext_check: ΟΚ · " + r.n + " περιπτώσεις σε καλυμμένο αγρό, άλλαξε το κείμενο σε " + r.chg);
if (process.argv.includes("--show") && BASE) { const K = load(PREP), B = load(BASE);
  for (const [n, o] of [["αγγούρι, παρακολούθηση", { crop: "cucumber", fh: { solarization_applied_last_12mo: true }, nh: 13, gen: 1, dd: 125, T: 14.5, m: 12, cov: true }], ["ντομάτα, καμία ένδειξη", { crop: "tomato", fh: { prior_infestation_last_3_years: false, solarization_applied_last_12mo: true, resistant_cultivar_planted: true }, nh: 13, gen: 1, dd: 125, T: 14.5, m: 12, cov: true }], ["αγγούρι, κρύο έδαφος", { crop: "cucumber", fh: FULL, nh: 13, gen: 1, dd: 50, T: 10, m: 12, cov: true }], ["ΥΠΑΙΘΡΙΟ, 14,5 °C, αγγούρι", { crop: "cucumber", fh: { solarization_applied_last_12mo: true }, nh: 13, gen: 1, dd: 125, T: 14.5, m: 12, cov: false }]])
    console.log(n + "\n   πριν: " + get(calc(B, o)).value + " · " + get(calc(B, o)).metadata.text + "\n   μετά: " + get(calc(K, o)).value + " · " + get(calc(K, o)).metadata.text); }
const M = [["ισχύει παντού", "if (parameters?.covered_cultivation === true)   // T-NEMTEXT-01", "if (true)"], ["δεν ισχύει πουθενά", "if (parameters?.covered_cultivation === true)   // T-NEMTEXT-01", "if (false)"],
  ["κρύο έδαφος χωρίς μέτρηση", "      text = winterDormancy\n", "      text = Number.isFinite(soilT14dAvg)\n"], ["ποτέ κρύο έδαφος", "      text = winterDormancy\n", "      text = false\n"], ["επίπεδο: πάντα χαμηλός", "(_SAG_NEM_COVERED_TEXT[tier] || _SAG_NEM_COVERED_TEXT.informational)", "_SAG_NEM_COVERED_TEXT.informational"],
  ["αγνοεί το επίπεδο της πύλης", "(_SAG_NEM_COVERED_TEXT[tier] ||", "(_SAG_NEM_COVERED_TEXT[_rawTier] ||"], ["αλλάζει χρώμα", "watch: 'blue', informational: 'grey' };", "watch: 'grey', informational: 'grey' };"]];
let k = 0; for (const [n, a, b] of M) { if (PREP.split(a).length !== 2) { console.log("  ΔΕΝ ΕΦΑΡΜΟΣΤΗΚΕ " + n); continue; } const q = run(PREP.replace(a, () => b), BASE); if (q.f.length) k++; else console.log("  ΕΠΕΖΗΣΕ " + n); }
console.log("ΜΕΤΑΛΛΑΞΕΙΣ " + k + "/" + M.length); process.exit(k === M.length ? 0 : 1);
