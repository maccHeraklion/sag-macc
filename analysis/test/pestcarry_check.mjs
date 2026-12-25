// Ελεγκτής T-PESTCARRY-01: τα έξι είδη εντόμων θερμοκηπίου δεν μηδενίζουν τις βαθμοημέρες στην αλλαγή έτους σε καλυμμένο αγρό.
// Χρήση: node analysis/test/pestcarry_check.mjs --prep=<προετοιμασμένος πυρήνας v50.205> [--base=<πυρήνας v50.204>]
// Η βάση είναι το analysis/runPerTich.js του αποθετηρίου, εκτός αν δοθεί --base. Χωρίς --prep ελέγχει τον πυρήνα του
// αποθετηρίου, αν αυτός είναι ήδη v50.205 (μετά το ανέβασμα)· αλλιώς δεν έχει τι να ελέγξει και τελειώνει με επιτυχία.
// Ελέγχει: (Α) ότι η αλλαγή είναι μόνο οι προβλεπόμενες γραμμές, (Κ) τον κανόνα σε 8 περιπτώσεις, (Ι) ότι εκτός από την
// περίπτωση «καλυμμένος + είδος θερμοκηπίου + αλλαγή έτους» η έξοδος είναι ΙΔΙΑ με της βάσης, (Μ) ότι κάθε σκόπιμη βλάβη πιάνεται.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const KPATH = path.join(here, "..", "runPerTich.js");
const ARGS = process.argv.slice(2); const arg = (n) => { const a = ARGS.find(x => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : null; };
const rd = (p) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const repo = rd(KPATH); const repoIs205 = repo.includes("const SAG_KERNEL_VERSION = 'v50.205 · 2026-12-25';");
const PREP = arg("prep") ? rd(arg("prep")) : (repoIs205 ? repo : null);
if (!PREP) { console.log("pestcarry_check: ο πυρήνας του αποθετηρίου δεν είναι v50.205 και δεν δόθηκε --prep · τίποτα προς έλεγχο · ΕΠΙΤΥΧΙΑ"); process.exit(0); }
const BASE = arg("base") ? rd(arg("base")) : (repoIs205 ? null : repo);
function load(core) {
  const shim = (m) => { if (m === "@tago-io/sdk") { class S { constructor() {} } return { Analysis: S, Resources: S, Account: S, Services: S, Device: S, Utils: { getTokenByName: async () => "" } }; } return {}; };
  const quiet = { log() {}, warn() {}, error() {}, info() {}, debug() {} };
  return new Function("require", "module", "exports", "process", "console", "__dirname", "__filename", core
    + "\n;return { calculate_GDD, _pestPhenology, PATHOGEN_PROFILE, SAG_KERNEL_VERSION, _SAG_SEASON_COVERED_EXEMPT, _cov: (v) => { _SAG_COVERED_ACTIVE = v; } };")(
    shim, { exports: {} }, {}, { env: {}, on() {}, exit() {} }, quiet, path.dirname(KPATH), KPATH);
}
let pass = 0, fail = 0; const fails = [];
const ok = (c, name) => { if (c) pass++; else { fail++; fails.push(name); } };
const TOM = { cultivation_type_general: "vegetableCrops", cultivation_type: "tomato", latitude: 35.0 };
const ANCH = "2026-08-BIOFIX-JAN1";
function meas(o) {
  const d = { air_temperature: [{ value: o.T ?? 20 }], gdd_pest_anchor_version: ANCH };
  if (o.prevYear !== null) d.gdd_pest_season_key = String(o.prevYear ?? 2026);
  for (const [k, v] of Object.entries(o.acc || {})) d["gdd_accumulated_" + k] = v;
  return { data: d, now: o.now ?? "2027-01-02T10:21:00Z", timezone: "Europe/Athens", _prevBundleTime: "2027-01-02T09:21:00Z" };
}
function run(K, covered, o) {
  K._cov(covered);
  const out = K.calculate_GDD(true, false, meas(o), TOM) || [];
  const m = {}; for (const r of out) m[r.variable] = r.value;
  return { m, json: JSON.stringify(out) };
}
function suite(core, label) {
  const K = load(core); const before = fail;
  const EX = K._SAG_SEASON_COVERED_EXEMPT;
  const tomPests = []; for (const cat of ["insects", "mites"]) for (const [k, p] of Object.entries(K.PATHOGEN_PROFILE[cat] || {}))
    if (p.pestBaseTemp != null && (p.crops || []).some(c => c.cultivation_type === "tomato" && c.cultivation_type_general === "vegetableCrops")) tomPests.push(k);
  const inEx = tomPests.filter(k => EX.includes(k)), notEx = tomPests.filter(k => !EX.includes(k));
  ok(K.SAG_KERNEL_VERSION === "v50.205 · 2026-12-25", label + "Κ0 έκδοση (" + K.SAG_KERNEL_VERSION + ")");
  ok(inEx.includes("tuta_absoluta") && inEx.length >= 2, label + "Κ0β η ντομάτα έχει είδη θερμοκηπίου (" + inEx.join(",") + ")");
  const acc = {}; for (const k of tomPests) acc[k] = 3000;
  // Κ1 καλυμμένος, αλλαγή έτους: τα είδη θερμοκηπίου κρατούν το άθροισμα, τα άλλα μηδενίζουν
  const r1 = run(K, true, { acc });
  ok(inEx.every(k => r1.m["gdd_accumulated_" + k] >= 3000 && r1.m["gdd_accumulated_" + k] < 3002), label + "Κ1 είδη θερμοκηπίου κρατούν το άθροισμα");
  ok(notEx.every(k => r1.m["gdd_accumulated_" + k] < 2), label + "Κ2 τα υπόλοιπα είδη μηδενίζουν και σε καλυμμένο (" + notEx.length + " είδη)");
  ok(r1.m.gdd_pest_year_carried === inEx.join(",") , label + "Κ3 εσωτερικός δείκτης γράφει ποια είδη κράτησαν (" + r1.m.gdd_pest_year_carried + ")");
  ok(r1.m.gdd_pest_season_key === "2027", label + "Κ4 το κλειδί έτους προχωρά στο 2027");
  // Κ5 υπαίθριος, αλλαγή έτους: όλα μηδενίζουν, χωρίς δείκτη
  const r5 = run(K, false, { acc });
  ok(tomPests.every(k => r5.m["gdd_accumulated_" + k] < 2) && !("gdd_pest_year_carried" in r5.m), label + "Κ5 υπαίθριος: όλα μηδενίζουν, κανένας δείκτης");
  // Κ6 καλυμμένος, ίδιο έτος: καμία αλλαγή συμπεριφοράς, κανένας δείκτης
  const r6 = run(K, true, { acc, prevYear: 2027 });
  ok(tomPests.every(k => r6.m["gdd_accumulated_" + k] >= 3000) && !("gdd_pest_year_carried" in r6.m), label + "Κ6 ίδιο έτος: συνεχίζει, κανένας δείκτης");
  // Κ7 καλυμμένος, αλλαγή έτους, χωρίς προηγούμενο άθροισμα: μηδέν (όπως πριν), όχι σπορά από κλίμα
  const r7 = run(K, true, { acc: {} });
  ok(tomPests.every(k => r7.m["gdd_accumulated_" + k] < 2) && !("gdd_pest_year_carried" in r7.m), label + "Κ7 χωρίς προηγούμενο άθροισμα: μηδέν όπως πριν");
  // Κ8 το άθροισμα μετά την αλλαγή = προηγούμενο + βαθμοημέρες της ώρας (20 °C, βάση 10, 1 ώρα = 0,417)
  ok(Math.abs(r1.m.gdd_accumulated_tuta_absoluta - (3000 + 10 / 24)) < 0.011, label + "Κ8 αριθμητική (" + r1.m.gdd_accumulated_tuta_absoluta + ")");
  // Κ9 τι βλέπει ο παραγωγός: με το άθροισμα που κρατήθηκε όχι «Δεν ξεκίνησε»· με μηδενισμένο «Δεν ξεκίνησε»
  const P = K.PATHOGEN_PROFILE.insects.tuta_absoluta;
  const c1 = K._pestPhenology(P, r1.m.gdd_accumulated_tuta_absoluta, 5, P.name, 20, 70), c0 = K._pestPhenology(P, 0.4, 5, P.name, 20, 70);
  ok(c1 && c1.label !== "Δεν ξεκίνησε" && c0 && c0.label === "Δεν ξεκίνησε", label + "Κ9 κάρτα (" + (c1 && c1.label) + " / " + (c0 && c0.label) + ")");
  return fail === before;
}
// (Α) μόνο οι προβλεπόμενες γραμμές
if (BASE) {
  const b = BASE.split("\n"), p = PREP.split("\n"); const bs = new Map(); for (const l of b) bs.set(l, (bs.get(l) || 0) + 1);
  const ps = new Map(); for (const l of p) ps.set(l, (ps.get(l) || 0) + 1);
  let added = 0, removed = 0; for (const [l, n] of ps) added += Math.max(0, n - (bs.get(l) || 0)); for (const [l, n] of bs) removed += Math.max(0, n - (ps.get(l) || 0));
  ok(p.length - b.length === 16, "Α1 +16 γραμμές (" + (p.length - b.length) + ")");
  ok(added === 18 && removed === 2, "Α2 18 νέες, 2 αλλαγμένες γραμμές (" + added + "/" + removed + ")");
  ok(BASE.includes("const SAG_KERNEL_VERSION = 'v50.204 · 2026-12-25';"), "Α3 βάση v50.204");
  // (Ι) ισοδυναμία με τη βάση παντού εκτός από την περίπτωση-στόχο
  const KB = load(BASE), KP = load(PREP);
  const strip = (j) => j.replace(/v50\.20[45]/g, "V");
  const acc = { tuta_absoluta: 3000, bemisia_tabaci: 2500, tetranychus_urticae: 1800, helicoverpa_armigera: 900 };
  const cases = [["υπαίθριος αλλαγή έτους", false, { acc }], ["υπαίθριος ίδιο έτος", false, { acc, prevYear: 2027 }], ["καλυμμένος ίδιο έτος", true, { acc, prevYear: 2027 }],
    ["καλυμμένος χωρίς άθροισμα", true, { acc: {} }], ["καλυμμένος χωρίς κλειδί έτους", true, { acc, prevYear: null }], ["υπαίθριος 31/12", false, { acc, now: "2026-12-31T10:21:00Z" }], ["καλυμμένος 31/12", true, { acc, now: "2026-12-31T10:21:00Z" }]];
  for (const [n, cov, o] of cases) ok(strip(run(KB, cov, o).json) === strip(run(KP, cov, o).json), "Ι ίδια έξοδος με τη βάση: " + n);
  const rb = run(KB, true, { acc }); ok(rb.m.gdd_accumulated_tuta_absoluta < 2, "Ι0 η βάση μηδενίζει στην περίπτωση-στόχο (" + rb.m.gdd_accumulated_tuta_absoluta + ")");
}
suite(PREP, "");
// (Μ) μεταλλάξεις
const MUT = [
  ["m1 χωρίς τον όρο καλυμμένου", "return _SAG_COVERED_ACTIVE === true && _SAG_SEASON_COVERED_EXEMPT.indexOf(key) >= 0;", "return _SAG_SEASON_COVERED_EXEMPT.indexOf(key) >= 0;"],
  ["m2 όλα τα είδη", "return _SAG_COVERED_ACTIVE === true && _SAG_SEASON_COVERED_EXEMPT.indexOf(key) >= 0;", "return _SAG_COVERED_ACTIVE === true;"],
  ["m3 ξανά μηδενισμός", "            prevAcc = Number(_rawPrevAcc) || 0;\n            _pestCarried.push(pathogenKey);", "            prevAcc = 0;\n            _pestCarried.push(pathogenKey);"],
  ["m4 χωρίς δείκτη", "            _pestCarried.push(pathogenKey);\n", ""],
  ["m5 κράτημα και χωρίς αλλαγή έτους... σπορά", "if (_rolled && !_virgin && _sagPestCarriesYear(pathogenKey)) {", "if (_rolled && _sagPestCarriesYear(pathogenKey)) {"],
  ["m6 παλιά έκδοση", "'v50.205 · 2026-12-25'", "'v50.204 · 2026-12-25'"],
];
let killed = 0;
for (const [n, a, b] of MUT) {
  if (PREP.split(a).length !== 2) { fail++; fails.push("Μ σημείο μετάλλαξης όχι μοναδικό: " + n); continue; }
  const f0 = fail, p0 = pass, fl = fails.length; let dead = false;
  try { dead = !suite(PREP.replace(a, b), "[" + n + "] "); } catch (e) { dead = true; }
  fail = f0; pass = p0; fails.length = fl; if (dead) killed++; else { fail++; fails.push("Μ επέζησε: " + n); }
}
console.log(fails.map(f => "✗ " + f).join("\n"));
console.log("pestcarry_check: " + (fail ? "ΑΠΟΤΥΧΙΑ" : "ΕΠΙΤΥΧΙΑ") + " · " + pass + " έλεγχοι · μεταλλάξεις " + killed + "/" + MUT.length + " σκοτώθηκαν");
process.exit(fail ? 1 : 0);
