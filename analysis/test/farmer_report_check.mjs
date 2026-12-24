// Ελεγκτής v50.199 (20/12/2026) · T-FARMER-REPORT-01 — κουμπιά «Βρήκα προσβολή» και «Πότισα».
//  Α · _sagParseFarmerReport: ποια φορτία δέχεται, όρια ωρών/λίτρων/ημέρας, γνωστά παθογόνα μόνο.
//  Β · ο ΠΡΑΓΜΑΤΙΚΟΣ βρόχος δηλώσεων του πυρήνα: η αναφορά γίνεται γραμμή ημερολογίου f/w και ΠΟΤΕ «επιθεώρηση — καθαρό»,
//      ακόμη κι αν το φορτίο κουβαλά κατά λάθος target_pathogens· η παλιά «καθαρή επιθεώρηση» δουλεύει όπως πριν.
//  Γ · αναίρεση: f/w αφαιρούνται από το ημερολόγιο χωρίς να αγγίξουν υπόθεση· η εντολή άρδευσης (r) ποτέ.
//  Δ · συμβατότητα: ο v50.198 (git d82a30c) ΠΡΟΣΠΕΡΝΑ τα νέα φορτία — δεν τα διαβάζει ως «καθαρό».
//  Ε · widget: τα κουμπιά στέλνουν ακριβώς τα φορτία που διαβάζει ο πυρήνας, από το κανάλι inspection_declaration.
// Κάθε μετάλλαξη πρέπει να σκοτώνεται.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { createRequire } from "node:module"; import { execSync } from "node:child_process";
const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.join(here, "..", "..");
const KPATH = path.join(here, "..", "runPerTich.js");
const CORE0 = fs.readFileSync(KPATH, "utf8").replace(/\r\n/g, "\n");
const OLD = execSync("git show d82a30c:analysis/runPerTich.js", { cwd: root, maxBuffer: 64 << 20 }).toString("utf8").replace(/\r\n/g, "\n");   // v50.198
const WID0 = fs.readFileSync(path.join(root, "_dist-sagMain", "index-7cbd9a4e.js"), "utf8");
const req = createRequire(KPATH);
function load(core, extra) {
  const shim = (m) => { if (m === "@tago-io/sdk") { class S { constructor() {} } return { Analysis: S, Resources: S, Account: S, Services: S, Device: S, Utils: { getTokenByName: async () => null, envToJson: () => ({}) } }; } return req(m); };
  const quiet = { log() {}, warn() {}, error() {}, info() {}, debug() {} };
  const proc = { env: {}, exit() {}, on() {}, version: process.version, versions: process.versions };
  return new Function("require", "module", "exports", "process", "console", "__dirname", "__filename", core + "\n;return {" + extra + "};")(
    shim, { exports: {} }, {}, proc, quiet, path.dirname(KPATH), KPATH);
}
function cut(src, a, b, label) {
  const i = src.indexOf(a); if (i < 0) throw new Error(label + ": δεν βρέθηκε η αρχή");
  const j = src.indexOf(b, i + a.length); if (j < 0) throw new Error(label + ": δεν βρέθηκε το τέλος");
  return src.slice(i, j);
}
const EXTRA_NEW = "SAG_KERNEL_VERSION, moment, _SAG_UNDO_MAX_D, _sagKnownPathogenKeySet, _sagParseCaseSeed, _sagPesticideKeyByRef, PESTICIDE_PROPOSAL_PROFILE, _sagParseFarmerReport, _SAG_UNDO_KINDS";
const EXTRA_OLD = "SAG_KERNEL_VERSION, moment, _SAG_UNDO_MAX_D, _sagKnownPathogenKeySet, _sagParseCaseSeed, _sagPesticideKeyByRef, PESTICIDE_PROPOSAL_PROFILE";
const NOW = Date.parse("2026-12-20T12:00:00Z");
const P1 = "botrytis_cinerea", P2 = "phytophthora_infestans";
// Ο πραγματικός βρόχος δηλώσεων + η πραγματική συγχώνευση ημερολογίου, εκτελεσμένα με ψεύτικες εγγραφές.
function declLoop(core, K, isNew) {
  const loop = cut(core, "          let _maxDeclTs = _lastDeclTs;\n", "          // T-CASE-SEED-02", "βρόχος δηλώσεων");
  const merge = cut(core, "          if (_newJournal.length > 0 || _undoJ.length > 0) {", "\n        }\n        // ── End T-DECL-01", "συγχώνευση ημερολογίου");
  const names = ["_declRows", "_lastDeclTs", "fieldName", "measurements", "_undoCase", "_seedCase", "_declSprayed", "_declInspected", "fieldConfig",
    "_prevSharedDecl", "_unpackDecl", "_purgeShared", "_declIndicators", "moment", "_SAG_UNDO_MAX_D", "_sagKnownPathogenKeySet", "_sagParseCaseSeed",
    "_sagPesticideKeyByRef", "PESTICIDE_PROPOSAL_PROFILE", "_sagParseFarmerReport", "_SAG_UNDO_KINDS", "Date", "console"];
  const fn = new Function(...names, loop + merge + "\nreturn { _newJournal, _undoJ };");
  return (rows, prevJournal) => {
    class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
    const st = { _undoCase: {}, _declInspected: {}, _declSprayed: {}, _purgeShared: [], _declIndicators: [] };
    const declRows = rows.map((r) => ({ r: { variable: r.v, value: typeof r.p === "string" ? r.p : JSON.stringify(r.p), time: new Date(r.t).toISOString() }, t: r.t }));
    const out = fn(declRows, 0, "Αγρός", { data: {}, timezone: "Europe/Athens" }, st._undoCase, {}, st._declSprayed, st._declInspected, { covered_cultivation: false },
      { field_journal: prevJournal ? { value: JSON.stringify(prevJournal) } : undefined }, (o) => (o && typeof o === "object" && "value" in o) ? o.value : o,
      st._purgeShared, st._declIndicators, K.moment, K._SAG_UNDO_MAX_D, K._sagKnownPathogenKeySet, K._sagParseCaseSeed, K._sagPesticideKeyByRef,
      K.PESTICIDE_PROPOSAL_PROFILE, isNew ? K._sagParseFarmerReport : undefined, isNew ? K._SAG_UNDO_KINDS : undefined, FD, { log() {}, warn() {}, error() {} });
    const fj = st._declIndicators.find((x) => x.variable === "field_journal");
    return { journalAdded: out._newJournal, journal: fj ? JSON.parse(fj.value) : (st._purgeShared.includes("field_journal") ? [] : null),
      inspected: Object.keys(st._declInspected), sprayed: Object.keys(st._declSprayed), undoCase: Object.keys(st._undoCase) };
  };
}
const T = (h) => NOW - h * 36e5, MN = (h) => Math.floor(T(h) / 6e4);
function run(core, wid) {
  const f = []; const ok = (c, m) => { if (!c) f.push(m); };
  try {
    const K = load(core, EXTRA_NEW);
    ok(K.SAG_KERNEL_VERSION === "v50.202 · 2026-12-24", "Ε έκδοση (" + K.SAG_KERNEL_VERSION + ")");
    const P = (v, pl, tm) => K._sagParseFarmerReport(v, pl, tm === undefined ? T(1) : tm, NOW);
    // ── Α · συνάρτηση
    ok(P("inspection_declaration", { result: "inspected_clean", target_pathogens: [P1] }) === null, "Α1 η καθαρή επιθεώρηση δεν είναι αναφορά");
    ok(P("spray_declaration", { result: "found", found_pathogens: [P1] }) === null, "Α2 μόνο το κανάλι inspection_declaration");
    ok(P("inspection_declaration", null) === null && P("inspection_declaration", "x") === null, "Α3 μη αντικείμενο");
    const fa = P("inspection_declaration", { result: "found", found_pathogens: [P1], level: "many" });
    ok(fa && fa.j && fa.j.k === "f" && JSON.stringify(fa.j.g) === JSON.stringify([P1]) && fa.j.l === "many" && fa.j.t === MN(1), "Α4 προσβολή, πολλά (" + JSON.stringify(fa) + ")");
    const fb = P("inspection_declaration", { result: "found", found_pathogens: [P1] });
    ok(fb && fb.j && fb.j.l === "few", "Α5 προεπιλογή «λίγα»");
    const fc = P("inspection_declaration", { result: "found", found_pathogens: ["δεν_υπάρχει"] });
    ok(fc && fc.skip && !fc.j, "Α6 άγνωστο παθογόνο απορρίπτεται");
    const fd = P("inspection_declaration", { result: "found", found_pathogens: [P1, "δεν_υπάρχει", P2, P2, P2, P2] });
    ok(fd && fd.j && fd.j.g.length === 4 && !fd.j.g.includes("δεν_υπάρχει"), "Α7 έως 4, μόνο γνωστά");
    const wa = P("inspection_declaration", { result: "irrigated", hours: 2.46, liters: 7999.6, irrigation_date: "2026-12-19" });
    ok(wa && wa.j && wa.j.k === "w" && wa.j.h === 2.5 && wa.j.L === 8000 && wa.j.d === "2026-12-19", "Α8 πότισμα (" + JSON.stringify(wa) + ")");
    const wb = P("inspection_declaration", { result: "irrigated", hours: 100, liters: 2e7, irrigation_date: "2026-11-01" });
    ok(wb && wb.j && wb.j.h === undefined && wb.j.L === undefined && wb.j.d === undefined, "Α9 εκτός ορίων: ώρες > 48, λίτρα > 10 εκατ., ημέρα > 8 ημερών (" + JSON.stringify(wb) + ")");
    const wc = P("inspection_declaration", { result: "irrigated", hours: 0, liters: -5, irrigation_date: "2026-12-25" });
    ok(wc && wc.j && wc.j.h === undefined && wc.j.L === undefined && wc.j.d === undefined, "Α10 μηδέν/αρνητικά/μέλλον");
    const wd = P("inspection_declaration", { result: "irrigated" });
    ok(wd && wd.j && wd.j.k === "w" && Object.keys(wd.j).length === 2, "Α11 «πότισα» χωρίς ποσότητα = έγκυρη γραμμή");
    ok(K._SAG_UNDO_KINDS.has("f") && K._SAG_UNDO_KINDS.has("w") && !K._SAG_UNDO_KINDS.has("r"), "Α12 αναιρούνται f/w, ποτέ r");
    // ── Β · πραγματικός βρόχος
    const L = declLoop(core, K, true);
    const rows = [
      { v: "inspection_declaration", p: { result: "found", found_pathogens: [P1], level: "many", target_pathogens: [P1] }, t: T(3) },   // λάθος πεδίο μέσα: δεν γίνεται «καθαρό»
      { v: "inspection_declaration", p: { result: "irrigated", hours: 1.5, irrigation_date: "2026-12-20" }, t: T(2) },
      { v: "inspection_declaration", p: { result: "inspected_clean", target_pathogens: [P2] }, t: T(1) },
      { v: "inspection_declaration", p: { result: "found", found_pathogens: ["δεν_υπάρχει"] }, t: T(0.5) },
    ];
    const b = L(rows, null);
    const ks = b.journalAdded.map((x) => x.k).join("");
    ok(ks === "fwi", "Β1 ημερολόγιο f, w, i (" + ks + ")");
    ok(JSON.stringify(b.inspected) === JSON.stringify([P2]), "Β2 «καθαρό» ΜΟΝΟ η πραγματική επιθεώρηση (" + b.inspected + ")");
    ok(b.sprayed.length === 0 && b.undoCase.length === 0, "Β3 ούτε ψεκασμός ούτε υπόθεση");
    ok(b.journal && b.journal.length === 3 && b.journal[1].h === 1.5 && b.journal[0].l === "many", "Β4 το field_journal γράφεται (" + JSON.stringify(b.journal) + ")");
    // ── Γ · αναίρεση
    const prev = [{ t: MN(30), k: "r", x: "Βαλβίδα 1 · 30′" }, { t: MN(20), k: "f", g: [P1], l: "few" }, { t: MN(10), k: "w", h: 2 }, { t: MN(5), k: "i", g: [P2] }];
    const u = L([{ v: "declaration_undo", p: { t: MN(20), k: "f", g: [P1] }, t: T(0.2) }, { v: "declaration_undo", p: { t: MN(10), k: "w", g: [] }, t: T(0.1) },
      { v: "declaration_undo", p: { t: MN(30), k: "r", g: [] }, t: T(0.05) }], prev);
    ok(u.journal && u.journal.map((x) => x.k).join("") === "ri", "Γ1 f/w αφαιρούνται, r και i μένουν (" + JSON.stringify(u.journal) + ")");
    ok(u.undoCase.length === 0, "Γ2 αναίρεση f δεν αγγίζει υπόθεση (" + u.undoCase + ")");
    const u2 = L([{ v: "declaration_undo", p: { t: MN(5), k: "i", g: [P2] }, t: T(0.1) }], prev);
    ok(JSON.stringify(u2.undoCase) === JSON.stringify([P2]) && u2.journal.map((x) => x.k).join("") === "rfw", "Γ3 η αναίρεση επιθεώρησης δουλεύει όπως πριν");
    // ── Δ · ο v50.198 προσπερνά τα νέα φορτία
    const KO = load(OLD, EXTRA_OLD);
    ok(KO.SAG_KERNEL_VERSION === "v50.198 · 2026-12-20", "Δ0 βάση v50.198");
    const o = declLoop(OLD, KO, false)([rows[1], rows[2], { v: "inspection_declaration", p: { result: "found", found_pathogens: [P1], level: "many" }, t: T(3) }], null);
    ok(JSON.stringify(o.inspected) === JSON.stringify([P2]) && o.journalAdded.map((x) => x.k).join("") === "i", "Δ1 ο παλιός πυρήνας δεν διαβάζει τα νέα ως «καθαρό» (" + JSON.stringify(o) + ")");
    // ── Ε · widget
    ok(wid.includes('n==="found"?JSON.stringify({result:"found",found_pathogens:[c],level:(f&&f.level==="many")?"many":"few"})'), "Ε1 φορτίο προσβολής");
    ok(wid.includes('n==="irrigated"?JSON.stringify({result:"irrigated",hours:f&&f.hours,liters:f&&f.liters,irrigation_date:f&&f.date})'), "Ε2 φορτίο ποτίσματος");
    ok(wid.includes('Vn=n==="spray"?"spray_declaration":"inspection_declaration"'), "Ε3 κανάλι inspection_declaration");
    ok(wid.includes('onClick:()=>w("found",m.p.key,m.p.name),children:"🔍 Βρήκα προσβολή"'), "Ε4 κουμπί προσβολής");
    ok(wid.includes('e.jsx(SagIrrBtn,{})') && wid.includes('e.jsx(SagIrrDecl,{onDeclare:Ds})') && wid.includes('await od("irrigated",null,'), "Ε5 κουμπί/παράθυρο ποτίσματος");
    ok(wid.includes('["s","i","f","w"].indexOf(_ev.k)<0') && (wid.match(/ev9?\.k==="f"\|\|ev9?\.k==="w"\?sagJl\(ev9?\)/g) || []).length === 2, "Ε6 ημερολόγιο + αναίρεση f/w");
    ok(wid.includes('m!=="found"&&sagPendAdd(o,m)'), "Ε7 η προσβολή δεν αφήνει σημείωμα «επιθεώρηση»");
  } catch (e) { f.push("ΣΦΑΛΜΑ " + String(e && e.stack || e).slice(0, 300)); }
  return f;
}
const base = run(CORE0, WID0);
for (const x of base) console.log("  ✘", x);
console.log(base.length ? "ΑΠΟΤΥΧΙΑ βάσης: " + base.length : "ΒΑΣΗ ΟΚ");
const MUT = [
  ["κλήση αφαιρέθηκε", "K", "const _frp = _sagParseFarmerReport(r.variable, _pl, t, Date.now());", "const _frp = null;"],
  ["χωρίς continue", "K", "                continue;\n              }\n            }\n            const _targets", "              }\n            }\n            const _targets"],
  ["όλα τα κανάλια", "K", "if (variable !== 'inspection_declaration' || !pl", "if (!pl"],
  ["χωρίς έλεγχο γνωστού", "K", "x.length <= 64 && _sagKnownPathogenKeySet().has(x)).slice(0, 4)", "x.length <= 64).slice(0, 4)"],
  ["προεπιλογή πολλά", "K", "l: pl.level === 'many' ? 'many' : 'few'", "l: pl.level === 'few' ? 'few' : 'many'"],
  ["χωρίς όριο ωρών", "K", "h > 0 && h <= 48", "h > 0"],
  ["χωρίς όριο λίτρων", "K", "L > 0 && L <= 1e7", "L > 0"],
  ["χωρίς παράθυρο ημέρας", "K", "dMs <= nMs + 86400000 && dMs >= nMs - 8 * 86400000", "true"],
  ["ώρες χωρίς στρογγύλευση", "K", "j.h = Math.round(h * 10) / 10;", "j.h = h;"],
  ["αναίρεση χωρίς w", "K", "new Set(['s', 'i', 'f', 'w'])", "new Set(['s', 'i', 'f'])"],
  ["αναιρείται και r", "K", "new Set(['s', 'i', 'f', 'w'])", "new Set(['s', 'i', 'f', 'w', 'r'])"],
  ["υπόθεση και για f", "K", "if (_uk === 's' || _uk === 'i') _undoCase[_gk] = true;", "_undoCase[_gk] = true;"],
  ["φίλτρο ημερολογίου παλιό", "K", "_e && _e.k === _u.k && _SAG_UNDO_KINDS.has(_e.k)", "_e && _e.k === _u.k && (_e.k === 's' || _e.k === 'i')"],
  ["έλεγχος αναίρεσης παλιός", "K", "if (!_SAG_UNDO_KINDS.has(_uk) ||", "if ((_uk !== 's' && _uk !== 'i') ||"],
  ["widget: προσβολή ως καθαρό", "W", 'n==="found"?JSON.stringify({result:"found",found_pathogens:[c],', 'n==="found"?JSON.stringify({result:"inspected_clean",target_pathogens:[c],'],
  ["widget: χωρίς κουμπί ποτίσματος", "W", "e.jsx(SagIrrBtn,{})", "null"],
  ["widget: σημείωμα για προσβολή", "W", 'm!=="found"&&sagPendAdd(o,m)', "sagPendAdd(o,m)"],
];
let killed = 0;
for (const [name, where, a, b] of MUT) {
  const src = where === "K" ? CORE0 : WID0;
  if (src.split(a).length !== 2) { console.log("  ! άγκυρα μετάλλαξης δεν βρέθηκε μία φορά:", name); continue; }
  const m = src.replace(a, b);
  const r = where === "K" ? run(m, WID0) : run(CORE0, m);
  if (r.length) killed++; else console.log("  ΕΠΕΖΗΣΕ:", name);
}
console.log("ΜΕΤΑΛΛΑΞΕΙΣ " + killed + "/" + MUT.length);
if (base.length || killed !== MUT.length) process.exitCode = 1;
