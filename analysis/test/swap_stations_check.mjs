// Έλεγχος του T-STATIONSWAP-01 σε ψεύτικο TagoIO (καμία κλήση δικτύου).
import fs from "node:fs"; import vm from "node:vm";
const src = fs.readFileSync(new URL("../../deploy/probes/swap_stations_galyfa_potamies_2026-12-24.js", import.meta.url), "utf8");
const A = "684c39adfcf7b1000a8dd206", B = "684c458bcd7675000a9ae991";
const W = (dev, name, tok, extra) => ({ label: "", realtime: true, data: [{ origin: dev, qty: 10000, variables: ["air_temperature"] }], display: { url: "u", parameters: [...extra, { key: "station_map", value: JSON.stringify({ [dev]: name }) }, { key: "station_name", value: name }, { key: "device_api_token", value: tok }, { key: "api_token", value: "KEEP-" + name }] } });
const F = (dev, name) => ({ name: "Field_" + name, tags: [{ key: "access", value: "x" }, { key: "access", value: "y" }, { key: "devices", value: JSON.stringify({ s2120: dev }) }, { key: "coordinates", value: "1,2" }, { key: "name", value: name }] });
const fresh = () => ({ "/dashboard/6a071653d88755000ba2daca/widget/6a07177e8b1599000c0f5054": W(A, "ΓΑΛΥΦΑ", "TOKA", []), "/dashboard/6a4c273293aca2000cc01bf5/widget/6a4c274d93aca2000cc02296": W(B, "ΠΟΤΑΜΙΕΣ", "TOKB", [{ key: "enable_override_actions", value: "true" }]), "/device/6992b1c95edec6000aab2e68": F(A, "ΓΑΛΥΦΑ"), "/device/6992b14abb5708000a52e61f": F(B, "ΠΟΤΑΜΙΕΣ") });
async function run(db, scope, code = src) { const log = []; let puts = 0;
  const fetch = async (u, o) => { const p = u.replace("https://api.us-e1.tago.io", ""); if (o.method === "PUT") { puts++; Object.assign(db[p], JSON.parse(o.body)); return { json: async () => ({ status: true, result: "ok" }) }; } return { json: async () => ({ status: true, result: JSON.parse(JSON.stringify(db[p])) }) }; };
  vm.runInNewContext(code, { fetch, console: { log: (x) => log.push(x) }, process: { env: { T_ANALYSIS_TOKEN: "t", T_ANALYSIS_DATA: JSON.stringify(scope) } }, JSON, Date, Set, Promise }); await new Promise((r) => setTimeout(r, 60)); return { log, puts }; }
let bad = 0; const ok = (c, t) => { console.log((c ? "✔ " : "✘ ") + t); if (!c) bad++; };
const s0 = JSON.stringify(fresh()); let db = fresh(), r = await run(db, {});
ok(r.puts === 0 && JSON.stringify(db) === s0, "DRY δεν γράφει τίποτα");
r = await run(db, { dry: false }); const [wg, wp, fg, fp] = Object.values(db), par = (w, k) => w.display.parameters.find((x) => x.key === k).value;
ok(r.puts === 4 && /ΣΩΣΤΟ/.test(r.log.at(-1)), "εφαρμογή: 4 εγγραφές, αυτοεπαλήθευση σωστή");
ok(wg.data[0].origin === B && wp.data[0].origin === A, "ΓΑΛΥΦΑ = 04e8, ΠΟΤΑΜΙΕΣ = 047e");
ok(par(wg, "device_api_token") === "TOKB" && par(wp, "device_api_token") === "TOKA", "το token ακολουθεί τον σταθμό");
ok(par(wg, "station_name") === "ΓΑΛΥΦΑ" && par(wg, "station_map") === JSON.stringify({ [B]: "ΓΑΛΥΦΑ" }) && par(wg, "api_token") === "KEEP-ΓΑΛΥΦΑ", "όνομα τόπου και api_token μένουν");
ok(fg.tags.length === 5 && fg.tags.filter((t) => t.key === "access").length === 2 && fg.tags[2].value === JSON.stringify({ s2120: B }) && fp.tags[2].value === JSON.stringify({ s2120: A }), "ετικέτες: μόνο το devices άλλαξε, οι διπλές access έμειναν");
ok(!r.log.join().match(/TOKA|TOKB|KEEP/), "κανένα token στην κονσόλα");
r = await run(db, { dry: false }); ok(r.puts === 0, "δεύτερο τρέξιμο δεν γράφει");
r = await run(db, { dry: false, to: "previous" }); ok(r.puts === 4 && JSON.stringify(db) === s0, "επιστροφή: ακριβώς η αρχική ρύθμιση");
db = fresh(); Object.values(db)[2].tags.push({ key: "devices", value: "{}" }); r = await run(db, { dry: false }); ok(r.puts === 0 && /FATAL/.test(r.log.at(-1)), "απρόσμενη ρύθμιση → σταματά χωρίς εγγραφή");
db = fresh(); r = await run(db, { dry: false }, src.replace('.value = tok[want];', '.value = tok[other];')); ok(/ΛΑΘΟΣ/.test(r.log.at(-1)), "μετάλλαξη (λάθος token) πιάνεται από την αυτοεπαλήθευση");
console.log(bad ? "ΑΠΟΤΥΧΙΑ " + bad : "ΟΛΑ ΣΩΣΤΑ"); process.exit(bad ? 1 : 0);
