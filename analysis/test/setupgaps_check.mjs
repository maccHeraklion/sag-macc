// Ελεγκτής T-SETUPGAPS-01: ο κανόνας «τι λείπει από κάθε αγρό» συμφωνεί με τον πυρήνα και με τη σελίδα του γραφείου.
// Χρήση: node analysis/test/setupgaps_check.mjs --prep=<έτοιμο consumptionDaily.js>. Χωρίς --prep ελέγχει το αποθετήριο αν έχει την αλλαγή.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, "..", ".."), KP = path.join(here, "..", "runPerTich.js"), req = createRequire(KP);
const a0 = process.argv.find((x) => x.startsWith("--prep=")), rd = (p) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const REPO = rd(path.join(here, "..", "consumptionDaily.js")), SRC = a0 ? rd(a0.slice(7)) : REPO;
if (!SRC.includes("T-SETUPGAPS-01")) { console.log("setupgaps_check: το consumptionDaily δεν έχει ακόμη την αλλαγή · ΕΠΙΤΥΧΙΑ"); process.exit(0); }
const q = { log() {}, warn() {}, error() {} };
const K = new Function("require", "module", "exports", "process", "console", "__dirname", "__filename", rd(KP) + "\nreturn { _sagSeasonKey, _SAG_SEASON_OPENER, _SAG_CROP_SEASON_OPENER, _sagFieldPurpose, _sagObservationOnly };")((m) => (m === "@tago-io/sdk" ? req("./test/sdk-mock.js") : req(m)), { exports: {} }, {}, { env: { RPERTICH_TEST_MODE: "true" }, exit() {}, on() {} }, q, path.join(here, ".."), KP);
const page = rd(path.join(root, "custom_html_files", "setup-gaps.html")), ITEMS = new Function(page.slice(page.indexOf("var ITEMS = {"), page.indexOf("var S = {")) + "return ITEMS;")();
const NOW = Date.UTC(2026, 11, 26, 4);
const FULL = { latitude: 35.1, longitude: 25.1, elevation: 100, area: 1000, soil_type: "loamy", irrigation_system: "dripIrrigation", water_quality: "good", irrig_fw_fraction: 0.3, irrig_application_rate_mm_h: 3, water_ecw_dsm: 0.8, total_plants: 100, sensorShallow_depth_cm: 10, sensor_deep_depth_cm: 30, covered_cultivation: false,
  crops: [{ cultivation_type_general: "vegetableCrops", cultivation_type: "tomato", periods: { transplantation: { start: "2026-09-01" } } }] };
const dev = (c, t = {}) => ({ tags: Object.entries({ field_purpose: "agronomy", coordinates: "35.1, 25.1", ...(c === null ? {} : { configuration: typeof c === "string" ? c : JSON.stringify(c) }), ...t }).filter(([, v]) => v !== undefined).map(([key, value]) => ({ key, value })) });
function run(src) {
  const f = new Set(), ok = (c, m) => { if (!c) f.add(m); }; let X;
  try { const m = { exports: {} }; new Function("module", "process", "console", src)(m, { env: {} }, q); X = m.exports; } catch (e) { return ["φόρτωση: " + e.message]; }
  const G = (c, t) => X.setupGaps(dev(c, t), NOW).g.join(" "), one = (over, code, t) => ok(G({ ...FULL, ...over }, t) === code, "αναμενόταν «" + code + "», βγήκε «" + G({ ...FULL, ...over }, t) + "» για " + JSON.stringify(over));
  one({}, "");
  // κάθε στοιχείο που λείπει δίνει ακριβώς τον δικό του κωδικό
  for (const [o, c] of [[{ area: 0 }, "area"], [{ area: "" }, "area"], [{ irrigation_system: null }, "sys"], [{ water_quality: "" }, "water"], [{ soil_type: null }, "soil"], [{ irrig_fw_fraction: null }, "emit"], [{ irrig_application_rate_mm_h: null }, "rate"], [{ water_ecw_dsm: null }, "ecw"], [{ water_ecw_dsm: 80 }, "ecw"], [{ total_plants: null }, "plants"],
    [{ sensorShallow_depth_cm: null }, "depth"], [{ sensorShallow_depth_cm: 15, sensor_deep_depth_cm: 5 }, "depthorder"], [{ sensorShallow_depth_cm: 30 }, "depthorder"], [{ covered_cultivation: undefined }, "cover"], [{ covered_cultivation: true }, "trans"], [{ covered_cultivation: true, cover_transmissivity: 0.85 }, ""], [{ latitude: null }, "position"], [{ latitude: 35.4 }, "posdiff"], [{ elevation: null }, "elev"], [{ crops: [], cultivation_type: "" }, "nocrop"],
    [{ soil_texture_class: "clay", soil_type: null }, ""], [{ irrig_fw_fraction: null, irrig_emitter_spacing_m: 0.4, irrig_row_spacing_m: 1 }, ""], [{ irrigation_system: "microSprayers", irrig_fw_fraction: null }, ""], [{ sensorShallow_depth_cm: null, soil_depth_count: 1 }, ""], [{ soil_type: "coir", area: null, water_quality: null, sensorShallow_depth_cm: null }, ""]]) one(o, c);
  const crop = (g, t, k, st) => ({ crops: [{ cultivation_type_general: g, cultivation_type: t, periods: st === undefined ? undefined : { [k]: { start: st } } }] });
  one(crop("vegetableCrops", "tomato"), "date"); one(crop("olive", "koroneiki"), "dateperennial"); one(crop("vegetableCrops", "tomato", "flowering", "2026-09-01"), "date");
  one(crop("vegetableCrops", "faba_bean", "germination", "20226-11-01"), "baddate"); one(crop("vegetableCrops", "tomato", "transplantation", "2026-02-31"), "baddate"); one(crop("vegetableCrops", "tomato", "transplantation", "2062-09-01"), "baddate"); one(crop("vegetableCrops", "tomato", "transplantation", "2025-05-01"), "olddate"); one(crop("olive", "koroneiki", "dormant", "1975-01-01"), "");
  const two = { crops: [FULL.crops[0], { ...FULL.crops[0], cultivation_type: "pepper" }] }; one(two, "cropareas"); one({ crops: two.crops.map((x) => ({ ...x, area_m2: 500 })) }, "");
  one({ irrig_fw_fraction: null, crops: [{ ...FULL.crops[0], area_m2: 500, irrig_emitter_spacing_m: 0.4, irrig_row_spacing_m: 1 }, { ...two.crops[1], area_m2: 500 }] }, "emit");
  one({ covered_cultivation: undefined }, "", { covered_cultivation: "no" }); one({}, "trans", { covered_cultivation: "ναι" }); one({}, "purpose", { field_purpose: undefined });
  ok(G(null) === "noconf" && G("{όχι json") === "noconf" && G("[]") === "noconf", "χωρίς ρύθμιση ή χαλασμένη ρύθμιση → noconf");
  for (const p of ["weather", "monitoring"]) { const r = X.setupGaps(dev(null, { field_purpose: p }), NOW); ok(r.measuring && !r.g.length, "σταθμός μετρήσεων: καμία έλλειψη"); }
  // συμφωνία με τον πυρήνα: πίνακες, σκοπός, ανάγνωση ημερομηνίας
  const kt = Object.fromEntries(Object.entries(K._SAG_SEASON_OPENER).map(([k, v]) => [k, v.key])), kc = Object.fromEntries(Object.entries(K._SAG_CROP_SEASON_OPENER).map(([k, v]) => [k, v.key])), srt = (o) => JSON.stringify(Object.entries(o).sort());
  ok(srt(kt) === srt(X.OPENER) && srt(kc) === srt(X.OPENER_CROP), "πίνακας ημερομηνιών διαφορετικός από τον πυρήνα");
  for (const p of ["agronomy", "weather", "automation", "monitoring", "", "άλλο"]) ok(["weather", "monitoring"].includes(K._sagFieldPurpose(dev(null, { field_purpose: p }))) === X.setupGaps(dev(FULL, { field_purpose: p }), NOW).measuring, "σκοπός «" + p + "» διαφορετικός από τον πυρήνα");
  for (const [g, key] of Object.entries(X.OPENER)) for (const st of ["2026-06-17", "20226-06-17", "17/06/2026", ""]) { const x = { cultivation_type_general: g, cultivation_type: "x", periods: { [key]: { start: st } } };
    const used = /0617$/.test(K._sagSeasonKey(x, new Date(NOW))), says = !/date/.test(G({ ...FULL, crops: [x] })); ok(used === says, "ημερομηνία «" + st + "» (" + g + "): ο πυρήνας " + (used ? "τη χρησιμοποιεί" : "την αγνοεί") + ", η λίστα λέει το αντίθετο"); }
  // κάθε κωδικός έχει κείμενο στη σελίδα και αντίστροφα
  const body = src.slice(src.indexOf("function setupGaps"), src.indexOf("return { measuring: false, g };\n}")), codes = new Set([...body.matchAll(/add\(([^;]*?)\);?/g)].flatMap((m) => [...m[1].matchAll(/"([a-z]+)"/g)].map((x) => x[1])));
  for (const c of codes) ok(ITEMS[c], "ο κωδικός " + c + " δεν έχει κείμενο στη σελίδα"); for (const c of Object.keys(ITEMS)) ok(codes.has(c), "η σελίδα περιγράφει κωδικό που δεν παράγεται: " + c);
  // τα υπόλοιπα του consumptionDaily δεν άλλαξαν
  if (src === SRC && a0) { const strip = (s) => s.split("\n").filter((l) => !/T-SETUPGAPS-01|T-CONSUMPTION-0\d|module\.exports|^\/\/   (αγρός:   g =|Από τις ετικέτες)/.test(l)).join("\n"), s = strip(SRC), i = s.indexOf("// Ποια ημερομηνία ανοίγει"), j = s.indexOf("// Αμιγής συνάρτηση (για δοκιμή): κόβει λίστα"); ok(i > 0 && s.slice(0, i) + s.slice(j) === strip(REPO), "άλλαξε κάτι εκτός από την προσθήκη"); }
  return [...f];
}
const r = run(SRC); if (r.length) { console.log("ΑΠΟΤΥΧΙΑ " + r.length + "\n  " + r.slice(0, 12).join("\n  ")); process.exit(1); }
console.log("setupgaps_check: ΟΚ · " + Object.keys(ITEMS).length + " κωδικοί, ίδιοι κανόνες ημερομηνίας και σκοπού με τον πυρήνα");
const M = [["σκουπίδι στο έτος περνά", "match(/^(\\d{4})-(\\d{2})-(\\d{2})/)", "match(/(\\d{4})-(\\d{2})-(\\d{2})/)"], ["κοιτά λάθος ημερομηνία", "x.periods[key], st", "Object.values(x.periods)[0], st"], ["κουκί ως μεταφύτευση", '"vegetableCrops/faba_bean": "germination"', '"vegetableCrops/faba_bean": "transplantation"'], ["πολυετή ως ετήσια", 'ANNUAL.includes(gen);', "true;"], ["μέλλον δεκτό", "|| t > nowMs + 370 * 864e5", ""], ["έκταση 0 δεκτή", "if (!pos(c.area))", "if (blank(c.area))"], ["ανάποδα βάθη δεκτά", "Number(sh) >= Number(dp)", "false"], ["ίδια βάθη δεκτά", "Number(sh) >= Number(dp)", "Number(sh) > Number(dp)"], ["ένα βάθος αγνοείται", "Number(c.soil_depth_count) === 1", "false"], ["υπόστρωμα ζητά νερό", 'c.soil_type === "coir"', "false"], ["ετικέτα κάλυψης αγνοείται", "cv = covTag || c.covered_cultivation", "cv = c.covered_cultivation"], ["σταθμός ζητά ρύθμιση", 'purpose === "weather" ||', ""], ["γεωμετρία μίας αρκεί", ']).every(', ']).some('], ["EC εκτός ορίων δεκτή", "ec <= 15", "true"], ["θέση 2 km", "> 2) add", "> 200) add"], ["λάθος JSON σωπαίνει", 'add("noconf"); return', "return"]];
let k = 0; for (const [n, a, b] of M) { if (SRC.split(a).length !== 2) { console.log("  ΔΕΝ ΕΦΑΡΜΟΣΤΗΚΕ " + n); continue; } if (run(SRC.replace(a, () => b)).length) k++; else console.log("  ΕΠΕΖΗΣΕ " + n); }
console.log("ΜΕΤΑΛΛΑΞΕΙΣ " + k + "/" + M.length); process.exit(k === M.length ? 0 : 1);
