// Ελεγκτής T-SUBS-REMIND-01 (28/11/2026) — analysis/subscriptionControl.js v2.
// Σ1 ημερομηνίες: «Start: 2027-04-15T21:00:00.000Z» → 2027-04-16 (παράξενη), «2027-03-01T01:00:00.000+03:00» → 2027-03-01,
//    «2027-11-24T23:59:59+02:00» → 2027-11-24, σκουπίδια → null· ημέρες σε ημέρες Ελλάδας (και τα μεσάνυχτα UTC/Ελλάδας).
// Σ2 πλήρης εκτέλεση με ψεύτικο SDK: 5 αγροί, ένας με «Start:», ένας που σκάει στο token, ένας στις 30 ημέρες, ένας στις 7,
//    ένας στις 20· ΟΛΟΙ ελέγχονται (ο χαλασμένος δεν σταματά τους επόμενους), push ΜΟΝΟ στις 30/7/0 και ΜΟΝΟ σε χρήστες αγρού
//    (όχι MACC_Manager, ούτε σε χρήστη που έχει και MACC_Manager), συγχρονισμός subscription_until από την ετικέτα.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(here, "..", "subscriptionControl.js"), "utf8").replace(/\r\n/g, "\n");

function load(src, world) {
  let handler = null;
  const sdk = {
    Analysis: { use: (h) => { handler = h; } },
    Resources: { devices: { list: async ({ page }) => (page === 1 ? world.devices : []) } },
    Utils: { getTokenByName: async (_a, id) => { if (world.tokenFail.has(id)) throw new Error("token"); return "tok-" + id; } },
    Account: function () { this.run = { listUsers: async ({ page }) => (page === 1 ? world.users : []), notificationCreate: async (uid, msg) => { world.pushes.push({ uid, msg }); } }; },
    Device: function ({ token }) { const id = token.slice(4); this.getData = async () => (world.vars[id] ? [{ value: world.vars[id] }] : []); this.sendData = async (arr) => { world.sent.push({ id, arr }); }; },
  };
  const m = { exports: {} };
  new Function("require", "module", "exports", src)((x) => (x === "@tago-io/sdk" ? sdk : require(x)), m, m.exports);
  return { T: m.exports.__test, run: handler };
}
import { createRequire } from "node:module"; const require = createRequire(import.meta.url);

async function verify(src) {
  const f = [];
  let L; try { L = load(src, { devices: [], users: [], tokenFail: new Set(), vars: {}, pushes: [], sent: [] }); } catch (e) { return ["φόρτωση: " + e.message]; }
  const { T } = L;
  // Σ1
  const eq = (a, b, n) => { if (JSON.stringify(a) !== JSON.stringify(b)) f.push(`Σ1 ${n}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };
  eq(T.parseEnd("Start: 2027-04-15T21:00:00.000Z"), { date: "2027-04-16", odd: true }, "Start:");
  eq(T.parseEnd("2027-03-01T01:00:00.000+03:00"), { date: "2027-03-01", odd: false }, "+03:00");
  eq(T.parseEnd("2027-11-24T23:59:59+02:00"), { date: "2027-11-24", odd: false }, "+02:00");
  eq(T.daysUntil("xyz", new Date("2026-11-28T08:00:00Z")), null, "σκουπίδια");
  eq(T.daysUntil("2027-01-03T01:00:00.000+03:00", new Date("2026-12-04T08:00:00Z")), 30, "Κουτσάκης 30");
  eq(T.daysUntil("2026-12-04T23:59:59+02:00", new Date("2026-12-04T22:30:00Z")), -1, "μετά τα μεσάνυχτα Ελλάδας");
  eq(T.daysUntil("2026-12-04T23:59:59+02:00", new Date("2026-12-04T21:30:00Z")), 0, "πριν τα μεσάνυχτα Ελλάδας");
  // Σ2
  const now = Date.parse("2026-12-04T08:00:00Z");
  const OrigDate = Date; // σταθερό «σήμερα»
  globalThis.Date = class extends OrigDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
  try {
    const dev = (id, name, end, acc) => ({ id, name, tags: [{ key: "isField", value: "yes" }, { key: "name", value: name }, ...(end ? [{ key: "subscriptionEnd", value: end }] : []), { key: "access", value: acc }, { key: "access", value: "MACC_Manager" }] });
    const world = {
      devices: [dev("d1", "Α", "2027-06-01T00:00:00.000+03:00", "a"), dev("d2", "Καμπ", "Start: 2027-04-15T21:00:00.000Z", "k"), dev("d3", "Σκάει", "2027-06-01T00:00:00.000+03:00", "s"),
        dev("d4", "Κουτσ", "2027-01-03T01:00:00.000+03:00", "ko"), dev("d5", "Επτά", "2026-12-11T23:59:59+02:00", "e"), dev("d6", "Είκοσι", "2026-12-24T23:59:59+02:00", "ei")],
      users: [{ id: "uK", tags: [{ key: "access", value: "ko" }] }, { id: "uE", tags: [{ key: "access", value: "e" }] }, { id: "uEi", tags: [{ key: "access", value: "ei" }] },
        { id: "admin", tags: [{ key: "access", value: "MACC_Manager" }] }, { id: "both", tags: [{ key: "access", value: "ko" }, { key: "access", value: "MACC_Manager" }] }],
      tokenFail: new Set(["d3"]), vars: { d1: "2027-06-01T00:00:00.000+03:00" }, pushes: [], sent: [],
    };
    const L2 = load(src, world); const logs = [];
    await L2.run({ environment: [{ key: "ACCOUNT_TOKEN", value: "x" }], log: (...a) => logs.push(a.join(" ")) });
    const summary = logs.find((l) => l.startsWith("ΣΥΝΟΨΗ")) || "";
    if (!/ελέγχθηκαν 5\/6 · σφάλματα 1/.test(summary)) f.push("Σ2 σύνοψη: " + summary);
    const got = world.pushes.map((p) => p.uid).sort().join(",");
    if (got !== "uE,uK") f.push("Σ2 push σε: " + got + " (αναμένεται uE,uK)");
    if (!logs.some((l) => l.includes("\"Επτά\"") && l.includes("ημέρες 7"))) f.push("Σ2 ο αγρός μετά τον χαλασμένο δεν ελέγχθηκε");
    const synced = world.sent.map((s) => s.id).sort().join(",");
    if (synced !== "d2,d4,d5,d6") f.push("Σ2 συγχρονισμός: " + synced);
    const k = world.pushes.find((p) => p.uid === "uK");
    if (!k || !/30 μέρες/.test(k.msg.message)) f.push("Σ2 κείμενο 30 ημερών");
  } catch (e) { f.push("Σ2 εκτέλεση: " + e.message); } finally { globalThis.Date = OrigDate; }
  { const m0 = T.message("Χ", 0).message; if (!/λήγει σήμερα/.test(m0)) f.push("Σ1 κείμενο ημέρας 0: " + m0); }
  return f;
}

const base = await verify(SRC);
if (base.length) { console.log("ΑΠΟΤΥΧΙΑ βάσης:\n" + base.join("\n")); process.exit(1); }
console.log("βάση ✔ (Σ1–Σ2)");
const MUT = [
  ["χωρίς try/catch ανά αγρό", "    try { await checkField(context, account, device, users, now, stats); stats.checked++; }\n    catch (err) { stats.errors++; context.log(`ΣΦΑΛΜΑ στον αγρό ${device.id}: ${(err && err.message) || err} — συνεχίζω`); }",
    "    await checkField(context, account, device, users, now, stats); stats.checked++;"],
  ["παλιές ημέρες ειδοποίησης", "new Set([30, 7, 0])", "new Set([30, 20, 10, 5, 4, 3, 2, 1, 0])"],
  ["push και σε διαχειριστές", "users.filter((u) => !isManager(u) && ", "users.filter((u) => "],
  ["χωρίς μετατροπή Z σε ημέρα Ελλάδας", 'const date = m[2] === "Z"', 'const date = false'],
  ["ημέρες σε UTC", "const a = Date.parse(todayAthens(now) + \"T00:00:00Z\")", "const a = Date.parse(now.toISOString().slice(0, 10) + \"T00:00:00Z\")"],
  ["regex που δεν δέχεται «Start:»", "const m = s.match(/\\d{4}", "const m = s.match(/^\\d{4}"],
  ["χωρίς συγχρονισμό", "if (tag && current !== tag) {", "if (false) {"],
  ["κείμενο ημέρας 0", 'days === 0 ? "λήγει σήμερα"', 'days === -1 ? "λήγει σήμερα"'],
];
let killed = 0;
for (const [n, a, b] of MUT) {
  const s1 = SRC.split(a).join(b);
  if (s1 === SRC) { console.log("ΔΕΝ ΕΦΑΡΜΟΣΤΗΚΕ: " + n); process.exit(1); }
  const r = await verify(s1);
  if (r.length) killed++; else console.log("ΕΠΕΖΗΣΕ: " + n);
}
console.log("μεταλλάξεις " + killed + "/" + MUT.length); process.exit(killed === MUT.length ? 0 : 1);
