// Ελεγκτής φόρμας v30 · T-CROPDRIP-01: τα στοιχεία σταλακτών ανά καλλιέργεια δεν χάνονται σε άνοιγμα + αποθήκευση.
// Εκτελεί τον ΠΡΑΓΜΑΤΙΚΟ κώδικα της φόρμας κομμάτι-κομμάτι σε ελάχιστο ψεύτικο DOM: φόρτωση → κάρτα → ανάγνωση κάρτας, κανόνες
// μονάδων και προειδοποιήσεις. Κάθε μετάλλαξη πρέπει να σκοτώνεται. (Πλήρης κύκλος σε browser για 138 συνδυασμούς: DEPLOY_LOG.)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const FORM = fs.readFileSync(path.join(here, "..", "..", "custom_html_files", "configuration.html"), "utf8");
const K = ["irrig_emitter_spacing_m", "irrig_row_spacing_m", "irrig_emitter_lph"], C = [".crop_emit_sp", ".crop_row_sp", ".crop_emit_lph"];
const cut = (s, a, b, incl) => { const i = s.indexOf(a), k = s.indexOf(b, i + a.length); if (i < 0 || k < 0) throw new Error("δεν βρέθηκε: " + a.slice(0, 50)); return s.slice(i, k + (incl ? b.length : 0)); };

function run(form) {
  const f = [], ok = (c, m) => { if (!c) f.push(m); };
  try {
    for (const m of form.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)) new Function(m[1]);
    // 1 · φόρτωση: το αντικείμενο που δίνεται στην κάρτα
    const hyd = cut(form, "conf.crops.forEach(c=> addCropRow({", "}));", true);
    const got = []; new Function("conf", "addCropRow", hyd)({ crops: [{ cultivation_type: "tomato", [K[0]]: 0.33, [K[1]]: 1.2, [K[2]]: 1.6 }, { cultivation_type: "tomato" }] }, (c) => got.push(c));
    ok(got[0][K[0]] === 0.33 && got[0][K[1]] === 1.2 && got[0][K[2]] === 1.6, "Φ1 η φόρτωση περνά και τις τρεις τιμές");
    ok(K.every((k) => got[1][k] === ""), "Φ2 χωρίς δήλωση → κενά πεδία");
    // 2 · εμφάνιση: η κάρτα ξαναελέγχεται αφού φορτωθεί η μέθοδος ποτίσματος
    const a = form.indexOf("$('irrigation_system').value = conf.irrigation_system;"), b = form.indexOf("if (r._syncCropIrrig) r._syncCropIrrig(); });", a);
    ok(a > 0 && b > a && b - a < 200, "Φ3 εμφάνιση πεδίων αμέσως μετά τη φόρτωση της μεθόδου");
    ok(/addEventListener\('input', function\(\)\{ state\.dirty = true; _sagCropUnitRules\(row\)\.forEach\(_sagUnitGuard\); \}\)/.test(form), "Φ4 έλεγχος μονάδας όσο γράφει");
    // 3 · ψεύτικο DOM
    const els = {}, el = (id, v = "") => ({ id, value: v, style: {}, children: [], insertAdjacentElement(p, x) { els[x.id] = x; }, appendChild(x) { this.children.push(x); }, remove() { delete els[this.id]; }, dispatchEvent() {}, addEventListener() {}, set innerHTML(x) { this.h = x; if (!x) this.children = []; }, get innerHTML() { return this.h; } });
    const mkRow = (gen, v) => { const m = { ".crop_gen": el("", gen) }; C.forEach((c, i) => { const e = el(""); let id = ""; Object.defineProperty(e, "id", { get: () => id, set: (x) => { id = x; els[x] = e; } }); e.value = v[i]; m[c] = e; }); return { m, querySelector: (s) => m[s] || null }; };
    let rows = []; for (const id of ["irrigation_system", ...K]) els[id] = el(id);
    const document = { getElementById: (i) => els[i] || null, createElement: () => el(""), querySelectorAll: (s) => { if (s !== "#cropsList .cropRow") throw new Error("sel " + s); return rows; } };
    const $ = (i) => els[i] || null;
    const lib = cut(form, "function _clean(v){", "\n}\n", true) + cut(form, "function numOrNull(v){", "\n", true) + cut(form, "var _SAG_UNIT_RULES", "\n_SAG_UNIT_RULES.forEach(function(rule){\n  var e = $(rule.id);");
    const wide = cut(form, "    var WIDE = ['olive'", "\n  })();");
    const bad = cut(form, "  [...document.querySelectorAll('#cropsList .cropRow')].forEach(function(r, i){   /* v30", "  readCropsFromUI().forEach(function(c, i){");
    const api = new Function("document", "$", "Event", lib + "\nreturn { rules:_sagCropUnitRules, all:_sagUnitGuardAll, msgs:_sagUnitMsgs, wide:function(){ var msgs=[]; (function(){" + wide + "\n})(); return msgs; }, bad:function(){ var msgs=[]; " + bad + "\nreturn msgs; } };")(document, $, Event);
    const drip = (v) => { els.irrigation_system.value = v ? "dripIrrigation" : "microSprayers"; };
    // μονάδες
    drip(true); rows = [mkRow("vegetableCrops", ["0,33", "1,2", "1,6"]), mkRow("vegetableCrops", ["33", "120", "1,6"])];
    const m = api.msgs(); ok(m.length === 2 && m.every((x) => /#2/.test(x) && /εκατοστά/.test(x)) && /0,33/.test(m[0]) && /1,2/.test(m[1]), "Μ1 33 και 120 → δύο γραμμές μόνο για την #2");
    api.all(); const e = rows[1].m[C[0]], h = els[e.id + "__unit"], btn = h && h.children.find((x) => x.onclick);
    ok(btn && btn.textContent === "Χρήση 0,33", "Μ2 κουμπί «Χρήση 0,33»"); if (btn) btn.onclick(); ok(e.value === "0,33" && !els[e.id + "__unit"], "Μ3 πάτημα → 0,33 και φεύγει");
    rows[1].m[C[0]].value = "33"; drip(false); ok(api.msgs().length === 0, "Μ4 εκτός στάγδην καμία γραμμή"); drip(true);
    // προειδοποίηση δεντρωδών
    const W = (fld, own, g = "olive") => { K.forEach((k, i) => { els[k].value = fld[i]; }); rows = [mkRow(g, own)]; return api.wide().length; };
    ok(W(["", "", ""], ["1", "6", "8"]) === 0, "Π1 πλήρης καλλιέργεια → καμία");
    ok(W(["", "", ""], ["", "", ""]) === 1, "Π2 τίποτα → προειδοποίηση"); ok(W(["", "", ""], ["1", "", "8"]) === 1, "Π3 λείπει μία → προειδοποίηση");
    ok(W(["", "6", ""], ["1", "", "8"]) === 0, "Π4 η μία από τον αγρό → καμία"); ok(W(["1", "6", "8"], ["", "", ""]) === 0, "Π5 όλα από τον αγρό → καμία"); ok(W(["", "", ""], ["", "", ""], "vegetableCrops") === 0, "Π6 κηπευτικό → καμία");
    rows = [mkRow("olive", ["1", "6", "8"]), mkRow("olive", ["", "", ""])]; ok(api.wide().length === 1, "Π7 η δεύτερη ελιά χωρίς στοιχεία → προειδοποίηση");
    // άκυρο κείμενο
    rows = [mkRow("olive", ["1", "6", "8"]), mkRow("olive", ["abc", "", "8"])]; const x = api.bad(); ok(x.length === 1 && /#2/.test(x[0]) && /απόσταση σταλακτήρων/.test(x[0]), "Α1 «abc» → μία γραμμή για την #2");
  } catch (e) { f.push("εκτέλεση: " + e.message); }
  return f;
}
const base = run(FORM); if (base.length) { console.log("X\n  " + base.join("\n  ")); process.exit(1); }
console.log("ΟΚ φόρμα v30 · στοιχεία σταλακτών ανά καλλιέργεια");
const M = [
  ["m1 φόρτωση χωρίς απόσταση σταλακτών", "          irrig_emitter_spacing_m: c.irrig_emitter_spacing_m ?? '',\n", ""], ["m2 φόρτωση χωρίς απόσταση γραμμών", "          irrig_row_spacing_m: c.irrig_row_spacing_m ?? '',\n", ""],
  ["m3 φόρτωση χωρίς παροχή", "          irrig_emitter_lph: c.irrig_emitter_lph ?? '',\n", ""], ["m4 χωρίς εμφάνιση", "if (r._syncCropIrrig) r._syncCropIrrig(); });   /* v30", "});   /* v30"],
  ["m5 χωρίς έλεγχο όσο γράφει", " _sagCropUnitRules(row).forEach(_sagUnitGuard);", ""], ["m6 κανόνες και εκτός στάγδην", "if (!sys || sys.value !== 'dripIrrigation') return [];", ""],
  ["m7 χωρίς γραμμές στο παράθυρο", "  var out = [];\n  _SAG_UNIT_RULES.concat(_sagCropUnitRules())", "  var out = [];\n  _SAG_UNIT_RULES"], ["m8 χωρίς υπόδειξη στη φόρτωση", "_sagUnitGuardAll(){ _SAG_UNIT_RULES.concat(_sagCropUnitRules())", "_sagUnitGuardAll(){ _SAG_UNIT_RULES"],
  ["m9 αγνοεί την καλλιέργεια", "return v > 0 ? v : null; };", "return null; };"], ["m10 αγνοεί τον αγρό", "(own(r, '.crop_row_sp') || rs) > 0", "own(r, '.crop_row_sp') > 0"], ["m11 αρκεί μία καλλιέργεια", "var missing = wide.some(", "var missing = wide.every("],
  ["m12 χωρίς μήνυμα άκυρου", "if (e && String(e.value).trim() !== '' && numOrNull(e.value) === null)", "if (false)"], ["m13 λάθος πεδίο γραμμών", "['.crop_row_sp', 'irrig_row_spacing_m']", "['.crop_emit_sp', 'irrig_row_spacing_m']"],
];
let k = 0; for (const [n, a, b] of M) { if (FORM.split(a).length !== 2) { console.log("  ΔΕΝ ΕΦΑΡΜΟΣΤΗΚΕ " + n); continue; } const r = run(FORM.replace(a, () => b)); if (r.length) { k++; console.log("  σκοτώθηκε " + n + " <- " + r[0]); } else console.log("  ΕΠΕΖΗΣΕ " + n); }
console.log("ΜΕΤΑΛΛΑΞΕΙΣ " + k + "/" + M.length); process.exit(k === M.length ? 0 : 1);
