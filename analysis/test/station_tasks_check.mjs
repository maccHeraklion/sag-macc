// Ελεγκτής T-HEALTH-04 (24/12/2026): βλάβες μετεωρολογικών σταθμών → station_tasks → «Εργασίες τεχνικού». Χωρίς δίκτυο.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), rd = (f) => fs.readFileSync(path.join(here, "..", f), "utf8").replace(/\r\n/g, "\n");
const GW = rd("gatewayLiveness.js"), SH = rd("stationHealth.js");
const NOW = Date.parse("2026-12-24T18:00:00Z"), D = "2026-12-24T07:30:50Z";
const id = (c) => c.repeat(24);
function gw(src) {
  const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("κομμάτι " + a); return src.slice(i, j); };
  const consts = [...src.matchAll(/^const (SILENT_H|SITE_QUIET_H|SITE_WINDOW_MIN|WRONG_FIELD_KM|TASK_MAX|TASK_JSON_MAX|VALVE_RE) .*$/gm)].map((m) => m[0]).join("\n");
  return new Function(consts + "\n" + cut("function ageHours(", "/* Από τις εγγραφές-αγρούς") + cut("// T-HEALTH-04 (24/12/2026): οι βλάβες", "// ═══ T-GWFIELDS-01 (ΤΕΛΟΣ)") + "\nreturn { stationTasks, computeTechTasks };")();
}
const fieldOf = new Map([[id("a"), [{ fieldName: "Α", fieldId: "1" }]], [id("b"), [{ fieldName: "Κ", fieldId: "2" }, { fieldName: "Κ", fieldId: "3" }]]]);
const rec = (list, t = D) => ({ time: t, metadata: { t, list } });
const LIST = [{ dev: id("a"), n: "s2120_x", id: "H2", since: "2026-11-27T07:30:00Z", text: "Δεν στέλνει." }, { dev: id("a"), n: "s2120_x", id: "H3", since: D, text: "Πίεση 498." }, { dev: id("c"), n: "s2120_z", id: "H6", since: D, text: "Βροχή." }];
async function health(src) {
  const mod = { exports: {} }; new Function("require", "module", "exports", "process", src)(() => ({}), mod, mod.exports, { env: {} });
  const sent = [], logs = [];
  const R = { fail: false, devices: { list: async (q) => q.filter.tags[0].key === "type" ? [{ id: id("a"), name: "s2120_x", tags: [] }] : [{ id: "f", name: "F", tags: [{ key: "devices", value: JSON.stringify({ s: id("a") }) }] }],
    getDeviceData: async () => [], sendDeviceData: async (d, r) => { if (R.fail && d !== id("a")) throw new Error("Authorization Denied"); sent.push([d, r[0]]); } } };
  const res = await mod.exports.run(R, NOW, (m) => logs.push(m)); const ok1 = sent.slice(); sent.length = 0; R.fail = true; await mod.exports.run(R, NOW, (m) => logs.push(m));
  return { ok1, denied: sent.slice(), logs, res };
}
async function check(g, s) {
  const bad = [], t = (c, m) => { if (!c) bad.push(m); };
  try {
    const { stationTasks, computeTechTasks } = gw(g), st = stationTasks(rec(LIST), fieldOf, NOW);
    t(st.length === 3 && st[0].sev === 3 && st[0].field === "Α" && /από 27\/11/.test(st[0].why), "H2 → επίσκεψη, με αγρό και ημερομηνία");
    t(st[1].sev === 2 && st[2].sev === 1 && st[2].field === "χωρίς αγρό", "σοβαρότητες και σταθμός χωρίς αγρό");
    t(stationTasks(rec(LIST, "2026-12-22T07:30:00Z"), fieldOf, NOW).length === 0, "παλιά εγγραφή (>36 ω) δεν εμφανίζεται");
    t(stationTasks(undefined, fieldOf, NOW).length === 0 && stationTasks({ metadata: {} }, fieldOf, NOW).length === 0, "χωρίς εγγραφή: κενό");
    const live = [{ id: id("b"), name: "lse02", last_input: "2026-10-09T10:16:00Z" }, { id: id("a"), name: "s2120_x", last_input: "2026-12-24T17:59:00Z" }];
    const base = computeTechTasks({ live, fieldOf, gw: new Map(), pos: {}, now: NOW }), full = computeTechTasks({ live, fieldOf, gw: new Map(), pos: {}, now: NOW, station: st });
    t(base.tasks.length === 1 && base.tasks[0].kind === "silent_in_field" && base.tasks[0].dev === "lse02", "διπλή εγγραφή αγρού: μία εργασία, όχι «σίγησε μαζί»");
    t(full.tasks.length === 4 && full.counts.station === 3 && full.tasks[0].sev === 3 && full.tasks.at(-1).sev === 1, "οι βλάβες σταθμών μπαίνουν και ταξινομούνται");
    t(JSON.stringify(full.tasks.filter((x) => !x.kind.startsWith("station_"))) === JSON.stringify(base.tasks), "οι υπόλοιπες εργασίες ίδιες");
    const many = computeTechTasks({ live, fieldOf, gw: new Map(), pos: {}, now: NOW, station: Array.from({ length: 40 }, (_, i) => ({ ...st[0], dev: "s" + i, why: "χ".repeat(260) })) });
    t(JSON.stringify({ tasks: many.tasks }).length <= 6000, "όριο μεγέθους τηρείται");
    const h = await health(s), o = h.ok1.filter((x) => x[1].variable === "station_tasks");
    t(o.length === 1 && o[0][0] === "6a98855ca06e41000bfae024" && o[0][1].metadata.list.some((x) => x.id === "H2" && x.dev === id("a")), "stationHealth γράφει μία συγκεντρωτική εγγραφή");
    t(h.ok1.filter((x) => x[1].variable === "station_health").every((x) => x[1].metadata.shadow === true), "η κάρτα παραγωγού μένει σκιώδης");
    t(h.denied.length === 1 && h.denied[0][1].variable === "station_health", "χωρίς άδεια εγγραφής στην Εποπτεία ο έλεγχος συνεχίζει");
  } catch (e) { bad.push("σφάλμα " + e.message); }
  return bad;
}
const b = await check(GW, SH); console.log(b.length ? "✗ " + b.join(" · ") : "✔ 11 έλεγχοι");
const MUT = [["g", "!(h <= STATION_TASKS_MAX_H)", "false"], ["g", "if (arr.some((x) => x.id === d.id)) continue;", ""], ["g", "for (const t of station || []) tasks.push(t);", ""], ["g", 'H2: [3,', 'H2: [1,'], ["s", "const SHADOW = true;", "const SHADOW = false;"], ["s", "for (const c of checks) tasks.push(", "for (const c of []) tasks.push("], ["s", "await R.devices.sendDeviceData(OVERSEER,", "await R.devices.sendDeviceData(res[0].dev.id,"]];
let dead = 0; for (const [w, x, y] of MUT) { const src = w === "g" ? GW : SH; if (src.split(x).length !== 2) { console.log("✗ δεν βρέθηκε μία φορά: " + x); continue; } const f = await check(w === "g" ? src.replace(x, y) : GW, w === "s" ? src.replace(x, y) : SH); if (f.length) dead++; else console.log("✗ ΕΠΕΖΗΣΕ " + x); }
console.log("μεταλλάξεις " + dead + "/" + MUT.length); process.exit(b.length || dead < MUT.length ? 1 : 0);
