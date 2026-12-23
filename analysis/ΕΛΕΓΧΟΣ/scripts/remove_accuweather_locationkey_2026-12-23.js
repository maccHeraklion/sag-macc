// SAG — PROBE · T-ACCU-CLEAN-01 (23/12/2026, Μιχάλης: «πάμε να κλείσουμε όλες τις αλλαγές… compliance»)
// Αφαιρεί ΜΟΝΟ τη νεκρή ετικέτα `accuweather_LocationKey` από τις 20 εγγραφές αγρών που την έχουν (κανένας κώδικας δεν τη
// διαβάζει — έλεγχος 23/12, ΑΠΟΚΛΙΣΕΙΣ_ΑΠΟ_ΟΔΗΓΙΕΣ Α4). Καμία άλλη ετικέτα δεν αλλάζει: η νέα λίστα είναι η παλιά, με την
// ίδια σειρά, χωρίς αυτό το κλειδί· μετά την εγγραφή ξαναδιαβάζεται και συγκρίνεται χαρακτήρα προς χαρακτήρα.
// MODE "DRY" = μόνο ανάγνωση και αναφορά. MODE "APPLY" = εγγραφή (θέλει προσωρινή πολιτική device/edit στα 20 ids).
const MODE = "DRY";
const KEY = "accuweather_LocationKey";
const API = "https://api.us-e1.tago.io";
const IDS = ["69277948c4e6a4000afcd3b4", "68769148c134c9000ab65bd1", "6876921b4090c0000aaab90b", "687692de12627500090d3387",
  "68769b0212627500090ec35c", "687693b8e09a2e000ae8782e", "68765f4122fc6f000adec108", "687676b0515b60000a809815",
  "6876940f515b60000a851baa", "687675ee44f471000ad56947", "68767409c4b1ae000be14078", "68483914c80308000ba4b6af",
  "6848399e5e9c97000ae20ebb", "6848387a0f99be000a4dda07", "6852ab81c5f9d3000ace4614", "693814a57efb7e000b0d0d25",
  "68483a421d29b2000a32df97", "68483ae7cba19c000956907a", "68483c21cba19c0009570e9e", "68feaa80b92ceb000af181d2"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(token, path, opts) {
  await sleep(120);
  const r = await fetch(API + path, Object.assign({ headers: { Authorization: token, "Content-Type": "application/json" } }, opts || {}));
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(r.status + " " + JSON.stringify(j.message || j).slice(0, 140));
  return j.result;
}
async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 12);
}
(async () => {
  const token = process.env.T_ANALYSIS_TOKEN;
  console.log("ACCU|=== " + MODE + " " + new Date().toISOString() + " | αγροί " + IDS.length);
  let ok = 0, skip = 0, fail = 0;
  for (const id of IDS) {
    const s6 = id.slice(-6);
    try {
      const d = await api(token, "/device/" + id);
      const before = Array.isArray(d.tags) ? d.tags : [];
      const hit = before.filter((t) => t && t.key === KEY);
      const next = before.filter((t) => !(t && t.key === KEY));
      if (!before.some((t) => t.key === "isField")) throw new Error("δεν είναι εγγραφή αγρού");
      if (hit.length === 0) { skip++; console.log("ACCU|" + s6 + "|ΗΔΗ ΧΩΡΙΣ|tags " + before.length); continue; }
      if (hit.length !== 1 || next.length !== before.length - 1) throw new Error("απρόσμενο πλήθος " + hit.length);
      const want = JSON.stringify(next);
      const line = s6 + "|tags " + before.length + "→" + next.length + "|βγαίνει " + hit[0].value + "|υπόλοιπα " + (await sha(want)) + "|χαρ " + JSON.stringify(before).length + "→" + want.length;
      if (MODE !== "APPLY") { ok++; console.log("ACCU|DRY|" + line); continue; }
      await api(token, "/device/" + id, { method: "PUT", body: JSON.stringify({ tags: next }) });
      const a = await api(token, "/device/" + id);
      const got = JSON.stringify(Array.isArray(a.tags) ? a.tags : []);
      if (got !== want) {
        // επαναφορά της αρχικής λίστας αν κάτι διαφέρει
        await api(token, "/device/" + id, { method: "PUT", body: JSON.stringify({ tags: before }) });
        throw new Error("ΔΙΑΦΟΡΑ μετά την εγγραφή — έγινε επαναφορά της αρχικής λίστας");
      }
      ok++; console.log("ACCU|OK|" + line);
    } catch (e) { fail++; console.log("ACCU|FAIL|" + s6 + "|" + String(e && e.message ? e.message : e).slice(0, 180)); }
  }
  console.log("ACCU|=== ΤΕΛΟΣ " + MODE + " | εντάξει " + ok + " | ήδη χωρίς " + skip + " | αποτυχίες " + fail);
})().catch((e) => console.log("ACCU|FATAL|" + (e && e.message ? e.message : e)));
