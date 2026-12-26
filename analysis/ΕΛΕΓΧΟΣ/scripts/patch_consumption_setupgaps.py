# T-SETUPGAPS-01 (26/12/2026): το consumptionDaily γράφει σε κάθε αγρό και τι λείπει από τη ρύθμισή του (πεδίο g, κωδικοί).
# Οι ετικέτες των αγρών είναι ήδη φορτωμένες: ΚΑΜΙΑ νέα ανάγνωση, κανένας πυρήνας, καμία κάρτα παραγωγού.
# Χρήση: python patch_consumption_setupgaps.py <είσοδος> <έξοδος>
import sys
s = open(sys.argv[1], 'rb').read().decode('utf-8'); crlf = '\r\n' in s; s = s.replace('\r\n', '\n')
def sub(a, c):
    global s
    assert s.count(a) == 1, (s.count(a), a[:70]); s = s.replace(a, c)
assert 'T-SETUPGAPS-01' not in s
sub('const VER = "T-CONSUMPTION-02";', 'const VER = "T-CONSUMPTION-03";')
sub('// Ασφάλεια: αν η τελευταία ομάδα', '''// T-SETUPGAPS-01 (26/12/2026) — καρτέλα «Τι λείπει από κάθε αγρό» (μόνο γραφείο):
//   αγρός:   g = λίστα κωδικών για ό,τι λείπει ή είναι λάθος στη ρύθμιση, pp = 1 όταν ο αγρός είναι «μόνο μετρήσεις».
//   Από τις ετικέτες που διαβάζονται ήδη: καμία νέα ανάγνωση. Οι κανόνες ακολουθούν τον πυρήνα (setupgaps_check.mjs).
// Ασφάλεια: αν η τελευταία ομάδα''')
sub('// Αμιγής συνάρτηση (για δοκιμή): κόβει λίστα', r'''// ---------- T-SETUPGAPS-01 · τι λείπει από τη ρύθμιση ενός αγρού (αμιγές· καμία ανάγνωση) ----------
// Ποια ημερομηνία ανοίγει την καλλιεργητική περίοδο: ΠΙΣΤΟ ΑΝΤΙΓΡΑΦΟ των πινάκων του πυρήνα· ο ελεγκτής τα συγκρίνει.
const OPENER = { cerealCrops: "germination", vegetableCrops: "transplantation", vineCrops: "transplantation", olive: "dormant", stoneFruits: "dormancy", nutCrops: "dormancy",
  pomeFruits: "flowering", citrusFruits: "flowering", subTropicalFruits: "flowering", industrialCrops: "flowering", specialtyMediterranean: "flowering", ornamentalCrops: "flowering" };
const OPENER_CROP = { "vegetableCrops/garlic": "germination", "vegetableCrops/faba_bean": "germination" };
const ANNUAL = ["vegetableCrops", "cerealCrops"];
const COVERED_YES = ["true", "ναι", "θερμοκήπιο", "θερμοκηπιο", "greenhouse", "1"];
const PURPOSES = ["agronomy", "weather", "automation", "monitoring"];
function setupGaps(d, nowMs) {
  const g = [], add = (c) => { if (!g.includes(c)) g.push(c); };
  const blank = (v) => v === undefined || v === null || String(v).trim() === "" || ["null", "undefined"].includes(String(v).trim());
  const pos = (v) => !blank(v) && Number(v) > 0;
  const raw = tagOf(d, "field_purpose").toLowerCase(), purpose = PURPOSES.includes(raw) ? raw : "agronomy";
  if (purpose === "weather" || purpose === "monitoring") return { measuring: true, g };
  if (!raw) add("purpose");
  let c = null; const ct = tagOf(d, "configuration");
  if (ct) { try { c = JSON.parse(ct); } catch (_) { c = null; } }
  if (!c || typeof c !== "object" || Array.isArray(c)) { add("noconf"); return { measuring: false, g }; }
  const okCrop = (x) => x && !blank(x.cultivation_type_general) && !blank(x.cultivation_type);
  const list = Array.isArray(c.crops) && c.crops.length ? c.crops.filter(okCrop) : (okCrop(c) ? [c] : []);
  if (!list.length) add("nocrop");
  const coir = c.soil_type === "coir" || c.soil_texture_class === "coir";   // υπόστρωμα: ο πυρήνας δεν δίνει λίτρα
  if (!coir) {
    if (!pos(c.area)) add("area");
    if (blank(c.irrigation_system)) add("sys");
    if (blank(c.water_quality)) add("water");
    if (blank(c.soil_type) && blank(c.soil_texture_class)) add("soil");
    const fw = pos(c.irrig_fw_fraction) || pos(c.drip_fw_fraction);
    const eff = (x, k) => (pos(x && x[k]) || pos(c[k]));
    const geom = (list.length ? list : [null]).every((x) => eff(x, "irrig_emitter_spacing_m") && eff(x, "irrig_row_spacing_m"));
    if (c.irrigation_system === "dripIrrigation" && !fw && !geom) add("emit");
    if (!blank(c.irrigation_system) && !pos(c.irrig_application_rate_mm_h)) add("rate");
    if (list.length > 1 && list.some((x) => !pos(x.area_m2))) add("cropareas");
    const ec = Number(c.water_ecw_dsm); if (blank(c.water_ecw_dsm) || !(ec >= 0.05 && ec <= 15)) add("ecw");
    if (!pos(c.total_plants) && !list.some((x) => pos(x.plants))) add("plants");
    const sh = c.sensorShallow_depth_cm, dp = c.sensor_deep_depth_cm;
    if (Number(c.soil_depth_count) === 1) { if (!pos(sh) && !pos(dp)) add("depth"); }
    else { if (!pos(sh) || !pos(dp)) add("depth"); else if (Number(sh) >= Number(dp)) add("depthorder"); }
  }
  // Ημερομηνία: ίδια ανάγνωση με τον πυρήνα (_sagSeasonKey), δηλαδή μόνο η μία που ανοίγει την περίοδο της καλλιέργειας.
  for (const x of list) {
    const gen = String(x.cultivation_type_general), key = OPENER_CROP[gen + "/" + x.cultivation_type] || OPENER[gen]; if (!key) continue;
    const p = x.periods && x.periods[key], st = p && typeof p === "object" ? p.start : null, annual = ANNUAL.includes(gen);
    if (blank(st)) { add(annual ? "date" : "dateperennial"); continue; }
    const m = String(st).trim().match(/^(\d{4})-(\d{2})-(\d{2})/), t = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
    const real = m && Number.isFinite(t) && new Date(t).getUTCMonth() === +m[2] - 1 && new Date(t).getUTCDate() === +m[3];
    if (!real || t > nowMs + 370 * 864e5) add("baddate"); else if (annual && nowMs - t > 400 * 864e5) add("olddate");
  }
  // Κάλυψη: η ετικέτα υπερισχύει της φόρμας, όπως στον πυρήνα.
  const covTag = tagOf(d, "covered_cultivation"), cv = covTag || c.covered_cultivation;
  if (blank(cv)) add("cover"); else if (COVERED_YES.includes(String(cv).trim().toLowerCase()) && !pos(c.cover_transmissivity)) add("trans");
  // Θέση: λείπει, ή η ετικέτα της δημιουργίας απέχει από τη θέση της φόρμας.
  const la = blank(c.latitude) ? NaN : Number(c.latitude), lo = blank(c.longitude) ? NaN : Number(c.longitude);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) add("position");
  else { const cm = tagOf(d, "coordinates").match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (cm) { const dy = (Number(cm[1]) - la) * 111.2, dx = (Number(cm[2]) - lo) * 111.2 * Math.cos(la * Math.PI / 180); if (Math.sqrt(dx * dx + dy * dy) > 2) add("posdiff"); } }
  if (blank(c.elevation)) add("elev");
  return { measuring: false, g };
}

// Αμιγής συνάρτηση (για δοκιμή): κόβει λίστα''')
sub('''    fields.push(fo);
''', '''    if (!fo.sb && fo.p !== "hotel_volta") { try { const q = setupGaps(f, t0); if (q.measuring) fo.pp = 1; else fo.g = q.g; } catch (_) { fo.ge = 1; } }   // T-SETUPGAPS-01
    fields.push(fo);
''')
sub('module.exports = { chunkBySize, num, isFieldDev, eui8, cropsOf };', 'module.exports = { chunkBySize, num, isFieldDev, eui8, cropsOf, setupGaps, OPENER, OPENER_CROP, COVERED_YES, PURPOSES };')
open(sys.argv[2], 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print('OK')
