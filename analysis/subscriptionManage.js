// ═════════════════════════════════════════════════
// SAG · subscriptionManage — DASHBOARD «Συνδρομές» (T-SUBS-01, 6/11/2026, αίτημα Κώστα)
// ═════════════════════════════════════════════════
//
// ΤΙ ΚΑΝΕΙ
//  1. Εικόνα: πελάτες + αγροί (λήξη, κόστος, κατάσταση, ποιοι χρήστες έχουν πρόσβαση). Τη γράφει στη
//     συσκευή «SAG Εποπτεία» ως subs_chunk / subs_summary. Τρέχει κάθε 30′ από action.
//  2. Ενέργειες: παύση / διακοπή / επαναφορά αγρού, ΜΟΝΟ με ρητή εντολή (γραμμή subs_command από το
//     widget «Συνδρομές», που το βλέπει μόνο η ομάδα MACC_Manager).
//
// ΚΑΝΟΝΕΣ ΑΣΦΑΛΕΙΑΣ
//  - ΚΑΜΙΑ ΑΥΤΟΜΑΤΗ ΠΑΥΣΗ. Απόφαση Κώστα 6/11: την παύση την αναλαμβάνει ο υπεύθυνος, ακόμη κι αν η
//    συνδρομή έχει λήξει. Χωρίς γραμμή subs_command το script μόνο διαβάζει και γράφει την εικόνα.
//  - ΔΕΝ αγγίζει βάνες, ελεγκτές, UC511_downlink, UC511_status_check, πρότυπο ή createField. Από τους
//    ελεγκτές μόνο ΔΙΑΒΑΖΕΙ valve_1/valve_2, για να προειδοποιήσει πριν την παύση.
//  - Δεν σβήνει δεδομένα.
//
// ΠΩΣ ΔΟΥΛΕΥΕΙ Η ΠΑΥΣΗ
//  Ο πελάτης βλέπει ένα dashboard όταν αυτό έχει ετικέτα access ίδια με του χρήστη του. Η παύση:
//   α. σώζει στον αγρό τις ετικέτες access του dashboard (όλες εκτός MACC_Manager, μαζί και το public)·
//   β. τις αφαιρεί από το dashboard, άρα ο πελάτης το χάνει ενώ η ομάδα MACC το βλέπει κανονικά·
//   γ. δίνει στον πελάτη το dashboard «Ανανέωση Συνδρομής» με το μήνυμα.
//  Η επαναφορά κάνει το αντίστροφο από το αντίγραφο του αγρού.
//  Η σειρά (πρώτα αντίγραφο, μετά αφαίρεση) είναι σκόπιμη: ό,τι κι αν αποτύχει, οι ετικέτες δεν χάνονται.
//
// ΕΤΙΚΕΤΕΣ ΣΤΟΝ ΑΓΡΟ: subscriptionState (paused | stopped, καμία = ενεργή), subscriptionSavedAccess (JSON),
// subscriptionStateAt. Η διακοπή βάζει και subscriptionActive=no. Η ετικέτα subscriptionEnd ΔΕΝ αλλάζει.
//
// ΦΑΣΗ 1Β (8/11, Μιχάλης): κάθε αγρός έχει και cat (περίπτωση), cn (πελάτης), sg (όργανα ανά τύπο με σήματα και
// κλίμακα χρέωσης). Το subs_summary έχει και pricing (τιμές συνδρομών TagoIO), signals, tiers. Μόνο ανάγνωση.
//
// ΑΝΑΝΕΩΣΗ (23/11/2026, αίτημα Κώστα): ενέργεια «renew» από το widget, μόνο με κλικ του υπεύθυνου. Ορίζει νέα λήξη
// (subscriptionEnd = «ΗΗ 23:59:59» ώρα Ελλάδας) και ποσό (subscriptionCurrentCost), βάζει subscriptionActive=yes,
// γράφει τη μεταβλητή subscription_until του αγρού (τη διαβάζει το sagMain για το μήνυμα λήξης και το subscriptionControl
// για τις ειδοποιήσεις), και αν ο αγρός είναι σε παύση/διακοπή κάνει και επαναφορά. Προαιρετικά στέλνει ειδοποίηση
// TagoRUN στους χρήστες του αγρού. Η τιμή καταλόγου (subscriptionCost) δεν αλλάζει.
//
// ΕΓΓΡΑΦΑ ΠΕΛΑΤΗ (14/12/2026, αίτημα Κώστα): στο dashboard «Καρτέλα Πελάτη» (blueprint ανά πελάτη) ο υπεύθυνος ανεβάζει
// προσφορά / τιμολόγιο / αποδεικτικό κατάθεσης με φόρμα TagoIO. Η φόρμα γράφει doc_type, doc_date, doc_amount, doc_note,
// doc_file στη συσκευή του πελάτη και τρέχει αυτό το script, που μεταφέρει το αρχείο σε φάκελο με τυχαίο όνομα
// (subscription_docs/<πελάτης>/<32 hex>/…) ώστε ο σύνδεσμος να μη μαντεύεται, και βάζει τον σύνδεσμο στη γραμμή doc_file.
// Επίσης γράφει στην ετικέτα subscriptionUntil κάθε πελάτη πότε λήγει η συνδρομή του (από τους αγρούς του)· μόνο εμφάνιση.
//
// ΑΠΑΙΤΕΙ την πολιτική «[Analysis] SAG subscriptionManage». Χωρίς αυτήν το script αποτυγχάνει με Authorization Denied.

const TOKEN = process.env.T_ANALYSIS_TOKEN;
const API = "https://api.us-e1.tago.io";

const OVERSEER = "6a98855ca06e41000bfae024";    // συσκευή «SAG Εποπτεία»
const RENEW_DASHBOARD = "6aed920ffbc322000cdb81a2"; // dashboard «Ανανέωση Συνδρομής»
const BOARD_DASHBOARD = "6aed920f0120f0000ca8e92e"; // dashboard «Συνδρομές»
const TEMPLATE_DASHBOARD = "68f92649f8b680000ab970ae"; // πρότυπο: δεν το αγγίζουμε ποτέ
const MANAGER = "MACC_Manager";
const PUBLIC = "public";
const MAX_CHUNK_BYTES = 7000;                   // όριο εγγραφής TagoIO ~10 KB
const HEARTBEAT_H = 6;

/* ═══ ΚΑΘΑΡΕΣ ΣΥΝΑΡΤΗΣΕΙΣ (τις ελέγχει το analysis/test/subscription_manage_check.mjs) ═══ */

const tagOf = (o, k) => {
  for (const t of (o && o.tags) || []) if (t && t.key === k && String(t.value || "").trim()) return String(t.value).trim();
  return "";
};
const withoutKeys = (tags, keys) => (tags || []).filter((t) => !keys.includes(t.key));

/* Οι ετικέτες access που δίνουν πρόσβαση σε πελάτες: όλες εκτός της ομάδας MACC. */
const customerAccess = (tags) => (tags || []).filter((t) => t && t.key === "access" && t.value !== MANAGER);

/* Ημερομηνία λήξης σε ημέρα Ελλάδας. Οι ετικέτες έχουν ανομοιογενή μορφή: «2027-03-01T00:00:00+03:00»
   αλλά και «Start: 2027-04-15T21:00:00.000Z». Επιστρέφει { date, odd }: odd=true όταν η μορφή δεν είναι καθαρή. */
function parseEnd(raw) {
  const s = String(raw || "").trim();
  if (!s) return { date: "", odd: false };
  const m = s.match(/\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?/);
  if (!m) return { date: "", odd: true };
  const d = new Date(m[0]);
  if (isNaN(d.getTime())) return { date: "", odd: true };
  // Μόνο το Z θέλει μετατροπή. Το createField γράφει πάντα +03:00, και τον χειμώνα (+02:00) η μετατροπή
  // θα έδινε την προηγούμενη μέρα: «2027-03-01T00:00+03:00» σημαίνει 1 Μαρτίου, όπως γράφτηκε.
  const date = m[2] === "Z"
    ? new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(d)
    : m[0].slice(0, 10);
  return { date, odd: m.index !== 0 };
}

/* Τα ids των ελεγκτών ενός αγρού, από την ετικέτα devices (JSON όνομα → id). */
function controllersOf(field) {
  let map;
  try { map = JSON.parse(tagOf(field, "devices") || "{}"); } catch (_) { return []; }
  return Object.entries(map || {})
    .filter(([n, id]) => /uc5\d\d/i.test(n) && typeof id === "string")
    .map(([n, id]) => ({ n, id }));
}

/* Αποφασίζει ΤΙ θα γίνει σε έναν αγρό, χωρίς να γράφει τίποτα. Επιστρέφει { error } ή το σχέδιο
   { state, active, saved, fieldTags, dashboardTags }. */
function planAction(action, field, dashboard) {
  const allowedField = tagOf(field, "isField") === "yes" || tagOf(field, "subscriptionSandbox") === "yes";
  if (!allowedField) return { error: "Η συσκευή δεν είναι αγρός." };
  if (!dashboard) return { error: "Ο αγρός δεν έχει dashboard (ετικέτα fieldId)." };
  if (dashboard.id === TEMPLATE_DASHBOARD) return { error: "Το πρότυπο δεν αλλάζει ποτέ." };
  if (dashboard.id === RENEW_DASHBOARD || dashboard.id === BOARD_DASHBOARD) return { error: "Λάθος dashboard." };
  if (!(dashboard.tags || []).some((t) => t.key === "access" && t.value === MANAGER)) {
    return { error: "Το dashboard δεν έχει την ετικέτα MACC_Manager: η ομάδα θα το έχανε." };
  }

  const state = tagOf(field, "subscriptionState") || "active";
  const clean = withoutKeys(field.tags, ["subscriptionState", "subscriptionSavedAccess", "subscriptionStateAt", "subscriptionActive"]);
  const stamp = { key: "subscriptionStateAt", value: new Date().toISOString() };

  if (action === "resume") {
    if (state === "active") return { error: "Ο αγρός είναι ήδη ενεργός." };
    let saved;
    try { saved = JSON.parse(tagOf(field, "subscriptionSavedAccess")); } catch (_) { saved = null; }
    if (!Array.isArray(saved)) return { error: "Λείπει το αντίγραφο των ετικετών. Δεν έγινε τίποτα: θέλει έλεγχο με το χέρι." };
    const have = new Set((dashboard.tags || []).filter((t) => t.key === "access").map((t) => t.value));
    return {
      state: "active", active: "yes", saved,
      fieldTags: [...clean, { key: "subscriptionActive", value: "yes" }],
      dashboardTags: [...dashboard.tags, ...saved.filter((t) => !have.has(t.value))],
    };
  }

  if (action !== "pause" && action !== "stop") return { error: "Άγνωστη ενέργεια." };
  const active = action === "stop" ? "no" : "yes";
  const next = action === "stop" ? "stopped" : "paused";
  if (state === next) return { error: next === "paused" ? "Ο αγρός είναι ήδη σε παύση." : "Ο αγρός είναι ήδη σε διακοπή." };
  if (state === "stopped") return { error: "Ο αγρός είναι σε διακοπή. Κάνε πρώτα επαναφορά." };

  // Από παύση σε διακοπή: οι ετικέτες είναι ήδη σωσμένες, αλλάζει μόνο η κατάσταση.
  if (state === "paused") {
    return {
      state: next, active, saved: null,
      fieldTags: [...clean,
        { key: "subscriptionActive", value: active },
        { key: "subscriptionState", value: next },
        { key: "subscriptionSavedAccess", value: tagOf(field, "subscriptionSavedAccess") },
        stamp],
      dashboardTags: null,
    };
  }

  const saved = customerAccess(dashboard.tags);
  if (!saved.length) return { error: "Κανένας πελάτης δεν έχει πρόσβαση σε αυτό το dashboard, άρα δεν υπάρχει κάτι να κρυφτεί." };
  return {
    state: next, active, saved,
    fieldTags: [...clean,
      { key: "subscriptionActive", value: active },
      { key: "subscriptionState", value: next },
      { key: "subscriptionSavedAccess", value: JSON.stringify(saved) },
      stamp],
    dashboardTags: (dashboard.tags || []).filter((t) => !(t.key === "access" && t.value !== MANAGER)),
  };
}

/* ═══ ΑΝΑΝΕΩΣΗ ═══ */

/* Η ημέρα σήμερα στην Ελλάδα, «YYYY-MM-DD». */
const todayAthens = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

/* Η μετατόπιση ώρας Ελλάδας εκείνη την ημέρα: «+02:00» τον χειμώνα, «+03:00» το καλοκαίρι. */
function athensOffset(date) {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Athens", timeZoneName: "shortOffset" })
    .formatToParts(new Date(date + "T12:00:00Z")).find((x) => x.type === "timeZoneName");
  const h = Number(((part && part.value) || "").match(/[+-]\d+/) || 2);
  return (h < 0 ? "-" : "+") + String(Math.abs(h)).padStart(2, "0") + ":00";
}

/* Η τιμή της ετικέτας λήξης: ισχύει ΕΩΣ ΚΑΙ εκείνη την ημέρα. Το 23:59:59 με τη σωστή ζώνη δίνει την ίδια ημέρα και στο
   parseEnd, και στο subscriptionControl (UTC), και στο sagMain. */
const endTagValue = (date) => `${date}T23:59:59${athensOffset(date)}`;

/* +n μήνες σε «YYYY-MM-DD». Στο τέλος μήνα κρατά την τελευταία ημέρα (31/1 + 1 → 28 ή 29/2). */
function addMonths(date, n) {
  const [y, m, d] = String(date).split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + Number(n), 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}

/* Από πότε μετρά η ανανέωση: από την τρέχουσα λήξη αν δεν έχει περάσει, αλλιώς από σήμερα. */
const renewBase = (endDate, today) => (endDate && endDate >= today ? endDate : today);

/* Ποσό σε ευρώ από κείμενο («90», «90,5»). null αν δεν είναι έγκυρο. */
function parseAmount(raw) {
  const s = String(raw == null ? "" : raw).trim().replace(/\s|€/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n >= 0 && n <= 100000 ? n : null;
}
const amountText = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

/* Τι θα γίνει στην ανανέωση ενός αγρού, χωρίς να γράφει τίποτα. Επιστρέφει { error } ή
   { end, endTag, prevEnd, cost, state, resume (σχέδιο επαναφοράς ή null), fieldTags, dashboardTags }. */
function planRenew(field, dashboard, md, today = todayAthens()) {
  const allowedField = tagOf(field, "isField") === "yes" || tagOf(field, "subscriptionSandbox") === "yes";
  if (!allowedField) return { error: "Η συσκευή δεν είναι αγρός." };
  const end = String((md && md.end_date) || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end) || isNaN(Date.parse(end + "T00:00:00Z")) || new Date(end + "T00:00:00Z").toISOString().slice(0, 10) !== end) {
    return { error: "Μη έγκυρη ημερομηνία λήξης." };
  }
  if (end < today) return { error: "Η νέα λήξη είναι στο παρελθόν." };
  if (end > addMonths(today, 61)) return { error: "Η νέα λήξη είναι πάνω από 5 χρόνια μπροστά." };
  const cost = parseAmount(md && md.amount);
  if (cost === null) return { error: "Μη έγκυρο ποσό." };

  const state = tagOf(field, "subscriptionState") || "active";
  const newTags = [
    { key: "subscriptionEnd", value: endTagValue(end) },
    { key: "subscriptionCurrentCost", value: amountText(cost) },
    { key: "subscriptionRenewedAt", value: new Date().toISOString() },
  ];
  const drop = ["subscriptionEnd", "subscriptionCurrentCost", "subscriptionRenewedAt", "subscriptionActive"];
  const base = { end, endTag: endTagValue(end), prevEnd: parseEnd(tagOf(field, "subscriptionEnd")).date, cost, state };

  if (state === "active") {
    return { ...base, resume: null, dashboardTags: null,
      fieldTags: [...withoutKeys(field.tags, drop), { key: "subscriptionActive", value: "yes" }, ...newTags] };
  }
  const r = planAction("resume", field, dashboard);
  if (r.error) return { error: "Η ανανέωση θέλει και επαναφορά, που δεν γίνεται: " + r.error };
  return { ...base, resume: r, dashboardTags: r.dashboardTags,
    fieldTags: [...withoutKeys(r.fieldTags, drop), { key: "subscriptionActive", value: "yes" }, ...newTags] };
}

/* Οι χρήστες πελάτη που βλέπουν τον αγρό: ίδια λογική με την εικόνα (access του dashboard, ή το αντίγραφο σε παύση). */
function fieldCustomerUsers(field, dashboard, users) {
  let live = dashboard ? customerAccess(dashboard.tags) : [];
  if (tagOf(field, "subscriptionState")) { try { live = JSON.parse(tagOf(field, "subscriptionSavedAccess")) || []; } catch (_) { live = []; } }
  const values = new Set(live.map((t) => String(t.value)).filter((v) => v !== PUBLIC && v !== MANAGER));
  const accessOf = (u) => (u.tags || []).filter((t) => t.key === "access").map((t) => String(t.value));
  return (users || []).filter((u) => !accessOf(u).includes(MANAGER) && accessOf(u).some((v) => values.has(v)));
}

const fmtGr = (d) => { const p = String(d || "").split("-"); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : String(d || ""); };

/* Οι ετικέτες του dashboard «Ανανέωση Συνδρομής»: όσες χρειάζονται οι αγροί που είναι τώρα σε παύση/διακοπή.
   Το public δεν μπαίνει ποτέ: το μήνυμα είναι για συνδεδεμένους πελάτες. */
function renewTags(currentTags, fields) {
  const need = new Set();
  for (const f of fields) {
    if (!tagOf(f, "subscriptionState")) continue;
    let saved = [];
    try { saved = JSON.parse(tagOf(f, "subscriptionSavedAccess")) || []; } catch (_) {}
    for (const t of saved) if (t && t.value && t.value !== PUBLIC && t.value !== MANAGER) need.add(String(t.value));
  }
  const keep = (currentTags || []).filter((t) => t.key !== "access" || t.value === MANAGER);
  return [...keep, ...[...need].sort().map((value) => ({ key: "access", value }))];
}

/* Χωρίζει σε εγγραφές με βάση το μέγεθος σε bytes (τα ελληνικά πιάνουν 2 bytes ο χαρακτήρας). */
function chunkBySize(items, limit) {
  const out = [];
  let cur = [], size = 2;
  for (const it of items) {
    const n = Buffer.byteLength(JSON.stringify(it), "utf8") + 1;
    if (cur.length && size + n > limit) { out.push(cur); cur = []; size = 2; }
    cur.push(it); size += n;
  }
  if (cur.length) out.push(cur);
  return out;
}

/* ═══ ΧΡΕΩΣΗ ΣΥΝΔΕΣΗΣ LoRaWAN ανά αισθητήρα (απόφαση Μιχάλη 8/11) ═══
   Σήμα = ό,τι ΜΕΤΡΑ το όργανο. Δεν μετρούν όσα υπολογίζει το σύστημα (σημείο δρόσου, αθροίσματα βροχής,
   δείκτης γονιμότητας). Ελάχιστη χρέωση 3 σήματα, όσα κι αν έχει. Μετά η κλίμακα του τιμοκαταλόγου
   (TAGO-Actility 3 / 8 / 48). Ο ελεγκτής βανών μετρά 2 σήματα. */
const SIGNALS = {
  em320: 2, em320_th: 2, em300_th: 2,   // θερμοκρασία, υγρασία
  sph01: 2,                             // pH, θερμοκρασία εδάφους
  lms01_ls: 2,                          // θερμοκρασία, υγρασία φύλλου
  lse01: 3, lse01_shallow: 3, lse01_deep: 3, // υγρασία, θερμοκρασία, EC
  se0x: 6, lse02: 6,                    // υγρασία, θερμοκρασία, EC × 2 βάθη
  s2120: 8,                             // θερμ., υγρ., ταχύτητα & κατεύθυνση ανέμου, UV, φως, βροχή, πίεση
  uc511: 2,                             // ελεγκτής βανών
  aglwpp01: 1,                          // πίεση σωλήνα άρδευσης (makerfabs)
};
const TIERS = [3, 8, 48];
/* Η κλίμακα χρέωσης για n σήματα. 0 = πάνω από 48, θέλει χειρισμό με το χέρι. */
const tierOf = (n) => { const x = Math.max(3, Number(n) || 0); return TIERS.find((t) => x <= t) || 0; };

/* Περίπτωση εγκατάστασης (ΠΡΩΤΟΚΟΛΛΟ_ΤΕΣΣΑΡΩΝ_ΠΕΡΙΠΤΩΣΕΩΝ_2026-11-07): field | greenhouse | landscape | station | automation. */
const COVERED = ["true", "yes", "ναι", "θερμοκήπιο", "θερμοκηπιο", "greenhouse", "1"];
function siteClassOf(field) {
  if (/volta|ξενοδοχ/i.test(tagOf(field, "clientName")) || /volta|hotel/i.test(tagOf(field, "project"))) return "landscape";
  const p = tagOf(field, "field_purpose").toLowerCase();
  if (p === "greenhouse" || p === "landscape" || p === "automation") return p;
  if (p === "weather") return "station";
  let cfg = null;
  try { cfg = JSON.parse(tagOf(field, "configuration") || "null"); } catch (_) {}
  const raw = tagOf(field, "covered_cultivation") || (cfg && cfg.covered_cultivation != null ? String(cfg.covered_cultivation) : "");
  return COVERED.includes(raw.trim().toLowerCase()) ? "greenhouse" : "field";
}

/* Τα id οργάνων που δηλώνει ο αγρός (ετικέτα devices), χωρίς διπλά. */
function deviceIdsOf(field) {
  let map;
  try { map = JSON.parse(tagOf(field, "devices") || "{}") || {}; } catch (_) { map = {}; }
  return [...new Set(Object.values(map).filter((id) => typeof id === "string" && id))];
}

/* Ένα φυσικό όργανο χρεώνεται ΜΙΑ φορά, όσες εγγραφές κι αν το δηλώνουν (π.χ. ο σταθμός του ξενοδοχείου
   είναι σε κάθε ζώνη). Εγγραφή «καλυμμένη» = όλα της τα όργανα υπάρχουν σε άλλη εγγραφή του ΙΔΙΟΥ πελάτη (ή
   εγγραφή χωρίς πελάτη), ίδια ή μεγαλύτερη· σε ίδιες, καλυμμένη η νεότερη. Χρεώνεται η παλαιότερη μη καλυμμένη
   εγγραφή που το δηλώνει· αν είναι άλλου πελάτη, το widget το δείχνει ως «θέλει απόφαση».
   Με απόφαση στο BILLING_PAYS χρεώνεται η εγγραφή της απόφασης (decided), που τότε δεν λογίζεται καλυμμένη.
   Επιστρέφει { owner: {id οργάνου → id αγρού}, covered: Set(id αγρών), client: {id αγρού → πελάτης}, decided: Set(id οργάνων) }. */
const clientKeyOf = (f) => tagOf(f, "clientId_field") || tagOf(f, "clientName").trim();

/* ΑΠΟΦΑΣΕΙΣ ΧΡΕΩΣΗΣ (Μιχάλης, 8/11/2026) για όργανα δηλωμένα σε εγγραφές ΔΙΑΦΟΡΕΤΙΚΩΝ πελατών: εγγραφή αγρού → όργανα
   που πληρώνει. Υπερισχύει της «παλαιότερης εγγραφής» και ισχύει μόνο όσο η εγγραφή δηλώνει το όργανο. Η θέση κρίθηκε από
   την πύλη LoRaWAN που ακούει το όργανο (lrruuid/lrrid, 8/11), όχι από τις ετικέτες. Οι εγγραφές αγρών ΔΕΝ αλλάζουν εδώ. */
const BILLING_PAYS = {
  // μετεωρολογικός σταθμός δήμου (το δηλώνει και ιδιωτική εγγραφή)
  "693814a57efb7e000b0d0d25": ["684c342a13af9d000a77bef3"],
  // ελεγκτής βανών: ακούγεται από τις ίδιες πύλες με τα όργανα αυτού του αγρού· έμεινε δηλωμένος στον πειραματικό αγρό
  "69b28228439c11000a7fb3aa": ["684c42522cbc3d000a4faae9"],
  // πειραματικός αγρός: όργανα που ακούει η πύλη του (τα δηλώνουν και εγγραφές πελατών/συνεργατών)
  "69277948c4e6a4000afcd3b4": ["684c2c4ddf4dd2000a10106a", "68d668ba47d533000a48f00e", "680e8a1c40a654000ac660de"],
};

/* ΔΟΚΙΜΑΣΤΙΚΕΣ ΕΓΓΡΑΦΕΣ (Μιχάλης, 8/11/2026): δεν χρεώνονται, δεν γίνονται πληρωτές οργάνων, δεν «καλύπτουν» άλλες
   και δεν ανοίγουν αίτημα. Όργανο που το δηλώνουν ΜΟΝΟ δοκιμαστικές εγγραφές δεν χρεώνεται πουθενά (εσωτερικό). */
const BILLING_TEST = new Set([
  "6a7462748acfb8000cd40c6e", "6a424cb4eb6593000ca19fd0", "6a842421052bf2000ce17d3c", "6a54d1d7022c1b000b71f6a0",
]);

function billingOwners(fields, pays = BILLING_PAYS, test = BILLING_TEST) {
  const client = {};
  const sets = (fields || []).map((f) => { client[String(f.id)] = clientKeyOf(f); return { id: String(f.id), c: clientKeyOf(f), ids: deviceIdsOf(f) }; })
    .filter((a) => !(test && test.has(a.id)))
    .sort((a, b) => a.id.localeCompare(b.id));
  const covered = new Set();
  for (const a of sets) {
    if (!a.ids.length) continue;
    for (const o of sets) {
      if (o === a || (a.c && o.c && a.c !== o.c) || o.ids.length < a.ids.length || !a.ids.every((x) => o.ids.includes(x))) continue;
      if (o.ids.length > a.ids.length || o.id < a.id) { covered.add(a.id); break; }
    }
  }
  const owner = {};
  const decided = new Set();
  for (const a of sets) for (const x of (pays && pays[a.id]) || []) {
    if (!a.ids.includes(x) || decided.has(x)) continue;
    owner[x] = a.id; decided.add(x); covered.delete(a.id);
  }
  for (const pass of [false, true]) for (const a of sets) {
    if (covered.has(a.id) !== pass) continue;
    for (const x of a.ids) if (!owner[x]) owner[x] = a.id;
  }
  return { owner, covered, client, decided };
}

/* Τα όργανα που χρεώνονται σε ΑΥΤΟΝ τον αγρό, ανά τύπο: [[τύπος, πλήθος, σήματα, κλίμακα], ...].
   Άγνωστος τύπος → σήματα/κλίμακα null. Με owner, όσα χρεώνονται σε άλλη εγγραφή μένουν έξω. */
function signalsOf(field, typeById, owner) {
  const g = {};
  for (const id of deviceIdsOf(field)) {
    if (owner && owner[id] && owner[id] !== String(field.id)) continue;
    const t = String((typeById && typeById[id]) || "?").toLowerCase();
    g[t] = (g[t] || 0) + 1;
  }
  return Object.keys(g).sort().map((t) => (SIGNALS[t] ? [t, g[t], SIGNALS[t], tierOf(SIGNALS[t])] : [t, g[t], null, null]));
}

/* Τα κοινά όργανα του αγρού που χρεώνονται αλλού: [[τύπος, όνομα εγγραφής που χρεώνεται, x], ...] με x = 0 ίδιος
   πελάτης, 1 άλλος πελάτης χωρίς απόφαση (το widget ανοίγει αίτημα), 2 άλλος πελάτης με απόφαση στο BILLING_PAYS. */
function sharedOf(field, typeById, owner, nameOf, client, decided) {
  const out = [];
  const mine = client ? client[String(field.id)] : "";
  for (const id of deviceIdsOf(field)) {
    const o = owner && owner[id];
    if (!o || o === String(field.id)) continue;
    const other = client && mine && client[o] && client[o] !== mine ? (decided && decided.has(id) ? 2 : 1) : 0;
    out.push([String((typeById && typeById[id]) || "?").toLowerCase(), String((nameOf && nameOf[o]) || "—").slice(0, 80), other]);
  }
  return out.sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
}

/* Οι τιμές συνδρομών όπως είναι στο TagoIO (συσκευές με ετικέτα subscriptionConfiguration=yes): μόνο αριθμητικές ετικέτες. */
function pricingOf(devices) {
  return (devices || []).slice(0, 3).map((d) => {
    const p = {};
    for (const t of d.tags || []) {
      const raw = String(t && t.value != null ? t.value : "").trim().replace(",", ".");
      if (!t || t.key === "subscriptionConfiguration" || raw === "" || !isFinite(Number(raw))) continue;
      p[t.key] = Number(raw);
    }
    return { n: String(d.name || "").slice(0, 60), p };
  });
}

function hashOf(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}

/* Η εικόνα που διαβάζει το widget. Κάθε εγγραφή: k=c πελάτης, k=f αγρός. */
function buildItems(clients, fields, dashboards, users, typeById) {
  const dash = new Map(dashboards.map((d) => [d.id, d]));
  const fieldDashIds = new Set(fields.map((f) => tagOf(f, "fieldId")).filter(Boolean));
  const accessOf = (tags) => (tags || []).filter((t) => t.key === "access").map((t) => String(t.value));
  const customerUsers = users.filter((u) => !accessOf(u.tags).includes(MANAGER));
  const bill = typeById ? billingOwners(fields) : null;
  // Όνομα για αναφορά σε άλλη εγγραφή: το όνομα συσκευής (η ετικέτα name συμπίπτει μερικές φορές), και αν
  // κι αυτό συμπίπτει, με τα 4 τελευταία του id.
  const nameOf = {}, seen = {};
  const devName = (f) => String(f.name || "").replace(/^Field_/, "").trim() || tagOf(f, "name");
  for (const f of fields) seen[devName(f)] = (seen[devName(f)] || 0) + 1;
  for (const f of fields) nameOf[String(f.id)] = devName(f) + (seen[devName(f)] > 1 ? " #" + String(f.id).slice(-4) : "");

  const fItems = fields.map((f) => {
    const did = tagOf(f, "fieldId");
    const d = dash.get(did);
    const state = tagOf(f, "subscriptionState") || "active";
    let live = d ? customerAccess(d.tags) : [];
    if (state !== "active") { try { live = JSON.parse(tagOf(f, "subscriptionSavedAccess")) || []; } catch (_) { live = []; } }
    const values = live.map((t) => String(t.value));
    const end = parseEnd(tagOf(f, "subscriptionEnd"));
    const it = {
      k: "f", i: f.id,
      n: tagOf(f, "name") || String(f.name || "").replace(/^Field_/, ""),
      c: tagOf(f, "clientId_field"),
      s: state,
      e: end.date,
      cost: tagOf(f, "subscriptionCurrentCost"),
      list: tagOf(f, "subscriptionCost"),
      u: customerUsers.filter((u) => accessOf(u.tags).some((v) => values.includes(v))).map((u) => u.name || u.email),
    };
    if (end.odd) it.odd = 1;
    if (did) it.d = did;
    if (!d) it.nod = 1;
    if (values.includes(PUBLIC)) it.pub = 1;
    const ctrl = controllersOf(f).length;
    if (ctrl) it.ct = ctrl;
    const at = tagOf(f, "subscriptionStateAt");
    if (at) it.at = at;
    it.cat = siteClassOf(f);
    const cn = tagOf(f, "clientName");
    if (cn) it.cn = cn.slice(0, 80);
    if (bill) {
      const tst = BILLING_TEST.has(String(f.id));
      it.sg = tst ? [] : signalsOf(f, typeById, bill.owner);
      const sh = sharedOf(f, typeById, bill.owner, nameOf, bill.client, bill.decided).map((x) => (tst ? [x[0], x[1], 0] : x));
      if (sh.length) it.sh = sh;
      if (tst) it.tst = 1;
      if (bill.covered.has(String(f.id))) it.dup = 1;
    }
    return it;
  }).sort((a, b) => a.n.localeCompare(b.n, "el"));

  const cItems = clients.map((c) => {
    const values = new Set([tagOf(c, "access")].filter(Boolean));
    for (const f of fItems) {
      if (f.c !== c.id) continue;
      const d = dash.get(f.d);
      for (const t of d ? customerAccess(d.tags) : []) if (t.value !== PUBLIC) values.add(String(t.value));
    }
    // Άλλα dashboards του πελάτη, που η παύση αγρού ΔΕΝ κρύβει (π.χ. «Εξαγωγή δεδομένων»).
    const other = dashboards
      .filter((d) => !fieldDashIds.has(d.id) && d.id !== RENEW_DASHBOARD && customerAccess(d.tags).some((t) => values.has(String(t.value))))
      .map((d) => d.label);
    const it = {
      k: "c", i: c.id,
      n: String(tagOf(c, "name") || c.name || "").trim(),
      m: tagOf(c, "email"),
      p: tagOf(c, "phone"),
    };
    if (other.length) it.ox = other.slice(0, 12);
    return it;
  }).sort((a, b) => a.n.localeCompare(b.n, "el"));

  return [...cItems, ...fItems];
}

/* ═══ ΕΓΓΡΑΦΑ ΠΕΛΑΤΗ + ΛΗΞΗ ΠΕΛΑΤΗ (14/12) ═══ */

const PROFILE = "67934c48e8e573000ae5964b";
const DOCS_DIR = "subscription_docs";
const DOC_TYPES = ["Προσφορά", "Τιμολόγιο", "Αποδεικτικό κατάθεσης", "Άλλο"];

/* «YYYY-MM-DD…» ή χρόνος → «ΗΗ/ΜΜ/ΕΕΕΕ» σε ημέρα Ελλάδας. */
function fmtDay(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : (isNaN(Date.parse(s)) ? "" : todayAthens(new Date(s)));
  return d ? d.split("-").reverse().join("/") : "";
}

/* Όνομα αρχείου χωρίς επικίνδυνους χαρακτήρες· κρατά ελληνικά, λατινικά, αριθμούς, . _ - */
function safeName(name) {
  const base = String(name || "").split(/[\\/]/).pop().normalize("NFC");
  const clean = base.replace(/[^\p{L}\p{N}._-]+/gu, "_").replace(/_+/g, "_").replace(/^[._]+/, "");
  const m = clean.match(/^(.*?)(\.[\p{L}\p{N}]{1,6})?$/u);
  const stem = (m[1] || "arxeio").slice(0, 70), ext = (m[2] || "").toLowerCase();
  return stem + ext;
}

/* Διαδρομή αρχείου μέσα στα Files από path ή url της φόρμας: «a/b/c.pdf» (χωρίς αρχικό /, χωρίς profile). */
function filesPath(meta) {
  const f = (meta && meta.file) || {};
  let p = String(f.path || "");
  if (!p && f.url) { try { p = decodeURIComponent(new URL(f.url).pathname); } catch (_) { p = ""; } }
  p = p.replace(/^\/+/, "").replace(/^file\//, "");
  if (p.startsWith(PROFILE + "/")) p = p.slice(PROFILE.length + 1);
  return p;
}

/* Οι γραμμές μιας υποβολής της φόρμας εγγράφου → τι θα γίνει, ή { error }. Καθαρή συνάρτηση. */
function planDoc(rows) {
  const by = {};
  for (const r of rows || []) if (r && r.variable) by[r.variable] = r;
  const file = by.doc_file;
  if (!file) return { error: "Δεν βρέθηκε αρχείο." };
  const device = String(file.device || file.origin || "");
  if (!/^[0-9a-f]{24}$/.test(device)) return { error: "Δεν βρέθηκε ο πελάτης της φόρμας." };
  const type = String((by.doc_type && by.doc_type.value) || "").trim();
  if (!DOC_TYPES.includes(type)) return { error: "Διάλεξε τύπο εγγράφου." };
  const from = filesPath(file.metadata);
  if (!from) return { error: "Το αρχείο δεν ανέβηκε· δοκίμασε ξανά." };
  const name = safeName(file.value || from.split("/").pop());
  const amountRaw = by.doc_amount ? String(by.doc_amount.value).trim() : "";
  const amount = amountRaw === "" ? "" : parseAmount(amountRaw);
  if (amount === null) return { error: "Το ποσό δεν είναι αριθμός." };
  return {
    device, group: String(file.group || ""), type, name, from,
    date: fmtDay(by.doc_date && (by.doc_date.value || (by.doc_date.metadata || {}).start_date)) || fmtDay(new Date().toISOString()),
    amount, note: String((by.doc_note && by.doc_note.value) || "").trim().slice(0, 300),
    ids: Object.fromEntries(Object.entries(by).map(([k, r]) => [k, r.id || ""])),
    fileMeta: file.metadata || {},
  };
}

/* Πότε λήγει η συνδρομή του πελάτη, από τις λήξεις των αγρών του. Καθαρή συνάρτηση. */
function clientUntilText(ends, today = todayAthens()) {
  const ds = ends.filter(Boolean).sort();
  if (!ends.length) return "χωρίς αγρό";
  if (!ds.length) return "χωρίς ημερομηνία λήξης";
  const a = ds[0], b = ds[ds.length - 1], n = ends.length;
  let txt = a === b ? fmtDay(a) : `${fmtDay(a)} έως ${fmtDay(b)}`;
  if (n > 1) txt += ` (${n} αγροί)`;
  if (b < today) txt += " — έληξε";
  else if (a < today) txt += " — κάποιοι έληξαν";
  if (ends.length > ds.length) txt += " · αγροί χωρίς ημερομηνία";
  return txt;
}

/* ═══ ΚΛΗΣΕΙΣ ΣΤΟ TAGOIO ═══ */

// ---------- T-READMETER-03 (28/11/2026): μετρητής αναγνώσεων — ΜΟΝΟ καταγραφή, δεν αλλάζει κανένα αποτέλεσμα ----------
// calls = κλήσεις ανάγνωσης δεδομένων · recs = εγγραφές που επέστρεψε η πλατφόρμα · agg/aggRows = ερωτήματα συνάθροισης και γραμμές τους.
const _RM = { calls: 0, recs: 0, agg: 0, aggRows: 0, byKey: new Map() };
function _rmCount(key, isAgg, r) {
  try {
    const n = Array.isArray(r) ? r.length : (r == null ? 0 : 1);
    _RM.calls++; if (isAgg) { _RM.agg++; _RM.aggRows += n; } else _RM.recs += n;
    const e = _RM.byKey.get(key) || [0, 0]; e[0]++; e[1] += n; _RM.byKey.set(key, e);
  } catch (_e) { /* μόνο καταγραφή */ }
}
function _rmLine() {
  const top = [..._RM.byKey.entries()].sort((a, b) => b[1][1] - a[1][1]).slice(0, 8).map(([k, v]) => k + " " + v[1] + "/" + v[0]);
  return "[T-READMETER-03] αναγνώσεις: " + _RM.recs + " εγγραφές σε " + (_RM.calls - _RM.agg) + " κλήσεις · ερωτήματα συνάθροισης " + _RM.agg +
    " (" + _RM.aggRows + " γραμμές) · ανά είδος (εγγραφές/κλήσεις): " + top.join(" · ");
}
async function api(path, opts = {}) {
  const headers = { Authorization: TOKEN, "Content-Type": "application/json" };
  const r = await fetch(API + path, { ...opts, headers });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(path.slice(0, 60) + " -> " + JSON.stringify(j.message || j).slice(0, 160));
  // T-READMETER-03: μόνο αναγνώσεις δεδομένων συσκευών (GET …/data), μόνο καταγραφή
  if ((!opts.method || opts.method === "GET") && /\/device\/[^/]+\/data(\?|$)/.test(path)) {
    const vs = [...path.matchAll(/variables\[\]=([^&]+)/g)].map((m) => m[1]).join("+") || "?";
    _rmCount(vs + (/[?&]query=/.test(path) ? "·query" : ""), /[?&]query=/.test(path), j.result);
  }
  return j.result;
}

async function listAll(base, query) {
  const out = [];
  for (let page = 1; page <= 20; page++) {
    const r = await api(`${base}?page=${page}&amount=200&${query}`);
    out.push(...(r || []));
    if (!r || r.length < 200) break;
  }
  return out;
}

const deviceFields = ["id", "name", "tags"].map((f) => `fields[]=${f}`).join("&");
const listDevicesByTag = (key, value) => listAll("/device",
  `filter[tags][0][key]=${encodeURIComponent(key)}&filter[tags][0][value]=${encodeURIComponent(value)}&${deviceFields}`);
const listDashboards = () => listAll("/dashboard", ["id", "label", "tags"].map((f) => `fields[]=${f}`).join("&"));
const listUsers = () => listAll("/run/users", ["id", "name", "email", "tags"].map((f) => `fields[]=${f}`).join("&"));

const writeOverseer = (rows) => api(`/device/${OVERSEER}/data`, { method: "POST", body: JSON.stringify(rows) });

/* Ετικέτα subscriptionUntil + τιμή subscription_until σε κάθε πελάτη (η τιμή φαίνεται στην «Καρτέλα Πελάτη»,
   γιατί τα device_list της δεν βρίσκουν τον πελάτη). Γράφει μόνο όταν αλλάζει το κείμενο ή με force. */
async function syncClientUntil(clients, items, force) {
  const today = todayAthens();
  let changed = 0;
  for (const c of clients) {
    const ends = items.filter((x) => x.k === "f" && x.c === c.id).map((x) => x.e || "");
    const txt = clientUntilText(ends, today);
    if (!force && tagOf(c, "subscriptionUntil") === txt) continue;
    try {
      await api(`/device/${c.id}`, { method: "PUT", body: JSON.stringify({ tags: [...withoutKeys(c.tags, ["subscriptionUntil"]), { key: "subscriptionUntil", value: txt }] }) });
      await api(`/device/${c.id}/data`, { method: "POST", body: JSON.stringify([{ variable: "subscription_until", value: txt, metadata: { at: new Date().toISOString() } }]) });
      changed++;
    } catch (e) { console.log(`ΛΗΞΗ ΠΕΛΑΤΗ|${c.id}|σφάλμα ${String((e && e.message) || e).slice(0, 100)}`); }
  }
  if (changed) console.log(`ΛΗΞΗ ΠΕΛΑΤΗ|ενημερώθηκαν ${changed}`);
}

/* Υποβολή φόρμας εγγράφου από την «Καρτέλα Πελάτη». */
async function handleDocForm(scope) {
  const rows = scope.filter((s) => s && /^doc_/.test(String(s.variable || "")));
  const plan = planDoc(rows);
  const device = plan.device || String((rows[0] && (rows[0].device || rows[0].origin)) || "");
  const say = (value, type) => (/^[0-9a-f]{24}$/.test(device)
    ? api(`/device/${device}/data`, { method: "POST", body: JSON.stringify([{ variable: "doc_validation", value, metadata: { type } }]) }).catch(() => {})
    : null);
  if (plan.error) { console.log("ΕΓΓΡΑΦΟ|άρνηση|" + plan.error); await say(plan.error, "danger"); return; }

  const rand = Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  const to = `${DOCS_DIR}/${plan.device}/${rand}/${plan.name}`;
  try {
    await api("/files", { method: "PUT", body: JSON.stringify([{ from: "/" + plan.from, to: "/" + to }]) });
  } catch (e) {
    console.log("ΕΓΓΡΑΦΟ|μεταφορά απέτυχε|" + plan.from + "|" + ((e && e.message) || e));
    await say("Το αρχείο ανέβηκε αλλά δεν μεταφέρθηκε. Ειδοποίησε την ομάδα.", "danger");
    return;
  }
  try { await api("/files/permission", { method: "PUT", body: JSON.stringify([{ file: "/" + to, public: true }]) }); } catch (_) { /* είναι ήδη δημόσιο */ }
  const url = `https://api.tago.io/file/${PROFILE}/` + to.split("/").map(encodeURIComponent).join("/");

  // Ids των γραμμών: από το scope, αλλιώς από την ομάδα της υποβολής.
  let ids = plan.ids;
  if (!ids.doc_file && plan.group) {
    const got = await api(`/device/${plan.device}/data?groups[]=${encodeURIComponent(plan.group)}&qty=10&` + ["doc_file", "doc_type", "doc_date", "doc_amount"].map((v) => `variables[]=${v}`).join("&"));
    ids = Object.fromEntries((got || []).map((r) => [r.variable, r.id]));
  }
  const edits = [];
  if (ids.doc_file) edits.push({ id: ids.doc_file, value: plan.name, metadata: { ...plan.fileMeta, file: { ...(plan.fileMeta.file || {}), path: to, url }, url, label: plan.name } });
  if (ids.doc_date) edits.push({ id: ids.doc_date, value: plan.date });
  if (ids.doc_amount && plan.amount !== "") edits.push({ id: ids.doc_amount, value: Number(plan.amount) });
  try { if (edits.length) await api(`/device/${plan.device}/data`, { method: "PUT", body: JSON.stringify(edits) }); }
  catch (e) { console.log("ΕΓΓΡΑΦΟ|σύνδεσμος δεν γράφτηκε|" + ((e && e.message) || e)); }

  const summary = `${plan.type} ${plan.date}${plan.amount !== "" ? " · " + amountText(plan.amount) + " €" : ""}`;
  console.log(`ΕΓΓΡΑΦΟ|ok|${plan.device}|${summary}|${to}`);
  await say(`Αποθηκεύτηκε: ${summary} (${plan.name}).`, "success");
  await writeOverseer([{ variable: "subs_log", value: `doc_add: ${plan.type}`,
    metadata: { at: new Date().toISOString(), action: "doc_add", client_id: plan.device, doc_type: plan.type, doc_date: plan.date, amount: plan.amount, file: plan.name } }]).catch(() => {});
}

/* Ποιες βάνες του αγρού είναι ανοιχτές. Επιστρέφει { open: [...], unknown: [...] }. */
async function valveStatus(field) {
  const open = [], unknown = [];
  for (const c of controllersOf(field)) {
    for (const v of ["valve_1", "valve_2"]) {
      try {
        const rows = await api(`/device/${c.id}/data?variables[]=${v}&qty=1`);
        if (rows && rows[0] && String(rows[0].value).toLowerCase() === "on") open.push(`${c.n} ${v}`);
      } catch (e) {
        unknown.push(`${c.n} ${v}`);
      }
    }
  }
  return { open, unknown };
}

async function syncRenewDashboard() {
  const fields = [...await listDevicesByTag("isField", "yes"), ...await listDevicesByTag("subscriptionSandbox", "yes")];
  const cur = await api(`/dashboard/${RENEW_DASHBOARD}`);
  const tags = renewTags(cur.tags, fields);
  await api(`/dashboard/${RENEW_DASHBOARD}`, { method: "PUT", body: JSON.stringify({ tags }) });
  return tags.filter((t) => t.key === "access").length - 1;
}

/* Μία ενέργεια σε έναν αγρό. */
async function applyToField(action, fieldId, md) {
  const field = await api(`/device/${fieldId}`);
  const name = tagOf(field, "name") || field.name;
  const did = tagOf(field, "fieldId");
  const dashboard = did ? await api(`/dashboard/${did}`).catch(() => null) : null;

  const plan = planAction(action, field, dashboard);
  if (plan.error) return { id: fieldId, name, status: "fail", msg: plan.error };

  if (action !== "resume" && !md.confirm_open) {
    const v = await valveStatus(field);
    if (v.open.length || v.unknown.length) {
      const parts = [];
      if (v.open.length) parts.push(`Ανοιχτές βάνες: ${v.open.join(", ")}`);
      if (v.unknown.length) parts.push(`Άγνωστη κατάσταση: ${v.unknown.join(", ")}`);
      return { id: fieldId, name, status: "needs_confirm", msg: parts.join(". ") + ". Ο πελάτης δεν θα μπορεί να τις κλείσει." };
    }
  }

  if (md.dry_run) {
    console.log(`DRY_RUN|${action}|${name}|κατάσταση→${plan.state}|αφαιρούνται=${JSON.stringify((plan.saved || []).map((t) => t.value))}`);
    return { id: fieldId, name, status: "dry_run", msg: `Δοκιμή: καμία αλλαγή. Θα γινόταν ${plan.state}.` };
  }

  // Η σειρά είναι σκόπιμη. Στην παύση το αντίγραφο γράφεται ΠΡΙΝ αφαιρεθούν οι ετικέτες. Στην επαναφορά οι
  // ετικέτες επιστρέφουν ΠΡΙΝ σβηστεί το αντίγραφο. Μια αποτυχία στη μέση δεν χάνει ποτέ την πρόσβαση.
  if (action === "resume") {
    await api(`/dashboard/${did}`, { method: "PUT", body: JSON.stringify({ tags: plan.dashboardTags }) });
    await api(`/device/${fieldId}`, { method: "PUT", body: JSON.stringify({ tags: plan.fieldTags }) });
  } else {
    await api(`/device/${fieldId}`, { method: "PUT", body: JSON.stringify({ tags: plan.fieldTags }) });
    if (plan.dashboardTags) await api(`/dashboard/${did}`, { method: "PUT", body: JSON.stringify({ tags: plan.dashboardTags }) });
  }
  return { id: fieldId, name, status: "ok", msg: "", client: tagOf(field, "clientName"), state: plan.state };
}

/* Ανανέωση ενός αγρού. */
async function renewField(fieldId, md) {
  const field = await api(`/device/${fieldId}`);
  const name = tagOf(field, "name") || field.name;
  const did = tagOf(field, "fieldId");
  const dashboard = did ? await api(`/dashboard/${did}`).catch(() => null) : null;

  const plan = planRenew(field, dashboard, md);
  if (plan.error) return { id: fieldId, name, status: "fail", msg: plan.error };
  const what = `έως ${fmtGr(plan.end)}, ${amountText(plan.cost)} €` + (plan.resume ? ", με επαναφορά πρόσβασης" : "");

  if (md.dry_run) {
    console.log(`DRY_RUN|renew|${name}|${plan.prevEnd || "-"}→${plan.end}|${plan.cost}€|επαναφορά=${!!plan.resume}`);
    return { id: fieldId, name, status: "dry_run", msg: `Δοκιμή: καμία αλλαγή. Θα γινόταν ανανέωση ${what}.` };
  }

  // Ίδια σειρά με την επαναφορά: πρώτα επιστρέφει η πρόσβαση, μετά αλλάζουν οι ετικέτες του αγρού.
  if (plan.dashboardTags) await api(`/dashboard/${did}`, { method: "PUT", body: JSON.stringify({ tags: plan.dashboardTags }) });
  await api(`/device/${fieldId}`, { method: "PUT", body: JSON.stringify({ tags: plan.fieldTags }) });

  const warnings = [];
  // Η μεταβλητή που διαβάζει το sagMain: αλλιώς ο πελάτης βλέπει «η συνδρομή σας δεν είναι ενεργή» μέχρι τον
  // επόμενο κύκλο του subscriptionControl (μία φορά τη μέρα).
  try {
    await api(`/device/${fieldId}/data`, { method: "POST", body: JSON.stringify([{ variable: "subscription_until", value: plan.endTag }]) });
  } catch (e) {
    warnings.push(`${name}: δεν γράφτηκε η subscription_until (θα τη διορθώσει το subscriptionControl): ` + String((e && e.message) || e).slice(0, 100));
  }

  let notified = 0;
  if (md.notify) {
    try {
      const users = fieldCustomerUsers(field, dashboard, await listUsers());
      for (const u of users) {
        try {
          await api("/run/notification/", { method: "POST", body: JSON.stringify({
            run_user: u.id, title: "Ανανέωση Συνδρομής",
            message: `Η συνδρομή σας για την εγκατάσταση ${name} ανανεώθηκε και ισχύει έως ${fmtGr(plan.end)}. Ευχαριστούμε!`,
          }) });
          notified++;
        } catch (e) { warnings.push(`${name}: δεν στάλθηκε ειδοποίηση σε ${u.name || u.email}.`); }
      }
      if (!users.length) warnings.push(`${name}: κανένας χρήστης πελάτη για ειδοποίηση.`);
    } catch (e) {
      warnings.push(`${name}: δεν στάλθηκαν ειδοποιήσεις: ` + String((e && e.message) || e).slice(0, 100));
    }
  }

  return { id: fieldId, name, status: "ok", msg: what + (md.notify ? ` · ειδοποιήθηκαν ${notified}` : ""),
    client: tagOf(field, "clientName"), state: "active", resumed: !!plan.resume,
    renew: { from: plan.prevEnd, to: plan.end, amount: plan.cost, months: Number(md.months) || null, notified }, warnings };
}

async function writeSnapshot(force) {
  const t0 = Date.now();
  const [clients, fields, dashboards, users] = await Promise.all([
    listDevicesByTag("isClient", "yes"), listDevicesByTag("isField", "yes"), listDashboards(), listUsers(),
  ]);
  // Τύποι οργάνων και τιμές συνδρομών: μία λίστα συσκευών. Από τις ετικέτες κρατάμε ΜΟΝΟ τον τύπο και τις
  // αριθμητικές τιμές της συσκευής τιμών· τίποτα άλλο δεν γράφεται ούτε τυπώνεται. Αν αποτύχει, η εικόνα γράφεται χωρίς αυτά.
  let typeById = null, pricing = null;
  try {
    const all = await listAll("/device", ["id", "name", "tags"].map((f) => `fields[]=${f}`).join("&"));
    typeById = {};
    for (const d of all) { const t = tagOf(d, "type"); if (t) typeById[d.id] = t; }
    pricing = pricingOf(all.filter((d) => tagOf(d, "subscriptionConfiguration") === "yes"));
  } catch (e) { console.log("ΧΩΡΙΣ ΤΥΠΟΥΣ/ΤΙΜΕΣ|" + String((e && e.message) || e).slice(0, 120)); }
  const items = buildItems(clients, fields, dashboards, users, typeById);
  await syncClientUntil(clients, items, force);
  const hash = hashOf(JSON.stringify([items, pricing]));

  let prev = null;
  try { prev = ((await api(`/device/${OVERSEER}/data?variables[]=subs_summary&qty=1`)) || [])[0] || null; } catch (_) {}
  const prevHash = prev && prev.metadata && prev.metadata.hash;
  const ageH = prev ? (t0 - new Date(prev.time).getTime()) / 36e5 : Infinity;
  const fs = items.filter((x) => x.k === "f");
  const byCat = {};
  for (const x of fs) byCat[x.cat] = (byCat[x.cat] || 0) + 1;
  const unk = fs.reduce((a, x) => a + (x.sg || []).filter((g) => g[2] == null).reduce((b, g) => b + g[1], 0), 0);
  const counts = `πελάτες=${clients.length}|αγροί=${fs.length}|παύση=${fs.filter((x) => x.s === "paused").length}|διακοπή=${fs.filter((x) => x.s === "stopped").length}` +
    `|περιπτώσεις=${JSON.stringify(byCat)}|όργανα χωρίς κλίμακα=${unk}|τιμές=${pricing ? pricing.map((x) => Object.keys(x.p).length).join("+") : "-"}`;
  if (prevHash === hash && ageH < HEARTBEAT_H && !force) {
    console.log(`ΑΜΕΤΑΒΛΗΤΗ|${counts}|πριν ${ageH.toFixed(1)}ω`);
    return;
  }
  const group = String(t0);
  const chunks = chunkBySize(items, MAX_CHUNK_BYTES);
  const rows = chunks.map((list, idx) => ({ variable: "subs_chunk", value: idx, group, metadata: { items: list, part: idx, parts: chunks.length } }));
  rows.push({
    variable: "subs_summary", value: `${fs.length} αγροί`, group,
    metadata: { hash, parts: chunks.length, clients: clients.length, fields: fs.length, pricing, signals: SIGNALS, tiers: TIERS },
  });
  await writeOverseer(rows);
  console.log(`ΓΡΑΦΤΗΚΕ|${counts}|εγγραφές=${rows.length}|hash=${hash}`);
}

function readScope() {
  let sc = null;
  try { sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); } catch (_) {}
  return Array.isArray(sc) ? sc : sc ? [sc] : [];
}

async function main() {
  console.log("══ subscriptionManage T-SUBS-01 · " + new Date().toISOString() + " ══");
  const scope = readScope();

  // Μία φορά κατά την εγκατάσταση: ομαδοποίηση στο μενού (το MCP δεν ορίζει group_by).
  if (scope.some((s) => s && s.setup_group_by)) {
    await api(`/dashboard/${BOARD_DASHBOARD}`, { method: "PUT", body: JSON.stringify({ group_by: ["dashboardGroupGeneral", "dashboardGroup"] }) });
    console.log("ΟΜΑΔΟΠΟΙΗΣΗ|ok");
  }

  if (scope.some((s) => s && s.variable === "doc_file")) {
    await handleDocForm(scope);
    console.log("══ ΤΕΛΟΣ ══");
    return;
  }

  const cmd = scope.find((s) => s && s.variable === "subs_command");
  if (!cmd) {
    await writeSnapshot(scope.some((s) => s && s.force));
    console.log("══ ΤΕΛΟΣ ══");
    return;
  }

  const md = cmd.metadata || {};
  const action = String(md.action || "");
  if (action === "refresh") {
    await writeSnapshot(true);
    console.log("══ ΤΕΛΟΣ ══");
    return;
  }

  const ids = Array.isArray(md.field_ids) ? md.field_ids.map(String) : [];
  const results = [];
  for (const id of ids) {
    try {
      results.push(action === "renew" ? await renewField(id, md) : await applyToField(action, id, md));
    } catch (e) {
      results.push({ id, name: id, status: "fail", msg: String((e && e.message) || e).slice(0, 200) });
    }
  }
  for (const r of results) console.log(`ΑΠΟΤΕΛΕΣΜΑ|${action}|${r.name}|${r.status}|${r.msg}`);

  const done = results.filter((r) => r.status === "ok");
  const warnings = [].concat(...results.map((r) => r.warnings || []));
  if (done.length && (action !== "renew" || done.some((r) => r.resumed))) {
    try {
      const n = await syncRenewDashboard();
      console.log(`ΑΝΑΝΕΩΣΗ|ετικέτες πελατών=${n}`);
    } catch (e) {
      warnings.push("Δεν ενημερώθηκε το μήνυμα ανανέωσης: " + String((e && e.message) || e).slice(0, 120));
      console.log("ΣΦΑΛΜΑ ΑΝΑΝΕΩΣΗΣ|" + ((e && e.message) || e));
    }
  }

  const at = new Date().toISOString();
  const rows = done.map((r) => ({
    variable: "subs_log", value: `${action}: ${r.name}`,
    metadata: { at, by: String(md.by || "—").slice(0, 80), action, field_id: r.id, field: r.name, client: r.client || "", reason: String(md.reason || "").slice(0, 200),
      ...(r.renew ? { renew: r.renew, resumed: !!r.resumed } : {}) },
  }));
  rows.push({
    variable: "subs_result", value: results.every((r) => r.status === "ok" || r.status === "dry_run") ? "ok" : "attention",
    metadata: { req: String(md.req || ""), action, at, results: results.map((r) => ({ id: r.id, name: r.name, status: r.status, msg: r.msg })), warnings },
  });
  await writeOverseer(rows);
  await writeSnapshot(true);
  console.log("══ ΤΕΛΟΣ ══");
}

if (require.main === module || process.env.T_ANALYSIS_TOKEN) {
  main().catch((e) => {
    console.log("ΣΦΑΛΜΑ|" + ((e && e.message) || e));
    console.log("══ ΤΕΛΟΣ ΜΕ ΣΦΑΛΜΑ ══");
  }).finally(() => { try { console.log(_rmLine()); } catch (_e) { /* μόνο καταγραφή */ } });
}
if (typeof module !== "undefined") {
  module.exports = { planDoc, safeName, filesPath, fmtDay, clientUntilText, DOC_TYPES, planRenew, addMonths, renewBase, endTagValue, athensOffset, parseAmount, todayAthens, fieldCustomerUsers, parseEnd, controllersOf, planAction, renewTags, chunkBySize, buildItems, customerAccess, tagOf,
    siteClassOf, signalsOf, sharedOf, billingOwners, deviceIdsOf, tierOf, pricingOf, SIGNALS, TIERS, BILLING_PAYS, BILLING_TEST };
}
