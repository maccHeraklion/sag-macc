// Ελεγκτής T-NEMLAB-01: αποτέλεσμα δείγματος νηματωδών — ΠΡΑΓΜΑΤΙΚΟΣ κώδικας φόρμας, συγχρονισμού, πυρήνα.
// Χρήση: --prep=<φάκελος με τα τρία έτοιμα αρχεία>· χωρίς --prep ελέγχει το αποθετήριο αν έχει την αλλαγή. [--base=<πυρήνας πριν>]
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url)), KP = path.join(here, "..", "runPerTich.js"), req = createRequire(KP);
const arg = (n) => { const a = process.argv.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : null; }, rd = (p) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const dir = arg("prep"), F0 = { K: rd(dir ? path.join(dir, "runPerTich.js") : KP), S: rd(dir ? path.join(dir, "setFieldParametersFromDeviceData.js") : path.join(here, "..", "setFieldParametersFromDeviceData.js")), F: rd(dir ? path.join(dir, "configuration.html") : path.join(here, "../../custom_html_files/configuration.html")) };
if (!F0.K.includes("T-NEMLAB-01")) { console.log("nemlab_check: ο πυρήνας δεν έχει ακόμη την αλλαγή και δεν δόθηκε --prep · ΕΠΙΤΥΧΙΑ"); process.exit(0); }
const BASE = arg("base") ? rd(arg("base")) : dir ? rd(KP) : null, ID = "meloidogyne_incognita";
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error("κομμάτι " + a.slice(0, 50)); return s.slice(i, j); };
function kernel(src) {
  const q = { log() {}, warn() {}, error() {} }, shim = (m) => (m === "@tago-io/sdk" ? req("./test/sdk-mock.js") : req(m));
  const K = new Function("require", "module", "exports", "process", "console", "__dirname", "__filename", src + "\nreturn { calculate_NematodeRisk };")(shim, { exports: {} }, {}, { env: {}, argv: [], on() {}, exit() {} }, q, path.dirname(KP), KP);
  K.answers = new Function("configuration", cut(src, "    const _nemRaw = String(", "    if (Object.keys(_nfh).length) configuration.nematode_field_history") + "\nreturn _nfh;"); return K;
}
function card(K, cfg, o = {}) {
  const T = o.T === undefined ? 22 : o.T, d = { ["nematode_dd_accumulated_" + ID]: o.dd ?? 100, ["nematode_generation_index_" + ID]: o.gen ?? 2, soil_moisture2: [{ value: 25 }] }; if (T !== null) d.soil_temperature2 = [{ value: T }];
  d.nematode_t14_hist = JSON.stringify(Array.from({ length: 13 }, (_, i) => ({ d: "2020-01-" + (i + 10), t: T ?? 20 })));
  const r = K.calculate_NematodeRisk(true, { data: d, now: o.now ?? "2027-05-01T00:21:00Z", timezone: "Europe/Athens" }, { cultivation_type_general: "vegetableCrops", cultivation_type: "cucumber", soil_type: "loamy", nematode_field_history: K.answers(cfg) });
  const g = (v) => r.find((x) => x.variable === v + ID) || {}; return { r, v: g("fir_message_").value, t: (g("fir_message_").metadata || {}).text || "", c: (g("fir_message_").metadata || {}).color, s: g("fir_").value };
}
const ANS = { nem_found_3yr: "no", nem_solarization_12mo: true, nem_resistant_cultivar: false }, lab = (r, d) => ({ ...ANS, nem_lab_result: r, nem_lab_date: d });
const S = "Νηματώδεις: πάρτε δείγμα εδάφους", C = "Νηματώδεις: καθαρό δείγμα", B = "Νηματώδεις: βρέθηκαν στο δείγμα";
function run(f, base) {
  const e = [], ok = (c, m) => { if (!c) e.push(m); };
  try {
    const K = kernel(f.K), KB = base ? kernel(base) : null, x = (r, d, o) => card(K, lab(r, d), o);
    ok(card(K, ANS).v === S, "Α0 χωρίς δήλωση ζητά δείγμα");
    let a = x("clean", "2027-04-20"); ok(a.v === C && a.c === "green" && /20\/4\/2027/.test(a.t) && /έως 19\/7\/2027/.test(a.t) && !/κρύα/.test(a.t), "Α1 καθαρό: ησυχάζει, λέει έως πότε (" + a.t + ")");
    ok(a.s === card(K, ANS).s, "Α2 ο βαθμός κινδύνου δεν αλλάζει από καθαρό δείγμα");
    ok(x("clean", "2027-02-01").v === C && x("clean", "2027-01-31").v === S, "Α3 ησυχάζει 89 ημέρες, επιστρέφει στις 90"); ok(/31\/1\/2027.*90 ημέρες/.test(x("clean", "2027-01-31").t), "Α4 μετά τη λήξη αναφέρει το παλιό δείγμα");
    ok(/κρύα εποχή/.test(x("clean", "2027-02-10").t), "Α5 χειμερινό δείγμα: προειδοποίηση"); ok(x("clean", "2027-05-01").v === C, "Α6 δείγμα της ίδιας ημέρας");
    a = x("found", "2027-04-20"); ok(a.v === B && a.c === "orange" && /γεωπόνο/.test(a.t), "Β1 βρέθηκαν"); ok(a.s >= card(K, ANS).s && card(K, lab("found", "2027-04-20"), { gen: 1, dd: 60 }).s > card(K, ANS, { gen: 1, dd: 60 }).s, "Β2 το εύρημα μετρά ως ιστορικό, παρότι δηλώθηκε «Όχι»");
    ok(x("found", "2026-06-01").v === B && x("found", "2024-04-01").v === S, "Β3 ισχύει 3 χρόνια");
    for (const T of [9, null]) { ok(x("clean", "2027-04-20", { T }).v === C && x("found", "2027-04-20", { T }).v === B, "Β4 και με κρύο έδαφος ή χωρίς αισθητήρα εδάφους"); }
    ok(card(K, ANS, { T: null }).v === "Μη διαθέσιμο", "Β5 χωρίς αισθητήρα και χωρίς δήλωση όπως πριν");
    for (const [r, d] of [["clean", ""], ["", "2027-04-20"], ["clean", "2027-05-03"], ["clean", "20/04/2027"], ["ναι", "2027-04-20"], ["clean", null], [null, null], ["found", "2027-13-45"]]) ok(x(r, d).v === S, "Γ1 ελλιπής ή λάθος δήλωση αγνοείται: " + r + "/" + d);
    if (KB) for (const gen of [1, 2, 4]) for (const dd of [0, 150, 400]) for (const T of [9, 16, 24, null]) for (const h of [{}, ANS, { nem_found_3yr: "yes" }]) ok(JSON.stringify(card(K, h, { gen, dd, T }).r) === JSON.stringify(card(KB, h, { gen, dd, T }).r), "Γ2 αγρός χωρίς δήλωση: ίδιο αποτέλεσμα με πριν");
    // συγχρονισμός: πραγματική λίστα κλειδιών
    const keys = new Function(cut(f.S, "const ROOT_KEYS = [", "\n];") + "\n];\nreturn ROOT_KEYS;")();
    ok(keys.includes("nem_lab_result") && keys.includes("nem_lab_date") && new Set(keys).size === keys.length, "Δ1 ο συγχρονισμός περνά τα δύο πεδία");
    // φόρμα
    const F = f.F, el = {}, $ = (i) => (el[i] ??= { value: "" });
    const saved = new Function("$", "return {" + F.match(/    nem_lab_result: [^\n]*\n    nem_lab_date: [^\n]*\n/)[0] + "}"); $("nem_lab_result").value = "clean"; $("nem_lab_date").value = "2027-04-20";
    ok(JSON.stringify(saved($)) === '{"nem_lab_result":"clean","nem_lab_date":"2027-04-20"}', "Ε1 αποθήκευση"); $("nem_lab_result").value = ""; $("nem_lab_date").value = ""; ok(saved($).nem_lab_result === null && saved($).nem_lab_date === null, "Ε2 κενό = σβήσιμο");
    new Function("conf", "$", cut(F, "        ['hist_verticillium','hist_phytophthora','hist_sclerotinia','hist_rhizoctonia',\n         'nem_found_3yr'", "        if (conf.susceptible_years_5yr!=null)"))({ nem_lab_result: "found", nem_lab_date: "2027-04-20" }, $); ok($("nem_lab_result").value === "found" && $("nem_lab_date").value === "2027-04-20", "Ε3 ξαναφορτώνεται");
    const G = new Function("NEM_HOSTS", "KNOT_HOSTS", "VERT_HOSTS", "PHYT_HOSTS", "SCLE_HOSTS", "RHIZ_HOSTS", "SUSC_HOSTS", cut(F, "const HOST_GATES = {", "\n};") + "\n};return HOST_GATES;")(["cucumber"]); ok(["nem_lab_result", "nem_lab_date"].every((k) => G["fld_" + k] && G["fld_" + k].sel === k && G["fld_" + k].hosts[0] === "cucumber" && F.split('id="fld_' + k + '"').length === 2 && F.split('id="' + k + '"').length === 2), "Ε4 μόνο σε καλλιέργειες που προσβάλλονται");
    const V = new Function("$", "msgs", cut(F, "  (function(){\n    var r = $('nem_lab_result').value", "  /* v27")), warn = (r, d) => { $("nem_lab_result").value = r; $("nem_lab_date").value = d; const m = []; V($, m); return m.length; };
    ok(warn("clean", "") === 1 && warn("", "2026-01-01") === 1 && warn("found", "2999-01-01") === 1 && warn("", "") === 0 && warn("clean", "2026-01-01") === 0, "Ε5 μήνυμα σε μισή ή μελλοντική δήλωση");
    const opts = [...cut(F, 'id="nem_lab_result"', "</select>").matchAll(/value="([^"]*)"/g)].map((m) => m[1]); ok(opts.join() === ",clean,found", "Ε6 επιλογές φόρμας = τιμές πυρήνα");
  } catch (x) { e.push("σφάλμα: " + x.message); } return e;
}
const r = run(F0, BASE); if (r.length) { console.log("ΑΠΟΤΥΧΙΑ\n  " + [...new Set(r)].slice(0, 15).join("\n  ")); process.exit(1); } console.log("nemlab_check: ΟΚ" + (BASE ? " (και ίδιο με πριν χωρίς δήλωση)" : ""));
const M = [["K", "90 → 900 ημέρες", "clean_sample_quiet_days: 90", "clean_sample_quiet_days: 900"], ["K", "λήξη μία μέρα μετά", "card: days >= quietDays", "card: days > quietDays"], ["K", "δέχεται μέλλον", "days >= 0 && days <= 1095", "days <= 1095"], ["K", "χωρίς λήξη ευρήματος", "days <= 1095", "true"], ["K", "εύρημα δεν μετρά στο ιστορικό", "_lab?.found ? {", "false ? {"], ["K", "χωρίς αισθητήρα σιωπά", "st.v === null && _lab?.card", "false"], ["K", "κάρτα δεν αλλάζει", "value: _lab?.card ? _lab.card.value : ", "value: "], ["K", "κείμενο δεν αλλάζει", "if (_lab?.card) text", "if (false) text"], ["K", "χρώμα δεν αλλάζει", "const color = _lab?.card ?", "const color = false ?"], ["K", "άγνωστο αποτέλεσμα περνά", "(fh.lab_result !== 'clean' && fh.lab_result !== 'found')", "false"], ["K", "σιωπά για το παλιό δείγμα", "!_lab.found && tier === 'sample_now'", "false"], ["K", "χωρίς χειμερινή προειδοποίηση", "m === 12 || m <= 3 ?", "false ?"], ["S", "δεν συγχρονίζεται", '"nem_lab_result", "nem_lab_date",', '"nem_lab_result",'], ["F", "δεν αποθηκεύεται", "nem_lab_date: $('nem_lab_date').value || null", "nem_lab_date: null"], ["F", "δεν φορτώνεται", "'nem_found_3yr','nem_lab_result','nem_lab_date','knot", "'nem_found_3yr','nem_lab_result','knot"], ["F", "φαίνεται παντού", "sel: 'nem_lab_date',   hosts: NEM_HOSTS", "sel: 'nem_lab_date',   hosts: []"], ["F", "δεν προειδοποιεί", "if (r && !d)", "if (false)"], ["F", "άλλη τιμή στη φόρμα", 'value="found"', 'value="yes"']];
let k = 0; for (const [w, n, a, b] of M) { if (F0[w].split(a).length !== 2) { console.log("  ΔΕΝ ΕΦΑΡΜΟΣΤΗΚΕ " + n); continue; } if (run({ ...F0, [w]: F0[w].replace(a, () => b) }, null).length) k++; else console.log("  ΕΠΕΖΗΣΕ " + n); }
console.log("ΜΕΤΑΛΛΑΞΕΙΣ " + k + "/" + M.length); process.exit(k === M.length ? 0 : 1);
