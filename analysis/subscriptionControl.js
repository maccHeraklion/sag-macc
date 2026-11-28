// SAG — Υπενθυμίσεις λήξης συνδρομής · v2 · 28/11/2026 · T-SUBS-REMIND-01 · SC-0019 (απόφαση Μιχάλη 28/11)
// Καθημερινά 08:00 UTC (ενέργεια 69ade75c). Για κάθε αγρό (isField=yes): συγχρονίζει τη μεταβλητή subscription_until με την
// ετικέτα subscriptionEnd και στέλνει push στους ΧΡΗΣΤΕΣ ΤΟΥ ΑΓΡΟΥ 30 και 7 ημέρες πριν και την ημέρα της λήξης.
// Αλλαγές από την v1 (git 4945c085):
//  1. Η v1 έσκαγε (RangeError «Invalid time value») στον πρώτο αγρό με ετικέτα «Start: 2027-04-15T21:00:00.000Z»
//     (μορφή της φόρμας που δεν καθάριζε το createField), οπότε από 7/7/2026 οι αγροί μετά από αυτόν δεν ελέγχονταν ποτέ.
//     Τώρα η ημερομηνία διαβάζεται όπως στο subscriptionManage (parseEnd, ημέρα Ελλάδας) και κάθε αγρός ελέγχεται χωριστά:
//     ένα σφάλμα σε έναν αγρό ΔΕΝ σταματά τους υπόλοιπους.
//  2. Ημέρες ειδοποίησης 30 / 7 / 0 (αντί 30,20,10,5,4,3,2,1,0) και ΟΧΙ push στους διαχειριστές (MACC_Manager), που βλέπουν
//     τις λήξεις στο ταμπλό «Διαχείριση Συνδρομών». Λόγος: όριο λογαριασμού 20 push/μήνα· η v1 θα το εξαντλούσε με 2 αγρούς.
//  3. Οι ημέρες μετρούν σε ημέρες Ελλάδας (σήμερα και λήξη), όπως η Διαχείριση Συνδρομών.
// Κόστος: 1 ανάγνωση (qty 1) ανά αγρό ανά ημέρα (~66), όπως και πριν.
const { Analysis, Resources, Account, Utils, Device } = require("@tago-io/sdk");

const VERSION = "subs-remind-v2 · 2026-11-28";
const NOTIFY_DAYS = new Set([30, 7, 0]);
const MANAGER = "MACC_Manager";
const TZ = "Europe/Athens";

/* Ίδιο με το subscriptionManage.parseEnd: ημέρα λήξης Ελλάδας «YYYY-MM-DD» από ανομοιογενείς μορφές. */
function parseEnd(raw) {
  const s = String(raw || "").trim();
  if (!s) return { date: "", odd: false };
  const m = s.match(/\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?/);
  if (!m) return { date: "", odd: true };
  const d = new Date(m[0]);
  if (isNaN(d.getTime())) return { date: "", odd: true };
  const date = m[2] === "Z"
    ? new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d)
    : m[0].slice(0, 10);
  return { date, odd: m.index !== 0 };
}
const todayAthens = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

/* Ημέρες από σήμερα (Ελλάδα) ως την ημέρα λήξης (Ελλάδα): >0 απομένουν, 0 = λήγει σήμερα, <0 έληξε· null αν άκυρη. */
function daysUntil(raw, now = new Date()) {
  const { date } = parseEnd(raw);
  if (!date) return null;
  const a = Date.parse(todayAthens(now) + "T00:00:00Z"), b = Date.parse(date + "T00:00:00Z");
  if (isNaN(a) || isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

const isManager = (u) => (u.tags || []).some((t) => t.key === "access" && String(t.value).startsWith(MANAGER));
/* Χρήστες του αγρού: όσοι έχουν κοινή ετικέτα access με τον αγρό (εκτός της ομάδας MACC), χωρίς τους διαχειριστές. */
function fieldUsersOf(device, users) {
  const acc = new Set((device.tags || []).filter((t) => t.key === "access" && !String(t.value).startsWith(MANAGER)).map((t) => String(t.value)));
  return users.filter((u) => !isManager(u) && (u.tags || []).some((t) => t.key === "access" && acc.has(String(t.value))));
}
function message(fieldName, days) {
  const when = days === 0 ? "λήγει σήμερα" : `θα λήξει σε ${days} μέρες`;
  return { title: "Λήξη Συνδρομής", message: `Η συνδρομή σας για την εγκατάσταση ${fieldName} ${when}. Παρακαλούμε επικοινωνήστε μαζί μας για την ανανέωση.` };
}

async function fetchAllUsers(account) {
  let users = [];
  for (let page = 1; page <= 20; page++) {
    const batch = await account.run.listUsers({ page, fields: ["id", "name", "tags"] });
    if (!Array.isArray(batch) || !batch.length) break;
    users = users.concat(batch);
  }
  return users;
}
async function fetchAllFieldDevices() {
  const devices = [];
  for (let page = 1; page <= 20; page++) {
    const batch = await Resources.devices.list({ page, amount: 100, fields: ["id", "name", "tags"], filter: { tags: [{ key: "isField", value: "yes" }] } });
    if (!Array.isArray(batch) || !batch.length) break;
    devices.push(...batch);
    if (batch.length < 100) break;
  }
  return devices;
}

async function checkField(context, account, device, users, now, stats) {
  const fieldName = (device.tags || []).find((t) => t.key === "name")?.value || device.name;
  const tag = (device.tags || []).find((t) => t.key === "subscriptionEnd")?.value || null;
  const dev = new Device({ token: await Utils.getTokenByName(account, device.id) });
  let current = null;
  try {
    const arr = await dev.getData({ variables: ["subscription_until"], qty: 1 });
    current = Array.isArray(arr) && arr[0] && arr[0].value ? String(arr[0].value) : null;
  } catch (err) {
    context.log(`"${fieldName}": δεν διαβάστηκε το subscription_until (${(err && err.message) || err}) — συνεχίζω με την ετικέτα`);
  }
  if (tag && current !== tag) {
    try { await dev.sendData([{ variable: "subscription_until", value: tag }]); current = tag; stats.synced++; }
    catch (err) { context.log(`"${fieldName}": αποτυχία ενημέρωσης subscription_until: ${(err && err.message) || err}`); }
  }
  const raw = tag || current;
  if (!raw) { stats.noDate++; return context.log(`"${fieldName}": χωρίς ημερομηνία λήξης — παράλειψη`); }
  const p = parseEnd(raw), days = daysUntil(raw, now);
  if (days === null) { stats.badDate++; return context.log(`"${fieldName}": άκυρη ημερομηνία λήξης «${raw}» — παράλειψη`); }
  if (p.odd) stats.odd++;
  context.log(`"${fieldName}": λήξη ${p.date}${p.odd ? " (παράξενη μορφή ετικέτας)" : ""}, ημέρες ${days}`);
  if (!NOTIFY_DAYS.has(days)) return;
  const fu = fieldUsersOf(device, users);
  const msg = message(fieldName, days);
  let ok = 0;
  for (const u of fu) {
    try { await account.run.notificationCreate(u.id, msg); ok++; }
    catch (err) { context.log(`"${fieldName}": αποτυχία push σε χρήστη ${u.id}: ${(err && err.message) || err}`); }
  }
  stats.pushed += ok;
  context.log(`"${fieldName}": υπενθύμιση ${days} ημερών → ${ok}/${fu.length} χρήστες`);
}

async function startAnalysis(context) {
  const tokenEnv = (context.environment || []).find((e) => e.key === "ACCOUNT_TOKEN");
  if (!tokenEnv) return context.log("Λείπει το ACCOUNT_TOKEN");
  const account = new Account({ token: tokenEnv.value });
  const [devices, users] = await Promise.all([fetchAllFieldDevices(), fetchAllUsers(account)]);
  const now = new Date();
  context.log(`Υπενθυμίσεις ${VERSION} · σήμερα ${todayAthens(now)} (Ελλάδα) · ${devices.length} αγροί · ${users.length} χρήστες · ημέρες ${[...NOTIFY_DAYS].join("/")}`);
  const stats = { checked: 0, errors: 0, synced: 0, noDate: 0, badDate: 0, odd: 0, pushed: 0 };
  for (const device of devices) {
    try { await checkField(context, account, device, users, now, stats); stats.checked++; }
    catch (err) { stats.errors++; context.log(`ΣΦΑΛΜΑ στον αγρό ${device.id}: ${(err && err.message) || err} — συνεχίζω`); }
  }
  context.log(`ΣΥΝΟΨΗ · ελέγχθηκαν ${stats.checked}/${devices.length} · σφάλματα ${stats.errors} · συγχρονίστηκαν ${stats.synced} · χωρίς ημερομηνία ${stats.noDate} · άκυρες ${stats.badDate} · παράξενη μορφή ${stats.odd} · push ${stats.pushed}`);
}

Analysis.use(startAnalysis);
module.exports = { __test: { parseEnd, daysUntil, todayAthens, fieldUsersOf, isManager, message, NOTIFY_DAYS } };
