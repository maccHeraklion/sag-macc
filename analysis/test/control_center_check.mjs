// T-CONTROL-01 · ελεγκτής του «Κέντρου Διαχείρισης» (custom_html_files/control-center.html). Τρέχει την ΠΡΑΓΜΑΤΙΚΗ λογική της σελίδας σε πλαστά δεδομένα.
import fs from "node:fs"; import { fileURLToPath } from "node:url"; import path from "node:path"; import { mock, NOW } from "./control_center_mock.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".."), rd = (p) => fs.readFileSync(path.join(root, p), "utf8").replace(/\r\n/g, "\n");
const page = rd("custom_html_files/control-center.html"), src = page.match(/<script id="cc-logic">\n([\s\S]*?)<\/script>/)[1];
const load = (s) => new Function(s + "\nreturn { take, collect, model, search, visitText, ITEMS };")();
function run(s, tweak) { const L = load(s), S = { rows: {} }; let R = mock(); if (tweak) R = tweak(R); L.take(S, R); return { L, M: L.model(L.collect(S), NOW) }; }
function check(s) {
  const bad = [], ok = (c, t) => { if (!c) bad.push(t); }; const { L, M } = run(s); ok(M, "δεν βγήκε μοντέλο"); if (!M) return bad;
  const ins = (n) => M.byName[n], f = (n) => M.F.find((x) => x.n === n), pl = (n) => M.places.find((p) => p.name === n), has = (n, t) => !!(pl(n) && pl(n).items.some((i) => i.t.includes(t)));
  ok(M.F.length === 5 && M.I.length === 12, "μισή ομάδα ή λάθος πλήθος: " + M.F.length + "/" + M.I.length);
  const K = { s2120_a001: "ok", lms01_a003: "weak", se0x_b001: "silent", em320_c001: "fault", lse01_x001: "orphan", lms01_w001: "store", "ξένο_z001": "notago", uc511_c003: "silent" };
  for (const n in K) ok(ins(n).k === K[n], n + ": " + ins(n).k + " αντί " + K[n]);
  ok(has("Δοκιμή Αμπέλι", "Ολόκληρος αγρός"), "λείπει η σιωπή αγρού"); ok(!has("Δοκιμή Αμπέλι", "Σιωπηλά όργανα"), "η ίδια σιωπή δεύτερη φορά"); ok(!has("Δοκιμή Αμπέλι", "Το όργανο σιωπά"), "η βλάβη του πυρήνα δεύτερη φορά"); ok(!has("Δοκιμή Αμπέλι", "δεν στέλν"), "τα σιωπηλά τρίτη φορά");
  ok(has("Δοκιμή Ελιά", "Αισθητήρας σταθμού") && has("Δοκιμή Αμπέλι", "Αισθητήρας σταθμού"), "κοινός σταθμός: η εργασία πρέπει να φαίνεται στους δύο αγρούς");
  ok(has("Δοκιμή Ελιά", "Χαμηλή μπαταρία"), "λείπει η μπαταρία"); ok(has("Δοκιμή Θερμοκήπιο", "κόλλησε"), "λείπει βλάβη πυρήνα"); ok(has("Δοκιμή Θερμοκήπιο", "έχει λήξει"), "λείπει η ληγμένη συνδρομή"); ok(has("Δοκιμή Αμπέλι", "λήγει σε 10 ημέρες"), "λάθος ημέρες λήξης"); ok(!has("Δοκιμή Ελιά", "λήγει"), "μακρινή λήξη");
  ok(pl("Δοκιμή Αμπέλι").items.some((i) => i.gaps && i.sev === 3 && i.t.includes("έκταση")), "λείπει η έκταση"); ok(f("Δοκιμή Θερμοκήπιο").items.some((i) => i.gaps && i.sev === 1) && M.places.filter((p) => p.name === "Ρύθμιση αγρών").length === 1 && /Θερμοκήπιο/.test(pl("Ρύθμιση αγρών").items[0].why) && !/Αμπέλι/.test(pl("Ρύθμιση αγρών").items[0].why), "κοινή κάρτα ρύθμισης"); ok(!M.places.some((p) => p.items.some((i) => /T\d\d:\d\d/.test(i.why))), "ακατέργαστη ώρα σε κείμενο");
  ok(has("Δοκιμή Θερμοκήπιο", "Λάθος θέση"), "λείπει η μακρινή θέση"); ok(has("Δοκιμή Κενός", "Κανένα όργανο"), "αγρός χωρίς όργανα");
  const uc = f("Δοκιμή Θερμοκήπιο").items.find((i) => i.dev.includes("uc511_c003")); ok(uc && uc.who === "office" && uc.sev === 1 && /Κώστα/.test(uc.act), "ο ελεγκτής βάνας πάει στον Κώστα");
  const g = (n) => M.G.find((x) => x.name === n); ok(g("Πύλη Χωριού").st === "ok" && g("Πύλη Λόφου").st === "down" && g("gw-quiet").st === "quiet" && g("Πύλη Εφεδρική").st === "store" && g("Πύλη Παλιά").st === "unseen", "καταστάσεις πυλών");
  ok(pl("Πύλη Λόφου").items[0].sev === 3 && /Δοκιμή Αμπέλι/.test(pl("Πύλη Λόφου").items[0].why), "αγροί γύρω από πύλη"); ok(!/Θερμοκήπιο/.test(pl("Πύλη Λόφου").items[0].why), "ελεγκτής βάνας μετρά ως σιωπή γύρω από πύλη"); ok(!pl("Πύλη Εφεδρική") && !pl("Πύλη Χωριού"), "εκκρεμότητα σε πύλη που δεν έχει"); ok(g("Πύλη Χωριού").ins.length === 5 && g("gw-quiet").ins.length === 2 && ins("se0x_a002").gs.length === 2 && !g("Πύλη Χωριού").ins.some((r) => !r.alive), "όργανα πύλης " + g("Πύλη Χωριού").ins.length);
  ok(has("Όργανα χωρίς αγρό", "1 όργανο στέλνει"), "ορφανό όργανο"); ok(!pl("Το σύστημα"), "ψεύτικη καθυστέρηση πηγής"); ok(!M.F.some((x) => x.n === "Διαγραμμένος"), "διαγραμμένος αγρός"); ok(!M.gwBy["1000EEEE"], "πύλη από παλιό γύρο");
  ok(M.places.every((p, i) => !i || M.places[i - 1].sev >= p.sev), "σειρά"); ok(!M.F.find((x) => x.n === "Δοκιμή Σταθμός").items.some((i) => i.gaps), "ελλείψεις σε σταθμό μετρήσεων");
  const c = M.C.find((x) => x.n === "Πελάτης Α"); ok(c.f.length === 2 && c.tel, "στοιχεία πελάτη"); ok(ins("lms01_w001").note === "κουτί 3", "σχόλιο αποθήκης");
  ok(L.search(M, "αμπελι").some((x) => x.k === "f") && L.search(M, "ffff000001").some((x) => x.k === "i") && L.search(M, "λοφου")[0].k === "g" && L.search(M, "πελατης β")[0].k === "c", "αναζήτηση");
  ok(/Δοκιμή Αμπέλι/.test(L.visitText(M)) && !/έκταση/.test(L.visitText(M)), "λίστα επισκέψεων");
  const old = run(s, (R) => R.map((r) => r.variable === "fleet_summary" ? { ...r, time: new Date(NOW - 5 * 36e5).toISOString() } : r)).M; ok(old.places.some((p) => p.type === "system" && /πυρήνας/.test(p.items[0].t)), "παλιά πηγή χωρίς προειδοποίηση");
  const part = run(s, (R) => R.filter((r) => /^consumption/.test(r.variable))).M; ok(part && part.F.length === 5 && part.places.length > 0, "μόνο με την ημερήσια εικόνα πρέπει να ανοίγει");
  ok(run(s, (R) => R.filter((r) => !/^consumption/.test(r.variable))).M === null, "χωρίς ημερήσια εικόνα");
  return bad;
}
const err = check(src);
const cut = (t, a, b) => t.slice(t.indexOf(a), t.indexOf(b));
const sm = rd("custom_html_files/system-map.html"), sg = rd("custom_html_files/setup-gaps.html");
if (!page.includes(cut(sm, "function build(cons, tp, net){", "/* ── ευρήματα").trim())) err.push("η build διαφέρει από τον «Χάρτη συστήματος»");
if (!page.includes(cut(sg, "var ITEMS = {", "var S = {").trim())) err.push("οι κωδικοί ελλείψεων διαφέρουν από την καρτέλα «Τι λείπει»");
if (/sendData|editData|deleteData|runAnalysis|editResourceData/.test(page)) err.push("η σελίδα δεν επιτρέπεται να γράφει");
if (/[\w.]+@(?!1\.9\.4)[\w-]+\.\w+|\b69\d{8}\b|[0-9A-Fa-f]{16}(?![0-9a-f]{8})/.test(page.replace(/'[0-9a-f]{24}'/g, ""))) err.push("πιθανό προσωπικό στοιχείο μέσα στο αρχείο");
const MUT = [["if (!o.p[i]) return false;", "if (!o.p[i]) continue;"], ["if (top - tms(o[k].time) > 3 * H) delete o[k];", ""], ["return whole[x.field].indexOf(d) >= 0;", "return false;"], ["if (told(z.d)) return;", ""], ["r.st === 'C' && !told(r.n)", "r.st === 'C'"], ["f.daysLeft < 0", "f.daysLeft < -99"], ["f.daysLeft <= WARN_DAYS", "f.daysLeft <= 999"],
  ["who:who, sev:sev", "who:'visit', sev:sev"], ["g.near.length ? 3 : 2", "2"], ["(now - t) / H > s.late", "false"], ["g.storage && !(n && n.c === 'CNX') ? 'store' :", ""], ["r.faults.length || r.flags.broken ? 'fault' :", ""], ["age > 24 ? 'quiet'", "age > 9999 ? 'quiet'"], ["if (rc.v === 'far')", "if (false)"], ["why:local(why)", "why:why || ''"], ["lv ? 1 : 3", "3 - lv"], ["(d.g ? [[String(d.g), null]] : [])", "[]"], ["(r.alive ? g.ins : g.was)", "g.ins"], [".replace(/[\\u0300-\\u036f]/g, '')", ""], ["return b.sev - a.sev || (b.who.visit", "return a.sev - b.sev || (b.who.visit"], ["if (x.k) r.note = x.k;", ""]];
let killed = 0; for (const [a, b] of MUT) { if (src.split(a).length < 2) { err.push("μετάλλαξη χωρίς στόχο: " + a); continue; } let r; try { r = check(src.replace(a, b)); } catch (e) { r = [e.message]; } if (r.length) killed++; else err.push("επέζησε: " + a); }
console.log(err.length ? "ΑΠΟΤΥΧΙΑ\n- " + err.join("\n- ") : `ΟΚ · Κέντρο Διαχείρισης, μεταλλάξεις ${killed}/${MUT.length}`); process.exit(err.length ? 1 : 0);
