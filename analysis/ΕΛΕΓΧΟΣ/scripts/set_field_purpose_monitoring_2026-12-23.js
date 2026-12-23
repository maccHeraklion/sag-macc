// SAG — PROBE · T-MONITOR-01 (23/12/2026, απόφαση Μιχάλη: «Δήλωση "μόνο μετρήσεις"» για τους 4 αγρούς πελατών χωρίς καλλιέργεια).
// Προσθέτει ΜΟΝΟ την ετικέτα field_purpose=monitoring στις 4 εγγραφές αγρών της λίστας. Καμία άλλη ετικέτα δεν αλλάζει: η νέα
// λίστα είναι η παλιά, με την ίδια σειρά, και στο τέλος η νέα· μετά την εγγραφή ξαναδιαβάζεται και συγκρίνεται χαρακτήρα προς
// χαρακτήρα, και σε απόκλιση γράφεται πίσω η παλιά. Αν υπάρχει ήδη field_purpose με άλλη τιμή, ΔΕΝ αγγίζει τον αγρό.
// scope {"mode":"dry"|"apply"} (προεπιλογή dry). Θέλει προσωρινή πολιτική device access+edit στα 4 ids.
// Επαναφορά: αφαίρεση της ετικέτας field_purpose από τις ίδιες 4 εγγραφές (τίποτε άλλο δεν άλλαξε).
const KEY = "field_purpose", VALUE = "monitoring";
const API = "https://api.us-e1.tago.io";
const IDS = ["6a54d1d7022c1b000b71f6a0", "6a8420ea052bf2000ce0aa50", "6a84217b34440f000ba2fa5f", "6a842421052bf2000ce17d3c"];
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
  let o = {}; try { o = JSON.parse(process.env.T_ANALYSIS_DATA || "{}"); if (Array.isArray(o)) o = o[0] || {}; } catch (e) { o = {}; }
  const MODE = o.mode === "apply" ? "APPLY" : "DRY";
  console.log("PURP|=== " + MODE + " " + new Date().toISOString() + " | αγροί " + IDS.length);
  let ok = 0, skip = 0, fail = 0;
  for (const id of IDS) {
    const s6 = id.slice(-6);
    try {
      const d = await api(token, "/device/" + id);
      const before = Array.isArray(d.tags) ? d.tags : [];
      if (!before.some((t) => t && t.key === "isField" && String(t.value) === "yes")) throw new Error("δεν είναι εγγραφή αγρού");
      if (before.some((t) => t && t.key === "configuration")) throw new Error("έχει ρύθμιση φόρμας — δεν είναι «χωρίς καλλιέργεια»");
      const cur = before.filter((t) => t && t.key === KEY);
      if (cur.length === 1 && String(cur[0].value) === VALUE) { skip++; console.log("PURP|" + s6 + "|ΗΔΗ " + VALUE + "|tags " + before.length); continue; }
      if (cur.length) throw new Error("υπάρχει ήδη " + KEY + "=" + String(cur[0].value));
      const next = before.concat([{ key: KEY, value: VALUE }]);
      const want = JSON.stringify(next);
      const line = s6 + "|tags " + before.length + "→" + next.length + "|προηγούμενες " + (await sha(JSON.stringify(before)));
      if (MODE !== "APPLY") { ok++; console.log("PURP|DRY|" + line); continue; }
      await api(token, "/device/" + id, { method: "PUT", body: JSON.stringify({ tags: next }) });
      const a = await api(token, "/device/" + id);
      const got = JSON.stringify(Array.isArray(a.tags) ? a.tags : []);
      if (got !== want) {
        await api(token, "/device/" + id, { method: "PUT", body: JSON.stringify({ tags: before }) });
        throw new Error("ΑΠΟΚΛΙΣΗ μετά την εγγραφή — γράφτηκαν πίσω οι παλιές ετικέτες");
      }
      ok++; console.log("PURP|OK|" + line + "|οι υπόλοιπες ίδιες " + ((await sha(JSON.stringify((a.tags || []).slice(0, before.length)))) === (await sha(JSON.stringify(before))) ? "ΝΑΙ" : "ΟΧΙ"));
    } catch (e) { fail++; console.log("PURP|FAIL|" + s6 + "|" + String(e && e.message ? e.message : e).slice(0, 160)); }
  }
  console.log("PURP|=== ΤΕΛΟΣ " + MODE + " | εντάξει " + ok + " | ήδη " + skip + " | αποτυχίες " + fail);
})().catch((e) => console.log("PURP|FATAL|" + (e && e.message ? e.message : e)));
