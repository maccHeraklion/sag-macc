// SAG · metnoShadow — ΣΚΙΩΔΗΣ ΣΥΛΛΟΓΗ ΠΡΟΓΝΩΣΗΣ MET NORWAY ΔΙΠΛΑ ΣΤΟ OPEN-METEO · T-METNO-SHADOW-01 (25/12/2026)
// Αίτημα Μιχάλη: να μετρηθεί για 30 ημέρες αν το MET Norway μπορεί να σταθεί δίπλα στο Open-Meteo.
// ΚΑΜΙΑ κάρτα, κανένας αγρός και κανένας υπολογισμός δεν το διαβάζει. Γράφει ΜΟΝΟ στη συσκευή γραφείου
// «SAG Δοκιμή πρόγνωσης MET» (διατήρηση 3 μηνών)· ΟΧΙ στη «SAG Εποπτεία», που σβήνει τα δεδομένα της μετά από 7 ημέρες.
//
// ΤΙ ΚΑΝΕΙ, μία φορά την ημέρα (προτεινόμενο cron 22:12 UTC, μετά την ανάλυση forecast των 00:03 Ελλάδας):
//   για κάθε σταθμό S2120 που ανήκει σε αγρό, διαβάζει την τελευταία πρόγνωση Open-Meteo του αγρού, ζητά την πρόγνωση MET για
//   το ίδιο σημείο και υψόμετρο, και γράφει ΚΑΙ ΤΙΣ ΔΥΟ, ευθυγραμμισμένες στις ίδιες ώρες, σε μία εγγραφή `metno_shadow`.
//
// ΧΡΟΝΟΣ: όλα UTC. T, RH, W = στιγμιαία τιμή της ώρας t0 + i ώρες. Βροχή P[i] = mm που πέφτουν ΑΠΟ (t0 + i − 1 ώρα) ΕΩΣ (t0 + i).
//   Το Open-Meteo δίνει ήδη τη βροχή της ώρας που ΠΕΡΑΣΕ· το MET της ώρας που ΕΡΧΕΤΑΙ, άρα μετακινείται κατά μία ώρα.
//
// ΟΡΟΙ MET (api.met.no/doc/TermsOfService): δηλωμένος User-Agent με στοιχείο επικοινωνίας, έως 4 δεκαδικά (στέλνουμε 2, ≈1 km),
//   κάτω από 20 αιτήματα/δευτ. (στέλνουμε έως 2), όχι στην ακριβή ώρα. Άδεια CC BY 4.0: «Data from MET Norway».
//   403 ή 429 → σταματά ΟΛΗ η εκτέλεση, χωρίς επανάληψη. ΔΕΝ στέλνονται ονόματα, κωδικοί ή στοιχεία πελατών.
//
// ΡΥΘΜΙΣΕΙΣ (μεταβλητές περιβάλλοντος): METNO_USER_AGENT (χωρίς αυτό ΔΕΝ τρέχει) · METNO_UNTIL (ISO ημέρα UTC· χωρίς αυτή ή μετά
//   από αυτή ΔΕΝ τρέχει, ώστε η δοκιμή να σταματά μόνη της).
// ΔΟΚΙΜΗ: scope {"dry": true} = διαβάζει και ζητά κανονικά, δείχνει δείγμα ΧΩΡΙΣ θέση ή κωδικό, ΔΕΝ γράφει τίποτα.
//
// ΚΟΣΤΟΣ ανά εκτέλεση, για Ν σταθμούς: Ν αναγνώσεις (μία πρόγνωση ανά αγρό) + 1 έλεγχος + 2 λίστες συσκευών · Ν εγγραφές · Ν αιτήματα MET.
"use strict";
const API = "https://api.us-e1.tago.io", MET = "https://api.met.no/weatherapi/locationforecast/2.0/complete";
const STORE = "6b2ed08a80d28a000b934899";   // «SAG Δοκιμή πρόγνωσης MET»
const VAR = "metno_shadow", VER = "T-METNO-SHADOW-01";
const H = 3600000, HOURS = 51;                 // i = 0…50: φτάνει να κλείσουν δύο ολόκληρες ημέρες UTC μετά τις 22:12
const MIN_GAP_H = 20, MAX_OM_AGE_H = 12, MET_GAP_MS = 500;
const _RM = { calls: 0, recs: 0 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tagOf = (d, k) => { const t = ((d && d.tags) || []).find((x) => x && x.key === k); return t ? String(t.value || "").trim() : ""; };
const r1 = (v) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10) / 10 : null);
class StopAll extends Error {}

// ── αμιγείς συναρτήσεις ──────────────────────────────────────────────────────
const firstHour = (nowMs) => Math.ceil(nowMs / H) * H;
/** Open-Meteo (μεταβλητή forecast) → πίνακες ευθυγραμμισμένοι στο t0. Άνεμος μόνο αν η μονάδα είναι m/s. */
function alignOpenMeteo(md, t0) {
  const h = md && md.hourly, ep = md && md.hourly_epoch;
  if (!h || !Array.isArray(ep)) return null;
  const at = new Map(ep.map((s, k) => [Number(s) * 1000, k]));
  const unit = String((md.hourly_units && md.hourly_units.wind_speed_10m) || "").toLowerCase();
  const windOk = unit === "m/s" || unit === "ms";
  const pick = (a) => Array.from({ length: HOURS }, (_, i) => { const k = at.get(t0 + i * H); return k == null || !Array.isArray(a) ? null : r1(a[k]); });
  return { T: pick(h.temperature_2m), RH: pick(h.relative_humidity_2m), P: pick(h.precipitation), W: windOk ? pick(h.wind_speed_10m) : pick(null) };
}
/** MET Locationforecast → ίδια μορφή. Βροχή: μόνο από next_1_hours της ΠΡΟΗΓΟΥΜΕΝΗΣ ώρας· εξάωρα αθροίσματα δεν μοιράζονται. */
function alignMet(j, t0) {
  const ts = j && j.properties && j.properties.timeseries;
  if (!Array.isArray(ts) || !ts.length) return null;
  const u = (j.properties.meta && j.properties.meta.units) || {};
  if (u.wind_speed && u.wind_speed !== "m/s") return null;
  const at = new Map(ts.map((x) => [Date.parse(x.time), x.data || {}]));
  const inst = (k) => Array.from({ length: HOURS }, (_, i) => { const d = at.get(t0 + i * H); return d && d.instant && d.instant.details ? r1(d.instant.details[k]) : null; });
  const P = Array.from({ length: HOURS }, (_, i) => { const d = at.get(t0 + (i - 1) * H); return d && d.next_1_hours && d.next_1_hours.details ? r1(d.next_1_hours.details.precipitation_amount) : null; });
  return { T: inst("air_temperature"), RH: inst("relative_humidity"), P, W: inst("wind_speed") };
}
const filled = (a) => (Array.isArray(a) ? a.filter((v) => v != null).length : 0);
function metUrl(lat, lon, alt) {
  const la = Number(lat), lo = Number(lon);
  if (lat == null || lon == null || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180 || (la === 0 && lo === 0)) return null;
  let u = MET + "?lat=" + la.toFixed(2) + "&lon=" + lo.toFixed(2);
  if (typeof alt === "number" && Number.isFinite(alt)) u += "&altitude=" + Math.round(alt);
  return u;
}
/** Στο node-rt2025 οι ρυθμίσεις της ανάλυσης έρχονται ως JSON στο T_ANALYSIS_ENV ([{key,value}] ή {key:value}), όχι στο process.env. */
function settings(env) {
  let o = {};
  try { const e = JSON.parse(env.T_ANALYSIS_ENV || "null"); if (Array.isArray(e)) for (const x of e) { if (x && x.key) o[x.key] = x.value; } else if (e && typeof e === "object") o = e; } catch (_) { o = {}; }
  return { ...env, ...o, T_ANALYSIS_TOKEN: env.T_ANALYSIS_TOKEN, T_ANALYSIS_DATA: env.T_ANALYSIS_DATA };
}
const isDry = (env) => { try { const s = JSON.parse(env.T_ANALYSIS_DATA || "null"), o = Array.isArray(s) ? s[0] : s; return !!o && String(o.dry) === "true"; } catch (_) { return false; } };
/** null = επιτρέπεται να τρέξει· αλλιώς ο λόγος που δεν τρέχει. */
function blocked(env, nowMs) {
  const ua = String(env.METNO_USER_AGENT || "").trim();
  if (!/^\S+\/\S+ .*(\S+@\S+\.\S+|https?:\/\/\S+|\S+\.\S{2,})/.test(ua)) return "λείπει ή είναι ελλιπές το METNO_USER_AGENT (μορφή: εφαρμογή/έκδοση επικοινωνία)";
  const day = String(env.METNO_UNTIL || "").trim(), until = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day + "T23:59:59Z") : NaN;
  if (!Number.isFinite(until)) return "λείπει το METNO_UNTIL (ΕΕΕΕ-ΜΜ-ΗΗ)";
  if (nowMs > until) return "η δοκιμή έληξε στις " + day;
  return null;
}
/** Σταθμοί S2120 εκτός αποθήκης που ανήκουν σε αγρό → [{ st, fields: [...] }]. */
function pairs(stations, fields) {
  const own = new Map();
  for (const f of fields || []) {
    let m = {}; try { m = JSON.parse(tagOf(f, "devices") || "{}") || {}; } catch (_) { m = {}; }
    for (const v of Object.values(m)) for (const id of [].concat(v)) if (typeof id === "string") { if (!own.has(id)) own.set(id, []); if (!own.get(id).includes(f.id)) own.get(id).push(f.id); }
  }
  return (stations || []).filter((s) => tagOf(s, "storage") !== "yes" && own.has(s.id)).map((s) => ({ st: s.id, fields: own.get(s.id) }));
}

// ── δίκτυο ───────────────────────────────────────────────────────────────────
async function tago(token, path, opts = {}) {
  for (let k = 0; k < 3; k++) {
    const r = await fetch(API + path, { ...opts, headers: { Authorization: token, "Content-Type": "application/json" } });
    if (r.status === 429) { await sleep(1500 * (k + 1)); continue; }
    const j = await r.json().catch(() => ({}));
    if (!j.status) throw new Error("TagoIO " + r.status);
    if (!opts.method && /\/data\?/.test(path)) { _RM.calls++; _RM.recs += Array.isArray(j.result) ? j.result.length : 0; }
    return j.result;
  }
  throw new Error("TagoIO 429 επανειλημμένα");
}
async function metGet(url, ua) {
  const r = await fetch(url, { headers: { "User-Agent": ua, "Accept-Encoding": "gzip" }, signal: AbortSignal.timeout(20000) });
  if (r.status === 403 || r.status === 429) throw new StopAll("MET " + r.status + " — σταματώ όλη την εκτέλεση");
  if (!r.ok) throw new Error("MET " + r.status);
  if (r.status === 203) console.log("ΠΡΟΣΟΧΗ|το MET δηλώνει ότι η έκδοση της υπηρεσίας καταργείται (203)");
  return r.json();
}
async function run(rawEnv, nowMs, log = console.log, gap = MET_GAP_MS) {
  const env = settings(rawEnv), why = blocked(env, nowMs); if (why) { log("ΔΕΝ ΕΤΡΕΞΕ|" + why); return { wrote: 0, why }; }
  const token = env.T_ANALYSIS_TOKEN, ua = String(env.METNO_USER_AGENT).trim(), dry = isDry(env);
  const prev = ((await tago(token, `/device/${STORE}/data?variables[]=${VAR}&qty=1`)) || [])[0];
  if (prev && nowMs - Date.parse(prev.time) < MIN_GAP_H * H) { log("ΠΑΡΑΛΕΙΨΗ|υπάρχει συλλογή νεότερη από " + MIN_GAP_H + " ώρες"); return { wrote: 0, why: "gap" }; }
  const F = "&amount=200&fields[]=id&fields[]=tags";
  const list = (k, v) => tago(token, `/device?filter[tags][0][key]=${k}&filter[tags][0][value]=${v}${F}`);
  const work = pairs(await list("type", "s2120"), await list("isField", "yes"));
  const t0 = firstHour(nowMs), out = [], bad = {}; let met = 0;
  const no = (x) => { bad[x] = (bad[x] || 0) + 1; };
  for (const w of work) {
    try {
      let fc = null;
      for (const f of w.fields) { const r = ((await tago(token, `/device/${f}/data?variables[]=forecast&qty=1`)) || [])[0]; if (r && nowMs - Date.parse(r.time) <= MAX_OM_AGE_H * H) { fc = r; break; } }
      if (!fc) { no("χωρίς πρόσφατη πρόγνωση Open-Meteo"); continue; }
      const md = fc.metadata || {}, om = alignOpenMeteo(md, t0), url = metUrl(md.lat, md.lon, md.elevation);
      if (!om || !url) { no("ελλιπής πρόγνωση ή θέση"); continue; }
      if (met) await sleep(gap);
      met++;
      const mj = await metGet(url, ua), mn = alignMet(mj, t0), up = Date.parse(mj && mj.properties && mj.properties.meta && mj.properties.meta.updated_at);
      if (!mn || filled(mn.T) < HOURS - 1) { no("ελλιπής απάντηση MET"); continue; }
      out.push({ variable: VAR, value: 1, time: new Date(nowMs).toISOString(), group: String(nowMs),
        metadata: { st: w.st, t0: new Date(t0).toISOString(), om_at: new Date(fc.time).toISOString(), mn_at: Number.isFinite(up) ? new Date(up).toISOString() : null, om, mn, src: "Open-Meteo.com · Data from MET Norway (CC BY 4.0)", ver: VER } });
    } catch (e) { if (e instanceof StopAll) { log("ΔΙΑΚΟΠΗ|" + e.message); no("διακοπή MET"); break; } no(String(e.message).slice(0, 60)); }
  }
  if (dry) {
    for (const x of out.slice(0, 2)) log(`ΔΕΙΓΜΑ|t0=${x.metadata.t0}|om_at=${x.metadata.om_at}|mn_at=${x.metadata.mn_at}|συμπληρωμένες ώρες (T,RH,P,W) OM=${["T", "RH", "P", "W"].map((k) => filled(x.metadata.om[k]))} MET=${["T", "RH", "P", "W"].map((k) => filled(x.metadata.mn[k]))}|T OM=${x.metadata.om.T.slice(0, 4)} MET=${x.metadata.mn.T.slice(0, 4)}|bytes=${JSON.stringify(x).length}`);
  } else for (let i = 0; i < out.length; i += 10) await tago(token, `/device/${STORE}/data`, { method: "POST", body: JSON.stringify(out.slice(i, i + 10)) });
  log(`${dry ? "ΔΟΚΙΜΗ ΧΩΡΙΣ ΕΓΓΡΑΦΗ" : "ΓΡΑΦΤΗΚΕ"}|σταθμοί σε αγρό=${work.length}|εγγραφές=${out.length}|αιτήματα MET=${met}|δεν γράφτηκαν=${JSON.stringify(bad)}`);
  log(`[T-READMETER] αναγνώσεις: ${_RM.recs} εγγραφές σε ${_RM.calls} κλήσεις`);
  return { wrote: dry ? 0 : out.length, met, bad };
}
if (typeof module !== "undefined" && module.exports) module.exports = { alignOpenMeteo, alignMet, metUrl, blocked, pairs, firstHour, run, HOURS, VAR, STORE };
if (typeof process !== "undefined" && process.env && process.env.T_ANALYSIS_TOKEN) run(process.env, Date.now()).catch((e) => console.log("ΣΦΑΛΜΑ|" + ((e && e.message) || e)));
