// SAG — PROBE · T-PARAM-CLEAN-01 (23/12/2026, ΑΠΟΚΛΙΣΕΙΣ_ΑΠΟ_ΟΔΗΓΙΕΣ Ο5)
// Σβήνει ΜΟΝΟ την εκκρεμή παράμετρο ρύθμισης `downlink=FF530F` (sent=false) από 3 διαχειριστικές συσκευές που ΔΕΝ είναι
// όργανα LoRa (Bulk Device Upload, clientCreation, ChangeConnectorNetwork). Η παράμετρος δεν μπορεί ποτέ να σταλεί.
// Ελέγχει κλειδί, τιμή και id πριν σβήσει· μετά ξαναδιαβάζει. MODE "DRY" = μόνο ανάγνωση. MODE "APPLY" = διαγραφή
// (θέλει προσωρινή πολιτική device/access+edit στα 3 ids). Επαναφορά: POST /device/<id>/params {key,value,sent:false}.
const MODE = "DRY";
const API = "https://api.us-e1.tago.io";
const TARGETS = [
  { id: "67938e4e8b726c0009ed984f", param: "6913af2e3ac576000ad3fcf4" },
  { id: "68380d546b891a000ad2ea2e", param: "6913af34784600000a8c5865" },
  { id: "67938e4fa5cc530008642ea4", param: "6913af313ac576000ad3fd60" },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(token, path, opts) {
  await sleep(150);
  const r = await fetch(API + path, Object.assign({ headers: { Authorization: token, "Content-Type": "application/json" } }, opts || {}));
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(r.status + " " + JSON.stringify(j.message || j).slice(0, 140));
  return j.result;
}
(async () => {
  const token = process.env.T_ANALYSIS_TOKEN;
  console.log("PARAM|=== " + MODE + " " + new Date().toISOString() + " | συσκευές " + TARGETS.length);
  let ok = 0, skip = 0, fail = 0;
  for (const t of TARGETS) {
    const s6 = t.id.slice(-6);
    try {
      const d = await api(token, "/device/" + t.id);
      const tags = Array.isArray(d.tags) ? d.tags : [];
      if (tags.some((x) => x && (x.key === "isField" || x.key === "eui" || x.key === "type" && x.value !== "change"))) throw new Error("δεν είναι διαχειριστική συσκευή");
      const before = await api(token, "/device/" + t.id + "/params");
      const hit = (before || []).filter((p) => p.id === t.param);
      if (hit.length === 0) { skip++; console.log("PARAM|" + s6 + "|ΗΔΗ ΧΩΡΙΣ|παράμετροι " + (before || []).length); continue; }
      const p = hit[0];
      if (p.key !== "downlink" || String(p.value).toUpperCase() !== "FF530F" || p.sent !== false) throw new Error("απρόσμενη παράμετρος " + p.key + "=" + p.value + " sent=" + p.sent);
      const line = s6 + "|" + d.name + "|παράμετροι " + before.length + "→" + (before.length - 1) + "|βγαίνει " + p.key + "=" + p.value;
      if (MODE !== "APPLY") { ok++; console.log("PARAM|DRY|" + line); continue; }
      await api(token, "/device/" + t.id + "/params/" + t.param, { method: "DELETE" });
      const after = await api(token, "/device/" + t.id + "/params");
      if ((after || []).some((x) => x.id === t.param) || (after || []).length !== before.length - 1) throw new Error("η παράμετρος δεν έφυγε ή άλλαξε το πλήθος: " + (after || []).length);
      ok++; console.log("PARAM|OK|" + line);
    } catch (e) { fail++; console.log("PARAM|FAIL|" + s6 + "|" + String(e && e.message ? e.message : e).slice(0, 180)); }
  }
  console.log("PARAM|=== ΤΕΛΟΣ " + MODE + " | εντάξει " + ok + " | ήδη χωρίς " + skip + " | αποτυχίες " + fail);
})().catch((e) => console.log("PARAM|FATAL|" + (e && e.message ? e.message : e)));
