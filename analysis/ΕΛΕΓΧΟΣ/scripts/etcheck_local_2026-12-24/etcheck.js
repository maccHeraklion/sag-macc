// T-ETCHECK-01 · τοπική σύγκριση ημερήσιας πτώσης υγρασίας εδάφους με τη ζήτηση νερού (τύποι του πυρήνα). Χρήση: node etcheck.js <φάκελος δεδομένων>
const fs = require("fs"), path = require("path"), E = process.argv[2];
const s = fs.readFileSync(path.join(__dirname, "../../../runPerTich.js"), "utf8").replace(/\r\n/g, "\n");
const i = s.indexOf("function calculate_ET0_Hargreaves("), j = s.indexOf("\n}\n", s.indexOf("function calculate_ET0_PM(")) + 3;
const PM = new Function(s.slice(i, j) + ";return calculate_ET0_PM")();
const rs = JSON.parse(fs.readFileSync(path.join(E, "rs.json"))).daily, RS = new Map(rs.time.map((t, k) => [t.slice(5), rs.shortwave_radiation_sum[k]]));
const doy = (d) => Math.round((Date.parse("2026-" + d) - Date.parse("2026-01-01")) / 864e5) + 1;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, med = (a) => { a = [...a].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; };
function corr(p) { if (p.length < 8) return NaN; const x = mean(p.map((q) => q[0])), y = mean(p.map((q) => q[1])); let a = 0, b = 0, c = 0; for (const [u, v] of p) { a += (u - x) * (v - y); b += (u - x) ** 2; c += (v - y) ** 2; } return a / Math.sqrt(b * c); }
const f = (x, n = 2) => (Number.isFinite(x) ? x.toFixed(n) : "-");
for (const F of ["a67124", "afec9f"]) {
  const L = fs.readFileSync(path.join(E, F + ".txt"), "utf8").split(/\r?\n/), hdr = L.find((l) => l.startsWith("ET|HDR|")).slice(7).split(";").map((h) => h.split("(")[0]);
  const R = L.filter((l) => l.startsWith("ET|R|")).flatMap((l) => l.slice(5).split(" # ")).map((r) => { const c = r.split(";"), o = { d: c[0] }; hdr.forEach((h, k) => { if (k) o[h] = c[k] === "-" ? null : c[k].split("/").map(Number); }); return o; });
  const T = hdr.find((h) => h[0] === "T"), H = hdr.find((h) => h.startsWith("RH")), M = hdr.filter((h) => h[0] === "M");
  for (const r of R) if (r[T] && r[H]) {
    const [a, b, c] = r[T], Rs = RS.get(r.d);
    r.now = PM(c, b, a, r[H][0], 0.5, NaN, doy(r.d), 35, 100); r.sat = Rs ? PM(c, b, a, r[H][0], 0.5, Rs * 0.85, doy(r.d), 35, 100) : NaN;
  }
  console.log("\n=== " + F + " ημέρες " + R.length + " · ET0 σημερινός τρόπος vs με ακτινοβολία Open-Meteo×0,85");
  for (const m of ["09", "10", "11", "12"]) { const q = R.filter((r) => r.d.startsWith(m) && Number.isFinite(r.now) && Number.isFinite(r.sat)); console.log(m, "ημ.", q.length, "ET0 τώρα", f(mean(q.map((r) => r.now))), "ακτινοβολία", f(mean(q.map((r) => r.sat))), "| " + M.map((h) => h + " πτώση/ημ " + f(med(q.filter((r) => r[h] && r[h][5] >= 20).map((r) => r[h][3]))) + " άνοδος " + f(med(q.filter((r) => r[h] && r[h][5] >= 20).map((r) => r[h][4]))) + " επίπεδο " + f(med(q.filter((r) => r[h]).map((r) => r[h][0])), 1)).join(" · ")); }
  for (const h of M) {
    const ok = R.filter((r) => r[h] && r[h][5] >= 20 && Number.isFinite(r.sat)), dry = ok.filter((r) => r[h][4] < 0.5);
    console.log(h, "όλες", ok.length, "r(ET0 τώρα)", f(corr(ok.map((r) => [r.now, r[h][3]]))), "r(ακτιν.)", f(corr(ok.map((r) => [r.sat, r[h][3]]))), "| ημέρες χωρίς πότισμα", dry.length, "r", f(corr(dry.map((r) => [r.sat, r[h][3]]))), "| πτώση/ET0 διάμεσος", f(med(ok.map((r) => r[h][3] / r.sat))), "· χωρίς πότισμα", f(med(dry.map((r) => r[h][3] / r.sat))), "| σχεδόν ακίνητη (πτώση+άνοδος<0,3)", ok.filter((r) => r[h][3] + r[h][4] < 0.3).map((r) => r.d).join(","));
  }
  if (process.argv[3]) for (const r of R) console.log(r.d, f(r.now, 1), f(r.sat, 1), M.map((h) => (r[h] || ["-"]).join("/")).join("  "));
}
