// T-LEAFWET-CAL-01 · 25/12/2026 · ΕΚΤΟΣ ΣΥΣΤΗΜΑΤΟΣ. Επανάληψη των ίδιων ωριαίων δεδομένων μέσα από τον πραγματικό πυρήνα
// με όριο υγρού φύλλου 15 (σημερινό), 10 και 5. Το όριο αλλάζει ΜΟΝΟ στο αντίγραφο του κώδικα στη μνήμη· το αρχείο
// analysis/runPerTich.js δεν αγγίζεται. Μαζί μετατοπίζεται και το βάρος του κλάδου αισθητήρα, ώστε στο όριο να μένει
// 0,125 όπως σήμερα: (lm − 10)/40 → (lm − (όριο − 5))/40. Χωρίς βροχή (τα αρχεία εξαγωγής δεν έχουν βροχόμετρο).
// Χρήση: node replay_thresholds.mjs <ωριαίο.json> <crop> <covered 0|1> <οροφή RH ή 0> <key1,key2,…> [όρια π.χ. 15,10,5]
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const { replayField } = await import("file://" + path.join(here, "..", "..", "..", "test", "downy_field_replay.mjs").replace(/\\/g, "/"));
const [file, crop, cov, ceil, keys, ths] = process.argv.slice(2);
const fx = JSON.parse(fs.readFileSync(file, "utf8"));
const src0 = fs.readFileSync(path.join(here, "..", "..", "..", "runPerTich.js"), "utf8").replace(/\r\n/g, "\n");
const sub = (s, a, b) => { if (s.split(a).length !== 2) throw new Error("όχι ακριβώς 1: " + a); return s.replace(a, b); };
const month = (d) => d.slice(0, 2);
console.log("καλλιέργεια " + crop + " · καλυμμένη " + cov + " · οροφή RH " + ceil + " · ώρες " + fx.rows.length);
for (const key of keys.split(",")) {
  console.log("\n— " + key);
  console.log("  όριο | υγρές ώρες νύχτας | νύχτες ≥4 / ≥6 υγρές | πηγή: αισθητήρας / εκτίμηση αέρα / στεγνό(αισθ.) | μέγ. μετρητής ωρών (διάμεσος · μέγιστο) | νύχτες με FIR ≥0,3 / ≥0,6 | μηνύματα κάρτας (νύχτες) | υποθέσεις");
  for (const th of (ths || "15,10,5").split(",").map(Number)) {
    let src = sub(src0, "const _SAG_LWS_WET        = 15;", "const _SAG_LWS_WET        = " + th + ";");
    src = sub(src, "weight: _sagClamp01((lm - 10) / 40), source: 'sensor'", "weight: _sagClamp01((lm - " + (th - 5) + ") / 40), source: 'sensor'");
    const r = replayField(src, fx, { crop, key, covered: cov === "1", ceil: Number(ceil) || null, norain: true });
    const N = Object.entries(r.nights); let wet = 0, n4 = 0, n6 = 0, sS = 0, sA = 0, sD = 0, f3 = 0, f6 = 0; const cs = [], lv = {}, css = {}, byM = {};
    for (const [d, x] of N) {
      wet += x.wet; if (x.wet >= 4) n4++; if (x.wet >= 6) { n6++; byM[month(d)] = (byM[month(d)] || 0) + 1; }
      for (const [s, c] of Object.entries(x.src)) { if (/^Αισθητήρας φύλλου$|Αισθητήρας φύλλου \(/.test(s) && !/στεγν/i.test(s)) sS += c; else if (/Δρόσος|Σχετική/.test(s)) sA += c; else if (/στεγν/i.test(s)) sD += c; }
      cs.push(x.c); if (x.f >= 0.3) f3++; if (x.f >= 0.6) f6++;
      const top = Object.keys(x.lv); for (const k of top) lv[k] = (lv[k] || 0) + 1; if (x.cs) css[x.cs] = (css[x.cs] || 0) + 1;
    }
    cs.sort((a, b) => a - b);
    console.log("  " + String(th).padStart(4) + " | " + wet + " | " + n4 + " / " + n6 + " (από " + N.length + ") | " + sS + " / " + sA + " / " + sD + " | " + cs[cs.length >> 1] + " · " + cs[cs.length - 1]
      + " | " + f3 + " / " + f6 + " | " + JSON.stringify(lv) + " | " + JSON.stringify(css) + " | νύχτες ≥6 ανά μήνα " + JSON.stringify(byM));
    if (th === 15) console.log("       (πυρήνας " + r.version + ")");
  }
}
