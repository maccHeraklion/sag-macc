// Ελεγκτής T-NEMTIER-01 (v50.206): η κάρτα νηματωδών δεν γυρίζει σε «καμία ένδειξη» όταν ο βαθμός κινδύνου ανεβαίνει.
// Χρήση: node analysis/test/nemtier_check.mjs --prep=<προετοιμασμένος v50.206> [--base=<v50.205>] [--show]
// Χωρίς --prep ελέγχει τον πυρήνα του αποθετηρίου αν έχει ήδη την αλλαγή· αλλιώς δεν έχει τι να ελέγξει.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url)), KP = path.join(here, "..", "runPerTich.js"), req = createRequire(KP);
const arg = (n) => { const a = process.argv.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : null; };
const rd = (p) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n"), repo = rd(KP), has = repo.includes("T-NEMTIER-01");
const PREP = arg("prep") ? rd(arg("prep")) : has ? repo : null, BASE = arg("base") ? rd(arg("base")) : has ? null : repo;
if (!PREP) { console.log("nemtier_check: ο πυρήνας δεν έχει ακόμη την αλλαγή και δεν δόθηκε --prep · ΕΠΙΤΥΧΙΑ"); process.exit(0); }
const seg = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error("κομμάτι: " + a.slice(0, 40)); return s.slice(i, j); };
function load(src) {
  const shim = (m) => (m === "@tago-io/sdk" ? req("./test/sdk-mock.js") : req(m)), q = { log() {}, warn() {}, error() {} };
  const K = new Function("require", "module", "exports", "process", "console", "__dirname", "__filename", src + "\nreturn { calculate_NematodeRisk, calculate_FIR, _applyConfidenceGate, _classifyNematodeTier, PATHOGEN_PROFILE, SAG_KERNEL_VERSION };")(shim, { exports: {} }, {}, { env: { RPERTICH_TEST_MODE: "true" }, exit() {}, on() {} }, q, path.join(here, ".."), KP);
  // το πραγματικό κομμάτι που μεταφράζει τις απαντήσεις της φόρμας
  K.answers = new Function("configuration", seg(src, "    const _nemRaw = String(", "    if (Object.keys(_nfh).length) configuration.nematode_field_history") + "\nreturn _nfh;");
  return K;
}
const VAL = { a: "Νηματώδεις: άμεση ενέργεια", s: "Νηματώδεις: πάρτε δείγμα εδάφους", w: "Νηματώδεις: παρακολούθηση", i: "Νηματώδεις: καμία ένδειξη", n: "Νηματώδεις: δεν αρκούν τα στοιχεία" };
const ORD = ["informational", "watch", "sample_now", "action_required"];
function card(K, o) {
  const d = { nematode_dd_accumulated_meloidogyne_incognita: o.dd ?? 0, nematode_generation_index_meloidogyne_incognita: o.gen ?? 1, soil_moisture2: [{ value: o.sm ?? 25 }] };
  if (o.T !== null) d[o.src ?? "soil_temperature2"] = [{ value: o.T ?? 20 }];
  d.nematode_t14_hist = JSON.stringify(o.hist ?? Array.from({ length: 13 }, (_, i) => ({ d: "2020-01-" + (i + 10), t: o.T14 ?? o.T ?? 20 })));
  const r = K.calculate_NematodeRisk(true, { data: d, now: o.now ?? "2026-06-15T09:00:00Z", timezone: "Europe/Athens" }, { cultivation_type_general: "vegetableCrops", cultivation_type: o.crop ?? "cucumber", soil_type: "silty_clay_loam", nematode_field_history: o.fh ?? {} });
  const g = (v) => r.find((x) => x.variable === v + "meloidogyne_incognita") || {}; return { r, v: g("fir_message_").value, m: g("fir_message_").metadata || {}, score: g("fir_").value * 100, dd: g("nematode_dd_accumulated_").value, gen: g("nematode_generation_index_").value };
}
const FH = [{}, { prior_infestation_last_3_years: true }, { prior_infestation_last_3_years: false }, { solarization_applied_last_12mo: true }];
function run(src, base) {
  const f = [], ok = (c, m) => { if (!c) f.push(m); }; let K; try { K = load(src); } catch (e) { return ["φόρτωση: " + e.message]; }
  const B = base ? load(base) : null, pol = K.PATHOGEN_PROFILE.nematodes.meloidogyne_incognita.confidence_emission_policy;
  // Α · πύλη: ποτέ πάνω από τον βαθμό, ποτέ μη επιτρεπτό, μονότονη
  for (const c of ["low", "medium", "high", "verified"]) { let prev = -1; for (const t of ORD) { const g = K._applyConfidenceGate(t, c, pol), n = ORD.indexOf(g); ok(pol[c].allowed_tiers.includes(g) && n <= ORD.indexOf(t), "Α1 " + c + "/" + t + " → " + g); ok(n >= prev, "Α2 όχι πτώση " + c + "/" + t); prev = n; } }
  ok(K._applyConfidenceGate("action_required", "medium", pol) === "sample_now", "Α3 μέτρια + ανώτερο σκαλί → δείγμα");
  // Β · πλέγμα: η κάρτα ανεβαίνει μαζί με τον βαθμό· αλλάζει έναντι της βάσης ΜΟΝΟ όπου πρέπει
  let n = 0, up = 0, honest = 0; const rank = { [VAL.i]: 0, [VAL.w]: 1, [VAL.s]: 2, [VAL.a]: 3 };
  for (const crop of ["cucumber", "tomato", "carrot"]) for (const src2 of ["soil_temperature2", "soil_temperature1", "temp_soil"]) for (const fh of FH) {
    const L = []; for (const gen of [1, 2, 3, 5]) for (const dd of [0, 60, 150, 250, 330, 450]) for (const T of [9, 14, 20, 27]) {
      const o = { crop, src: src2, fh, gen, dd, T }, x = card(K, o); n++; L.push([x.score, x.v, x.m.confidence, T]);
      if (T === 9) ok(x.v === VAL.i && x.m.color === "grey", "Β1 χειμερινή αδράνεια → καμία ένδειξη"); else {
        const raw = K._classifyNematodeTier(x.score, K.PATHOGEN_PROFILE.nematodes.meloidogyne_incognita.alert_tiers);
        if (x.m.confidence === "low") ok(x.v === (raw === "informational" ? VAL.i : VAL.n) && x.m.color === "grey", "Β2 χαμηλή βεβαιότητα, βαθμός " + x.score.toFixed(0) + " → " + x.v);
        else ok(rank[x.v] === Math.min(2, ORD.indexOf(raw)), "Β3 μέτρια, βαθμός " + x.score.toFixed(0) + " → " + x.v);
      }
      if (B) { const y = card(B, o), strip = (z) => JSON.stringify(z.r.filter((q) => !/^fir_(message_)?mel/.test(q.variable))); ok(strip(x) === strip(y) && x.score === y.score && x.m.confidence === y.m.confidence, "Β4 βαθμός, βεβαιότητα και μετρητές ίδιοι με πριν");
        if (JSON.stringify(x.r) !== JSON.stringify(y.r)) { if (x.m.confidence === "low") honest++; else { up++; ok(y.v === VAL.i && x.score >= 80, "Β5 άλλαξε μόνο κάρτα με βαθμό ≥ 80 που έγραφε «καμία ένδειξη» (" + y.v + ", " + x.score.toFixed(0) + ")"); } } }
    }
    const M = L.filter((q) => q[2] === "medium" && q[3] !== 9).sort((a, b) => a[0] - b[0]); for (let i = 1; i < M.length; i++) ok(rank[M[i][1]] >= rank[M[i - 1][1]], "Β6 μεγαλύτερος βαθμός, όχι ηπιότερη κάρτα");
  }
  if (B) ok(up > 0 && honest > 0, "Β7 το πλέγμα περνά από τις περιπτώσεις του λάθους (" + up + "/" + honest + ")");
  // Γ · κείμενο με χαμηλή βεβαιότητα
  const lo = card(K, { src: "temp_soil", gen: 2, dd: 100 }); ok(/δεν αρκούν/.test(lo.m.text) && /φόρμα ρυθμίσεων/.test(lo.m.text) && /εργαστήριο/.test(lo.m.text) && !/χαμηλός κίνδυνος/i.test(lo.m.text), "Γ1 λέει τι λείπει (" + lo.m.text + ")");
  const all3 = { prior_infestation_last_3_years: true, solarization_applied_last_12mo: false, resistant_cultivar_planted: false };
  const l3 = card(K, { src: "temp_soil", gen: 2, dd: 100, fh: all3 }); ok(l3.v === VAL.n && !/φόρμα/.test(l3.m.text), "Γ2 με όλες τις απαντήσεις δεν ξαναζητά τη φόρμα");
  ok(card(K, { T: null }).v === "Μη διαθέσιμο" && /εδάφους/.test(card(K, { T: null }).m.text), "Γ3 χωρίς θερμοκρασία εδάφους: δική της κάρτα");
  // Δ · απαντήσεις φόρμας
  const A = (s, r) => K.answers({ nem_found_3yr: "no", nem_solarization_12mo: s, nem_resistant_cultivar: r });
  ok(A(false, false).solarization_applied_last_12mo === false && A("false", "no").resistant_cultivar_planted === false, "Δ1 το «Όχι» μετρά ως απάντηση");
  ok(!("solarization_applied_last_12mo" in A(null, undefined)) && !("resistant_cultivar_planted" in A(undefined, "")), "Δ2 «Δεν γνωρίζω» δεν μετρά");
  ok(A(true, "yes").solarization_applied_last_12mo === true && A(true, "yes").resistant_cultivar_planted === true, "Δ3 το «Ναι» όπως πριν");
  ok(card(K, { src: "soil_temperature1", fh: A(false, false) }).m.confidence === "medium", "Δ4 σόνδα ενός βάθους με τρεις απαντήσεις → μέτρια");
  // Ε · χωρίς όργανο αέρα
  const par = { cultivation_type_general: "vegetableCrops", cultivation_type: "cucumber" }, mk = (d) => ({ data: { soil_temperature2: [{ value: 14 }], ...d }, now: "2026-12-25T09:00:00Z", timezone: "Europe/Athens" });
  for (const d of [{}, { air_temperature: [{ value: 15 }] }]) { const r = K.calculate_FIR(true, true, mk(d), [], par) || []; const names = r.map((x) => x.variable).filter((x) => x.startsWith("fir_message_"));
    ok(!names.includes("fir_message_meloidogyne_incognita") && names.includes("fir_message_pseudoperonospora_cubensis"), "Ε1 χωρίς μέτρηση αέρα οι νηματώδεις κρατούν την κάρτα τους, οι άλλες γράφουν «Μη διαθέσιμο»");
    if (B) { const b = B.calculate_FIR(true, true, mk(d), [], par) || []; ok(JSON.stringify(b.filter((x) => x.variable !== "fir_message_meloidogyne_incognita")) === JSON.stringify(r), "Ε2 όλες οι άλλες κάρτες ίδιες με πριν"); } }
  return Object.assign(f, { n, up, honest });
}
const r0 = run(PREP, BASE); if (r0.length) { console.log("ΑΠΟΤΥΧΙΑ " + r0.length + "\n  " + [...new Set(r0)].slice(0, 12).join("\n  ")); process.exit(1); }
console.log("nemtier_check: ΟΚ · πλέγμα " + r0.n + " περιπτώσεων · διορθώθηκαν " + r0.up + " «καμία ένδειξη» με βαθμό ≥ 80 · " + r0.honest + " «δεν αρκούν τα στοιχεία»");
if (process.argv.includes("--show")) { // εικόνα προς τα μπρος: θερμοκήπιο αγγουριού από τη σημερινή κατάσταση, ΥΠΟΘΕΣΗ για το έδαφος
  const Tm = [14.5, 15, 17, 20, 23, 25.5, 27], K1 = load(PREP), K0 = BASE ? load(BASE) : null; let s = { dd: 123.53, gen: 1 }, last = "";
  for (let d = 0; d < 200; d++) { const day = new Date(Date.UTC(2026, 11, 26 + d)), T = Tm[(day.getUTCMonth() + 1) % 12 === 0 ? 0 : day.getUTCMonth()] ?? 27, o = { ...s, T, fh: { solarization_applied_last_12mo: true }, now: day.toISOString() }, x = card(K1, o), y = K0 ? card(K0, o) : x, line = y.v + "  ||  " + x.v; if (line !== last) console.log(day.toISOString().slice(0, 10) + " βαθμός " + x.score.toFixed(0) + " γενιά " + x.gen + " · πριν: " + line); last = line; s = { dd: x.dd, gen: x.gen }; } }
const M = [["πύλη: πάλι το πρώτο", "for (let i = _order.indexOf(tier); i >= 0; i--) if", "for (let i = 0; i < 4; i++) if"], ["πύλη: επιτρέπει τα πάντα", "if (pl.allowed_tiers.includes(_order[i])) return _order[i];", "return _order[i];"], ["χαμηλή: πάλι «καμία ένδειξη»", "const _insufficient = confidence === 'low'", "const _insufficient = false && confidence === 'low'"], ["χαμηλή: και στην αδράνεια", "&& tier === 'informational' && _rawTier !== 'informational';", "&& tier === 'informational';"], ["χαμηλή: κείμενο λείπει", "    if (_insufficient) {\n      text =", "    if (_insufficient) {\n      const _x ="], ["χαμηλή: ζητά πάντα τη φόρμα", "(_populated < _histFields.length ?", "(true ?"], ["ηλιοαπολύμανση «Όχι» χάνεται", "else if (_solRaw === 'false' || _solRaw === 'no') _nfh", "else if (false) _nfh"], ["ποικιλία «Όχι» χάνεται", "else if (_resRaw === 'false' || _resRaw === 'no') _nfh", "else if (false) _nfh"], ["κενό μετρά ως «Όχι»", "else if (_solRaw === 'false' ||", "else if (_solRaw === '' || _solRaw === 'false' ||"], ["η έλλειψη αέρα σβήνει την κάρτα", "if (pth.type === 'Soil_Phenology_DD') continue;   // T-NEMTIER-01", "// T-NEMTIER-01"], ["σβήνει και άλλες κάρτες", "if (pth.type === 'Soil_Phenology_DD') continue;   // T-NEMTIER-01", "if (pth.type !== 'GDD_Pest') continue;   // T-NEMTIER-01"]];
let k = 0; for (const [n, a, b] of M) { if (PREP.split(a).length !== 2) { console.log("  ΔΕΝ ΕΦΑΡΜΟΣΤΗΚΕ " + n); continue; } const q = run(PREP.replace(a, () => b), null); if (q.length) k++; else console.log("  ΕΠΕΖΗΣΕ " + n); }
console.log("ΜΕΤΑΛΛΑΞΕΙΣ " + k + "/" + M.length); process.exit(k === M.length ? 0 : 1);
