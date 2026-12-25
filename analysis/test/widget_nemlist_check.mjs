// Ελεγκτής W-NEMLIST-01: τρέχει τον ΠΡΑΓΜΑΤΙΚΟ κώδικα της αρχικής λίστας και του παραθύρου. --prep=<νέο widget>· χωρίς --prep ελέγχει το widget του αποθετηρίου αν έχει την αλλαγή.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), REPO = fs.readFileSync(path.join(here, "../../_dist-sagMain/index-7cbd9a4e.js"), "utf8");
const a = process.argv.find((x) => x.startsWith("--prep=")), has = REPO.includes("W-NEMLIST-01"), NEW = a ? fs.readFileSync(a.slice(7), "utf8") : has ? REPO : null;
if (!NEW) { console.log("widget_nemlist_check: το widget δεν έχει ακόμη την αλλαγή και δεν δόθηκε --prep · ΕΠΙΤΥΧΙΑ"); process.exit(0); }
const cut = (s, x, y) => { const i = s.indexOf(x), j = s.indexOf(y, i); if (i < 0 || j < 0) throw new Error("κομμάτι " + x); return s.slice(i, j); };
function load(w) {
  const list = cut(w, "()=>{var c;const n=[];for(const f of bt){if(_hk9", ",[re,E,_hk9])");
  const body = cut(w, "function Ba(", "function st(") + "const O=" + cut(w, 'm=>{const o=String(m||"").toLowerCase()', ",P=m=>") + ";";
  return new Function("bt", "re", "_hk9", "sagHostMap", "sagKindIcon", "sagPendView", body + "return{list:(" + list + ")(),bars:O}");
}
const N = "meloidogyne_incognita", BT = [{ key: "podosphaera_xanthii", name: "Ωίδιο" }, { key: N, name: "Κομβονηματώδης Ριζών" }, { key: "colletotrichum_orbiculare", name: "Ανθράκνωση" }];
const go = (F, m, hk = null) => F(BT, Object.fromEntries(Object.entries(m).map(([k, v]) => ["fir_message_" + k, typeof v === "string" ? { value: v, metadata: { text: "κείμενο πυρήνα" } } : v])), hk, { [N]: ["vegetableCrops:cucumber"] }, () => "", () => false);
const S = "Νηματώδεις: πάρτε δείγμα εδάφους", U = "Νηματώδεις: άμεση ενέργεια";
const OTHER = ["Χαμηλός κίνδυνος", "Μέτριος κίνδυνος", "Υψηλός κίνδυνος", "Σοβαρός κίνδυνος", "Μη διαθέσιμο", "Σε παρακολούθηση", "Δεν ξεκίνησε", "Νηματώδεις: καμία ένδειξη", "Νηματώδεις: παρακολούθηση", "Νηματώδεις: δεν αρκούν τα στοιχεία", "", null];
function run(w) {
  const f = [], ok = (c, m) => { if (!c) f.push(m); }; let F, B; try { F = load(w); B = has ? null : load(REPO); } catch (e) { return ["φόρτωση " + e.message]; }
  const x = go(F, { [N]: S }).list; ok(x.length === 1 && x[0].badgeClass === "b-orange" && x[0].value === "πάρτε δείγμα εδάφους", "Α1 το «πάρτε δείγμα» εμφανίζεται, πορτοκαλί");
  ok(x[0] && /εργαστήριο/.test(x[0].text) && /όχι διαπίστωση/.test(x[0].text), "Α2 σταθερό κείμενο"); ok(go(F, { [N]: { value: S, metadata: {} } }).list[0]?.text.length > 50, "Α3 κείμενο και όταν ο πυρήνας το έκοψε");
  ok(go(F, { [N]: U }).list[0]?.badgeClass === "b-red", "Α4 άμεση ενέργεια κόκκινο"); ok(go(F, { [N]: S }, "olive:koroneiki").list.length === 0, "Α5 όχι σε καλλιέργεια που δεν προσβάλλεται");
  const o = go(F, { [N]: S, colletotrichum_orbiculare: "Υψηλός κίνδυνος", podosphaera_xanthii: "Σοβαρός κίνδυνος" }).list.map((q) => q.name); ok(o.join() === "Ωίδιο,Ανθράκνωση,Κομβονηματώδης Ριζών", "Β1 κάτω από τις ασθένειες (" + o + ")");
  for (const v of ["Νηματώδεις: καμία ένδειξη", "Νηματώδεις: παρακολούθηση", "Νηματώδεις: δεν αρκούν τα στοιχεία", "Νηματώδεις: καθαρό δείγμα", "Νηματώδεις: βρέθηκαν στο δείγμα", "Μη διαθέσιμο"]) ok(go(F, { [N]: v }).list.length === 0, "Β2 δεν μπαίνει: " + v);
  ok(go(F, {}).bars(S) === 3 && go(F, {}).bars(U) === 4 && go(F, {}).bars("Νηματώδεις: βρέθηκαν στο δείγμα") === 3 && go(F, {}).bars("Νηματώδεις: καθαρό δείγμα") === 0, "Γ1 μπάρες παραθύρου"); const LV = [1, 2, 3, 4, 0, 0, 0, 0, 0, 0, 0, 0];
  OTHER.forEach((v, i) => { ok(go(F, {}).bars(v) === LV[i], "Γ2 επίπεδο ίδιο: " + v); for (const k of ["podosphaera_xanthii", N]) for (const co of [undefined, 1]) { const e = { [k]: { value: v, metadata: { text: "τ", case_open: co } } }, r = go(F, e).list; ok(r.length === (LV[i] >= 3 || co ? 1 : 0) && (!r[0] || r[0].text === "τ"), "Δ1 άλλες κάρτες: " + v); if (B) ok(JSON.stringify(r) === JSON.stringify(go(B, e).list), "Δ2 ίδιο με το σημερινό widget: " + v); } });
  return f;
}
const r = run(NEW); if (r.length) { console.log("ΑΠΟΤΥΧΙΑ\n  " + r.join("\n  ")); process.exit(1); } console.log("widget_nemlist_check: ΟΚ");
const A3 = 's==="νηματώδεις: πάρτε δείγμα εδάφους"?3', O3 = 'o==="νηματώδεις: πάρτε δείγμα εδάφους"?3', A4 = 's==="νηματώδεις: άμεση ενέργεια"?4:0';
const M = [["δεν φαίνεται", A3, A3.replace("?3", "?2")], ["μπάρες χωρίς κανόνα", O3, O3.replace("?3", "?0")], ["άμεση ενέργεια χάνεται", A4, "0"], ["μπάρες χωρίς «βρέθηκαν»", '?3:0}', '?0:0}'], ["πάνω από ασθένειες", "_nl?R-.5:R", "_nl?R+2:R"], ["ίδια σειρά", "_nl?R-.5:R", "R"], ["κείμενο πυρήνα", "text:_nl?", "text:!1?"], ["σταθερό κείμενο σε όλους", "text:_nl?", "text:!0?"], ["και σε χαμηλότερο επίπεδο", "_nl=R>2&&", "_nl="], ["σε όλα τα παθογόνα", "_nl=R>2&&/^Νηματώδεις: /.test(Q)", "_nl=R>2"], ["σήμα με διπλή λέξη", "_nl?Q.slice(12):Q", "Q"], ["όλα τα μηνύματα νηματωδών", A4, 's==="νηματώδεις: άμεση ενέργεια"?4:/^νηματ/.test(s)?3:0']];
let k = 0; for (const [n, x, y] of M) { if (NEW.split(x).length !== 2) { console.log("  ΔΕΝ ΕΦΑΡΜΟΣΤΗΚΕ " + n); continue; } if (run(NEW.replace(x, () => y)).length) k++; else console.log("  ΕΠΕΖΗΣΕ " + n); }
console.log("ΜΕΤΑΛΛΑΞΕΙΣ " + k + "/" + M.length); process.exit(k === M.length ? 0 : 1);
