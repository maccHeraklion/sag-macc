// SAG — ΕΛΕΓΧΟΣ ΣΥΜΜΟΡΦΩΣΗΣ ΣΤΟΛΟΥ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ, ΚΑΜΙΑ ΕΓΓΡΑΦΗ) · T-COMPLIANCE-01 · 24/12/2026
// Οι κανόνες του Μιχάλη γραμμένοι ΜΙΑ φορά (RULES). Τυπώνει μόνο τις αποκλίσεις, ανά κανόνα. Πολιτική 6aa2e0cf.
// Αγροί μόνο με τα 6 τελευταία ψηφία· όργανα με το όνομα συσκευής. Το ξενοδοχείο είναι «μόνο καταγραφή»: μετριέται χωριστά.
const RULES = {
  R1_station_minutes: 5,      // Μ.Κ. 23/12: σταθμοί S2120 ανά 5′
  R1_sensor_minutes: 20,      // Μ.Κ. 23/12: όλοι οι άλλοι αισθητήρες ανά 20′
  R2_retention_months: 6,     // Μ.Κ. 27/11, 22/12: κανένα όργανο πάνω από 6 μήνες
  R3_parser_sha1: "c3106b3009", // Μ.Κ. 6/11: ίδιος parser/φίλτρο παντού (πρότυπος T-PARSER-SLIM-02)
  R6_silent_days: 2,          // κάθε δηλωμένο όργανο στέλνει· κάθε όργανο που στέλνει είναι δηλωμένο
  R7_bundle_hours: 3,         // κάθε αγρός πελάτη έχει υπολογισμό ή δηλωμένο λόγο
};
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "CP|";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) {
  for (let k = 0; k < 5; k++) {
    const r = await fetch(API + path, { headers: { Authorization: TOKEN } });
    if (r.status === 429) { await sleep(2500 * (k + 1)); continue; }
    const j = await r.json().catch(() => ({}));
    if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 100));
    return j.result;
  }
  throw new Error("429");
}
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = { err: e.message }; } } })); return out; }
async function sha1(s) { const b = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s)); return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join(""); }
const tag = (d, k) => String(((d.tags || []).find((t) => t.key === k) || {}).value || "");
const s6 = (id) => String(id).slice(-6);
const short = (d) => String(d.name || "").replace(/^(dragino|milesight|sensecap|makerfabs)_/i, "");
const CORE = { s2120: ["air_temperature"], lse01: ["soil_moisture", "water_soil"], se0x: ["soil_moisture1"], lse02: ["soil_moisture1"], lms01_ls: ["leaf_moisture"], lms01: ["leaf_moisture"], em320_th: ["temperature"], em300_th: ["temperature"], em320: ["temperature"], em300: ["temperature"], sph01: ["soil_ph", "ph1_soil", "ph_soil"] };
const med = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
function out(rule, list, note) {
  if (!list.length) { console.log(P + rule + "|0|συμμόρφωση" + (note ? " · " + note : "")); return; }
  for (let i = 0; i < list.length; i += 14) console.log(P + rule + "|" + list.length + "|" + (note && !i ? note + " · " : "") + list.slice(i, i + 14).join("  "));
}
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " ===");
  const devs = [];
  for (let page = 1; page <= 10; page++) {
    const c = await get(`/device?amount=100&page=${page}&fields[]=id&fields[]=name&fields[]=connector&fields[]=last_input&fields[]=tags&fields[]=type&fields[]=chunk_retention&fields[]=chunk_period&fields[]=active`);
    devs.push(...c); if (c.length < 100) break;
  }
  const isField = (d) => (d.tags || []).some((t) => t.key === "isField" && t.value === "yes");
  const fields = devs.filter(isField);
  const hotel = (d) => tag(d, "project") === "hotel_volta";
  const kind = (d) => (tag(d, "type") || "").toLowerCase();
  const gateway = (d) => /^(sg50|outdoor_dlos8n)$/.test(kind(d));
  const isInstr = (d) => !isField(d) && !gateway(d) && (/^(dragino|milesight|sensecap|makerfabs)/i.test(d.name || "") || CORE[kind(d)] || /^(uc511|valve)/.test(kind(d)));
  const instr = devs.filter(isInstr);
  const sensors = instr.filter((d) => !/^(uc511|valve)/.test(kind(d)));
  const ageD = (d) => d.last_input ? (Date.now() - Date.parse(d.last_input)) / 864e5 : null;
  // Δηλώσεις: όργανο → αγροί
  const declared = new Map();
  const devMap = (f) => { try { return JSON.parse(tag(f, "devices") || "{}") || {}; } catch (e) { return {}; } };
  for (const f of devs.filter((d) => isField(d) || tag(d, "subscriptionSandbox") === "yes")) for (const id of JSON.stringify(devMap(f)).match(/[0-9a-f]{24}/g) || []) (declared.get(id) || declared.set(id, []).get(id)).push(f);
  console.log(P + "ΠΛΗΘΟΣ|συσκευές " + devs.length + " · εγγραφές αγρών " + fields.length + " · όργανα " + instr.length + " (ξενοδοχείο " + instr.filter(hotel).length + ")");

  // R1 — βήμα αποστολής (ζωντανά τις τελευταίες 48 ώρες, εκτός βανών και ξενοδοχείου)
  const live = sensors.filter((d) => !hotel(d) && ageD(d) !== null && ageD(d) < 2);
  const gaps = await pool(live, 6, async (d) => {
    for (const v of CORE[kind(d)] || []) {
      const rows = await get(`/device/${d.id}/data?variable=${v}&qty=12`);
      if (rows.length) { const t = [...new Set(rows.map((x) => Date.parse(x.time)))].sort((a, b) => b - a); return { g: med(t.slice(0, -1).map((x, i) => Math.round((x - t[i + 1]) / 60000))), n: t.length, h: (Date.now() - t[0]) / 36e5 }; }
    }
    return { g: null, n: 0 };
  });
  const r1 = [], r1n = [], r1old = [];
  live.forEach((d, i) => {
    const want = kind(d) === "s2120" ? RULES.R1_station_minutes : RULES.R1_sensor_minutes, g = gaps[i] && gaps[i].g;
    if (g == null || gaps[i].n < 3) r1n.push(short(d));
    else if (gaps[i].h > 24) r1old.push(short(d) + "=" + Math.round(gaps[i].h / 24) + "ημ");
    else if (Math.abs(g - want) > 2) r1.push(short(d) + "=" + g + "′(θέλει " + want + ")");
  });
  out("R1 βήμα αποστολής", r1, "μετρήθηκαν " + (live.length - r1n.length) + " ζωντανά");
  out("R1β ζωντανά χωρίς μετρήσιμες τιμές", r1n);
  out("R1γ φαίνεται ζωντανό αλλά η τελευταία μέτρηση είναι άνω των 24 ωρών", r1old);

  // R2 — διατήρηση
  const ret = (d) => d.type === "mutable" ? null : String(d.chunk_period || "") === "month" ? Number(d.chunk_retention) : null;
  const over = (d) => ret(d) !== null && ret(d) > RULES.R2_retention_months;
  out("R2 διατήρηση οργάνων", instr.filter((d) => !hotel(d) && over(d)).map((d) => short(d) + "=" + ret(d) + "μ"));
  const other = devs.filter((d) => !isInstr(d) && !hotel(d) && over(d));
  out("R2β εγγραφές αγρών και λοιπές άνω των 6 μηνών (χωρίς απόφαση)", [], "αγροί " + other.filter(isField).length + " · λοιπές " + other.filter((d) => !isField(d)).length + " · mutable αγροί " + fields.filter((d) => d.type === "mutable").length);

  // R3 — parser και connector
  const parsers = await pool(sensors.filter((d) => !hotel(d) && ageD(d) !== null && ageD(d) < 30), 6, async (d) => { const full = await get(`/device/${d.id}`); const pd = full.payload_decoder; const src = !pd ? "" : typeof pd === "string" ? Buffer.from(pd, "base64").toString("utf8") : Buffer.from(pd.data || []).toString("utf8"); return { d, len: src.length, h: src ? (await sha1(src)).slice(0, 10) : "-" }; });
  out("R3 parser συσκευής διαφορετικός από τον πρότυπο", parsers.filter((p) => p.h && p.h !== RULES.R3_parser_sha1).map((p) => short(p.d) + "=" + (p.len ? p.len + "χ" : "κανένας")));
  const conn = {};
  for (const d of instr) if (!hotel(d) && ageD(d) !== null && ageD(d) < 30) { const k = kind(d) || "?"; ((conn[k] = conn[k] || {})[s6(d.connector)] = conn[k][s6(d.connector)] || []).push(short(d)); }
  out("R3β ίδιος τύπος με πολλούς connector (ζωντανά 30 ημ.)", Object.entries(conn).filter(([, m]) => Object.keys(m).length > 1).map(([k, m]) => k + ":" + Object.entries(m).map(([c, l]) => c + "×" + l.length + (l.length <= 3 ? "(" + l.join(",") + ")" : "")).join("/")));

  // R4 — εντολές που εκκρεμούν
  const pend = await pool(instr.filter((d) => !hotel(d)), 6, async (d) => { const pr = await get(`/device/${d.id}/params`); const x = (pr || []).filter((p) => !p.sent && String(p.key) === "downlink"); return { d, x }; });
  out("R4 εντολή downlink σε εκκρεμότητα", pend.filter((p) => p.x && p.x.length).map((p) => short(p.d) + "=" + String(p.x[0].value).slice(0, 20) + (ageD(p.d) === null || ageD(p.d) > 2 ? "(σιωπηλό)" : "")));

  // R5 — ετικέτα τύπου
  out("R5 όργανο χωρίς ή με μη τυπική ετικέτα type", instr.filter((d) => !hotel(d) && !(CORE[kind(d)] || kind(d) === "uc511")).map((d) => short(d) + "=" + (tag(d, "type") || "καμία")));
  const meaning = (d) => (/s2120/i.test(d.name) ? "s2120" : /uc511/i.test(d.name) ? "uc511" : null);
  out("R5β τύπος που δεν ταιριάζει με το όνομα", instr.filter((d) => meaning(d) && kind(d) && kind(d) !== meaning(d)).map((d) => short(d) + "=" + kind(d)));

  // R6 — σιωπηλά δηλωμένα και ζωντανά αδήλωτα
  const silent = instr.filter((d) => !hotel(d) && declared.has(d.id) && (ageD(d) === null || ageD(d) > RULES.R6_silent_days));
  out("R6 δηλωμένα που σιωπούν", silent.sort((a, b) => (ageD(a) ?? 1e9) - (ageD(b) ?? 1e9)).map((d) => short(d) + "=" + (ageD(d) === null ? "ποτέ" : Math.round(ageD(d)) + "ημ") + "@" + declared.get(d.id).map((f) => s6(f.id)).join(",")));
  out("R6β ζωντανά όργανα χωρίς δήλωση σε αγρό", instr.filter((d) => !hotel(d) && !declared.has(d.id) && ageD(d) !== null && ageD(d) < 2).map((d) => short(d) + (tag(d, "shared_instrument") === "yes" ? "(κοινό)" : "")));

  // R7 — υπολογισμοί ανά αγρό πελάτη
  const bun = await pool(fields, 6, async (f) => { const b = (await get(`/device/${f.id}/data?variable=field_bundle&qty=1`))[0]; return b ? (Date.now() - Date.parse(b.time)) / 36e5 : null; });
  const cls = {}; const r7 = [];
  fields.forEach((f, i) => {
    const h = bun[i], fresh = typeof h === "number" && h < RULES.R7_bundle_hours;
    const why = hotel(f) || /hotel|volta/i.test(tag(f, "project")) ? "ξενοδοχείο" : tag(f, "field_purpose") || tag(f, "field_type") || "?";
    if (!fresh) { cls[why] = (cls[why] || 0) + 1; if (!/monitoring|automation|station|weather|ξενοδοχείο/i.test(why)) r7.push(s6(f.id) + "(" + why + "," + (h == null ? "ποτέ" : Math.round(h) + "ω") + ")"); }
  });
  out("R7 αγρός χωρίς υπολογισμό και χωρίς δηλωμένο λόγο", r7, "χωρίς υπολογισμό ανά σκοπό " + JSON.stringify(cls));
  const names = {}; for (const f of fields) { const n = String(f.name).trim().toLowerCase(); (names[n] = names[n] || []).push(s6(f.id)); }
  out("R7β διπλά ονόματα αγρών", Object.values(names).filter((l) => l.length > 1).map((l) => l.join("=")));

  // R8 — υπολείμματα AccuWeather σε ετικέτες
  // R9 — συμβουλή άρδευσης ενώ όλοι οι δηλωμένοι αισθητήρες εδάφους σιωπούν
  const soil = (d) => /^(lse01|lse02|se0x)$/.test(kind(d));
  const r9 = [];
  for (const f of fields) {
    if (hotel(f)) continue;
    const mine = instr.filter((d) => soil(d) && (declared.get(d.id) || []).some((x) => x.id === f.id));
    if (!mine.length) continue;
    const quiet = mine.filter((d) => ageD(d) === null || ageD(d) > RULES.R6_silent_days);
    if (!quiet.length) continue;
    try {
      const r = (await get(`/device/${f.id}/data?variable=field_bundle&qty=1`))[0];
      if (!r || !r.metadata || !r.metadata.data) { r9.push(s6(f.id) + " χωρίς πακέτο"); continue; }
      const b = JSON.parse(zlib.inflateRawSync(Buffer.from(String(r.metadata.data), "base64")).toString("utf8"));
      const V = (x, k) => (x && x[k] && x[k].value !== undefined) ? x[k].value : undefined;
      for (const c of (b.crops || [])) {
        const I = c.indicators || {};
        console.log(P + "R9|" + s6(f.id) + "|" + String(c.id || "").split(":")[1] + "|σιωπούν " + quiet.length + "/" + mine.length + " εδάφους|μήνυμα: " + String(V(I, "irrigation_message") || "—").slice(0, 90) + "|λίτρα " + V(I, "grossIrrigationLiters") + "|υγρασία " + V(I, "soil_moisture_rootzone"));
      }
      const sh = b.shared || {};
      console.log(P + "R9|" + s6(f.id) + "|κοινά|" + ["stale_measurement_groups", "sensor_quality", "data_freshness"].map((k) => k + "=" + String(V(sh, k) ?? "—").slice(0, 70)).join("|"));
    } catch (e) { r9.push(s6(f.id) + " σφάλμα " + e.message.slice(0, 60)); }
  }
  out("R9 σφάλματα ανάγνωσης συμβουλής", r9);

  out("R8 υπόλειμμα AccuWeather σε ετικέτα συσκευής", devs.filter((d) => (d.tags || []).some((t) => /accuweather/i.test(t.key + " " + t.value))).map((d) => s6(d.id) + ":" + String(d.name).slice(0, 24)));
  console.log(P + "=== ΤΕΛΟΣ ===");
})().catch((e) => console.log(P + "FATAL|" + e.message));
