// Ελεγκτής T-METNO-SHADOW-01: συλλέκτης analysis/metnoShadow.js και σύγκριση metno_shadow_compare.js. Χωρίς δίκτυο· με μεταλλάξεις.
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = { c: fs.readFileSync(path.join(root, "metnoShadow.js"), "utf8"), e: fs.readFileSync(path.join(root, "ΕΛΕΓΧΟΣ/scripts/metno_shadow_compare.js"), "utf8") };
const H = 3600000, NOW = Date.parse("2027-01-10T22:12:00Z"), T0 = Date.parse("2027-01-10T23:00:00Z"), iso = (t) => new Date(t).toISOString();
const UA = "test-app/1.0 ops@example.org", ENV = { T_ANALYSIS_TOKEN: "x", METNO_USER_AGENT: UA, METNO_UNTIL: "2027-02-09" };
function load(src, fetch) {
  const m = { exports: {} };
  vm.runInNewContext(src, { module: m, exports: m.exports, console: { log() {} }, process: { env: {} }, fetch, setTimeout: (f) => { f(); }, AbortSignal: { timeout: () => null }, Map, Date, JSON, Math, Number, Object, Array, String, Error });
  return m.exports;
}
const metJson = { properties: { meta: { updated_at: "2027-01-10T19:15:45Z", units: { wind_speed: "m/s" } }, timeseries: Array.from({ length: 66 }, (_, k) => ({ time: iso(T0 + (k - 1) * H), data: {
  instant: { details: { air_temperature: k, relative_humidity: 50, wind_speed: 4 } }, next_1_hours: { details: { precipitation_amount: k === 2 ? 3 : 0 } }, next_6_hours: { details: { precipitation_amount: 99 } } } })) } };
const omMd = { lat: 35.123456, lon: 25.987654, elevation: 211.6, hourly_units: { wind_speed_10m: "m/s" }, hourly_epoch: Array.from({ length: 72 }, (_, k) => (T0 - H) / 1000 + k * 3600),
  hourly: { temperature_2m: Array.from({ length: 72 }, (_, k) => k), relative_humidity_2m: Array(72).fill(60), precipitation: Array.from({ length: 72 }, (_, k) => (k === 3 ? 3 : 0)), wind_speed_10m: Array(72).fill(2) } };
function net(o = {}) {
  const L = { met: [], post: [], bad: [] };
  const J = (s, b) => ({ status: s, ok: s >= 200 && s < 300, json: async () => b });
  L.fetch = async (u, q = {}) => {
    if (u.startsWith("https://api.met.no/")) { L.met.push([u, q.headers["User-Agent"]]); return J(o.met || 200, metJson); }
    if (!u.startsWith("https://api.us-e1.tago.io/")) L.bad.push(u);
    if (q.method === "POST") { L.post.push([u, JSON.parse(q.body)]); return J(200, { status: true, result: "ok" }); }
    const ok = (r) => J(200, { status: true, result: r });
    if (u.includes("metno_shadow")) return ok(o.prev ? [{ time: iso(NOW - o.prev * H) }] : []);
    if (u.includes("variables[]=forecast")) return ok([{ time: iso(NOW - (o.omAge || 0.1) * H), metadata: omMd }]);
    if (u.includes("=s2120")) return ok(["a", "b", "c", "d"].map((x) => ({ id: "st_" + x, tags: x === "c" ? [{ key: "storage", value: "yes" }] : [] })));
    return ok([{ id: "f1", tags: [{ key: "devices", value: JSON.stringify({ "Όνομα Πελάτη": "st_a", x: "st_c" }) }] }, { id: "f2", tags: [{ key: "devices", value: JSON.stringify({ y: ["st_b"] }) }] }]);
  };
  return L;
}
async function suite(src, only) {
  const F = []; const t = (n, c) => { if (!c) F.push(n); };
  if (only !== "e") {
  const go = async (env, o) => { const n = net(o); const r = await load(src.c, n.fetch).run(env, NOW, () => {}, 0); return { n, r }; };
  const c = load(src.c, null);
  const mn = c.alignMet(metJson, T0), om = c.alignOpenMeteo(omMd, T0);
  t("ίδιες ώρες στις δύο πηγές", mn.T[0] === 1 && om.T[0] === 1 && mn.T.length === om.T.length);
  t("η βροχή της ίδιας ώρας πέφτει στο ίδιο κελί", mn.P[2] === 3 && om.P[2] === 3 && mn.P[1] === 0);
  const cut = JSON.parse(JSON.stringify(metJson)); delete cut.properties.timeseries[5].data.next_1_hours;
  t("εξάωρο άθροισμα δεν γίνεται ωριαίο", c.alignMet(cut, T0).P[5] === null);
  t("άνεμος σε άλλη μονάδα → κενός", c.alignOpenMeteo({ ...omMd, hourly_units: { wind_speed_10m: "km/h" } }, T0).W.every((v) => v === null));
  t("κενή μέτρηση μένει κενή, όχι 0", c.alignOpenMeteo({ ...omMd, hourly: { ...omMd.hourly, temperature_2m: Array(72).fill(null) } }, T0).T[0] === null);
  t("άκυρη θέση → κανένα αίτημα", c.metUrl(null, 25, 1) === null && c.metUrl(0, 0, 1) === null && c.metUrl(135, 25, 1) === null);
  const A = await go(ENV, {});
  t("δύο σταθμοί: όχι αποθήκη, όχι χωρίς αγρό", A.r.wrote === 2 && A.n.met.length === 2);
  t("θέση με 2 δεκαδικά και υψόμετρο", A.n.met.every(([u]) => u.endsWith("?lat=35.12&lon=25.99&altitude=212")));
  t("δηλωμένος User-Agent", A.n.met.every(([, u]) => u === UA));
  t("γράφει μόνο στη συσκευή δοκιμής", A.n.post.length === 1 && A.n.post.every(([u]) => u.includes("/device/6b2ed08a80d28a000b934899/data")) && !A.n.bad.length);
  const body = JSON.stringify(A.n.post);
  t("χωρίς θέση και ονόματα στην εγγραφή", !/35\.1|25\.9|Πελάτη|"lat"|coordinates/.test(body));
  t("μόνο η μεταβλητή metno_shadow", A.n.post[0][1].every((x) => x.variable === "metno_shadow"));
  t("ώρα έκδοσης και των δύο προγνώσεων", A.n.post[0][1].every((x) => x.metadata.mn_at === "2027-01-10T19:15:45.000Z" && x.metadata.om_at));
  t("εγγραφή κάτω από 4 KB", A.n.post[0][1].every((x) => Buffer.byteLength(JSON.stringify(x.metadata)) < 4000));
  const D = await go({ ...ENV, T_ANALYSIS_DATA: '{"dry":true}' }, {}); t("δοκιμή: ζητά κανονικά αλλά δεν γράφει", D.n.post.length === 0 && D.n.met.length === 2 && D.r.wrote === 0);
  t("κανονική εκτέλεση με κενό scope γράφει", (await go({ ...ENV, T_ANALYSIS_DATA: "[]" }, {})).n.post.length === 1);
  const { METNO_USER_AGENT: _u, METNO_UNTIL: _d, ...BARE } = ENV;
  t("ρυθμίσεις από T_ANALYSIS_ENV ως λίστα", (await go({ ...BARE, T_ANALYSIS_ENV: JSON.stringify([{ key: "METNO_USER_AGENT", value: _u }, { key: "METNO_UNTIL", value: _d }]) }, {})).r.wrote === 2);
  t("ρυθμίσεις από T_ANALYSIS_ENV ως αντικείμενο", (await go({ ...BARE, T_ANALYSIS_ENV: JSON.stringify({ METNO_USER_AGENT: _u, METNO_UNTIL: _d }) }, {})).r.wrote === 2);
  t("χωρίς ρυθμίσεις δεν τρέχει", (await go({ ...BARE }, {})).r.wrote === 0);
  t("δεκτό User-Agent με ιστοσελίδα", c.blocked({ ...ENV, METNO_USER_AGENT: "SAG-forecast-shadow/1.0 https://www.macc.gr" }, NOW) === null);
  for (const [n, e] of [["χωρίς User-Agent", { ...ENV, METNO_USER_AGENT: "" }], ["User-Agent χωρίς επικοινωνία", { ...ENV, METNO_USER_AGENT: "app/1.0 test" }], ["χωρίς λήξη", { ...ENV, METNO_UNTIL: "" }], ["μετά τη λήξη", { ...ENV, METNO_UNTIL: "2027-01-09" }]]) { const x = await go(e, {}); t(n + " δεν τρέχει", x.n.met.length === 0 && x.n.post.length === 0); }
  const g = await go(ENV, { prev: 3 }); t("δεύτερη εκτέλεση την ίδια ημέρα παραλείπεται", g.n.met.length === 0 && g.n.post.length === 0);
  for (const s of [429, 403]) { const x = await go(ENV, { met: s }); t("MET " + s + " → ένα αίτημα και διακοπή", x.n.met.length === 1 && x.n.post.length === 0); }
  const old = await go(ENV, { omAge: 30 }); t("παλιά πρόγνωση Open-Meteo δεν συγκρίνεται", old.n.met.length === 0 && old.r.wrote === 0);

  const full = { t0: iso(T0), om, mn }; const d1 = T0 + H, ev = load(SRC.e, null);
  t("οι ώρες του συλλέκτη φτάνουν για δύο ολόκληρες ημέρες", ev.rainDay(full, d1, d1 + 24 * H) !== null && ev.rainDay(full, d1 + 24 * H, d1 + 48 * H) !== null);
  }
  if (only === "c") return F;
  const e = load(src.e, null), N = 51, fill = (v) => Array(N).fill(v), rec = { t0: iso(T0), om: { T: fill(11), RH: fill(50), W: fill(10), P: fill(0) }, mn: { T: fill(12), RH: fill(50), W: fill(10), P: fill(0) } };
  const O = (v) => new Map(Array.from({ length: 60 }, (_, i) => [T0 + i * H, v]));
  const er = e.hourlyErrors(rec, { T: O(10), RH: O(50), W: O(7.48) });
  t("48 ώρες, 24 ανά ορίζοντα, σωστό πρόσημο", er.filter((x) => x.k === "T").length === 48 && er.filter((x) => x.k === "T" && x.lead === 0).length === 24 && er[0].om === 1 && er[0].mn === 2);
  t("άνεμος αναγμένος στα 2 m", Math.abs(er.find((x) => x.k === "W").om) < 1e-9);
  t("ώρα που λείπει από μία πηγή δεν μετρά", e.hourlyErrors({ ...rec, mn: { ...rec.mn, T: fill(null) } }, { T: O(10) }).length === 0);
  const day = T0 + H, rr = { ...rec, om: { P: Array.from({ length: N }, (_, i) => (i === 1 ? 5 : i === 2 ? 1 : i === 25 ? 2 : i === 26 ? 7 : 0)) }, mn: { P: fill(0) } };
  t("βροχή ημέρας: 00–24 ακριβώς", e.rainDay(rr, day, day + 24 * H).om === 3);
  t("μεθεπόμενη ημέρα χωρά ολόκληρη", e.rainDay(rr, day + 24 * H, day + 48 * H)?.om === 7);
  t("ορίζοντες βροχής", e.rainLead(day, T0) === 0 && e.rainLead(day + 24 * H, T0) === 1 && e.rainLead(day + 48 * H, T0) === null && e.rainLead(day - 24 * H, T0) === null);
  const R = (v, cov) => ({ value: v, metadata: { alg: "v34", coverage: cov, period_start_utc: iso(day), period_end_utc: iso(day + 24 * H) } });
  t("κάλυψη κάτω από 80 % ή άγνωστη μένει έξω", e.bestRain([R(5, 0.5)]).length === 0 && e.bestRain([R(5, null)]).length === 0 && e.bestRain([R(null, 1)]).length === 0 && e.bestRain([R(5, 0.9)]).length === 1);
  t("ύποπτο βροχόμετρο", e.suspectGauge(0.4, 60, 50) && !e.suspectGauge(0.4, 60, 5) && !e.suspectGauge(30, 60, 50));
  const mk = (days, d) => Array.from({ length: days * 24 }, (_, i) => ({ day: "d" + Math.floor(i / 24), om: 1 + (i % 5) / 10, mn: 1 + (i % 5) / 10 + d }));
  const V = (days, d) => e.verdict(e.bootDays(mk(days, d), e.dMae), 0.2);
  t("κρίση: ίδιο = ισάξιο", V(30, 0) === "ΙΣΑΞΙΟ"); t("κρίση: +0,5 = χειρότερο", V(30, 0.5) === "ΤΟ MET ΕΙΝΑΙ ΧΕΙΡΟΤΕΡΟ"); t("κρίση: −0,3 = καλύτερο", V(30, -0.3) === "ΤΟ MET ΕΙΝΑΙ ΚΑΛΥΤΕΡΟ"); t("κρίση: 10 ημέρες δεν αρκούν", V(10, 0) === "ΔΕΝ ΑΡΚΟΥΝ ΤΑ ΔΕΔΟΜΕΝΑ");
  t("βροχή: χαμένη βροχερή ημέρα = λάθος", e.dRain({ o: 5, om: 4, mn: 0 }) === 1 && e.dRain({ o: 0, om: 4, mn: 0 }) === -1);
  const cl = Array.from({ length: 30 * 24 }, (_, i) => ({ day: "d" + Math.floor(i / 24), om: 1, mn: 1 + (Math.floor(i / 24) % 2 ? 0.6 : -0.5) })), b = e.bootDays(cl, e.dMae);
  t("η αβεβαιότητα μετρά ημέρες, όχι ώρες", b.days === 30 && b.hi - b.lo > 0.25);
  // από άκρη σε άκρη: 30 εκδόσεις, σταθμός στους 10 °C, Open-Meteo +1, MET +2, βροχή 3 mm κάθε ημέρα, MET δίνει 0
  const end = T0 + 32 * 24 * H, seen = [];
  const f = async (u, q = {}) => {
    seen.push(q.method || "GET"); const p = new URL(u).searchParams, a = Date.parse(p.get("start_date")), z = Date.parse(p.get("end_date")); let r = [];
    if (u.includes("metno_shadow")) { for (let d = 0; d < 30; d++) { const tt = T0 + d * 24 * H; if (tt >= a && tt <= z) r.push({ time: iso(tt), metadata: { st: "station_abc123", t0: iso(tt), om: { T: fill(11), RH: fill(50), W: fill(4), P: fill(0.125) }, mn: { T: fill(12), RH: fill(50), W: fill(4), P: fill(0) } } }); } }
    else if (u.includes("rain_height_daily")) { for (let d = 0; d < 32; d++) { const s = T0 + H + d * 24 * H; r.push({ value: 3, metadata: { alg: "v34", coverage: 1, period_start_utc: iso(s), period_end_utc: iso(s + 24 * H) } }); } }
    else for (let s = Math.ceil(a / H) * H; s <= z; s += H) r.push({ time: iso(s), value: u.includes("air_temp") ? 10 : u.includes("humid") ? 50 : 3 * 3.6 });
    return { status: 200, json: async () => ({ status: true, result: r }) };
  };
  const L = []; await load(src.e, f).run("x", end, (x) => L.push(x)); const txt = L.join("\n");
  t("σύγκριση από άκρη σε άκρη", /σταθμοί 1, εγγραφές 30\|απέτυχαν: κανένας/.test(txt) && /θερμοκρασία °C\|ώρες 720, ημέρες 3[01]\|μέσο σφάλμα Open-Meteo 1,00, MET 2,00.*ΧΕΙΡΟΤΕΡΟ/.test(txt) && /υγρασία %.*ΙΣΑΞΙΟ/.test(txt) && /βροχή\|ημέρες-σταθμού 30, μετρημένα 90,00 mm\|Open-Meteo: βρήκε 30 από 30.*MET: βρήκε 0 από 30.*ΧΕΙΡΟΤΕΡΟ/.test(txt) && seen.every((x) => x === "GET"));
  if (process.env.SHOW && src.e === SRC.e) console.log(txt);
  t("η σύγκριση δεν γράφει", !/method\s*:|POST|PUT|DELETE/.test(src.e));
  return F;
}
const base = await suite(SRC);
if (base.length) { console.log("ΑΠΟΤΥΧΙΑ:\n - " + base.join("\n - ")); process.exit(1); }
const M = [["c", "t0 + (i - 1) * H", "t0 + i * H"], ["c", "d.next_1_hours && d.next_1_hours.details ? r1(d.next_1_hours", "d.next_6_hours && d.next_6_hours.details ? r1(d.next_6_hours"], ["c", "la.toFixed(2)", "la.toFixed(4)"], ["c", "windOk ? pick(h.wind_speed_10m) : pick(null)", "pick(h.wind_speed_10m)"], ["c", 'tagOf(s, "storage") !== "yes" && ', ""], ["c", "if (nowMs > until)", "if (false)"], ["c", "r.status === 403 || r.status === 429", "false"], ["c", "nowMs - Date.parse(prev.time) < MIN_GAP_H * H", "false"], ["c", "<= MAX_OM_AGE_H * H", "<= 1e15"], ["c", "metadata: { st: w.st,", "metadata: { lat: md.lat, st: w.st,"], ["c", "HOURS = 51", "HOURS = 49"], ["c", "const env = settings(rawEnv)", "const env = rawEnv"], ["c", "if (dry) {", "if (false) {"], ["c", "Number.isFinite(up) ? new Date(up).toISOString() : null", "null"],
  ["e", "+ q * H - t0", "+ (q - 1) * H - t0"], ["e", "W10TO2 = 0.748", "W10TO2 = 1"], ["e", "cov < 0.8", "false"], ["e", "b.days < MIN_DAYS", "false"], ["e", "i < 24 ? 0 : 1", "0"], ["e", "g >= 24 && g < 36", "g >= 24"], ["e", "b.hi <= margin", "true"], ["e", "&& om >= 20 && mn >= 20", "&& om >= 20"], ["e", "Math.abs(x.mn) - Math.abs(x.om)", "Math.abs(x.om) - Math.abs(x.mn)"]];
let dead = 0; const res = M.map(async ([k, a, z]) => { if (SRC[k].split(a).length !== 2) { console.log("ΜΕΤΑΛΛΑΞΗ ΑΣΥΝΔΕΤΗ: " + a); process.exit(1); } let f; try { f = await suite({ ...SRC, [k]: SRC[k].replace(a, () => z) }, k); } catch (_) { f = ["x"]; } if (f.length) dead++; else console.log("ΕΠΕΖΗΣΕ: " + a); }); await Promise.all(res);
console.log(`ΟΚ metno_shadow · μεταλλάξεις ${dead}/${M.length}`); process.exit(dead === M.length ? 0 : 1);
