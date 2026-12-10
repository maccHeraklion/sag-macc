// Ελεγκτής T-PRESSURE-OFF-01 (10/12/2026): αφαίρεση του +550 Pa (+5,5 hPa) από τον connector S2120 (SC-0024).
//   Π1 connector (αντίγραφο git): η πίεση είναι measurementValue/100, χωρίς +550 — τρέχει τον ΠΡΑΓΜΑΤΙΚΟ parser με πλαίσιο 4101.
//   Π2 Cretaweather: αφαιρεί 5,5 ΜΟΝΟ από τιμές πριν την ώρα αλλαγής· null = όπως πριν· ίδια πίεση θάλασσας πριν/μετά.
//   Π3 stationHealth: η πτώση 5,5 hPa της αλλαγής ΔΕΝ βγάζει «απότομη αλλαγή»· μια πραγματική αλλαγή αλλού ναι.
// Κάθε μετάλλαξη πρέπει να σκοτώνεται.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..");
const PARSER = fs.readFileSync(path.join(root, "payload_parsers", "sensecap_s210_parser.js"), "utf8");
const WX = fs.readFileSync(path.join(root, "custom_html_files", "weatherStation", "weather-dashboard.js"), "utf8");
const SH_FILE = path.join(root, "analysis", "stationHealth.js");
const SH = fs.readFileSync(SH_FILE, "utf8");
const req = createRequire(SH_FILE);
const H = 3600000, T0 = "2026-12-10T11:03:00Z", T0ms = Date.parse(T0);
const A = "  // ═══ ΒΟΗΘΗΤΙΚΑ ΜΕΤΕΩΡΟΛΟΓΙΑΣ", B = "  // ═══ ΤΕΛΟΣ ΒΟΗΘΗΤΙΚΩΝ ΜΕΤΕΩΡΟΛΟΓΙΑΣ";
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

function run(parser, wx, sh) {
  const f = []; const ok = (c, m) => { if (!c) f.push(m); };
  // ---- Π1 connector: πραγματική αποκωδικοποίηση πλαισίου πίεσης ----
  try {
    const P = new Function("Buffer", "payload", parser + "\nreturn { parsePayload };")(Buffer, []);   // ο parser φορτώνεται ολόκληρος
    ok(typeof P.parsePayload === "function", "Π1 parsePayload");
    // ελέγχουμε τη γραμμή πίεσης απευθείας: ψεύτικο μήνυμα barometric_pressure 101320 Pa → 1013,2 hPa
    const src = parser.match(/else if \(messages\[ii\]\.type === "barometric_pressure"\) \{[\s\S]*?data\.push\(([^;]*)\);/);
    ok(src, "Π1α δεν βρέθηκε η γραμμή πίεσης");
    if (src) {
      const val = new Function("messages", "ii", "return " + src[1] + ";")([{ type: "barometric_pressure", measurementValue: 101320 }], 0);
      ok(val.variable === "barometric_pressure_hpa" && near(val.value, 1013.2, 1e-9) && val.unit === "hPa", "Π1β 101320 Pa → 1013,2 hPa (" + JSON.stringify(val) + ")");
    }
  } catch (e) { f.push("Π1 φόρτωση parser: " + e.message); }
  ok(!/measurementValue\s*\+\s*550/.test(parser), "Π1γ δεν μένει +550 στον parser");

  // ---- Π2 Cretaweather ----
  const a = wx.indexOf(A), b = wx.indexOf(B);
  if (a < 0 || b < 0) return f.concat(["Π2 δεν βρέθηκε το μπλοκ"]);
  const blk = wx.slice(a, b);
  const load = (code) => new Function(code + "\nreturn { PARSER_PRESSURE_OFFSET_REMOVED_AT, pressureOffsetAt, pressureToMsl };")();
  let W0, W1;
  const WRE = /const PARSER_PRESSURE_OFFSET_REMOVED_AT = (null|"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ");/;
  ok(WRE.test(blk), "Π2α ώρα αλλαγής Cretaweather: null (πριν την επικόλληση) ή ώρα UTC (μετά)");
  try { W0 = load(blk.replace(WRE, "const PARSER_PRESSURE_OFFSET_REMOVED_AT = null;")); W1 = load(blk.replace(WRE, `const PARSER_PRESSURE_OFFSET_REMOVED_AT = "${T0}";`)); }
  catch (e) { return f.concat(["Π2 φόρτωση: " + e.message]); }
  ok(W0.pressureOffsetAt(T0ms + H) === 5.5 && W0.pressureOffsetAt(NaN) === 5.5, "Π2β null → 5,5 πάντα (καμία αλλαγή συμπεριφοράς)");
  ok(W1.pressureOffsetAt(T0ms - 60000) === 5.5, "Π2γ τιμή πριν την αλλαγή → −5,5");
  ok(W1.pressureOffsetAt(T0ms) === 0 && W1.pressureOffsetAt(T0ms + H) === 0, "Π2δ τιμή από την αλλαγή και μετά → 0");
  ok(W1.pressureOffsetAt(NaN) === 0, "Π2ε χωρίς χρόνο (τρέχουσα) μετά την αλλαγή → 0");
  const before = W1.pressureToMsl(1004.5 + 5.5, 176, T0ms - 300000), after = W1.pressureToMsl(1004.5, 176, T0ms + 300000);
  ok(near(before, after, 1e-9), `Π2ζ ίδια πίεση θάλασσας πριν/μετά (${before} / ${after})`);
  ok(/return msl == null \? \(Number\.isFinite\(Number\(value\)\) \? Number\(value\) - pressureOffsetAt\(t\) : value\) : msl;/.test(wx), "Π2η χωρίς υψόμετρο: αφαιρείται επίσης το +5,5");
  ok(/value: displayValue\(rec\.variable, rec\.value, rec\.time\)/.test(wx), "Π2θ οι κάρτες περνούν τον χρόνο της τιμής");

  // ---- Π3 stationHealth ----
  let K, K1;
  const ld = (src) => { const mod = { exports: {} }; new Function("require", "module", "exports", "process", src)(req, mod, mod.exports, { env: {} }); return mod.exports; };
  const SRE = /const PRESSURE_OFFSET_REMOVED_AT = (null|"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ");/;
  ok(SRE.test(sh), "Π3 ώρα αλλαγής stationHealth: null ή ώρα UTC");
  const wxT = (blk.match(WRE) || [])[1], shT = (sh.match(SRE) || [])[1];
  ok(wxT === shT, `Π3 ίδια ώρα αλλαγής σε Cretaweather και stationHealth (${wxT} / ${shT})`);
  try { K = ld(sh.replace(SRE, "const PRESSURE_OFFSET_REMOVED_AT = null;")); K1 = ld(sh.replace(SRE, `const PRESSURE_OFFSET_REMOVED_AT = "${T0}";`)); }
  catch (e) { return f.concat(["Π3 φόρτωση: " + e.message]); }
  ok(typeof K.pressureStep === "function", "Π3α εξάγεται pressureStep");
  if (typeof K.pressureStep !== "function") return f;
  // ωριαίοι μέσοι: φυσική πτώση 1 hPa/ω· αλλαγή 11:03 → η ώρα 11:00 σχεδόν όλη χωρίς +5,5: ζεύγος 10→11 = −6,4 > 6 (χειρότερη περίπτωση)
  const h0 = Date.parse("2026-12-10T06:00:00Z");
  const series = (jumpAt) => Array.from({ length: 12 }, (_, i) => {
    const h = h0 + i * H; let v = 1010 - i;            // φυσική πτώση
    if (h + H <= T0ms) v += 5.5; else if (h < T0ms) v += 5.5 * (T0ms - h) / H;   // πριν / μεικτή ώρα
    if (jumpAt != null && h >= jumpAt) v -= 9;          // πραγματική βλάβη αισθητήρα
    return [h, v];
  });
  ok(K.pressureStep(series(null), null) !== null, "Π3β ΧΩΡΙΣ φύλαξη η αλλαγή θα έβγαζε ψευδή «απότομη αλλαγή» (η φύλαξη χρειάζεται)");
  ok(K1.pressureStep(series(null)) === null, "Π3γ με την ώρα αλλαγής: καμία ψευδής «απότομη αλλαγή»");
  const real = K1.pressureStep(series(h0 + 9 * H));
  ok(real && real.at === h0 + 9 * H, "Π3δ πραγματική πτώση 9 hPa στις 15:00 πιάνεται κανονικά (" + JSON.stringify(real) + ")");
  const early = K1.pressureStep(series(h0 + 2 * H));
  ok(early && early.at === h0 + 2 * H, "Π3ε πραγματική πτώση πριν την αλλαγή πιάνεται κανονικά");
  ok(K.pressureStep(series(null)) !== null, "Π3ζ πριν οριστεί η ώρα (null) ο έλεγχος μένει όπως ήταν");
  ok(/const step = pressureStep\(pv\);/.test(sh), "Π3η ο έλεγχος H3s χρησιμοποιεί pressureStep");
  ok(/stationHealth v1\.2 · 2026-12-10/.test(sh), "Π3θ έκδοση stationHealth v1.2");
  return f;
}

const base = run(PARSER, WX, SH);
const mutants = [
  ["parser ξανά +550", "p", (s) => s.replace("value: messages[ii].measurementValue/100, unit: \"hPa\"", "value: (messages[ii].measurementValue+550)/100, unit: \"hPa\"")],
  ["Cretaweather: πάντα 5,5", "w", (s) => s.replace("return timeMs < t0 ? PARSER_PRESSURE_OFFSET_HPA : 0;", "return PARSER_PRESSURE_OFFSET_HPA;")],
  ["Cretaweather: ανάποδη σύγκριση", "w", (s) => s.replace("return timeMs < t0 ? PARSER_PRESSURE_OFFSET_HPA : 0;", "return timeMs >= t0 ? PARSER_PRESSURE_OFFSET_HPA : 0;")],
  ["Cretaweather: χωρίς χρόνο = 5,5", "w", (s) => s.replace("if (!Number.isFinite(timeMs)) return 0;", "if (!Number.isFinite(timeMs)) return PARSER_PRESSURE_OFFSET_HPA;")],
  ["Cretaweather: σταθερή αφαίρεση", "w", (s) => s.replace("const p = Number(hpa) - pressureOffsetAt(timeMs);", "const p = Number(hpa) - PARSER_PRESSURE_OFFSET_HPA;")],
  ["Cretaweather: κάρτες χωρίς χρόνο", "w", (s) => s.replace("value: displayValue(rec.variable, rec.value, rec.time) };", "value: displayValue(rec.variable, rec.value) };")],
  ["Cretaweather: χωρίς υψόμετρο ωμή", "w", (s) => s.replace("return msl == null ? (Number.isFinite(Number(value)) ? Number(value) - pressureOffsetAt(t) : value) : msl;", "return msl == null ? value : msl;")],
  ["stationHealth: χωρίς φύλαξη", "s", (s) => s.replace("    if (Number.isFinite(t0) && pv[i - 1][0] <= t0 && t0 < pv[i][0] + H) continue;\r\n", "")],
  ["stationHealth: στενή φύλαξη (ένα ζεύγος)", "s", (s) => s.replace("t0 < pv[i][0] + H) continue;", "t0 < pv[i][0]) continue;")],
  ["stationHealth: πλατιά φύλαξη (όλα)", "s", (s) => s.replace("if (Number.isFinite(t0) && pv[i - 1][0] <= t0 && t0 < pv[i][0] + H) continue;", "if (Number.isFinite(t0)) continue;")],
  ["stationHealth: παλιός βρόχος", "s", (s) => s.replace("    const step = pressureStep(pv);", "    const step = pressureStep(pv, null);")],
];
let killed = 0;
for (const [name, which, mut] of mutants) {
  const src = which === "p" ? PARSER : which === "w" ? WX : SH;
  const m = mut(src);
  if (m === src) { console.log("✗ μετάλλαξη δεν εφαρμόστηκε: " + name); continue; }
  const r = run(which === "p" ? m : PARSER, which === "w" ? m : WX, which === "s" ? m : SH);
  if (r.length) killed++; else console.log("✗ ΕΠΙΖΕΙ μετάλλαξη: " + name);
}
base.forEach((x) => console.log("✗ " + x));
console.log(`pressure_offset_check: ${base.length ? "ΑΠΟΤΥΧΙΑ" : "OK"} · μεταλλάξεις ${killed}/${mutants.length} σκοτώθηκαν`);
if (base.length || killed !== mutants.length) process.exitCode = 1;
