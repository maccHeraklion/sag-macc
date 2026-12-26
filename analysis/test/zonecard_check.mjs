// Ελεγκτής T-ZONECARD-01 (23/12/2026): σκιώδης «ζώνη του παραγωγού» σε καλυμμένους αγρούς — πυρήνας v50.201.
// Φορτώνει τον ΠΡΑΓΜΑΤΙΚΟ πυρήνα. Ελέγχει τον κανόνα, την αρχική μάθηση από ιστορικό field_bundle και ότι η σκιώδης
// εκτέλεση γράφει ΜΟΝΟ τη zonecard_shadow χωρίς να αγγίζει τους δείκτες της κάρτας. Μεταλλάξεις σκοτώνονται.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url));
const KPATH = path.join(here, "..", "runPerTich.js");
const CORE0 = fs.readFileSync(KPATH, "utf8").replace(/\r\n/g, "\n");
const req = createRequire(KPATH);
function load(core) {
  const shim = (m) => { if (m === "@tago-io/sdk") { class S { constructor() {} } return { Analysis: S, Resources: S, Account: S, Services: S, Device: S, Utils: { getTokenByName: async () => null } }; } return req(m); };
  const quiet = { log() {}, warn() {}, error() {}, info() {}, debug() {} };
  return new Function("require", "module", "exports", "process", "console", "__dirname", "__filename", core
    + "\n;return { _sagZoneStep, _sagZoneSample, _sagZoneSeed, _sagZoneShadow, SAG_KERNEL_VERSION, _substrate: (v) => { _SAG_SUBSTRATE_ACTIVE = v; } };")(
    shim, { exports: {} }, {}, { env: {}, on() {}, exit() {} }, quiet, path.dirname(KPATH), KPATH);
}
const SLOT = 216e5, DAY = 864e5, T0 = Date.UTC(2026, 9, 1);
const slotOf = (ms) => Math.floor(ms / SLOT);
// Ημέρα d: 00h m, 06h πότισμα +2, μετά πτώση. base = χαμηλό της ημέρας.
const wetDay = (base) => [base, base + 2, base + 1.4, base + 0.7];
const dryDay = (v) => [v, v, v, v];
function feed(K, days, thr = 20, st = null, d0 = 0) {
  const out = [];
  days.forEach((vals, d) => vals.forEach((m, i) => {
    if (m === null) return;
    const r = K._sagZoneStep(st, { slot: slotOf(T0 + (d0 + d) * DAY + i * SLOT), m, thr });
    if (r) { st = r.st; out.push({ d: d0 + d, i, ...r }); }
  }));
  return { st, out, last: out[out.length - 1] };
}
const REP = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const entry = (v, extra) => ({ value: v, metadata: extra || { color: "green" } });
function bundle(t, m, thr, cropId = "c1", compress = true) {
  const payload = { shared: {}, crops: [{ id: cropId, indicators: { soil_moisture_rootzone: entry(m), irrigation_start_moisture: entry(thr), irrigation_message: entry("Δεν χρειάζεται") } }] };
  return { time: new Date(t).toISOString(), metadata: compress
    ? { schema: { compression: "deflate-raw-base64" }, data: zlib.deflateRawSync(Buffer.from(JSON.stringify(payload), "utf8")).toString("base64") }
    : payload };
}
const history = (days) => { const out = []; for (let d = 0; d < days; d++) wetDay(30).forEach((m, i) => { out.push(bundle(T0 + d * DAY + i * SLOT + 21 * 6e4, m, 20)); out.push(bundle(T0 + d * DAY + i * SLOT + 81 * 6e4, 99, 20)); }); return out.reverse(); };
function dev(store) {
  const log = { reads: [], writes: [] };
  return { log, getData: async (q) => { log.reads.push(q); const v = q.variables[0]; if (store.fail === v) throw new Error("ανάγνωση"); return (store[v] || []).slice(0, q.qty); },
    sendData: async (rows) => { const arr = Array.isArray(rows) ? rows : [rows]; log.writes.push(...arr); for (const r of arr) store[r.variable] = [r, ...(store[r.variable] || [])]; } };
}
const IND = (m, extra = []) => ({ c1: [{ variable: "soil_moisture_rootzone", value: m, metadata: {} }, { variable: "irrigation_start_moisture", value: 20, metadata: {} },
  { variable: "irrigation_message", value: "Δεν χρειάζεται", metadata: { color: "green" } }, { variable: "irrigation_sensor_fault", value: null, metadata: {} }, ...extra] });
const CROPS = [{ id: "c1" }];
const COV = { covered_cultivation: true };

async function run(core) {
  const f = []; const ok = (c, m) => { if (!c) f.push(m); };
  try {
    const K = load(core);
    ok(K.SAG_KERNEL_VERSION === "v50.208 · 2026-12-26", "Ε έκδοση");
    // ── Κ: ο κανόνας ──
    const a = feed(K, REP(7, () => wetDay(30)).concat([dryDay(30)]));
    ok(a.st.z === null && !a.last.active, "Κ1 με 7 ημέρες ποτίσματος δεν ενεργοποιείται");
    const b = feed(K, REP(8, () => wetDay(30)).concat([[30, 32, 31.4, 30.7]]));
    ok(b.last.active && Math.abs(b.st.z[0] - 29) < 1e-9 && Math.abs(b.st.z[1] - 33) < 1e-9, "Κ2 με 8 ημέρες: ζώνη 29–33 (" + JSON.stringify(b.st.z) + ")");
    ok(b.last.active && b.last.limit === b.st.z[0], "Κ3 όριο = κάτω όριο ζώνης όταν είναι πάνω από το σημερινό");
    const hi = feed(K, REP(10, () => wetDay(30)), 31);
    ok(hi.last.active && hi.last.limit === 31, "Κ4 όριο = σημερινό όταν είναι ψηλότερο από τη ζώνη");
    const one = feed(K, [[30, 28, 30, 30]], 20, b.st, 9);
    ok(one.out.every((r) => r.state === "in"), "Κ5 ένα χαμηλό δείγμα δεν αρκεί");
    const two = feed(K, [[30, 28, 28, 30]], 20, b.st, 9);
    ok(two.out.filter((r) => r.state === "below").length === 1, "Κ6 δύο διαδοχικά χαμηλά → below");
    const stop = feed(K, REP(20, () => dryDay(25)), 20, b.st, 9);
    ok(stop.out.filter((r) => r.d < 9 + 13).every((r) => r.active && r.state !== undefined), "Κ7 μένει ενεργή όταν σταματά το πότισμα");
    ok(stop.out.some((r) => r.d < 11 && r.state === "below"), "Κ8 η διακοπή ποτίσματος πιάνεται");
    ok(!stop.last.active && stop.last.state === "in", "Κ9 μετά από 14 ημέρες η ζώνη λήγει (" + stop.last.active + ")");
    ok(Math.abs(stop.st.z[0] - 29) < 1e-9, "Κ10 δεν μαθαίνει από ημέρες χωρίς πότισμα");
    const flat = feed(K, REP(20, () => [30, 30.9, 30.5, 30]));
    ok(flat.st.z === null, "Κ11 άνοδος κάτω από 1 μονάδα δεν είναι πότισμα");
    const gap = feed(K, REP(20, () => [30, null, 32, 31]));
    ok(gap.st.z === null, "Κ12 άνοδος σε κενό > 6 ωρών δεν μετράει");
    ok(K._sagZoneStep(b.st, { slot: b.st.s, m: 10, thr: 20 }) === null, "Κ13 ένα δείγμα ανά εξάωρο");
    ok(JSON.stringify(b.st).length < 1000, "Κ14 μικρή κατάσταση");
    const before = JSON.stringify(b.st); feed(K, [[30, 28, 28, 30]], 20, b.st, 9);
    ok(JSON.stringify(b.st) === before, "Κ15 η προηγούμενη κατάσταση δεν μεταβάλλεται");
    // ── Δ: δείγμα ──
    const map = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && typeof v === "object" ? v : entry(v)]));
    const base = { soil_moisture_rootzone: 30, irrigation_start_moisture: 20 };
    ok(K._sagZoneSample(map(base)).m === 30, "Δ1 δείγμα");
    ok(K._sagZoneSample(map({ ...base, irrigation_sensor_fault: "βλάβη" })) === null, "Δ2 βλάβη σόνδας → καμία κρίση");
    ok(K._sagZoneSample(map({ ...base, soil_moisture_rootzone: { value: 30, metadata: { _s: 1 } } })) === null, "Δ3 παλιά μεταφερμένη τιμή → τίποτα");
    ok(K._sagZoneSample(map({ soil_moisture_rootzone: 30, soil_moisture_lower_limit: 18 })).thr === 18, "Δ4 εφεδρικό όριο");
    ok(K._sagZoneSample(map({ irrigation_start_moisture: 20 })) === null && K._sagZoneSample(map({ soil_moisture_rootzone: 30 })) === null, "Δ5 λείπει μέγεθος → τίποτα");
    // ── Σ: αρχική μάθηση και εγγραφή ──
    const now = T0 + 12 * DAY + 21 * 6e4;
    const seed = K._sagZoneSeed(history(13), "c1", slotOf(now));
    ok(seed && seed.z && Math.abs(seed.z[0] - 29) < 1e-9, "Σ1 μάθηση από συμπιεσμένο ιστορικό, πρώτη εγγραφή κάθε εξαώρου (" + JSON.stringify(seed && seed.z) + ")");
    ok(seed.s === slotOf(now) - 1, "Σ2 το τρέχον και τα μελλοντικά εξάωρα εξαιρούνται");
    const plain = K._sagZoneSeed([bundle(T0, 30, 20, "c1", false)], "c1", slotOf(now));
    ok(plain && plain.m === 30, "Σ3 ασυμπίεστη εγγραφή");
    const store = { field_bundle: history(12) };
    const D = dev(store);
    const ind = IND(30); const frozen = JSON.stringify(ind);
    ok(await K._sagZoneShadow(D, COV, "Χ", CROPS, ind, now) === true, "Σ4 πρώτη εκτέλεση γράφει");
    ok(D.log.writes.length === 1 && D.log.writes[0].variable === "zonecard_shadow" && D.log.writes[0].metadata.seeded === true && D.log.writes[0].metadata.active === true, "Σ5 μία εγγραφή zonecard_shadow από ιστορικό");
    ok(JSON.stringify(ind) === frozen, "Σ6 οι δείκτες της κάρτας δεν αγγίζονται");
    ok(await K._sagZoneShadow(D, COV, "Χ", CROPS, ind, now + 36e5) === false && D.log.writes.length === 1, "Σ7 ίδιο εξάωρο: καμία εγγραφή");
    ok(D.log.reads.filter((q) => q.variables[0] === "field_bundle").length === 1, "Σ8 ιστορικό διαβάζεται μία φορά");
    ok(await K._sagZoneShadow(D, COV, "Χ", CROPS, IND(28), now + SLOT) === true && D.log.writes[1].value === "in", "Σ9 πρώτο χαμηλό");
    ok(await K._sagZoneShadow(D, COV, "Χ", CROPS, IND(28), now + 2 * SLOT) === true && D.log.writes[2].value === "below", "Σ10 δεύτερο χαμηλό → below");
    ok(D.log.writes.every((w) => w.variable === "zonecard_shadow"), "Σ11 γράφει μόνο τη σκιώδη μεταβλητή");
    const bad = dev({ field_bundle: history(12), fail: "zonecard_shadow" });
    let threw = false; try { await K._sagZoneShadow(bad, COV, "Χ", CROPS, IND(30), now); } catch { threw = true; }
    ok(threw && bad.log.writes.length === 0, "Σ12 αποτυχία ανάγνωσης → καμία εγγραφή");
    for (const cfg of [{}, { covered_cultivation: false }, null]) {
      const n = dev({ field_bundle: history(12) });
      ok(await K._sagZoneShadow(n, cfg, "Χ", CROPS, IND(30), now) === false && n.log.reads.length === 0 && n.log.writes.length === 0, "Σ13 ακάλυπτος αγρός: καμία ανάγνωση");
    }
    K._substrate(true);
    const s = dev({ field_bundle: history(12) });
    ok(await K._sagZoneShadow(s, COV, "Χ", CROPS, IND(30), now) === false && s.log.reads.length === 0, "Σ14 υπόστρωμα εκτός");
    K._substrate(false);
    const e = dev({});
    ok(await K._sagZoneShadow(e, COV, "Χ", CROPS, IND(30), now) === true && e.log.writes[0].metadata.active === false, "Σ15 χωρίς ιστορικό: ξεκινά να μαθαίνει");
    const call = core.indexOf("await _sagZoneShadow(dev_to_send_meas");
    ok(call > core.indexOf("await dev_to_send_meas.sendData(packedIndicators);"), "Σ16 καλείται μετά την εγγραφή του πακέτου της κάρτας");
  } catch (e) { f.push("σφάλμα: " + e.message); }
  return f;
}

const MUT = [
  ["MINWET", "MINWET: 8,", "MINWET: 7,"], ["WIN", "WIN: 14,", "WIN: 7,"], ["MARGIN", "MARGIN: 1.0,", "MARGIN: 0,"], ["HOLD", "HOLD: 14,", "HOLD: 60,"],
  ["RISE", "RISE: 1.0,", "RISE: 0.5,"], ["κενό", "smp.slot - st.s === 1 &&", "smp.slot - st.s >= 1 &&"], ["ένα δείγμα", "(raw && st.raw) ? 'below'", "raw ? 'below'"],
  ["max", "Math.max(smp.thr, st.z[0])", "st.z[0]"], ["ημέρες χωρίς πότισμα", "if (st.c[3]) st.w.push", "if (true) st.w.push"],
  ["διπλό εξάωρο", "if (st.s !== null && smp.slot <= st.s) return null;", ""], ["βλάβη", "if (fault.v && !fault.stale) return null;", ""],
  ["παλιά τιμή", "if (rz.stale) return null;", ""], ["ακάλυπτος", "!fieldConfig.covered_cultivation || _SAG_SUBSTRATE_ACTIVE", "_SAG_SUBSTRATE_ACTIVE"],
  ["υπόστρωμα", "!fieldConfig.covered_cultivation || _SAG_SUBSTRATE_ACTIVE", "!fieldConfig.covered_cultivation"],
  ["χωρίς ιστορικό", "prev = _sagZoneSeed(hist, crop.id, slot);", "prev = null;"], ["τρέχον στο ιστορικό", "|| slot >= nowSlot) continue;", ") continue;"],
  ["σειρά ιστορικού", ".sort((a, b) => a.t - b.t);\n  let st = null, lastSlot = null;", ".sort((a, b) => b.t - a.t);\n  let st = null, lastSlot = null;"],
];

const base = await run(CORE0);
if (base.length) { console.log("ΑΠΟΤΥΧΙΑ ΒΑΣΗΣ:\n  " + base.join("\n  ")); process.exit(1); }
let killed = 0; const alive = [];
for (const [name, a, b] of MUT) {
  if (CORE0.split(a).length !== 2) { alive.push(name + " (δεν βρέθηκε μοναδικά)"); continue; }
  const r = await run(CORE0.replace(a, b));
  if (r.length) killed++; else alive.push(name);
}
console.log("zonecard: βάση OK · μεταλλάξεις " + killed + "/" + MUT.length + (alive.length ? " · ΖΟΥΝ: " + alive.join(", ") : ""));
process.exit(alive.length ? 1 : 0);
