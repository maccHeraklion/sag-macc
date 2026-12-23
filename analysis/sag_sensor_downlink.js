/* SAG — sag_sensor_downlink (T-UPLINK-UNIFORM-01, 7/11/2026, Michalis)
 *
 * Στέλνει downlink ΡΥΘΜΟΥ ΑΠΟΣΤΟΛΗΣ σε ΑΙΣΘΗΤΗΡΕΣ αγρών με τον ίδιο μηχανισμό που χρησιμοποιούν οι βάνες
 * (Utils.sendDownlink → middleware του δικτύου, με ρητό FPort). Ο μηχανισμός των παραμέτρων συσκευής
 * (`downlink`/`port`) δοκιμάστηκε 6/11 22:21 UTC στον sensecap_s2120_0503: παραδόθηκε (sent=true) αλλά η συσκευή
 * ΔΕΝ άλλαξε ρυθμό σε 6 πακέτα — τότε αποδόθηκε στο FPort. 23/12: στον 0571 (fw 2.1) αιτία ήταν η ΕΝΤΟΛΗ (δες S2120).
 *
 * ΠΟΤΕ σε βάνες (uc511/uc501), ελεγκτές φωτισμού, ξενοδοχείο, σταθμούς καιρού των Δήμων. Οι εντολές προέρχονται
 * από τα επίσημα εγχειρίδια (Dragino/Milesight 7/11 · S2120 23/12):
 *   • SenseCAP S2120, CRC-16/KERMIT, FPort 2, λεπτά — Η ΕΝΤΟΛΗ ΕΞΑΡΤΑΤΑΙ ΑΠΟ ΤΟ FIRMWARE:
 *     – fw ≥ 2.0 (οδηγός Seeed v1.0.4 §11.1): 00 90 00 <min_L> <min_H> 01 A0 05 <crc_L> <crc_H>.
 *       5 λεπτά = 009000050001A0050EB7. Απάντηση στο τέλος του επόμενου πακέτου (FPort 3): 05 <min_H> <min_L> 05 A0.
 *       Δοκιμάστηκε στον 0571 (fw 2.1) 23/12 09:39 UTC: 1΄ → 5΄. Η 0089 στον ίδιο σταθμό παραδόθηκε (ACK) και ΑΓΝΟΗΘΗΚΕ.
 *     – fw < 2.0 (παλιό εγχειρίδιο): 00 89 00 <id_L> <id_H> <min_L> <min_H> <crc_L> <crc_H>.
 *       10 λεπτά = 00890011220A0038B4. ΔΕΝ έχει δοκιμαστεί σε σταθμό fw 1.x — πρώτα σε έναν.
 *     Το firmware διαβάζεται από τη μεταβλητή firmware_version της συσκευής ή δίνεται στο scope. Άγνωστο → ΔΕΝ στέλνει.
 *   • Dragino (LMS01/LSE01/SE01/SE02/LSE02/SPH01): 01 + 3 bytes δευτερόλεπτα (big-endian), οποιοδήποτε FPort (2).
 *   • Milesight EM320/EM300: ff02 <UINT16 LE s> (collect) + ff03 <UINT16 LE s> (report), FPort 85.
 *
 * ΠΕΡΙΒΑΛΛΟΝ: κανένα (από 7/11). Τρέχει με το token του analysis + πολιτική πρόσβασης
 *   «[Analysis] SAG sensor downlink» (device access/token_access ανά ετικέτα type, network access στο Actility).
 *   Προαιρετικά ACCOUNT_TOKEN αν ποτέ χρειαστεί — προτιμάται όταν υπάρχει.
 * RUNTIME: node-rt2025 (χωρίς SDK — ό,τι κάνει το Utils.sendDownlink του SDK γίνεται εδώ με fetch:
 *   device info → network middleware_endpoint → device token (serie_number + last_authorization) →
 *   POST https://<middleware>/downlink {device, authorization, payload, port, confirmed}).
 *
 * SCOPE (από run_analysis του MCP έρχεται object ή [object]; από φόρμα έρχεται [{variable,value}]):
 *   { "devices": ["sensecap_s2120_0503", ...],   // ονόματα συσκευών (ακριβή) ή 24-hex ids
 *     "minutes": 10,                             // ρυθμός-στόχος σε λεπτά (1..1440)
 *     "confirm": true }                          // χωρίς confirm:true → ΜΟΝΟ προσομοίωση (τυπώνει τι θα έστελνε)
 *   Προαιρετικά: { "firmware": "2.1" } για S2120 όταν η firmware_version δεν διαβάζεται (ισχύει για ΟΛΟΥΣ τους S2120 της κλήσης).
 *   Προαιρετικά: { "payload": "HEX", "port": 2 } για ρητή εντολή (παρακάμπτει τον υπολογισμό — για δοκιμές).
 *
 * ΕΞΟΔΟΣ: console (prefix SDL|) — μία γραμμή ανά συσκευή με όνομα, τύπο, εντολή, FPort, αποτέλεσμα middleware.
 */
const API = "https://api.us-e1.tago.io";
const PFX = "SDL|";
const ALLOWED_TYPES = ["s2120", "lms01_ls", "lse01", "lse01_shallow", "lse01_deep", "lse02", "se0x", "se01", "se02", "em320_th", "em300_th", "sph01"];
const DENY_NAME = /uc5|ws558|volta|lwl02|am107|talkpool|mclimate|greenprojects|_0298$|_03C4$|_0495$|_04F8$/i;
// Σταθμοί καιρού Δήμων (απόφαση Michalis: δεν πειράζουμε τις ρυθμίσεις τους) + ξενοδοχείο.
// Δημόσια δίκτυα TagoIO → middleware (εφεδρεία όταν η /integration/network δεν απαντά υπό πολιτική).
const KNOWN_MIDDLEWARE = { "5ede22a7427104001c248b08": "actility.middleware.tago.io" };
const DENY_EXACT = new Set(["sensecap_s2120_047e", "sensecap_s2120_049e", "sensecap_s2120_0138", "sensecap_s2120_057C", "sensecap_s2120_04e8", "sensecap_s2120_00d8-1", "sensecap_s2120_00d8", "milesight_em300_th_7768"]);

function crc16Kermit(bytes) {
  let crc = 0;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc & 1) ? ((crc >>> 1) ^ 0x8408) : (crc >>> 1);
  }
  return crc & 0xffff;
}
const hex = (arr) => arr.map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();

// Κύρια έκδοση firmware ("2.1" → 2)· null αν δεν βγάζει νόημα.
function fwMajor(v) {
  const m = /^\s*v?(\d+)(?:\.\d+)*\s*$/i.exec(String(v == null ? "" : v));
  return m && Number(m[1]) > 0 ? Number(m[1]) : null;
}

function buildCommand(type, minutes, firmware) {
  const m = Math.round(Number(minutes));
  if (!Number.isFinite(m) || m < 1 || m > 1440) throw new Error("minutes εκτός ορίων 1..1440");
  const sec = m * 60;
  if (type === "s2120") {
    const major = fwMajor(firmware);
    if (major === null) throw new Error("άγνωστο firmware S2120 — δώσε firmware στο scope (η εντολή διαφέρει πριν/μετά το 2.0)");
    const lo = m & 0xff, hi = (m >> 8) & 0xff;
    const body = major >= 2 ? [0x00, 0x90, 0x00, lo, hi, 0x01, 0xa0, 0x05] : [0x00, 0x89, 0x00, 0x11, 0x22, lo, hi];
    const c = crc16Kermit(body);
    return { payload: hex(body.concat([c & 0xff, (c >> 8) & 0xff])), port: 2, desc: m + " λεπτά (SenseCAP fw " + firmware + ", εντολή " + (major >= 2 ? "0090" : "0089") + ")" };
  }
  if (type === "em320_th" || type === "em300_th") {
    const lo = sec & 0xff, hi = (sec >> 8) & 0xff;
    return { payload: hex([0xff, 0x02, lo, hi, 0xff, 0x03, lo, hi]), port: 85, desc: sec + " s collect+report (Milesight)" };
  }
  // Dragino: TDC σε δευτερόλεπτα, 3 bytes big-endian.
  if (sec > 0xffffff) throw new Error("TDC πολύ μεγάλο");
  return { payload: hex([0x01, (sec >> 16) & 0xff, (sec >> 8) & 0xff, sec & 0xff]), port: 2, desc: sec + " s TDC (Dragino)" };
}

function parseScope(scope) {
  let o = scope;
  if (Array.isArray(o)) {
    if (o.length && o[0] && typeof o[0] === "object" && "variable" in o[0]) {
      const m = {};
      for (const it of o) m[String(it.variable)] = it.value;
      o = m;
    } else o = o[0] || {};
  }
  if (!o || typeof o !== "object") o = {};
  let devices = o.devices;
  if (typeof devices === "string") { try { devices = JSON.parse(devices); } catch (e) { devices = devices.split(/[,\s]+/).filter(Boolean); } }
  return {
    devices: Array.isArray(devices) ? devices.map(String) : [],
    minutes: o.minutes,
    confirm: o.confirm === true || String(o.confirm).toLowerCase() === "true",
    payload: o.payload ? String(o.payload).replace(/\s+/g, "").toUpperCase() : null,
    port: o.port != null ? Number(o.port) : null,
    firmware: o.firmware != null && String(o.firmware).trim() !== "" ? String(o.firmware).trim() : null,
  };
}

async function api(token, path, opts) {
  const r = await fetch(API + path, Object.assign({ headers: Object.assign({ Authorization: token, "Content-Type": "application/json" }, (opts && opts.headers) || {}) }, opts || {}));
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error("API " + path.split("?")[0] + ": " + JSON.stringify(j.message || j).slice(0, 160));
  return j.result;
}

async function resolveDevice(token, ref) {
  if (/^[0-9a-f]{24}$/i.test(ref)) return api(token, "/device/" + ref);
  // Με πολιτική πρόσβασης ανά ετικέτα, η λίστα πρέπει να ζητά και τα tags για να αξιολογηθεί ο κανόνας (7/11: με fields=id,name → 0 αποτελέσματα).
  const list = await api(token, "/device?filter[name]=" + encodeURIComponent(ref) + "&amount=50&fields[]=id&fields[]=name&fields[]=tags");
  const norm = (x) => String(x || "").trim().toLowerCase();
  const exact = (list || []).filter((d) => norm(d.name) === norm(ref));
  if (exact.length !== 1) throw new Error("όνομα «" + ref + "»: " + exact.length + " αντιστοιχίες (λίστα " + (list || []).length + ": " + (list || []).map((d) => JSON.stringify(d.name) + "/" + Object.keys(d || {}).join("+")).join(",").slice(0, 160) + ")");
  return api(token, "/device/" + exact[0].id);
}

// Τελευταία δηλωμένη firmware_version του σταθμού (μία ανάγνωση). null αν δεν υπάρχει ή δεν επιτρέπεται.
async function readFirmware(token, dev) {
  try {
    const rows = await api(token, "/device/" + dev.id + "/data?variable=firmware_version&qty=1&ordination=descending");
    return rows && rows[0] ? rows[0].value : null;
  } catch (e) { console.log(PFX + dev.name + "|firmware_version δεν διαβάστηκε: " + String(e && e.message ? e.message : e).slice(0, 120)); return null; }
}

// Ό,τι κάνει το Utils.sendDownlink του @tago-io/sdk.
async function sendDownlink(token, dev, cmd) {
  if (!dev.network) throw new Error("η συσκευή δεν έχει δίκτυο");
  // Το δίκτυο Actility (5ede22a7…) είναι δημόσιο δίκτυο του TagoIO — με token analysis υπό πολιτική η /integration/network
  // απαντά «Network can't be found» (7/11). Γι' αυτό γνωστό middleware ως εφεδρεία.
  let net = null;
  try { net = await api(token, "/integration/network/" + dev.network + "?fields=id,name,middleware_endpoint"); } catch (e) { net = null; }
  if (!net || !net.middleware_endpoint) {
    const known = KNOWN_MIDDLEWARE[dev.network];
    if (!known) throw new Error("το δίκτυο " + dev.network + " δεν διαβάζεται και δεν είναι γνωστό");
    net = { id: dev.network, middleware_endpoint: known };
  }
  // fields σε μορφή πίνακα (fields[]=) — με «fields=a,b» το API απαντά Internal Error (7/11).
  const toks = await api(token, "/device/token/" + dev.id + "?page=1&amount=20&fields[]=name&fields[]=serie_number&fields[]=last_authorization");
  const t = (toks || []).find((x) => x.serie_number && x.last_authorization);
  if (!t) throw new Error("κανένα token συσκευής με serie_number + last_authorization (η συσκευή δεν έχει εξουσιοδότηση δικτύου)");
  const r = await fetch("https://" + net.middleware_endpoint + "/downlink", {
    method: "POST", headers: { Authorization: token, "Content-Type": "application/json" },
    body: JSON.stringify({ device: t.serie_number, authorization: t.last_authorization, payload: cmd.payload, port: cmd.port, confirmed: !!cmd.confirmed }),
  });
  const txt = await r.text();
  if (!r.ok) throw new Error("middleware " + r.status + ": " + txt.slice(0, 160));
  return txt.slice(0, 160);
}

// 7/11 (Μιχάλης: «κάνε εσύ ό,τι αφορά τα tokens»): ΧΩΡΙΣ ACCOUNT_TOKEN — το analysis τρέχει με το ΔΙΚΟ ΤΟΥ token
// (T_ANALYSIS_TOKEN) και πολιτική πρόσβασης που δίνει ΜΟΝΟ device/access + device/token_access στους αισθητήρες
// αγρών (ανά ετικέτα type) και network/access στο δίκτυο Actility. Κανένα account token δεν περνά από χέρια ή κώδικα.
// Αν κάποτε μπει ACCOUNT_TOKEN στο περιβάλλον, προτιμάται.
function readEnv() {
  try {
    const e = JSON.parse(process.env.T_ANALYSIS_ENV || "null");
    if (Array.isArray(e)) { const h = e.find((x) => x && x.key === "ACCOUNT_TOKEN"); if (h && h.value) return h.value; }
    else if (e && typeof e === "object" && e.ACCOUNT_TOKEN) return e.ACCOUNT_TOKEN;
  } catch (err) { /* κενό */ }
  return process.env.T_ANALYSIS_TOKEN || null;
}

(async () => {
  const token = readEnv();
  if (!token) return console.log(PFX + "FATAL|λείπει token (ούτε ACCOUNT_TOKEN ούτε T_ANALYSIS_TOKEN)");
  let scope = null; try { scope = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); } catch (e) { scope = null; }
  const s = parseScope(scope);
  console.log(PFX + "=== " + new Date().toISOString() + " | συσκευές=" + s.devices.length + " | λεπτά=" + s.minutes + " | confirm=" + s.confirm + (s.payload ? " | ρητή εντολή " + s.payload + "/" + s.port : ""));
  if (!s.devices.length) return console.log(PFX + "FATAL|κενό scope.devices");
  if (!s.payload && !(Number(s.minutes) > 0)) return console.log(PFX + "FATAL|χρειάζεται minutes ή payload");
  if (s.payload && !/^[0-9A-F]+$/.test(s.payload)) return console.log(PFX + "FATAL|payload όχι hex");

  let ok = 0, fail = 0, skipped = 0;
  for (const ref of s.devices) {
    try {
      const d = await resolveDevice(token, ref);
      const type = String(((d.tags || []).find((t) => t.key === "type") || {}).value || "");
      // Ξενοδοχείο: και από την ετικέτα project — το όνομα αλλάζει (00d8-1 → 00d8, 23/12 βρέθηκε εκτός λίστας).
      const project = String(((d.tags || []).find((t) => t.key === "project") || {}).value || "");
      if (/volta/i.test(project) || DENY_EXACT.has(d.name) || DENY_NAME.test(d.name) || ALLOWED_TYPES.indexOf(type) < 0) {
        skipped++; console.log(PFX + d.name + "|" + (type || "χωρίς τύπο") + "|ΠΑΡΑΛΕΙΨΗ (εκτός λίστας αισθητήρων αγρών)"); continue;
      }
      const firmware = type === "s2120" && !s.payload ? (s.firmware || await readFirmware(token, d)) : null;
      const cmd = s.payload ? { payload: s.payload, port: Number.isFinite(s.port) ? s.port : 2, desc: "ρητή" } : buildCommand(type, s.minutes, firmware);
      if (!s.confirm) { console.log(PFX + d.name + "|" + type + "|ΠΡΟΣΟΜΟΙΩΣΗ|" + cmd.payload + "|FPort " + cmd.port + "|" + cmd.desc); continue; }
      const res = await sendDownlink(token, d, { payload: cmd.payload, port: cmd.port, confirmed: false });
      ok++;
      console.log(PFX + d.name + "|" + type + "|ΣΤΑΛΘΗΚΕ|" + cmd.payload + "|FPort " + cmd.port + "|" + cmd.desc + "|" + res);
    } catch (e) {
      fail++; console.log(PFX + ref + "|ΣΦΑΛΜΑ|" + String(e && e.message ? e.message : e).slice(0, 200));
    }
  }
  console.log(PFX + "=== ΤΕΛΟΣ | στάλθηκαν " + ok + " | σφάλματα " + fail + " | παραλείψεις " + skipped + (s.confirm ? "" : " | ΠΡΟΣΟΜΟΙΩΣΗ — τίποτα δεν στάλθηκε"));
})().catch((e) => console.log(PFX + "FATAL|" + (e && e.message ? e.message : e)));
