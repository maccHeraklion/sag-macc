// T-LEAFWET-CAL-01 · 25/12/2026 · ΕΚΤΟΣ ΣΥΣΤΗΜΑΤΟΣ. Ζώνη 10–15 % του αισθητήρα φύλλου: τι αλλάζει αν δεν είναι «στεγνό».
// Ο πυρήνας φορτώνεται από το analysis/runPerTich.js και αλλάζει ΜΟΝΟ το αντίγραφο στη μνήμη· το αρχείο δεν αγγίζεται.
//   15 = σημερινό · 10 = το όριο κατεβαίνει στο 10 (η ώρα μετρά ολόκληρη)
//   Α  = κλάσμα: ώρα με κάλυψη 10–15 % που ο πυρήνας έκρινε στεγνή προσθέτει (κάλυψη − 10)/5 της ώρας στον μετρητή
//   Β  = ουδέτερη: τέτοια ώρα δεν προσθέτει και δεν μηδενίζει τον μετρητή (αν θερμοκρασία και εποχή ευνοούν)
// Χρήση: node replay_band.mjs <ωριαίο.json> <crop> <covered 0|1> <οροφή RH ή 0> <key1,key2,…>
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const { replayField } = await import("file://" + path.join(here, "..", "..", "..", "test", "downy_field_replay.mjs").replace(/\\/g, "/"));
const [file, crop, cov, ceil, keys] = process.argv.slice(2);
const fx = JSON.parse(fs.readFileSync(file, "utf8"));
const src0 = fs.readFileSync(path.join(here, "..", "..", "..", "runPerTich.js"), "utf8").replace(/\r\n/g, "\n");
const sub = (s, a, b) => { if (s.split(a).length !== 2) throw new Error("όχι ακριβώς 1: " + a); return s.replace(a, b); };
const ADD = "(conditionsOk ? parseFloat((prevCount + _sagTickHours()).toFixed(1)) : 0);";
function variant(v) {
  if (v === "15") return src0;
  if (v === "10") { let s = sub(src0, "const _SAG_LWS_WET        = 15;", "const _SAG_LWS_WET        = 10;"); return sub(s, "weight: _sagClamp01((lm - 10) / 40), source: 'sensor'", "weight: _sagClamp01((lm - 5) / 40), source: 'sensor'"); }
  // Διόρθωση 25/12: μόνο η ΚΥΡΙΑ κρίση υγρού φύλλου περνά από το περιτύλιγμα. Στην πρώτη εκδοχή το περιτύλιγμα έπιανε και τον
  // έλεγχο διαφωνίας αισθητήρα–αέρα (T-LEAF-DISAGREE-01) και τον απενεργοποιούσε, άρα η Α έδινε παραπάνω αλλαγή από την πραγματική.
  let s = sub(src0, "function _sagLeafWetness(o) {", "function _sagLeafWetnessA(o) {\n  const r = _sagLeafWetness(o); const x = (o && o.leafMoisture !== null && o.leafMoisture !== undefined && o.leafMoisture !== '') ? Number(o.leafMoisture) : NaN;\n"
    + "  if (!r.wet && x > 10 && x <= 15) { const b = (x - 10) / 5; return " + (v === "A" ? "{ wet: true, weight: 0.125 * b, source: 'sensor', confidence: 'LOW', lm: r.lm, band: b }" : "Object.assign({}, r, { band: b })") + "; }\n  return r;\n}\nfunction _sagLeafWetness(o) {");
  s = sub(s, "const _lws = _sagLeafWetness({", "const _lws = _sagLeafWetnessA({");
  s = sub(s, "const leafIsWet = _lws.wet;", "const leafIsWet = _lws.wet; const __band = (typeof _lws.band === 'number') ? _lws.band : null;");
  if (v === "A") return sub(s, ADD, "(conditionsOk ? parseFloat((prevCount + _sagTickHours() * (__band === null ? 1 : __band)).toFixed(2)) : 0);");
  return sub(s, ADD, "(conditionsOk ? parseFloat((prevCount + _sagTickHours()).toFixed(1)) : ((__band !== null && needsWet && tempOk && !rainInhibit && _inSeason) ? prevCount : 0));");
}
const SEV = ["Σοβαρός κίνδυνος", "Υψηλός κίνδυνος"];
console.log("καλλιέργεια " + crop + " · καλυμμένη " + cov + " · οροφή RH " + ceil + " · ώρες " + fx.rows.length);
for (const key of keys.split(",")) {
  console.log("\n— " + key);
  console.log("  παραλλαγή | νύχτες | μετρητής ωρών: άθροισμα νυχτερινών μεγίστων · διάμεσος · μέγιστο | νύχτες με μετρητή ≥6 / ≥10 | FIR ≥0,3 / ≥0,6 | νύχτες «Υψηλός» ή «Σοβαρός» | ανά μήνα (μετρητής ≥6)");
  const base = {};
  for (const v of ["15", "10", "A", "B"]) {
    const r = replayField(variant(v), fx, { crop, key, covered: cov === "1", ceil: Number(ceil) || null, norain: true });
    const N = Object.entries(r.nights); let sum = 0, c6 = 0, c10 = 0, f3 = 0, f6 = 0, hi = 0, chg = 0; const cs = [], byM = {};
    for (const [d, x] of N) {
      sum += x.c; cs.push(x.c); if (x.c >= 6) { c6++; byM[d.slice(0, 2)] = (byM[d.slice(0, 2)] || 0) + 1; } if (x.c >= 10) c10++;
      if (x.f >= 0.3) f3++; if (x.f >= 0.6) f6++;
      const h = SEV.some((k) => x.lv[k]); if (h) hi++;
      if (v === "15") base[d] = h; else if (base[d] !== h) chg++;
    }
    cs.sort((a, b) => a - b);
    console.log("  " + v.padStart(9) + " | " + N.length + " | " + sum.toFixed(0) + " · " + cs[cs.length >> 1] + " · " + cs[cs.length - 1] + " | " + c6 + " / " + c10 + " | " + f3 + " / " + f6 + " | " + hi + (v === "15" ? "" : " (αλλάζουν " + chg + " νύχτες)") + " | " + JSON.stringify(byM));
  }
}
