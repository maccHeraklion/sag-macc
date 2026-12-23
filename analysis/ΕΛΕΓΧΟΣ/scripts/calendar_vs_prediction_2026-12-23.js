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
// ── part "irr": τι έκανε στην πράξη ο αγρός με το νερό, χωρίς δήλωση αγρότη ─────────────────────────────────────
// Κανείς δεν έχει πατήσει «Πότισα». Η πρακτική διαβάζεται από την υγρασία ριζοστρώματος που έγραφε ο ίδιος ο πυρήνας
// στο field_bundle: 4 δείγματα την ημέρα (00, 06, 12, 18 UTC) από START. Άνοδος μεταξύ δειγμάτων = πότισμα ή βροχή.
// Δίπλα, η σύσταση που ίσχυε (κωδικός) και το κατώφλι έναρξης. Scope: {"part":"irr","from":0,"to":1,"start":"2026-07-01"}.
const IRR_FIELDS = ["b65bd1", "aab90b", "fcd3b4", "afec9f", "7fb3aa", "a67124", "a19fd0", "69611c", "71f6a0", "112a95", "34aa49"];
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k], k); } catch (e) { out[k] = { err: String(e && e.message) }; } } })); return out; }
const f1 = (x) => (Number.isFinite(Number(x)) && x !== null && x !== "" ? String(Math.round(Number(x) * 10) / 10) : "-");
const codeOf = (m) => { m = String(m == null ? "" : m); if (/ΜΗΝ ποτίζ/i.test(m)) return "X"; if (/Δεν χρειάζεται/.test(m)) return "N"; if (/Απαιτείται|^Άρδευση/.test(m)) return "A"; if (!m || /διαθέσιμ|υπολογίζεται/.test(m)) return "-"; return "?" + m.slice(0, 5); };
const stressOf = (m) => { m = String(m == null ? "" : m); if (/Πότισε τώρα/.test(m)) return "!"; if (/Προγραμμάτισε/.test(m)) return "p"; if (/Ιδανικό/.test(m)) return "i"; return "-"; };
async function irrPart() {
  const START = Date.parse((SCOPE.start || "2026-07-01") + "T00:00:00Z");
  let devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  const list = IRR_FIELDS.map((sfx) => devs.find((d) => String(d.id).slice(-6) === sfx)).filter(Boolean);
  for (let fi = 0; fi < list.length; fi++) {
    if (fi < FROM || fi > TO) continue;
    const d = list[fi], S = String(d.id).slice(-6);
    let cj = {}; try { cj = JSON.parse(((d.tags || []).find((t) => t.key === "configuration") || {}).value || "{}"); } catch (e) {}
    const ck = []; (function walk(o, pre, depth) { if (!o || typeof o !== "object" || depth > 2) return; for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === "object") { walk(v, pre + k + ".", depth + 1); continue; } if (/soil|stage|irrig|area|cover|plant|sow|depth|sensor|substrate|spacing|emitter|drip|efficien|cultivation_type$/i.test(k) && !/coord|lat|lon|name|phone|user/i.test(k)) ck.push(pre + k + "=" + cut(v, 28)); } })(cj, "", 0);
    console.log(P + "I|" + S + "|ΡΥΘΜΙΣΗ|" + ck.join(" · ").slice(0, 1500));
    try { const sc = await get(`/device/${d.id}/data?variable=soilcal_state&qty=1`); console.log(P + "I|" + S + "|SOILCAL|" + (sc && sc[0] ? String(sc[0].time).slice(0, 16) + " " + cut(typeof sc[0].value === "string" ? sc[0].value : JSON.stringify(sc[0].value), 400) + " " + cut(JSON.stringify(sc[0].metadata || {}), 300) : "δεν υπάρχει")); } catch (e) { console.log(P + "I|" + S + "|SOILCAL|ΣΦΑΛΜΑ " + cut(e.message, 60)); }
    try {
      const B = await bundleAt(d.id, Date.now());
      if (B && !B.stale) for (const c of B.crops.slice(0, 2)) {
        const g = (k) => (k in c.ind ? c.ind[k] : B.sh[k]); const o = [];
        for (const k of new Set(Object.keys(B.sh).concat(Object.keys(c.ind)))) if (/^(irrigation_|soil_moisture_rootzone|soil_depth_basis|soil_sensors|effective_rainfall|rain_|grossIrr|plant_stress|stage|kernel_version)/.test(k)) { const x = g(k); o.push(k + "=" + cut(val(x), 40) + (x && x.metadata && x.metadata.text ? " «" + cut(x.metadata.text, 230) + "»" : "")); }
        console.log(P + "I|" + S + "|ΤΩΡΑ[" + (c.id.split(":")[1] || c.id) + "]|" + o.join(" ¦ ").slice(0, 3800));
      } else console.log(P + "I|" + S + "|ΤΩΡΑ|χωρίς πρόσφατο πακέτο");
    } catch (e) { console.log(P + "I|" + S + "|ΤΩΡΑ|ΣΦΑΛΜΑ " + cut(e.message, 80)); }
    const times = []; for (let t = START; t <= Date.now(); t += 6 * 36e5) times.push(t);
    const hiDays = {}; let nb = 0;
    const rows = await pool(times, 4, async (ms) => {
      const r = await get(`/device/${d.id}/data?variables[]=field_bundle&qty=1&end_date=${encodeURIComponent(new Date(ms).toISOString())}`);
      const b = r && r[0]; if (!b || !b.metadata || !b.metadata.data || ms - Date.parse(b.time) > 6 * 36e5) return null;
      const o = JSON.parse(zlib.inflateRawSync(Buffer.from(String(b.metadata.data), "base64")).toString("utf8"));
      const sh = {}; for (const k in o.shared || {}) sh[dec(k)] = o.shared[k];
      const crops = (o.crops || []).map((c) => { const ind = {}; for (const k in c.indicators || {}) ind[dec(k)] = c.indicators[k]; return ind; });
      const c0 = crops[0] || {}; const g = (k) => (k in c0 ? c0[k] : sh[k]);
      const im = g("irrigation_message"); let M = val(g("soil_moisture_rootzone"));
      if (!Number.isFinite(Number(M)) || M === null) { const mm = /\((\d+(?:[.,]\d+)?)\s*%\)/.exec(String((im && im.metadata && im.metadata.text) || "")); M = mm ? Number(mm[1].replace(",", ".")) : NaN; }
      let rain = NaN; for (const k of ["rain_today", "rain_today_mm", "rain_24h", "rain_last_24h", "rain_last24h_mm", "effective_rainfall_mm"]) { const x = val(g(k)); if (Number.isFinite(Number(x)) && x !== null) { rain = Number(x); break; } }
      const hi = new Set();
      for (const ind of crops.concat([sh])) for (const k in ind) if (k.indexOf("fir_message_") === 0) { const lv = String(val(ind[k]) || ""); if (/Σοβαρ/.test(lv)) hi.add("S" + k.slice(12)); else if (/Υψηλ/.test(lv)) hi.add("Y" + k.slice(12)); }
      return { ms, M: Number(M), st: val(g("irrigation_start_moisture")), c: codeOf(val(im)) + stressOf(val(g("plant_stress"))), nA: crops.filter((x) => codeOf(val(x.irrigation_message)) === "A").length, nc: crops.length, L: val(g("grossIrrigationLiters")), rain, hi: [...hi], inh: val(g("irrigation_inhibited_by_rain")) ? 1 : 0 };
    });
    const byDay = new Map();
    for (let i = 0; i < times.length; i++) { const day = new Date(times[i]).toISOString().slice(0, 10); if (!byDay.has(day)) byDay.set(day, []); byDay.get(day).push(rows[i] && !rows[i].err ? rows[i] : null); if (rows[i] && !rows[i].err) nb++; }
    const out = [];
    for (const [day, a] of byDay) {
      const last = a.filter(Boolean).pop();
      if (!last) { out.push(day.slice(5) + " ·"); continue; }
      const seen = new Set(); for (const x of a) if (x) for (const h of x.hi) seen.add(h);
      for (const h of seen) { const k = h.slice(1); const o = (hiDays[k] = hiDays[k] || { S: 0, Y: 0, S2: 0, Y2: 0 }); const late = day >= "2026-11-08"; if (h[0] === "S") { o.S++; if (late) o.S2++; } else if (!seen.has("S" + k)) { o.Y++; if (late) o.Y2++; } }
      out.push(day.slice(5) + " " + a.map((x) => (x ? f1(x.M) : "·")).join("/") + " s" + f1(last.st) + " " + a.map((x) => (x ? x.c : "··")).join("") + (last.nc > 1 ? " A" + last.nA + "/" + last.nc : "") + " L" + (last.L == null ? "-" : last.L) + (Number.isFinite(last.rain) ? " r" + f1(last.rain) : "") + (last.inh ? " R" : "") + " h" + seen.size);
    }
    console.log(P + "I|" + S + "|ΣΕΙΡΑ|ημέρες " + byDay.size + " · πακέτα " + nb + "/" + times.length + " · μορφή: ΜΜ-ΗΗ υγρασία 00/06/12/18 UTC · s=κατώφλι έναρξης · κωδικοί ανά δείγμα (N όχι, A ναι, X μην ποτίζετε, - άγνωστο · ! πότισε τώρα, p προγραμμάτισε, i ιδανικό) · L λίτρα · r βροχή · h πλήθος Υψηλός/Σοβαρός");
    for (let i = 0; i < out.length; i += 5) console.log(P + "S|" + S + "|" + out.slice(i, i + 5).join(" ‖ "));
    console.log(P + "I|" + S + "|ΗΜΕΡΕΣ_ΚΙΝΔΥΝΟΥ(Σοβαρός/Υψηλός)|" + Object.keys(hiDays).sort((x, y) => hiDays[y].S + hiDays[y].Y - hiDays[x].S - hiDays[x].Y).map((k) => k + "=" + hiDays[k].S + "/" + hiDays[k].Y + "(από 8/11: " + hiDays[k].S2 + "/" + hiDays[k].Y2 + ")").join(" · "));
  }
  console.log(P + "=== ΤΕΛΟΣ · κλήσεις " + calls);
}
// ── part "x": τι έχει μάθει η αυτόματη βαθμονόμηση εδάφους (soilcal_state) σε 7 ημερομηνίες + πλήρεις σημειώσεις ημερολογίου ──
async function xPart() {
  let devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  const list = IRR_FIELDS.map((sfx) => devs.find((d) => String(d.id).slice(-6) === sfx)).filter(Boolean);
  const dates = ["2026-09-01", "2026-10-01", "2026-11-01", "2026-11-24", "2026-12-01", "2026-12-06"].map((d) => Date.parse(d + "T03:00:00Z")).concat([Date.now()]);
  for (const d of list) {
    const S = String(d.id).slice(-6);
    for (const ms of dates) {
      try {
        const B = await bundleAt(d.id, ms);
        if (!B || B.stale) { console.log(P + "X|" + S + "|" + new Date(ms).toISOString().slice(0, 10) + "|χωρίς πακέτο"); continue; }
        const c0 = (B.crops[0] || { ind: {} }).ind; const g = (k) => (k in c0 ? c0[k] : B.sh[k]);
        const o = []; for (const k of new Set(Object.keys(B.sh).concat(Object.keys(c0)))) if (/^(soil_moisture|soil_sensors|soil_depth_divergence|irrigation_sensor_fault|irrigation_warning|irrigation_dose_basis|stage$|growth_stage|phenolog)/.test(k)) { const xv = g(k); const tx = xv && xv.metadata && xv.metadata.text ? " «" + cut(xv.metadata.text, 150) + "»" : ""; if (val(xv) !== "" && val(xv) != null) o.push(k + "=" + cut(val(xv), 60) + tx); }
        console.log(P + "X|" + S + "|" + new Date(ms).toISOString().slice(0, 10) + "|" + B.ver + "|soilcal=" + cut(val(B.sh.soilcal_state) || "—", 330) + "|start=" + f1(val(g("irrigation_start_moisture"))) + "|" + o.join(" ¦ ").slice(0, 1500));
      } catch (e) { console.log(P + "X|" + S + "|ΣΦΑΛΜΑ " + cut(e.message, 80)); }
    }
    try { const a = await get(`/device/${d.id}/data?variable=field_calendar&qty=60&ordination=descending`); for (const r of a || []) { const m = r.metadata || {}; const t = [m.issueText, m.actionText, m.productText, m.otherText, m.notes].filter(Boolean).join(" | "); if (t.length > 80) console.log(P + "N|" + S + "|" + String(m.datetimeISO || r.time).slice(0, 16) + "|" + cut(t, 1200)); } } catch (e) {}
  }
  console.log(P + "=== ΤΕΛΟΣ · κλήσεις " + calls);
}
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " · part=" + PART + " · " + FROM + ".." + TO);
  if (PART === "irr") return irrPart();
  if (PART === "x") return xPart();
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
