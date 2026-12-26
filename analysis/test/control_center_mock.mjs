// Πλαστά δεδομένα για το «Κέντρο Διαχείρισης» (T-CONTROL-01). Όλα τα ονόματα είναι επινοημένα.
export const NOW = Date.UTC(2026, 11, 26, 11, 30);
const H = 36e5, iso = (h) => new Date(NOW - h * H).toISOString();
const id = (n) => ("aaaaaaaaaaaaaaaaaa" + n.toString(16).padStart(6, "0"));
export function mock() {
  const fld = [
    { i: id(1), n: "Δοκιμή Ελιά", c: "Πελάτης Α", cr: "koroneiki", b: iso(1).slice(0, 16), g: [], se: "2027-06-30" },
    { i: id(2), n: "Δοκιμή Αμπέλι", c: "Πελάτης Α", cr: "wine_grapes", b: iso(1).slice(0, 16), g: ["area", "ecw", "elev"], se: "2027-01-05" },
    { i: id(3), n: "Δοκιμή Θερμοκήπιο", c: "Πελάτης Β", cr: "tomato", b: iso(1).slice(0, 16), g: ["ecw", "purpose"], se: "2026-12-01" },
    { i: id(4), n: "Δοκιμή Σταθμός", c: "", pp: 1 },
    { i: id(5), n: "Δοκιμή Κενός", c: "Πελάτης Γ", g: ["purpose"] }];
  const D = []; let n = 100;
  const dev = (name, t, f, o = {}) => { const x = Object.assign({ i: id(n++), n: name, t, k: "imm", r: "6m", c24: 300, c7: 2100, s: 50000, l: iso(1), a: 1, u: ("0000000" + n.toString(16)).slice(-8), f }, o); D.push(x); return x; };
  const T = [], tp = (x, o = {}) => T.push(Object.assign({ n: x.n, e: x.u, u: NOW - 2 * H, k: 70, p: 0.03, s: 9, b: 200, d: "MACC" }, o));
  tp(dev("s2120_a001", "s2120", [0, 1])); tp(dev("se0x_a002", "se0x", [0])); tp(dev("lms01_a003", "lms01_ls", [0]), { p: 0.42 });
  tp(dev("se0x_b001", "se0x", [1], { c24: 0, c7: 0, l: iso(200) }), { u: NOW - 200 * H, k: 0 }); tp(dev("em320_b002", "em320_th", [1], { c24: 0, c7: 0 }), { u: NOW - 90 * H, k: 0 });
  tp(dev("em320_c001", "em320_th", [2])); tp(dev("se0x_c002", "se0x", [2])); tp(dev("s2120_d001", "s2120", [3]));
  tp(dev("uc511_c003", "uc511", [2], { c24: 0, c7: 0, l: iso(500) }), { u: NOW - 500 * H, k: 0 });
  tp(dev("lse01_x001", "lse01", undefined)); dev("lms01_w001", "lms01_ls", undefined, { c24: 0, c7: 0, s: 0, l: undefined, w: 1 });
  T.push({ n: "ξένο_z001", e: "ffffff01", u: NOW - 3 * H, k: 20, p: 0, s: 7, b: 100, d: "MACC" });
  D.push({ i: id(900), n: "gw", t: "", g: 1, c24: 0, c7: 0, s: 0 }); fld.forEach((f) => D.push({ i: f.i, n: "Field_" + f.n, t: "field", c24: 40, c7: 280, s: 900 }));
  const R = []; let rid = 0; const put = (variable, value, time, metadata, group) => R.push({ id: "r" + rid++, variable, value, time, metadata, group });
  const cons = (h, dd, ff) => { const g = String(NOW - h * H), parts = 3, half = Math.ceil(dd.length / 2);
    put("consumption_chunk", 0, iso(h), { kind: "dev", part: 0, parts, items: dd.slice(0, half) }, g); put("consumption_chunk", 1, iso(h), { kind: "dev", part: 1, parts, items: dd.slice(half) }, g);
    put("consumption_chunk", 2, iso(h), { kind: "fld", part: 2, parts, items: ff }, g); put("consumption_summary", "x", iso(h), { parts, totals: {}, account: {} }, g); };
  cons(8, D, fld);
  put("consumption_chunk", 0, iso(0.1), { kind: "dev", part: 0, parts: 3, items: [] }, String(NOW - 0.1 * H));   // μισή, νεότερη ομάδα: πρέπει να αγνοηθεί
  put("consumption_summary", "x", iso(0.1), { parts: 3, totals: {} }, String(NOW - 0.1 * H));
  const tg = String(NOW - 2 * H); put("tp_device_chunk", 0, iso(2), { part: 0, parts: 1, n: T.length, items: T }, tg);
  put("tp_network", 1, iso(0.5), { bs: [{ l: "1000AAAA", n: "gw-ok", c: "CNX", s: NOW - 900 * H, u: NOW - 0.6 * H, a: 0, la: 35.1, lo: 25.1 }, { l: "1000BBBB", n: "gw-down", c: "DISC", s: NOW - 80 * H, u: NOW - 90 * H, a: 2, la: 35.21, lo: 25.21 },
    { l: "1000CCCC", n: "gw-quiet", c: "CNX", s: NOW - 80 * H, u: NOW - 70 * H, a: 0 }, { l: "1000DDDD", n: "gw-spare", c: "DISC", u: null, a: 0 }] });
  put("gateway_roster", 1, iso(0.5), { list: [{ id: id(701), name: "Πύλη Χωριού", lrr: "1000AAAA", lat: 35.1, lng: 25.1 }, { id: id(702), name: "Πύλη Λόφου", lrr: "1000BBBB", lat: 35.21, lng: 25.21 }, { id: id(703), name: "Πύλη Εφεδρική", lrr: "1000DDDD", storage: true }, { id: id(704), name: "Πύλη Παλιά", off: "2026-05-01" }] });
  put("gateway_row", "1000EEEE", iso(100), { age_h: 0.2, sensors: 1 });   // πύλη που έφυγε από τη σάρωση
  put("gateway_row", "1000AAAA", iso(0.5), { age_h: 0.2, sensors: 6 });
  const mf = (k, y, x, o = {}) => put("map_field", 1, iso(0.5), Object.assign({ i: fld[k].i, n: fld[k].n, y, x, dv: D.filter((d) => (d.f || []).includes(k)).map((d) => ({ n: d.n, i: d.i.slice(-6), t: d.t, h: 1, g: d.n === "lms01_a003" ? "1000CCCC" : "1000AAAA", ...(d.n === "se0x_a002" ? { gs: [["1000CCCC", 3]] } : {}) })), rc: { v: "ok", km: 2 } }, o));
  mf(0, 35.11, 25.11); mf(1, 35.2, 25.2); mf(2, 35.3, 25.3, { rc: { v: "far", km: 44.5 } }); mf(3, null, null, { rc: { v: "nopos" } });
  put("map_field", 1, iso(100), { i: id(66), n: "Διαγραμμένος", y: 35, x: 25, dv: [] });
  const ff = (k, o) => put("fleet_field", fld[k].n, iso(0.2), { text: JSON.stringify(Object.assign({ f: fld[k].n, i: fld[k].i.slice(-6), s: 0, d: [], z: [] }, o)) });
  ff(0, { d: [{ n: "se0x_a002", b: "3.1V", l: 1 }] }); ff(1, { s: 3, z: [{ d: "se0x_b001", t: "Το όργανο σιωπά", w: "", c: "", k: 1 }] }); ff(2, { s: 2, z: [{ d: "em320_c001", t: "Η υγρασία κόλλησε", w: "ίδια τιμή 30 ώρες", c: "Αντικατάσταση", k: 0 }] });
  put("fleet_summary", 1, iso(0.2), { kernel: "vX", ms: 15000, total: 5, computed: 3, errors: [], files: [{ p: "a/b.html", c: 1 }] });
  put("tech_tasks", 1, iso(0.5), { t: iso(0.5), tasks: [{ sev: 3, kind: "site_silence", field: "Δοκιμή Αμπέλι", dev: "se0x_b001, em320_b002", title: "Ολόκληρος αγρός σίγησε μαζί", why: "σίγησαν μαζί (από 2026-10-09T10:16:28.806Z)", action: "Πρώτα η πύλη" },
    { sev: 3, kind: "silent_in_field", field: "Δοκιμή Αμπέλι", dev: "se0x_b001, em320_b002", title: "Σιωπηλά όργανα", why: "", action: "" }, { sev: 2, kind: "station_H4", field: "Δοκιμή Ελιά + Δοκιμή Αμπέλι", dev: "s2120_a001", title: "Αισθητήρας σταθμού σε σφάλμα", why: "πίεση", action: "Επανεκκίνηση" }] });
  put("read_guard", "ok", iso(0.7), { status: "ok", checks: [], used: { output: 9e6, input: 2e6, data_records: 21e6 }, limit: { output: 25e6, input: 5e6, data_records: 50e6 }, proj_output: 11e6, proj_input: 2.4e6 });
  const wg = String(NOW - H); put("warehouse_chunk", 0, iso(1), { items: [{ i: D.find((d) => d.n === "lms01_w001").i, n: "lms01_w001", t: "lms01_ls", e: "A84041FFFF000001", k: "κουτί 3" }] }, wg); put("warehouse_summary", 1, iso(1), { parts: 1 }, wg);
  const sg = String(NOW - 0.4 * H); put("subs_chunk", 0, iso(0.4), { part: 0, parts: 1, items: [{ k: "c", i: "c1", n: "Πελάτης Α", m: "a@example.gr", p: "2810 000000" }, { k: "c", i: "c9", n: "Πελάτης Χωρίς Αγρό" }, { k: "f", i: fld[1].i, n: fld[1].n, s: "active", e: "2027-01-05", d: id(800) }, { k: "f", i: fld[2].i, s: "active", e: "2026-12-01" }] }, sg); put("subs_summary", 1, iso(0.4), { parts: 1 }, sg);
  return R;
}
