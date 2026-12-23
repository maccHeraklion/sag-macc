// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 23/12/2026 · T-SHADOW-IRR-01
// Υλικό για την ΑΝΑΔΡΟΜΙΚΗ σκιώδη σύγκριση ορίων άρδευσης (προτάσεις Π1+Π2 του T-CALCHECK-01) σε ΟΛΟ τον στόλο.
// Δεν γράφει τίποτα, δεν αλλάζει καμία σύσταση. Πολιτική 6aa2e0cf. Αγροί μόνο με τα 6 τελευταία ψηφία του id.
//   part "s": για κάθε αγρό με υγρασία ριζοστρώματος στο field_bundle, μία γραμμή ανά ημέρα από START:
//             ΜΜΗΗ υγρασία@00/06/12/18UTC · s=κατώφλι έναρξης · όρια κάτω-άνω + πηγή (π πίνακας, β βαθμονόμηση) ·
//             κωδικός σύστασης ανά δείγμα (N δεν χρειάζεται, A απαιτείται, X μην ποτίζετε, D λήθαργος, - άγνωστο) · L λίτρα.
//             Σταματά μόνο του όταν περάσει ο χρόνος (budget s) και τυπώνει CC|NEXT|<δείκτης> για την επόμενη εκτέλεση.
//             Scope: {"part":"s","from":0,"budget":50,"start":"2026-08-20"}
//   part "k": τι δείχνει η κάρτα ενός αγρού όταν σιωπούν τα όργανα (Π9). Scope: {"part":"k","field":"69611c"}
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "CC|", D = 864e5, T0 = Date.now();
let SCOPE = {}; try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); SCOPE = (Array.isArray(sc) ? sc[0] : sc) || {}; } catch (e) { SCOPE = {}; }
const PART = String(SCOPE.part || "s"), FROM = Number(SCOPE.from) >= 0 ? Number(SCOPE.from) : 0, BUDGET = (Number(SCOPE.budget) > 0 ? Number(SCOPE.budget) : 50) * 1000;
const PATH = ["plasmopara_viticola", "erysiphe_necator", "phytophthora_infestans", "botrytis_cinerea", "venturia_inaequalis", "taphrina_deformans", "colletotrichum_oleae", "spilocaea_oleagina", "alternaria_solani", "podosphaera_xanthii", "oidium_farinosum", "phytophthora_niederhauserii", "neopestalotiopsis_clavispora", "phytophthora_pythium_root_rot_herbs", "pseudocercospora_cladosporioides", "monilinia_spp", "leveillula_taurica", "peronospora_destructor", "pseudoperonospora_cubensis", "cercospora_beticola", "podosphaera_aphanis", "alternaria_dauci", "brassica_downy_mildew", "brassica_alternaria", "alternaria_alternata_citrus_abs", "zymoseptoria_tritici", "fusarium_graminearum", "puccinia_striiformis", "puccinia_menthae", "blumeria_graminis", "phytophthora_citrophthora", "colletotrichum_gloeosporioides", "plasmopara_halstedii", "colletotrichum_acutatum", "phomopsis_viticola", "cerotelium_fici", "botryosphaeria_panicle_shoot_blight", "septoria_pistaciarum", "cryphonectria_parasitica", "phytophthora_xcambivora", "fusarium_spp_corm_rot", "podosphaera_mors_uvae", "gloeosporidiella_ribis", "pseudoidium_ceratoniae", "pseudocercospora_ceratoniae", "pestalotiopsis_uvicola", "verticillium_dahliae", "phytophthora_capsici", "rhizoctonia_solani", "sclerotinia_sclerotiorum", "bactrocera_oleae", "prays_oleae", "palpita_unionalis", "tuta_absoluta", "myzus_persicae", "ceratitis_capitata", "bemisia_tabaci", "rhynchites_cribripennis", "rhopalosiphum_padi", "sitobion_avenae", "lobesia_botrana", "cydia_pomonella", "thrips_tabaci", "phyllocnistis_citrella", "euphyllura_phillyreae", "saissetia_oleae", "parlatoria_oleae", "phthorimaea_operculella", "leptinotarsa_decemlineata", "tetranychus_urticae", "panonychus_ulmi", "panonychus_citri", "xanthomonas_arboricola_pv_juglandis", "pseudomonas_savastanoi", "erwinia_amylovora", "meloidogyne_incognita", "asymmetrasca_decedens", "empoasca_decipiens", "colletotrichum_orbiculare", "colletotrichum_coccodes"];
const PRE = ["infection_hours_counter_max_", "infection_hours_counter_", "nematode_dd_accumulated_", "nematode_generation_index_", "dh_accumulated_", "gdd_accumulated_", "gdd_daily_", "gdd_hourly_", "fir_message_", "fir_", "pei_", "case_", "last_spray_", "spray_protection_end_", "inspection_clean_", "soilhist_", "gdd_seeded_"];
const dec = (k) => { if (!/^[a-z][0-9][0-9]$/.test(k)) return k; const p = PRE[k.charCodeAt(0) - 97], n = PATH[Number(k.slice(1))]; return p && n ? p + n : k; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let calls = 0;
async function get(p) {
  for (let k = 0; k < 3; k++) {
    await sleep(60); calls++;
    const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
    if (r.status === 429) { await sleep(12000); continue; }
    const j = await r.json().catch(() => ({}));
    if (j.status) return j.result;
    if (k === 2) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
    await sleep(1500);
  }
}
const cut = (s, n) => { s = String(s == null ? "" : s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; };
const val = (x) => (x && typeof x === "object" && "value" in x ? x.value : x);
const f1 = (x) => (Number.isFinite(Number(x)) && x !== null && x !== "" ? String(Math.round(Number(x) * 10) / 10) : "-");
const codeOf = (m) => { m = String(m == null ? "" : m); if (/ΜΗΝ ποτίζ/i.test(m)) return "X"; if (/Δεν χρειάζεται/.test(m)) return "N"; if (!m || /διαθέσιμ|υπολογίζεται/.test(m)) return "-"; if (/Λήθαργος/i.test(m)) return "D"; if (/Απαιτείται/.test(m)) return "A"; return "?"; };
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k], k); } catch (e) { out[k] = null; } } })); return out; }
async function bundleAt(id, ms, maxAgeH) {
  const r = await get(`/device/${id}/data?variables[]=field_bundle&qty=1&end_date=${encodeURIComponent(new Date(ms).toISOString())}`);
  const b = r && r[0];
  if (!b || !b.metadata || !b.metadata.data || ms - Date.parse(b.time) > maxAgeH * 36e5) return null;
  const o = JSON.parse(zlib.inflateRawSync(Buffer.from(String(b.metadata.data), "base64")).toString("utf8"));
  const sh = {}; for (const k in o.shared || {}) sh[dec(k)] = o.shared[k];
  const crops = (o.crops || []).map((c) => { const ind = {}; for (const k in c.indicators || {}) ind[dec(k)] = c.indicators[k]; return { id: String(c.id || ""), ind }; });
  return { t: b.time, sh, crops };
}
function sample(B) {
  const c0 = (B.crops[0] || { ind: {} }).ind; const g = (k) => (k in c0 ? c0[k] : B.sh[k]);
  const im = g("irrigation_message"); let M = val(g("soil_moisture_rootzone"));
  if (!Number.isFinite(Number(M)) || M === null || M === "") { const mm = /\((\d+(?:[.,]\d+)?)\s*%\)/.exec(String((im && im.metadata && im.metadata.text) || "")); M = mm ? Number(mm[1].replace(",", ".")) : NaN; }
  const lo = g("soil_moisture_lower_limit"), up = g("soil_moisture_upper_limit");
  const src = /βαθμονομ/.test(String((lo && lo.metadata && lo.metadata.text) || "")) ? "β" : (Number.isFinite(Number(val(lo))) ? "π" : "");
  const all = B.crops.map((c) => codeOf(val(c.ind.irrigation_message)));
  return { M: Number(M), st: val(g("irrigation_start_moisture")), lo: val(lo), up: val(up), src, c: codeOf(val(im)), nA: all.filter((x) => x === "A").length, nc: B.crops.length, L: val(g("grossIrrigationLiters")), ver: String(val(B.sh.kernel_version) || "").slice(4, 7) };
}
function cfgLine(d) {
  let j = {}; try { j = JSON.parse(((d.tags || []).find((t) => t.key === "configuration") || {}).value || "{}"); } catch (e) {}
  const a = Array.isArray(j.crops) && j.crops.length ? j.crops : [j];
  const tg = (d.tags || []).filter((t) => /purpose|class|kind|category|site_type|billing_class/i.test(t.key) && String(t.value).length < 30).map((t) => t.key + "=" + t.value).join(",");
  return "crops=" + a.map((x) => x.cultivation_type || "?").join("+") + "|covered=" + (j.covered_cultivation === true ? 1 : 0) + "|texture=" + (j.soil_texture_class || j.soil_type || "-") + "|system=" + (j.irrigation_system || "-") + "|area=" + (j.area || "-") + "|auto=" + (j.automatic_irrigation === true || j.automatic_irrigation === "true" ? 1 : 0) + "|substrate=" + (j.substrate || j.growing_medium || "-") + "|tags=" + (tg || "-");
}
async function fields() { const devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || []; devs.sort((a, b) => String(a.id) < String(b.id) ? -1 : 1); return devs; }
async function sPart() {
  const START = Date.parse((SCOPE.start || "2026-08-20") + "T00:00:00Z");
  const devs = await fields();
  console.log(P + "N|αγροί " + devs.length);
  let fi = FROM;
  for (; fi < devs.length; fi++) {
    if (Date.now() - T0 > BUDGET) break;
    const d = devs[fi], S = String(d.id).slice(-6);
    let has = false;
    for (const ms of [Date.now(), Date.parse("2026-10-01T03:00:00Z")]) { try { const B = await bundleAt(d.id, ms, 72); if (B && Number.isFinite(sample(B).M)) { has = true; break; } } catch (e) {} }
    if (!has) { console.log(P + "F|" + fi + "|" + S + "|SKIP|χωρίς υγρασία ριζοστρώματος στο πακέτο|" + cfgLine(d)); continue; }
    console.log(P + "F|" + fi + "|" + S + "|OK|" + cfgLine(d));
    const times = []; for (let t = START; t <= Date.now(); t += 6 * 36e5) times.push(t);
    const rows = await pool(times, 6, async (ms) => { const B = await bundleAt(d.id, ms, 6); return B ? sample(B) : null; });
    const byDay = new Map();
    for (let i = 0; i < times.length; i++) { const day = new Date(times[i]).toISOString().slice(5, 10).replace("-", ""); if (!byDay.has(day)) byDay.set(day, []); byDay.get(day).push(rows[i]); }
    const out = [];
    for (const [day, a] of byDay) {
      const last = a.filter(Boolean).pop();
      if (!last) continue;
      out.push(day + " " + a.map((x) => (x ? f1(x.M) : "·")).join("/") + " s" + f1(last.st) + " " + f1(last.lo) + "-" + f1(last.up) + (last.src || "?") + " " + a.map((x) => (x ? x.c : "·")).join("") + (last.nc > 1 ? "a" + last.nA + "/" + last.nc : "") + " L" + (last.L == null || last.L === "" ? "-" : Math.round(Number(last.L))) + " v" + last.ver);
    }
    for (let i = 0; i < out.length; i += 7) console.log(P + "S|" + S + "|" + out.slice(i, i + 7).join(";"));
    console.log(P + "E|" + S + "|ημέρες " + out.length);
  }
  console.log(P + (fi < devs.length ? "NEXT|" + fi : "DONE") + "|κλήσεις " + calls + "|" + Math.round((Date.now() - T0) / 1000) + "s");
}
async function kPart() {
  const want = String(SCOPE.field || "69611c");
  const d = (await fields()).find((x) => String(x.id).slice(-6) === want);
  if (!d) { console.log(P + "K|δεν βρέθηκε"); return; }
  const dates = [Date.now(), Date.now() - 7 * D, Date.parse("2026-12-12T12:00:00Z"), Date.parse("2026-11-25T12:00:00Z")];
  for (const ms of dates) {
    const tag = new Date(ms).toISOString().slice(0, 10);
    try {
      const B = await bundleAt(d.id, ms, 48);
      if (!B) { console.log(P + "K|" + tag + "|χωρίς πακέτο"); continue; }
      const c0 = (B.crops[0] || { ind: {} }).ind; const keys = [...new Set(Object.keys(B.sh).concat(Object.keys(c0)))]; const g = (k) => (k in c0 ? c0[k] : B.sh[k]);
      console.log(P + "K|" + tag + "|πακέτο " + String(B.t).slice(0, 16) + "|κλειδιά " + keys.length + "|" + keys.filter((k) => !/^(fir_|gdd_|infection_|pei_|case_|last_spray|spray_prot|inspection_|soilhist_|dh_|nematode_)/.test(k)).join(",").slice(0, 2400));
      const fm = keys.filter((k) => k.indexOf("fir_message_") === 0).map((k) => k.slice(12) + "=" + cut(val(g(k)), 26) + " «" + cut(g(k) && g(k).metadata && g(k).metadata.text, 150) + "»");
      for (let i = 0; i < fm.length; i += 3) console.log(P + "K|" + tag + "|FIR|" + fm.slice(i, i + 3).join(" ¦ "));
      const ot = keys.filter((k) => /^(plant_stress|irrigation_message|bpi_message|vpd|ipsi|air_|leaf_|rain|health|sensor|missing|data_|station|weather|forecast_status|diag_)/.test(k) && !/^diag_stats/.test(k)).map((k) => k + "=" + cut(val(g(k)), 40) + (g(k) && g(k).metadata && g(k).metadata.text ? " «" + cut(g(k).metadata.text, 130) + "»" : ""));
      for (let i = 0; i < ot.length; i += 4) console.log(P + "K|" + tag + "|ΑΛΛΑ|" + ot.slice(i, i + 4).join(" ¦ "));
    } catch (e) { console.log(P + "K|" + tag + "|ΣΦΑΛΜΑ " + cut(e.message, 80)); }
  }
  console.log(P + "DONE|κλήσεις " + calls);
}
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " · part=" + PART + " · from=" + FROM);
  if (PART === "k") return kPart();
  return sPart();
})().catch((e) => console.log(P + "FATAL|" + (e && e.message ? e.message : e)));
