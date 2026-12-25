// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 25/12/2026 · πληρότητα αρχικοποίησης αγρών (T-SETUP-AUDIT-01). Δεν γράφει τίποτα.
// Διαβάζει ΜΟΝΟ τις ετικέτες των εγγραφών αγρού (isField=yes) — καμία ανάγνωση δεδομένων. Για κάθε αγρό τυπώνει ποια
// κρίσιμα στοιχεία της αρχικής ρύθμισης λείπουν, και σύνολα. Χωρίς ονόματα, συντεταγμένες ή τιμές (6 τελευταία ψηφία).
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "SA|";
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
  return j.result;
}
const has = (v) => !(v === undefined || v === null || String(v).trim() === "");
const num = (v) => { const n = Number(String(v == null ? "" : v).replace(",", ".")); return Number.isFinite(n) ? n : NaN; };
(async () => {
  const now = new Date();
  console.log(P + "=== " + now.toISOString() + " ===");
  const devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300&fields[]=id&fields[]=tags&fields[]=last_input")) || [];
  const T = { fields: devs.length }, inc = (k) => { T[k] = (T[k] || 0) + 1; };
  const rows = [];
  for (const f of devs) {
    const s6 = String(f.id).slice(-6), tg = {};
    for (const t of (f.tags || [])) tg[t.key] = t.value;
    const miss = [], note = [];
    const purpose = has(tg.field_purpose) ? String(tg.field_purpose) : "—";
    inc("purpose:" + purpose);
    // θέση από τη δημιουργία
    const cs = String(tg.coordinates || "");
    const cm = cs.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (!has(cs)) miss.push("ετικέτα θέσης"); else if (!cm) miss.push("θέση όχι δεκαδική");
    else if (Number(cm[1]) === 35 && Number(cm[2]) === 25) miss.push("θέση = προεπιλογή δημιουργίας");
    // συνδρομή
    const se = Date.parse(String(tg.subscriptionEnd || ""));
    if (!Number.isFinite(se)) note.push("λήξη συνδρομής άκυρη"); else if (se < now.getTime()) note.push("συνδρομή ληγμένη");
    // όργανα
    let nd = 0; try { const d = JSON.parse(tg.devices || "[]"); nd = Array.isArray(d) ? d.length : Object.keys(d || {}).length; } catch (e) { nd = has(tg.devices) ? String(tg.devices).split(",").filter(Boolean).length : 0; }
    if (!nd) miss.push("κανένα όργανο");
    let c = null;
    if (!has(tg.configuration)) { miss.push("ΚΑΜΙΑ ΡΥΘΜΙΣΗ"); inc("noConfig"); }
    else { try { c = JSON.parse(tg.configuration); } catch (e) { miss.push("ρύθμιση όχι JSON"); inc("badConfig"); } }
    let cropTxt = "—";
    if (c) {
      inc("withConfig");
      const L = String(tg.configuration).length; T.maxCfg = Math.max(T.maxCfg || 0, L); if (L > 1700) note.push("ρύθμιση " + L + "/1900 χαρ.");
      const crops = Array.isArray(c.crops) ? c.crops.filter((x) => x && has(x.cultivation_type_general) && has(x.cultivation_type)) : [];
      const legacy = (!crops.length && has(c.cultivation_type_general) && has(c.cultivation_type)) ? [c] : [];
      const all = crops.length ? crops : legacy;
      if (!all.length) { miss.push("καμία καλλιέργεια"); inc("m:καλλιέργεια"); }
      const covTag = has(tg.covered_cultivation), covKey = c.covered_cultivation !== undefined;
      const cov = ["true", "ναι", "θερμοκήπιο", "θερμοκηπιο", "greenhouse", "1"].includes(String(covTag ? tg.covered_cultivation : (c.covered_cultivation == null ? "" : c.covered_cultivation)).trim().toLowerCase());
      if (cov) inc("covered");
      if (!covTag && !covKey) { miss.push("κάλυψη αδήλωτη"); inc("m:κάλυψη"); }
      let noDate = 0, oldDate = 0; const ct = [];
      for (const x of all) {
        ct.push(String(x.cultivation_type_general) + "/" + String(x.cultivation_type));
        const per = (x.periods && typeof x.periods === "object") ? x.periods : {};
        let st = null;
        for (const k of Object.keys(per)) { if (per[k] && has(per[k].start)) { st = String(per[k].start); break; } }
        if (!st) { for (const k of ["transplantation_period", "vegetative_growth_period", "flowering_period", "dormant_period"]) { if (has(c[k])) { st = String(c[k]); break; } } }
        if (!st) noDate++;
        else { const d = Date.parse(st.slice(0, 10)); if (Number.isFinite(d) && (now.getTime() - d) > 400 * 86400000) oldDate++; ct[ct.length - 1] += "@" + st.slice(0, 7); }
      }
      cropTxt = ct.join("+");
      if (all.length && noDate) { miss.push("ημερομηνία έναρξης (" + noDate + "/" + all.length + ")"); inc("m:ημερομηνία"); }
      if (oldDate) { note.push("ημερομηνία >400 ημ. (" + oldDate + ")"); inc("n:παλιά ημερομηνία"); }
      if (all.length) {
        if (!(num(c.area) > 0)) { miss.push("έκταση"); inc("m:έκταση"); }
        if (!has(c.irrigation_system)) { miss.push("σύστημα άρδευσης"); inc("m:σύστημα άρδευσης"); }
        if (!has(c.water_quality)) { miss.push("ποιότητα νερού"); inc("m:ποιότητα νερού"); }
        if (!has(c.soil_type)) { miss.push("τύπος εδάφους"); inc("m:έδαφος"); }
        if (!(num(c.water_ecw_dsm) > 0)) { miss.push("μετρημένη EC νερού"); inc("m:EC νερού"); }
        const geomF = num(c.irrig_emitter_lph) > 0 && num(c.irrig_emitter_spacing_m) > 0 && num(c.irrig_row_spacing_m) > 0;
        const geomC = all.some((x) => num(x.irrig_emitter_lph) > 0 && num(x.irrig_emitter_spacing_m) > 0);
        const fw = num(c.irrig_fw_fraction) > 0 || num(c.drip_fw_fraction) > 0;
        if (/drip|στάγδην|σταγ/i.test(String(c.irrigation_system || "")) && !geomF && !geomC && !fw) { miss.push("στοιχεία σταλακτών"); inc("m:σταλάκτες"); }
        if (!(num(c.total_plants) > 0) && !all.some((x) => num(x.plants) > 0)) { miss.push("αριθμός φυτών"); inc("m:φυτά"); }
        if (all.length > 1 && all.some((x) => !(num(x.area_m2) > 0))) { miss.push("έκταση ανά καλλιέργεια"); inc("m:έκταση ανά καλλιέργεια"); }
      }
      if (!(Number.isFinite(num(c.latitude)) && has(c.latitude)) && !has(c.latitude_deg)) { miss.push("γεωγρ. πλάτος στη ρύθμιση"); inc("m:πλάτος"); }
      if (!has(c.elevation) && !has(c.elevation_m)) { miss.push("υψόμετρο"); inc("m:υψόμετρο"); }
      if (!has(c.sensorShallow_depth_cm)) { miss.push("βάθος αισθητήρα"); inc("m:βάθος αισθητήρα"); }
      if (!has(c.soil_ref_device)) inc("n:χωρίς αισθητήρα απόφασης");
      if (cov && !has(c.cover_transmissivity)) { miss.push("διαπερατότητα καλύμματος"); inc("m:κάλυμμα φως"); }
    }
    const li = Date.parse(String(f.last_input || "")); const ageD = Number.isFinite(li) ? Math.round((now.getTime() - li) / 86400000) : null;
    rows.push({ s6, n: miss.length, line: P + "F|" + s6 + "|σκοπός " + purpose + "|" + cropTxt + "|όργανα " + nd + "|τελ. δεδομένο " + (ageD === null ? "ποτέ" : ageD + " ημ.") + "|ΛΕΙΠΟΥΝ " + miss.length + ": " + (miss.join("; ") || "—") + (note.length ? "|ΣΗΜ: " + note.join("; ") : "") });
    if (c && !miss.length) inc("complete");
  }
  rows.sort((a, b) => b.n - a.n).forEach((r) => console.log(r.line));
  console.log(P + "ΣΥΝΟΛΟ|" + JSON.stringify(T));
  console.log(P + "=== ΤΕΛΟΣ ===");
})();
