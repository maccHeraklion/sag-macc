// Ελεγκτής v50.198 (20/12/2026) · T-DORMANT-IRR-01 + T-ALERT-EPISODE-01.
//  Α · φυλλοβόλα σε χειμερινό λήθαργο (ύπαιθρο): λίτρα 0, «Λήθαργος», η κάρτα καταπόνησης συμφωνεί· υπερκορεσμός υπερισχύει.
//  Β · ειδοποιήσεις κινδύνου/οργάνου: μία ανά ασθένεια/όργανο ανά επεισόδιο (κενό 7 ημερών), μετάβαση από την παλιά υπογραφή.
//  Δ · διαφορικό με τον v50.197 (git HEAD~ του commit της αλλαγής): ό,τι ΔΕΝ είναι φυλλοβόλο σε παράθυρο βγαίνει ΤΑΥΤΟΣΗΜΟ.
// Φορτώνει και ΕΚΤΕΛΕΙ τον πραγματικό πυρήνα (και το πραγματικό μπλοκ T-PUSH-ALERT-01). Κάθε μετάλλαξη πρέπει να σκοτώνεται.
process.env.TZ = "Europe/Athens";   // ώστε μια μετάλλαξη «τοπική ώρα αντί UTC» να φαίνεται σε κάθε μηχάνημα
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { createRequire } from "node:module"; import { execSync } from "node:child_process";
const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.join(here, "..", "..");
const KPATH = path.join(here, "..", "runPerTich.js");
const CORE0 = fs.readFileSync(KPATH, "utf8").replace(/\r\n/g, "\n");
const OLD = execSync("git show 2cba07c:analysis/runPerTich.js", { cwd: root, maxBuffer: 64 << 20 }).toString("utf8").replace(/\r\n/g, "\n");   // v50.197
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
const J = (x) => JSON.stringify(x);
const COMMON = "calculate_IrrigationVolume, getIrrigationAndPlantStressMessages, CROP_PROFILE, SAG_KERNEL_VERSION, _setCov: (v) => { _SAG_COVERED_ACTIVE = v; }";
const M = (now, extra) => { const o = Object.assign({ soil_moisture1: 19.6, soil_moisture2: 19.5, soil_temperature1: 14, soil_temperature2: 14, air_temperature: 15, air_humidity: 70,
  air_temperature_max: 18, air_temperature_min: 9, air_temperature_avg: 13 }, extra || {}); const d = {}; for (const [k, v] of Object.entries(o)) d[k] = [{ value: v, time: now }]; return { data: d, now }; };
const PR = (gen, type) => ({ name: "T", cultivation_type_general: gen, cultivation_type: type, area: 20000, soil_type: "clay_loamy", soil_texture_class: "clay_loam",
  irrigation_system: "dripIrrigation", water_quality: "excellent", irrig_fw_fraction: 0.3, irrig_application_rate_mm_h: 1.14, sensorShallow_depth_cm: 30,
  sensor_deep_depth_cm: 60, plants: 400, stage: "harvest", latitude: 35.05, longitude: 24.8, elevation_m: 40 });
const IP = (t, v = 6.7) => [{ variable: "ipsi", value: v }, { variable: "ipsi_stress_type", value: t }, { variable: "ipsi_f_M_base", value: 0.6 }];
const g = (out, k) => (out || []).find((x) => x && x.variable === k);
const DEC = "2026-12-20T10:00:00Z", JUL = "2026-07-10T10:00:00Z";
const AsyncFunction = (async () => {}).constructor;
// Το ΠΡΑΓΜΑΤΙΚΟ μπλοκ ειδοποιήσεων του πυρήνα, εκτελεσμένο με ψεύτικο ρολόι και ψεύτικη συσκευή.
function pushBlock(core, K) {
  const blk = cut(core, "        let _alertIndicators = [];\n        if (hourTich) { try {", "        // ── End T-PUSH-ALERT-01", "μπλοκ ειδοποιήσεων");
  const fn = new AsyncFunction("hourTich", "_prevBundleForWash", "perCropIndicators", "_sagPathogenNameByKey", "_sagFrostIndicators", "_sagFcOf", "measurements",
    "dev_to_send_meas", "fieldName", "console", "_sagAlertEpisode", "Date", blk + "\nreturn _alertIndicators;");
  let state = undefined;
  return async (iso, sev, kills, liters) => {
    const t0 = Date.parse(iso);
    class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(t0); } static now() { return t0; } }
    const sent = [];
    const ind = { c1: [{ variable: "grossIrrigationLiters", value: liters || 0 }, { variable: "irrigationDurationHours", value: liters ? 2 : 0 },
      ...sev.map((k) => ({ variable: "fir_message_" + k, value: "Σοβαρός — ψεκάστε" })), { variable: "fir_message_zz", value: "Χαμηλός" }] };
    const r = await fn(true, { shared: { last_alert_state: state === undefined ? undefined : { value: state } } }, ind, (k) => "Ν-" + k, () => [], () => null,
      { data: { _sagFaults: { faults: kills.map((d) => ({ dev: d, kill: true })).concat([{ dev: "soft", kill: false }]) } } },
      { sendData: async (a) => { sent.push(...a); } }, "Αγρός", { log() {} }, K._sagAlertEpisode, FD);
    state = r[0].value;
    return { sent: sent.map((x) => x.metadata.kind + ":" + String(x.value).replace("[Αγρός] ", "")), state: JSON.parse(state) };
  };
}
async function run(core) {
  const f = []; const ok = (c, m) => { if (!c) f.push(m); };
  try {
    const K = load(core, COMMON + ", _sagDormantNow, _sagDormancyText, _SAG_DORMANCY_WINDOWS, _sagAlertEpisode, _SAG_T_DORM, _SAG_T_WLOG, _SAG_T_COLD, IRRIGATION_STATE_KEYS");
    ok(K.SAG_KERNEL_VERSION === "v50.206 · 2026-12-25", "Ε έκδοση (" + K.SAG_KERNEL_VERSION + ")");
    // ── Α1 · παράθυρα ──
    const W = K._SAG_DORMANCY_WINDOWS;
    ok(Object.keys(W).length === 17 && Object.keys(W).every((k) => { const [a, b] = k.split("/"); return K.CROP_PROFILE[a] && K.CROP_PROFILE[a][b]; }), "Α1 κάθε παράθυρο αντιστοιχεί σε υπαρκτή καλλιέργεια (17)");
    ok(!Object.keys(W).some((k) => /^(olive|citrusFruits|vegetableCrops|cerealCrops|industrialCrops|ornamentalCrops)\//.test(k)), "Α2 κανένα αειθαλές/ετήσιο στα παράθυρα");
    const dn = (gen, type, day) => !!K._sagDormantNow({ cultivation_type_general: gen, cultivation_type: type }, { now: day + "T12:00:00Z" });
    ok(!dn("nutCrops", "chestnut", "2026-11-14") && dn("nutCrops", "chestnut", "2026-11-15") && dn("nutCrops", "chestnut", "2026-12-20")
      && dn("nutCrops", "chestnut", "2027-01-10") && dn("nutCrops", "chestnut", "2027-03-15") && !dn("nutCrops", "chestnut", "2027-03-16") && !dn("nutCrops", "chestnut", "2026-07-10"), "Α3 καστανιά 15/11–15/3");
    ok(dn("nutCrops", "almond", "2027-01-15") && !dn("nutCrops", "almond", "2027-01-16") && !dn("nutCrops", "almond", "2026-11-30") && dn("nutCrops", "almond", "2026-12-01"), "Α4 αμυγδαλιά 1/12–15/1");
    ok(dn("stoneFruits", "peach", "2027-01-31") && !dn("stoneFruits", "peach", "2027-02-01") && dn("vineCrops", "wine_grapes", "2027-02-28") && !dn("vineCrops", "wine_grapes", "2027-03-01")
      && dn("vineCrops", "table_grapes", "2026-12-01") && dn("specialtyMediterranean", "currants", "2026-12-25"), "Α5 ροδακινιά έως 31/1, αμπέλι έως 28/2");
    ok(!dn("olive", "koroneiki", "2026-12-20") && !dn("citrusFruits", "orange", "2026-12-20") && !dn("vegetableCrops", "tomato", "2026-12-20") && !dn("cerealCrops", "wheat", "2026-12-20")
      && !dn(undefined, undefined, "2026-12-20"), "Α6 ελιά/πορτοκαλιά/ντομάτα/σιτάρι/άγνωστο: ποτέ λήθαργος");
    ok(!K._sagDormantNow({ cultivation_type_general: "nutCrops", cultivation_type: "chestnut" }, { now: "2026-11-14T23:30:00Z" })
      && !!K._sagDormantNow({ cultivation_type_general: "nutCrops", cultivation_type: "chestnut" }, { now: "2026-11-15T00:00:00Z" })
      && !!K._sagDormantNow({ cultivation_type_general: "nutCrops", cultivation_type: "chestnut" }, { now: "2027-03-15T23:30:00Z" }), "Α7 η ημέρα μετριέται σε UTC");
    K._setCov(true);
    ok(!dn("nutCrops", "chestnut", "2026-12-20") && !dn("vineCrops", "table_grapes", "2026-12-20"), "Α8 σε κάλυψη/θερμοκήπιο: εκτός κανόνα");
    const covOut = K.calculate_IrrigationVolume(true, M(DEC), IP("DROUGHT"), PR("nutCrops", "chestnut")) || [];
    ok(!(g(covOut, "irrigation_message") || {}).metadata?.dormancy, "Α9 άρδευση σε κάλυψη: όχι «Λήθαργος»");
    K._setCov(false);
    // ── Α2 · άρδευση ──
    const o1 = K.calculate_IrrigationVolume(true, M(DEC), IP("DROUGHT"), PR("nutCrops", "chestnut")) || [];
    const m1 = g(o1, "irrigation_message") || {};
    ok(g(o1, "grossIrrigationLiters")?.value === 0 && g(o1, "irrigationDurationHours")?.value === 0, "Α10 καστανιά 20/12, ξηρό έδαφος: λίτρα 0 και ώρες 0");
    ok(m1.value === "Λήθαργος — δεν χρειάζεται πότισμα" && m1.value === K._SAG_T_DORM && m1.metadata?.color === "green" && m1.metadata?.dormancy === true, "Α11 μήνυμα «Λήθαργος», πράσινο, σημαία");
    ok(/χειμερινό λήθαργο/.test(m1.metadata?.text || "") && /ξαναρχίζει μετά τις 15\/3\.$/.test(m1.metadata?.text || "") && !/[A-Za-z_]{4,}/.test(m1.metadata?.text || ""), "Α12 κείμενο σε απλά ελληνικά με ημερομηνία επανέναρξης (" + (m1.metadata?.text || "") + ")");
    ok(K.IRRIGATION_STATE_KEYS.every((k) => g(o1, k)) && g(o1, "etc_mm_day").value === null && g(o1, "irrigation_warning").value === null, "Α13 τα υπόλοιπα κλειδιά άρδευσης σβήνουν ρητά (όχι μεταφορά από πριν)");
    ok(/μετά τις 28\/2\./.test(K._sagDormancyText({ to: 228 })) && /μετά τις 15\/1\./.test(K._sagDormancyText({ to: 115 })), "Α14 ημερομηνία ανά παράθυρο");
    const oW = K.calculate_IrrigationVolume(true, M(DEC), IP("WATERLOGGING"), PR("nutCrops", "chestnut")) || [];
    ok(g(oW, "irrigation_message")?.value === K._SAG_T_WLOG && !g(oW, "irrigation_message")?.metadata?.dormancy, "Α15 υπερκορεσμός σε λήθαργο: μένει «ΜΗΝ ποτίζετε — υπερβολικό νερό»");
    const oC = K.calculate_IrrigationVolume(true, M(DEC), IP("COLD_PHYSIOLOGICAL_DROUGHT"), PR("nutCrops", "chestnut")) || [];
    ok(g(oC, "irrigation_message")?.value === K._SAG_T_DORM, "Α16 κρύο έδαφος σε λήθαργο: «Λήθαργος»");
    const oJ = K.calculate_IrrigationVolume(true, M(JUL), IP("DROUGHT"), PR("nutCrops", "chestnut")) || [];
    ok(Number(g(oJ, "grossIrrigationLiters")?.value) > 0 && g(oJ, "irrigation_message")?.value === "Απαιτείται άρδευση", "Α17 καστανιά Ιούλιο: δόση όπως πριν");
    const oO = K.calculate_IrrigationVolume(true, M(DEC), IP("DROUGHT"), PR("olive", "koroneiki")) || [];
    ok(Number(g(oO, "grossIrrigationLiters")?.value) > 0 && !g(oO, "irrigation_message")?.metadata?.dormancy, "Α18 ελιά Δεκέμβριο: δόση όπως πριν");
    ok(K.calculate_IrrigationVolume(false, M(DEC), IP("DROUGHT"), PR("nutCrops", "chestnut")) === undefined, "Α19 εκτός ωριαίου κύκλου: τίποτα");
    const oN = K.calculate_IrrigationVolume(true, { data: {}, now: DEC }, undefined, PR("vineCrops", "wine_grapes")) || [];
    ok(g(oN, "irrigation_message")?.value === K._SAG_T_DORM && g(oN, "grossIrrigationLiters")?.value === 0, "Α20 αμπέλι χωρίς σόνδα σε λήθαργο: «Λήθαργος», λίτρα 0");
    // ── Α3 · κάρτα καταπόνησης ──
    const s1 = K.getIrrigationAndPlantStressMessages(IP("DROUGHT"), o1, "", M(DEC));
    ok(s1.length === 1 && s1[0].variable === "plant_stress" && s1[0].value === "Λήθαργος" && s1[0].metadata.color === "green" && /λήθαργο/.test(s1[0].metadata.text), "Α21 καταπόνηση σε λήθαργο: «Λήθαργος» (" + J(s1.map((x) => x.value)) + ")");
    const sW = K.getIrrigationAndPlantStressMessages(IP("WATERLOGGING"), oW, "", M(DEC));
    ok(sW[0].value === K._SAG_T_WLOG, "Α22 καταπόνηση με υπερκορεσμό: προστατευτικό μήνυμα");
    const sJ = K.getIrrigationAndPlantStressMessages(IP("DROUGHT"), oJ, "", M(JUL));
    ok(sJ.some((x) => x.value === "Ποτίστε τώρα!"), "Α23 καταπόνηση Ιούλιο: «Ποτίστε τώρα!» όπως πριν");
    // ── Δ · διαφορικό με v50.197 ──
    const O = load(OLD, COMMON);
    ok(O.SAG_KERNEL_VERSION === "v50.197 · 2026-12-10", "Δ0 η βάση σύγκρισης είναι ο v50.197");
    const strip = (x) => J(x);
    let nSame = 0;
    for (const [gen, type, now, st] of [["olive", "koroneiki", DEC, "DROUGHT"], ["citrusFruits", "orange", DEC, "DROUGHT"], ["vegetableCrops", "tomato", DEC, "DROUGHT"],
      ["nutCrops", "chestnut", JUL, "DROUGHT"], ["nutCrops", "chestnut", "2026-11-14T10:00:00Z", "DROUGHT"], ["nutCrops", "chestnut", "2027-03-16T10:00:00Z", "NORMAL"],
      ["vineCrops", "wine_grapes", "2026-09-01T10:00:00Z", "DROUGHT"], ["nutCrops", "almond", "2027-01-16T10:00:00Z", "DROUGHT"], ["nutCrops", "chestnut", DEC, "WATERLOGGING"],
      ["olive", "koroneiki", DEC, "COLD_PHYSIOLOGICAL_DROUGHT"], ["stoneFruits", "peach", "2027-02-01T10:00:00Z", "DROUGHT"]]) {
      const a = K.calculate_IrrigationVolume(true, M(now), IP(st), PR(gen, type)), b = O.calculate_IrrigationVolume(true, M(now), IP(st), PR(gen, type));
      const sa = K.getIrrigationAndPlantStressMessages(IP(st), a, "", M(now)), sb = O.getIrrigationAndPlantStressMessages(IP(st), b, "", M(now));
      if (strip(a) === strip(b) && strip(sa) === strip(sb) && Array.isArray(a) && a.length > 3) nSame++; else f.push("Δ διαφορά εκτός λήθαργου: " + type + " " + now.slice(0, 10) + " " + st);
    }
    ok(nSame === 11, "Δ1 11 περιπτώσεις εκτός λήθαργου ταυτόσημες με v50.197 (" + nSame + ")");
    const oldDec = O.calculate_IrrigationVolume(true, M(DEC), IP("DROUGHT"), PR("nutCrops", "chestnut"));
    ok(Number(g(oldDec, "grossIrrigationLiters")?.value) > 0, "Δ2 ο v50.197 έβγαζε δόση στην καστανιά τον Δεκέμβριο (αυτό διορθώνεται)");
    // ── Β1 · μνήμη επεισοδίου ──
    const E = K._sagAlertEpisode; const st = {};
    ok(J(E(st, "rk", "risk", ["a", "b"], 100)) === '["a","b"]' && J(st) === '{"rk":{"a":100,"b":100}}', "Β1 πρώτη εμφάνιση: και οι δύο νέες");
    ok(J(E(st, "rk", "risk", ["a", "b"], 100)) === "[]", "Β2 ίδια ημέρα ξανά: καμία");
    ok(J(E(st, "rk", "risk", ["a", "b", "c"], 101)) === '["c"]', "Β3 προστίθεται τρίτη: μόνο αυτή");
    ok(J(E(st, "rk", "risk", ["a"], 105)) === "[]" && st.rk.b === 101, "Β4 η β λείπει: η μνήμη της μένει στην τελευταία ημέρα");
    ok(J(E(st, "rk", "risk", ["a", "b"], 108)) === "[]" && st.rk.b === 108 && !("c" in st.rk) === false, "Β5 η β επιστρέφει μετά από 7 ημέρες ακριβώς: ίδιο επεισόδιο");
    ok(J(E(st, "rk", "risk", ["a"], 109)) === "[]" && !("c" in st.rk), "Β6 η γ σβήνει από τη μνήμη μετά από 8 ημέρες");
    ok(J(E(st, "rk", "risk", ["a", "c"], 110)) === '["c"]', "Β7 η γ επιστρέφει μετά από 9 ημέρες: νέο επεισόδιο");
    ok(J(E(st, "rk", "risk", [], 130)) === "[]" && J(st.rk) === "{}", "Β8 κανένα σοβαρό: η μνήμη αδειάζει μόνη της");
    const mg = { risk: "x,y", irr: "2026-12-20" };
    ok(J(E(mg, "rk", "risk", ["x", "y", "z"], 200)) === '["z"]' && !("risk" in mg) && J(mg.rk) === '{"x":200,"y":200,"z":200}' && mg.irr === "2026-12-20", "Β9 μετάβαση: τα τρέχοντα δεν ξαναστέλνονται, η παλιά υπογραφή σβήνει");
    const mg2 = { fault: "" }; ok(J(E(mg2, "fk", "fault", ["d1"], 200)) === '["d1"]' && !("fault" in mg2), "Β10 μετάβαση με κενή υπογραφή");
    const bad = { rk: "σκουπίδια" }; ok(J(E(bad, "rk", "risk", ["a"], 5)) === '["a"]' && J(bad.rk) === '{"a":5}', "Β11 χαλασμένη μνήμη: ξεκινά από την αρχή");
    const ar = { rk: ["a"] }; ok(J(E(ar, "rk", "risk", undefined, 5)) === "[]" && J(ar.rk) === "{}", "Β12 πίνακας/χωρίς κλειδιά: κανένα σφάλμα");
    // ── Β2 · το πραγματικό μπλοκ T-PUSH-ALERT-01 ──
    const P = pushBlock(core, K);
    let r = await P("2026-12-01T08:22:00Z", ["a"], [], 0);
    ok(J(r.sent) === '["risk:Σοβαρός κίνδυνος: Ν-a — δείτε το ταμπλό για το παράθυρο ψεκασμού."]', "Β13 πρώτη σοβαρή: μία ειδοποίηση (" + J(r.sent) + ")");
    r = await P("2026-12-01T09:22:00Z", ["a", "b"], [], 0);
    ok(J(r.sent) === '["risk:Σοβαρός κίνδυνος: Ν-b — δείτε το ταμπλό για το παράθυρο ψεκασμού."]', "Β14 δεύτερη ασθένεια: ειδοποίηση ΜΟΝΟ για αυτή (" + J(r.sent) + ")");
    r = await P("2026-12-01T10:22:00Z", ["a"], [], 0); ok(r.sent.length === 0, "Β15 η β φεύγει: καμία ειδοποίηση (πριν: νέα)");
    r = await P("2026-12-01T11:22:00Z", ["a", "b"], [], 0); ok(r.sent.length === 0, "Β16 η β επιστρέφει την ίδια ημέρα: καμία (πριν: νέα)");
    r = await P("2026-12-02T08:22:00Z", [], [], 0); ok(r.sent.length === 0 && !("risk" in r.state), "Β17 κανένα σοβαρό: καμία, χωρίς παλιά υπογραφή στην κατάσταση");
    r = await P("2026-12-05T08:22:00Z", ["b"], ["dev1"], 0);
    ok(J(r.sent) === '["sensor:Όργανο εκτός λειτουργίας: dev1 — χρειάζεται επιτόπιος έλεγχος."]', "Β18 η β μέσα σε 7 ημέρες: καμία· όργανο εκτός: μία (" + J(r.sent) + ")");
    ok(r.state.fk && r.state.fk.dev1 !== undefined && !("dev1" in r.state.rk) && !("b" in r.state.fk), "Β18β χωριστή μνήμη για ασθένειες και όργανα");
    r = await P("2026-12-05T20:22:00Z", ["b"], [], 0); ok(r.sent.length === 0, "Β19 το όργανο επανέρχεται: καμία");
    r = await P("2026-12-06T02:22:00Z", ["b"], ["dev1", "dev2"], 0);
    ok(J(r.sent) === '["sensor:Όργανο εκτός λειτουργίας: dev2 — χρειάζεται επιτόπιος έλεγχος."]', "Β20 όργανο που αναβοσβήνει δεν ξαναστέλνεται· το νέο ναι (" + J(r.sent) + ")");
    r = await P("2026-12-20T08:22:00Z", ["a", "b"], ["dev1"], 0);
    ok(r.sent.length === 2 && /Ν-a, Ν-b/.test(r.sent[0]) && /dev1/.test(r.sent[1]), "Β21 μετά από 14 ημέρες σιωπής: νέο επεισόδιο (" + J(r.sent) + ")");
    r = await P("2026-12-21T00:22:00Z", ["a", "b"], ["dev1"], 500);
    ok(J(r.sent) === '["irrigation:Πότισμα σήμερα: 500 λίτρα (≈ 2 ώρες)."]' && r.state.irr === "2026-12-21", "Β22 άρδευση: μία την ημέρα όπως πριν (" + J(r.sent) + ")");
    r = await P("2026-12-21T05:22:00Z", ["a", "b"], ["dev1"], 500); ok(r.sent.length === 0, "Β23 ίδια ημέρα: καμία");
    r = await P("2026-12-22T00:22:00Z", ["a", "b"], ["dev1"], 0); ok(r.sent.length === 0, "Β24 λίτρα 0 (π.χ. λήθαργος): καμία ειδοποίηση άρδευσης");
    // μετάβαση μέσα στο μπλοκ: κατάσταση του v50.197
    const blk = cut(core, "        let _alertIndicators = [];\n        if (hourTich) { try {", "        // ── End T-PUSH-ALERT-01", "μπλοκ");
    ok(!/_aState\.risk\b/.test(blk) && !/_aState\.fault\b/.test(blk) && !/_sevSig|_kSig/.test(blk), "Β25 κανένα υπόλοιπο της παλιάς υπογραφής στο μπλοκ");
  } catch (e) { f.push("εκτέλεση: " + (e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : e)); }
  return f;
}

const base = await run(CORE0);
if (base.length) { console.log("ΑΠΟΤΥΧΙΑ ΒΑΣΗΣ:\n  " + base.join("\n  ")); process.exit(1); }
console.log("ΒΑΣΗ: όλοι οι έλεγχοι πέρασαν");
const MUT = [
  ["m1 παράθυρο καστανιάς ως 15/6", "'nutCrops/chestnut': [1115, 315]", "'nutCrops/chestnut': [1115, 615]"],
  ["m2 παράθυρο αμυγδαλιάς ως 15/3", "'nutCrops/almond': [1201, 115]", "'nutCrops/almond': [1201, 315]"],
  ["m3 χωρίς εξαίρεση κάλυψης", "  if (_SAG_COVERED_ACTIVE) return null;\n  const w = _SAG_DORMANCY_WINDOWS[", "  const w = _SAG_DORMANCY_WINDOWS["],
  ["m4 τοπική ώρα αντί UTC", "return (d.getUTCMonth() + 1) * 100 + d.getUTCDate();", "return (d.getMonth() + 1) * 100 + d.getDate();"],
  ["m5 πύλη άρδευσης σβηστή", "if (_dormWin && _vetoType !== 'WATERLOGGING') {", "if (false && _dormWin && _vetoType !== 'WATERLOGGING') {"],
  ["m6 λήθαργος πάνω από υπερκορεσμό", "if (_dormWin && _vetoType !== 'WATERLOGGING') {", "if (_dormWin) {"],
  ["m7 λίτρα όχι 0", "    return emitIrrigationState([\n      { variable: 'grossIrrigationLiters', value: 0 },\n      { variable: 'irrigationDurationHours', value: 0 },\n      { variable: 'irrigation_message', value: _SAG_T_DORM,",
    "    return emitIrrigationState([\n      { variable: 'grossIrrigationLiters', value: 1 },\n      { variable: 'irrigationDurationHours', value: 0 },\n      { variable: 'irrigation_message', value: _SAG_T_DORM,"],
  ["m8 χωρίς σημαία λήθαργου", "text: _sagDormancyText(_dormWin), dormancy: true } },", "text: _sagDormancyText(_dormWin) } },"],
  ["m9 κάρτα καταπόνησης αγνοεί τον λήθαργο", "x.metadata.dormancy === true)) {", "x.metadata.dormancy === 'x')) {"],
  ["m10 όλα σε λήθαργο (ανεστραμμένο)", "  return inside ? { from: w[0], to: w[1] } : null;", "  return !inside ? { from: w[0], to: w[1] } : null;"],
  ["m11 κενό επεισοδίου 0", "const _SAG_ALERT_EPISODE_GAP_D = 7;", "const _SAG_ALERT_EPISODE_GAP_D = 0;"],
  ["m12 κενό με >= αντί >", "dayNow - last > _SAG_ALERT_EPISODE_GAP_D) fresh.push(k);", "dayNow - last >= _SAG_ALERT_EPISODE_GAP_D) fresh.push(k);"],
  ["m13 η μνήμη δεν ανανεώνεται", "fresh.push(k);\n    mp[k] = dayNow;\n  }", "fresh.push(k);\n    if (!(k in mp)) mp[k] = dayNow;\n  }"],
  ["m14 χωρίς μετάβαση από την παλιά υπογραφή", "state[legacyKey].split(',').filter(Boolean).forEach((k) => { mp[k] = dayNow; });", ""],
  ["m15 η παλιά υπογραφή μένει", "  delete state[legacyKey];\n", ""],
  ["m16 χωρίς καθάρισμα μνήμης", "if (dayNow - Number(mp[k]) > _SAG_ALERT_EPISODE_GAP_D) delete mp[k]; }", "}"],
  ["m17 κίνδυνος: ξανά όλο το σύνολο στο κείμενο", "'Σοβαρός κίνδυνος: ' + _sevNew.map(", "'Σοβαρός κίνδυνος: ' + _sev.map("],
  ["m18 κίνδυνος χωρίς μνήμη", "const _sevNew = _sagAlertEpisode(_aState, 'rk', 'risk', _sev, _dayNowA);", "const _sevNew = _sev;"],
  ["m19 όργανο χωρίς μνήμη", "const _killsNew = _sagAlertEpisode(_aState, 'fk', 'fault', _kills, _dayNowA);", "const _killsNew = _kills;"],
  ["m20 όργανο: ξανά όλα στο κείμενο", "'Όργανο εκτός λειτουργίας: ' + _killsNew.join(', ')", "'Όργανο εκτός λειτουργίας: ' + _kills.join(', ')"],
  ["m21 κοινή μνήμη κινδύνου/οργάνου", "_sagAlertEpisode(_aState, 'fk', 'fault', _kills, _dayNowA)", "_sagAlertEpisode(_aState, 'rk', 'fault', _kills, _dayNowA)"],
  ["m22 έκδοση", "'v50.206 · 2026-12-25'", "'v50.197 · 2026-12-10'"],
];
let killed = 0;
for (const [name, a, b] of MUT) {
  const n = CORE0.split(a).length - 1;
  if (n !== 1) { console.log("  ΜΗ ΕΦΑΡΜΟΣΙΜΗ " + name + " (βρέθηκε " + n + ")"); continue; }
  const r = await run(CORE0.replace(a, b));
  if (r.length) { killed++; console.log("  σκοτώθηκε " + name + " <- " + r[0].slice(0, 110)); } else console.log("  ΕΠΕΖΗΣΕ " + name);
}
console.log("ΜΕΤΑΛΛΑΞΕΙΣ " + killed + "/" + MUT.length);
if (killed !== MUT.length) process.exit(1);
