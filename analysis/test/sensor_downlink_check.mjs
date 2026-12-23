// Έλεγχος εντολών ρυθμού του sag_sensor_downlink.js με τα παραδείγματα των εγχειριδίων. Εκτέλεση: node analysis/test/sensor_downlink_check.mjs
// Τρέχει ΟΛΟΚΛΗΡΟ το script με ψεύτικο fetch — τίποτα δεν φεύγει στο δίκτυο.
import fs from "node:fs";
import vm from "node:vm";
const src = fs.readFileSync(new URL("../sag_sensor_downlink.js", import.meta.url), "utf8");
let bad = 0;
const check = (name, ok, got) => { if (!ok) bad++; console.log((ok ? "✅ " : "❌ ") + name + (ok ? "" : " → " + got)); };

// fw: τιμή firmware_version, null = καμία εγγραφή, "DENY" = άρνηση πρόσβασης
async function run({ type = "s2120", name = "sensecap_s2120_TEST", fw = null, project = "", scope }) {
  const log = [], sent = [];
  const reply = (result, status = true) => ({ ok: true, json: async () => (status ? { status, result } : { status, message: "Authorization Denied" }), text: async () => "ok" });
  const fetch = async (url, opts) => {
    if (url.endsWith("/downlink")) { sent.push(JSON.parse(opts.body)); return reply(null); }
    if (url.includes("/data?")) return fw === "DENY" ? reply(null, false) : reply(fw === null ? [] : [{ value: fw }]);
    if (url.includes("/device/token/")) return reply([{ serie_number: "S", last_authorization: "A" }]);
    if (url.includes("/integration/network/")) return reply({ middleware_endpoint: "mw.test" });
    return reply({ id: "a".repeat(24), name, network: "n", tags: [{ key: "type", value: type }, { key: "project", value: project }] });
  };
  const env = { T_ANALYSIS_TOKEN: "t", T_ANALYSIS_DATA: JSON.stringify({ devices: ["a".repeat(24)], confirm: true, ...scope }) };
  await vm.runInNewContext(src.replace("\n(async () => {", "\nglobalThis.__p = (async () => {") + "\n;globalThis.__p", { fetch, process: { env }, console: { log: (x) => log.push(x) } });
  return { sent, log: log.join("\n") };
}
const expect = async (label, o, payload, port = 2) => {
  const r = await run(o), g = r.sent[0];
  check(label, payload === null ? r.sent.length === 0 : r.sent.length === 1 && g.payload === payload && g.port === port, JSON.stringify(r.sent) + " " + r.log);
};
// Πίνακας οδηγού Seeed v1.0.4 (fw ≥ 2.0)
for (const [m, p] of [[1, "009000010001A0051E9A"], [5, "009000050001A0050EB7"], [10, "0090000A0001A005F2DD"], [15, "0090000F0001A005A6FB"], [20, "009000140001A0050A08"], [30, "0090001E0001A005A244"], [60, "0090003C0001A005BB32"]])
  await expect(`S2120 fw 2.1, ${m}΄`, { fw: "2.1", scope: { minutes: m } }, p);
await expect("S2120 fw 2 ως αριθμός", { fw: 2, scope: { minutes: 5 } }, "009000050001A0050EB7");
await expect("S2120 fw 1.13, 10΄ (παλιό εγχειρίδιο)", { fw: "1.13", scope: { minutes: 10 } }, "00890011220A0038B4");
await expect("S2120 χωρίς firmware → δεν στέλνει", { scope: { minutes: 5 } }, null);
await expect("S2120 άρνηση ανάγνωσης → δεν στέλνει", { fw: "DENY", scope: { minutes: 5 } }, null);
await expect("S2120 ακατανόητο firmware → δεν στέλνει", { fw: "abc", scope: { minutes: 5 } }, null);
await expect("S2120 firmware από το scope", { fw: "DENY", scope: { minutes: 5, firmware: "2.1" } }, "009000050001A0050EB7");
await expect("S2120 ρητή εντολή παρακάμπτει το firmware", { scope: { payload: "00AA", port: 3 } }, "00AA", 3);
await expect("χωρίς confirm → δεν στέλνει", { fw: "2.1", scope: { minutes: 5, confirm: false } }, null);
await expect("ξενοδοχείο → δεν στέλνει", { fw: "2.1", name: "sensecap_s2120_00d8-1", scope: { minutes: 5 } }, null);
await expect("ξενοδοχείο με άλλο όνομα (ετικέτα project) → δεν στέλνει", { fw: "2.1", project: "hotel_volta", scope: { minutes: 5 } }, null);
await expect("Dragino αμετάβλητο, 20΄", { type: "lms01_ls", name: "lms01", scope: { minutes: 20 } }, "010004B0");
await expect("Milesight αμετάβλητο, 10΄", { type: "em320_th", name: "em320", scope: { minutes: 10 } }, "FF025802FF035802", 85);
console.log(bad ? `ΑΠΟΤΥΧΙΑ: ${bad}` : "ΟΛΑ ΣΩΣΤΑ");
process.exit(bad ? 1 : 0);
