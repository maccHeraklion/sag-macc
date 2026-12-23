// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 23/12/2026 · T-CALCHECK-01
// Ερώτηση Μιχάλη: «για τους αγρούς που έχουμε δηλώσεις στο ημερολόγιο (π.χ. θερμοκήπιο ντομάτας) δες αν όσα προβλέψαμε
// σε ασθένειες και άρδευση επιβεβαιώνονται από την πρακτική στο χωράφι, και αν χρειάζονται αλλαγές σε όρια».
// Για κάθε δήλωση αγρότη (field_calendar, spray_declaration, inspection_declaration μαζί με «Βρήκα προσβολή» / «Πότισα»)
// διαβάζει το field_bundle που ΙΣΧΥΕ τότε: 14, 7, 3, 1 ημέρες πριν, την ημέρα του γεγονότος και 3, 7 ημέρες μετά.
// Τυπώνει: έκδοση πυρήνα, επίπεδο κινδύνου για τα παθογόνα της δήλωσης και για όσα ήταν Υψηλός/Σοβαρός, και τη
// σύσταση άρδευσης (μήνυμα, λίτρα, καταπόνηση). Πολιτική 6aa2e0cf. Δεν γράφει τίποτα. Χωρίς ονόματα αγρών (6 ψηφία id).
// Scope: {"part":"ev"} = λίστα γεγονότων · {"part":"cmp","from":0,"to":14} = σύγκριση για τα γεγονότα from..to.
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "CC|", D = 864e5;
let SCOPE = {}; try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); SCOPE = (Array.isArray(sc) ? sc[0] : sc) || {}; } catch (e) { SCOPE = {}; }
const PART = String(SCOPE.part || "ev"), FROM = Number(SCOPE.from) >= 0 ? Number(SCOPE.from) : 0, TO = Number(SCOPE.to) >= 0 ? Number(SCOPE.to) : 9999;
const PATH = ["plasmopara_viticola", "erysiphe_necator", "phytophthora_infestans", "botrytis_cinerea", "venturia_inaequalis", "taphrina_deformans", "colletotrichum_oleae", "spilocaea_oleagina", "alternaria_solani", "podosphaera_xanthii", "oidium_farinosum", "phytophthora_niederhauserii", "neopestalotiopsis_clavispora", "phytophthora_pythium_root_rot_herbs", "pseudocercospora_cladosporioides", "monilinia_spp", "leveillula_taurica", "peronospora_destructor", "pseudoperonospora_cubensis", "cercospora_beticola", "podosphaera_aphanis", "alternaria_dauci", "brassica_downy_mildew", "brassica_alternaria", "alternaria_alternata_citrus_abs", "zymoseptoria_tritici", "fusarium_graminearum", "puccinia_striiformis", "puccinia_menthae", "blumeria_graminis", "phytophthora_citrophthora", "colletotrichum_gloeosporioides", "plasmopara_halstedii", "colletotrichum_acutatum", "phomopsis_viticola", "cerotelium_fici", "botryosphaeria_panicle_shoot_blight", "septoria_pistaciarum", "cryphonectria_parasitica", "phytophthora_xcambivora", "fusarium_spp_corm_rot", "podosphaera_mors_uvae", "gloeosporidiella_ribis", "pseudoidium_ceratoniae", "pseudocercospora_ceratoniae", "pestalotiopsis_uvicola", "verticillium_dahliae", "phytophthora_capsici", "rhizoctonia_solani", "sclerotinia_sclerotiorum", "bactrocera_oleae", "prays_oleae", "palpita_unionalis", "tuta_absoluta", "myzus_persicae", "ceratitis_capitata", "bemisia_tabaci", "rhynchites_cribripennis", "rhopalosiphum_padi", "sitobion_avenae", "lobesia_botrana", "cydia_pomonella", "thrips_tabaci", "phyllocnistis_citrella", "euphyllura_phillyreae", "saissetia_oleae", "parlatoria_oleae", "phthorimaea_operculella", "leptinotarsa_decemlineata", "tetranychus_urticae", "panonychus_ulmi", "panonychus_citri", "xanthomonas_arboricola_pv_juglandis", "pseudomonas_savastanoi", "erwinia_amylovora", "meloidogyne_incognita", "asymmetrasca_decedens", "empoasca_decipiens", "colletotrichum_orbiculare", "colletotrichum_coccodes"];
const PRE = ["infection_hours_counter_max_", "infection_hours_counter_", "nematode_dd_accumulated_", "nematode_generation_index_", "dh_accumulated_", "gdd_accumulated_", "gdd_daily_", "gdd_hourly_", "fir_message_", "fir_", "pei_", "case_", "last_spray_", "spray_protection_end_", "inspection_clean_", "soilhist_", "gdd_seeded_"];
const dec = (k) => { if (!/^[a-z][0-9][0-9]$/.test(k)) return k; const p = PRE[k.charCodeAt(0) - 97], n = PATH[Number(k.slice(1))]; return p && n ? p + n : k; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let calls = 0;
async function get(p) {
  for (let k = 0; k < 3; k++) {
    await sleep(80); calls++;
    const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
    if (r.status === 429) { await sleep(15000); continue; }
    const j = await r.json().catch(() => ({}));
    if (j.status) return j.result;
    if (k === 2) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
    await sleep(1500);
  }
}
const cut = (s, n) => { s = String(s == null ? "" : s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; };
const val = (x) => (x && typeof x === "object" && "value" in x ? x.value : x);
const sp = (k) => String(k).replace(/^([a-z])[a-z]*_/, "$1.").slice(0, 22);
function cfg(dev) {
  try {
    const c = (dev.tags || []).find((t) => t.key === "configuration"); const j = c ? JSON.parse(c.value) : null;
    if (!j) return "χωρίς ρύθμιση";
    const a = Array.isArray(j.crops) && j.crops.length ? j.crops : [j];
    return a.map((x) => x.cultivation_type || "?").join("+") + (j.covered_cultivation ? " (καλυμμένη)" : "");
  } catch (e) { return "ρύθμιση μη αναγνώσιμη"; }
}
function parse(x) { let v = x.value; if (typeof v === "string" && /^[\[{]/.test(v)) { try { v = JSON.parse(v); } catch (e) {} } return v; }
function evOf(v, x) {
  const m = x.metadata || {}, pl = parse(x);
  const o = { v, reg: Date.parse(x.time), paths: [], kind: "", txt: "" };
  if (v === "field_calendar") {
    o.t = Date.parse(m.datetimeISO || x.time); o.kind = "ημερολόγιο";
    o.txt = [m.issueText && "Π:" + cut(m.issueText, 90), m.actionText && "Ε:" + cut(m.actionText, 90), m.productText && "Σ:" + cut(m.productText, 50), m.otherText && "Α:" + cut(m.otherText, 80), m.notes && "Ν:" + cut(m.notes, 100)].filter(Boolean).join(" ") || cut(x.value, 120);
  } else if (pl && typeof pl === "object") {
    const tg = (pl.target_pathogens || pl.targets || pl.pathogens || []).filter((s) => typeof s === "string");
    if (v === "spray_declaration") { o.t = Date.parse(pl.spray_date || pl.date || x.time); o.kind = "ψεκασμός"; o.paths = tg; o.txt = "σκ:" + cut(pl.product_name || pl.product || pl.pesticide_key || "—", 40) + " προστ:" + (pl.protection_days ?? "—") + "ημ"; }
    else if (pl.result === "found") { o.t = Date.parse(x.time); o.kind = "ΒΡΗΚΑ"; o.paths = (pl.found_pathogens || []).filter((s) => typeof s === "string"); o.txt = "έκταση:" + (pl.level || "—"); }
    else if (pl.result === "irrigated") { o.t = Date.parse(pl.irrigation_date ? pl.irrigation_date + "T10:00:00Z" : x.time); o.kind = "ΠΟΤΙΣΑ"; o.txt = "ώρες:" + (pl.hours ?? "—") + " λίτρα:" + (pl.liters ?? "—"); }
    else { o.t = Date.parse(pl.date || x.time); o.kind = "επιθεώρηση-καθαρό"; o.paths = tg; o.txt = pl.note ? cut(pl.note, 60) : ""; }
  } else { o.t = Date.parse(x.time); o.kind = v; o.txt = cut(pl, 100); }
  if (!Number.isFinite(o.t)) o.t = o.reg;
  return o;
}
async function bundleAt(id, ms) {
  const r = await get(`/device/${id}/data?variables[]=field_bundle&qty=1&end_date=${encodeURIComponent(new Date(ms).toISOString())}`);
  const b = r && r[0];
  if (!b || !b.metadata || !b.metadata.data) return null;
  if (ms - Date.parse(b.time) > 2 * D) return { stale: Math.round((ms - Date.parse(b.time)) / D) };
  const o = JSON.parse(zlib.inflateRawSync(Buffer.from(String(b.metadata.data), "base64")).toString("utf8"));
  const sh = {}; for (const k in o.shared || {}) sh[dec(k)] = o.shared[k];
  const crops = (o.crops || []).map((c) => { const ind = {}; for (const k in c.indicators || {}) ind[dec(k)] = c.indicators[k]; return { id: String(c.id || ""), ind }; });
  return { t: b.time, ver: String(val(sh.kernel_version) || "—").slice(0, 8), sh, crops };
}
function describe(B, ev) {
  if (!B) return "χωρίς πακέτο";
  if (B.stale) return "χωρίς πακέτο (τελευταίο " + B.stale + " ημ. πριν)";
  const out = [];
  for (const c of B.crops) {
    const g = (k) => (k in c.ind ? c.ind[k] : B.sh[k]);
    const parts = [];
    const seen = new Set();
    for (const p of ev.paths) { const m = g("fir_message_" + p); seen.add(p); parts.push("★" + sp(p) + "=" + (m ? cut(val(m), 9) : "—") + (g("fir_" + p) != null ? "/" + val(g("fir_" + p)) : "")); }
    const hi = [], mid = [];
    const keys = new Set(Object.keys(c.ind).concat(Object.keys(B.sh)));
    for (const k of keys) {
      if (k.indexOf("fir_message_") !== 0) continue; const p = k.slice(12); if (seen.has(p)) continue;
      const lv = String(val(g(k)) || "");
      if (/Σοβαρ/.test(lv)) hi.push("Σ:" + sp(p)); else if (/Υψηλ/.test(lv)) hi.push("Υ:" + sp(p)); else if (/Μέτρι/.test(lv)) mid.push(sp(p));
    }
    if (hi.length) parts.push(hi.join(","));
    if (mid.length) parts.push("μέτριος×" + mid.length + (ev.v === "field_calendar" ? ":" + mid.slice(0, 6).join(",") : ""));
    const im = val(g("irrigation_message")), L = val(g("grossIrrigationLiters")), ps = val(g("plant_stress"));
    parts.push("άρδ=" + cut(im == null ? "—" : im, 34) + " L=" + (L == null ? "—" : L) + " καταπ=" + cut(ps == null ? "—" : ps, 18));
    out.push("[" + (c.id.split(":")[1] || c.id) + "] " + parts.join(" · "));
  }
  return B.ver + " " + out.join(" ‖ ");
}
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " · part=" + PART + " · " + FROM + ".." + TO);
  let devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  devs.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const EV = [];
  for (const d of devs) {
    for (const v of ["field_calendar", "spray_declaration", "inspection_declaration"]) {
      let a = [];
      try { a = await get(`/device/${d.id}/data?variable=${v}&qty=500&ordination=descending`); } catch (e) { continue; }
      const map = new Map();
      for (const x of a || []) {
        if (typeof x.value === "string" && x.value === "init") continue;
        const e = evOf(v, x); const key = new Date(e.t).toISOString().slice(0, 10) + "|" + e.kind + "|" + e.paths.join(",") + "|" + e.txt;
        const o = map.get(key); if (o) { o.n++; o.reg = Math.min(o.reg, e.reg); } else { e.n = 1; e.f = d; map.set(key, e); }
      }
      for (const e of map.values()) EV.push(e);
    }
  }
  EV.sort((a, b) => (a.f.id === b.f.id ? a.t - b.t : String(a.f.id).localeCompare(String(b.f.id))));
  console.log(P + "αγροί " + devs.length + " · γεγονότα (μετά τη σύμπτυξη διπλών) " + EV.length + " · σε " + new Set(EV.map((e) => e.f.id)).size + " αγρούς");
  for (let i = 0; i < EV.length; i++) {
    if (i < FROM || i > TO) continue;
    const e = EV[i];
    const head = "E" + i + "|" + String(e.f.id).slice(-6) + "|" + cfg(e.f) + "|" + e.kind + "|" + new Date(e.t).toISOString().slice(0, 16) + (e.n > 1 ? " ×" + e.n : "") + "|" + (e.paths.length ? e.paths.join(",") + " " : "") + e.txt;
    if (PART !== "cmp") { console.log(P + head); continue; }
    const lines = [head];
    for (const off of [-14, -7, -3, -1, 0, 3, 7]) {
      const ms = e.t + off * D + (off === 0 ? 0 : 0);
      if (ms > Date.now()) { continue; }
      let s; try { s = describe(await bundleAt(e.f.id, ms), e); } catch (err) { s = "ΣΦΑΛΜΑ " + cut(err.message, 60); }
      lines.push("  " + (off > 0 ? "+" : "") + off + "ημ: " + s);
    }
    console.log(P + lines.join("\n"));
  }
  console.log(P + "=== ΤΕΛΟΣ · κλήσεις " + calls);
})().catch((e) => console.log(P + "FATAL|" + (e && e.message ? e.message : e)));
