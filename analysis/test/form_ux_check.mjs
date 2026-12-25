// Ελεγκτής T-FORMUX-01: η νέα διάταξη της φόρμας ρυθμίσεων δεν χάνει πεδίο, δεν αφήνει αναφορά χωρίς στοιχείο, και οι έξι ενότητες συνδέονται με το μενού.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const F = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../../custom_html_files/configuration.html"), "utf8");
if (!F.includes("T-FORMUX-01")) { console.log("form_ux_check: παλιά διάταξη · ΕΠΙΤΥΧΙΑ"); process.exit(0); }
const SEC = ["field", "crops", "soil", "water", "zones", "hist"], IN = { field: ["map", "coordinates", "area", "total_plants", "elevation_m", "covered_cultivation", "cover_transmissivity_pct"], crops: ["cropsList", "btnAddCrop"],
  soil: ["soil_type", "stone_fraction_pct", "soil_depth_count", "soil_depth_port", "sensorShallow_depth_cm", "sensor_deep_depth_cm"], water: ["irrigation_system", "water_quality", "has_water_meter", "irrig_emitter_lph", "irrig_emitter_spacing_m", "irrig_row_spacing_m", "irrig_fw_pct", "irrig_efficiency_pct", "water_ecw_dsm", "water_ecw_measured_on", "fert_ecw_dsm", "fert_ecw_measured_on"],
  zones: ["zonesList", "btnAddZone"], hist: ["nem_found_3yr", "nem_lab_result", "nem_lab_date", "fld_wound_pruning", "fld_wound_hail", "fld_wound_frost"] };
function run(s) {
  const f = [], ok = (c, m) => { if (!c) f.push(m); }, all = [...s.matchAll(/\bid="([\w-]+)"/g)].map((m) => m[1]), n = (i) => all.filter((x) => x === i).length;
  for (const r of new Set([...s.matchAll(/(?:\$|getElementById)\('([\w-]+)'\)/g)].map((m) => m[1]))) ok(n(r) >= 1, "αναφορά χωρίς στοιχείο: " + r);
  for (const k of SEC) {
    const i = s.indexOf(`<section class="panel" id="p_${k}"`), j = s.indexOf("</section>", i); if (i < 0) { ok(0, "λείπει ενότητα " + k); continue; }
    const p = s.slice(i, j); for (const id of IN[k]) { ok(n(id) === 1, `πεδίο ${id}: ${n(id)} φορές`); ok(p.includes(`id="${id}"`), `πεδίο ${id} εκτός ενότητας ${k}`); } ok(s.includes(`data-step="${k}"`), "μενού χωρίς " + k);
  }
  ok(s.includes("_uxOrder = ['" + SEC.join("','") + "']"), "σειρά ενοτήτων"); ok((s.match(/<section class="panel"/g) || []).length === 6, "έξι ενότητες");
  ok(n("btnSave") === 1 && n("saveMsg") === 1 && s.indexOf('id="saveMsg"') < s.indexOf('id="btnSave"'), "μήνυμα πάνω από το κουμπί"); ok(/_uxSaid = true/.test(s), "μήνυμα στην καταχώριση");
  ok(s.includes("e.className === 'muted' && !e.id && ") && s.includes("e.hidden = !e.hidden"), "επεξηγήσεις με «?»: μόνο σταθερές, και ανοίγουν"); ok((s.match(/b\.type = 'button'; b\.className = 'q'/g) || []).length === 1, "το «?» δεν υποβάλλει φόρμα");
  return f;
}
const r = run(F); if (r.length) { console.log("ΑΠΟΤΥΧΙΑ\n  " + r.join("\n  ")); process.exit(1); } console.log("form_ux_check: ΟΚ");
const M = [["χάθηκε πεδίο", 'id="soil_type"', 'id="soil_typ"'], ["διπλό πεδίο", 'id="water_quality"', 'id="water_quality" data-x id="area"'], ["λάθος ενότητα", 'id="p_hist"', 'id="p_hist2"'], ["μενού", 'data-step="zones"', 'data-step="zone"'], ["σειρά", "_uxOrder = ['field','crops'", "_uxOrder = ['crops','field'"], ["μήνυμα αποθήκευσης", 'id="saveMsg"', 'id="sMsg"'], ["κρύβει σημειώσεις που γράφει ο κώδικας", "=== 'muted' && !e.id && ", "=== 'muted' && "], ["το «?» δεν ανοίγει", "e.hidden = !e.hidden", "e.hidden = true"], ["σύνδεση κουμπιού", "_uxSaid = true", "_uxSaid = false"]];
let k = 0; for (const [n, a, b] of M) { if (!F.includes(a)) { console.log("  ΔΕΝ ΕΦΑΡΜΟΣΤΗΚΕ " + n); continue; } if (run(F.replace(a, () => b)).length) k++; else console.log("  ΕΠΕΖΗΣΕ " + n); }
console.log(`ΜΕΤΑΛΛΑΞΕΙΣ ${k}/${M.length}`); process.exit(k === M.length ? 0 : 1);
