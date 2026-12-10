# T-RAIN-STEP-01 (10/12/2026, απόφαση Μιχάλη «Κάνε τη διόρθωση της βροχής στο σύστημα»).
# Ο ζωντανός parser S2120 (connector 67adaf5b, γρ. 44, ελέγχθηκε στην κονσόλα 10/12) γράφει
#   rain_height = ένταση (mm/h) × 5/60
# δηλαδή τη βροχή ΕΝΟΣ 5λέπτου, ανεξάρτητα από το πραγματικό βήμα του σταθμού. Σε σταθμούς χωρίς μετρητή που εκπέμπουν
# κάθε 10΄ (Μελίβοια 1 / 3 κ.ά.) το απλό άθροισμα έδινε τη ΜΙΣΗ βροχή. Διόρθωση στο σημείο της άθροισης (ο parser δεν
# ξέρει το βήμα): ποσότητα = άθροισμα × (βήμα / 5), βήμα = διάμεσος των 12 τελευταίων διαστημάτων, ακέραια λεπτά.
# Σταθμοί 5΄ (και 5,04΄) → ×1 ακριβώς, χωρίς καμία αλλαγή. Χαμένα πακέτα ΔΕΝ γεμίζουν (συντηρητικό, όπως πριν).
# Ίδιος κώδικας σε πυρήνα και ανάλυση βροχής (μέσα στο «ΑΝΤΙΓΡΑΦΟ ΠΥΡΗΝΑ», ταύτιση byte-byte).
# Σταθμοί με μετρητή (rain_height_acc) ΔΕΝ επηρεάζονται. Παλιές εγγραφές ΔΕΝ ξαναγράφονται (immutable).
import subprocess, sys, os

def patch(path, subs, marker):
    raw = open(path, "rb").read().decode("utf-8"); crlf = "\r\n" in raw; s = raw.replace("\r\n", "\n")
    assert marker not in s, f"{path}: ήδη εφαρμοσμένο"
    for a, b in subs:
        n = s.count(a)
        if n != 1: sys.exit(f"ΑΠΟΤΥΧΙΑ {path}: {n} εμφανίσεις του {a[:80]!r}")
        s = s.replace(a, b)
    out = s.replace("\n", "\r\n") if crlf else s
    tmp = path + ".tmp_check.js"; open(tmp, "wb").write(out.encode("utf-8"))
    r = subprocess.run(["node", "--check", tmp], capture_output=True, text=True); os.remove(tmp)
    if r.returncode: sys.exit(f"node --check {path}: " + r.stderr)
    return out

M = "T-RAIN-STEP-01"

HELPER = '''// T-RAIN-STEP-01 (10/12/2026): ο parser S2120 γράφει rain_height = ένταση(mm/h) × 5/60 — βροχή ΕΝΟΣ 5λέπτου, όποιο κι αν
// είναι το βήμα του σταθμού. Σε σταθμό που εκπέμπει κάθε 10΄ το απλό άθροισμα δίνει τη μισή βροχή. Συντελεστής = βήμα / 5,
// βήμα = διάμεσος των 12 τελευταίων διαστημάτων ως το endISO, σε ακέραια λεπτά (5,04΄ → 5 → ×1 ακριβώς). Χαμένα πακέτα
// ΔΕΝ γεμίζουν (συντηρητικό). Λιγότερα από 3 διαστήματα ή βήμα εκτός 1–30΄ → ×1 (άγνωστο βήμα = όπως πριν).
const _SAG_RATE_NOMINAL_MIN = 5;
async function _sagRateStepFactor(device, endISO) {
  try {
    const r = await device.getData({ variables: ['rain_height'], end_date: endISO, qty: 13, ordination: 'descending' });
    const T = (Array.isArray(r) ? r : []).map(x => Date.parse(x.time)).filter(Number.isFinite).sort((a, b) => a - b);
    const D = [];
    for (let i = 1; i < T.length; i++) { const d = (T[i] - T[i - 1]) / 60000; if (d > 0.5) D.push(d); }
    if (D.length < 3) return { factor: 1, stepMin: null, n: D.length };
    D.sort((a, b) => a - b);
    const med = D.length % 2 ? D[(D.length - 1) / 2] : (D[D.length / 2 - 1] + D[D.length / 2]) / 2;
    const stepMin = Math.round(med);
    if (!(stepMin >= 1 && stepMin <= 30)) return { factor: 1, stepMin: null, n: D.length };
    return { factor: stepMin / _SAG_RATE_NOMINAL_MIN, stepMin, n: D.length };
  } catch (x) { return { factor: 1, stepMin: null, n: 0 }; }
}
async function _sagRainFromCounter(device, startISO, endISO, endPt, maxLeadMin) {'''
ANCHOR = "async function _sagRainFromCounter(device, startISO, endISO, endPt, maxLeadMin) {"

# ── 1. Ανάλυση βροχής (690e3217) ──
P1 = "analysis/calculate_old_rainHeightSums.js"
o1 = patch(P1, [
  (ANCHOR, HELPER),
  (''' * Το παλαιότερο ιστορικό (εγγραφές v33) ΔΕΝ σβήνεται ούτε ξαναγράφεται.''',
   ''' * 12. ΒΗΜΑ ΣΤΑΘΜΟΥ (v34.6, 10/12/2026 · T-RAIN-STEP-01, απόφαση Μιχάλη): στους σταθμούς χωρίς μετρητή το άθροισμα του
 *     rain_height (= ένταση × 5/60) πολλαπλασιάζεται με βήμα/5 (διάμεσος 12 διαστημάτων, ακέραια λεπτά). Σταθμοί 5΄ ×1
 *     (αμετάβλητοι)· σταθμοί 10΄ (Μελίβοια 1 / 3 κ.ά.) ×2. metadata.step_min / step_factor σε κάθε εκτίμηση ρυθμού.
 *     Εγγραφές πριν από τις 10/12 ΔΕΝ ξαναγράφονται (immutable): οι παλιές εκτιμήσεις των σταθμών 10΄ είναι το μισό.
 *
 * Το παλαιότερο ιστορικό (εγγραφές v33) ΔΕΝ σβήνεται ούτε ξαναγράφεται.'''),
  ('''const RAIN_VERSION = "v34.5 · 2026-11-28";''', '''const RAIN_VERSION = "v34.6 · 2026-12-10";'''),
  ('''async function rainRateWindow(device, startISO, endISO) {''',
   '''async function rainRateWindow(device, startISO, endISO, step) {'''),
  ('''  const sum = scalarOf(await device.getData({ variables: ['rain_height'], query: 'sum', start_date: startISO, end_date: endISO }));
  if (!Number.isFinite(sum) || sum < 0) return { known: false, why: 'άκυρο άθροισμα ρυθμού' };''',
   '''  const raw = scalarOf(await device.getData({ variables: ['rain_height'], query: 'sum', start_date: startISO, end_date: endISO }));
  if (!Number.isFinite(raw) || raw < 0) return { known: false, why: 'άκυρο άθροισμα ρυθμού' };
  const f = (step && Number.isFinite(step.factor) && step.factor > 0) ? step.factor : 1;   // T-RAIN-STEP-01
  const sum = raw * f;'''),
  ('''  return { known: true, mm: r3(sum), coverage, status: 'estimate', partial: coverage < FULL_COV };''',
   '''  return { known: true, mm: r3(sum), coverage, status: 'estimate', partial: coverage < FULL_COV,
    step_min: step ? step.stepMin : null, step_factor: f };'''),
  ('''      method: res.method, calc_at: new Date().toISOString(),
    }, extra || {}),''',
   '''      method: res.method, calc_at: new Date().toISOString(),
    }, (res.step_factor != null) ? { step_min: res.step_min, step_factor: res.step_factor } : {}, extra || {}),'''),
  ('''  const lastMs = counter ? accLast.t : (rateLast ? rateLast.t : null);
  const ctx = { lastMs, accFirstMs: accFirst ? accFirst.t : null };''',
   '''  const lastMs = counter ? accLast.t : (rateLast ? rateLast.t : null);
  const step = (counter || !rateLast) ? null : await _sagRateStepFactor(device, iso(now));   // T-RAIN-STEP-01: μία φορά ανά εκτέλεση
  const ctx = { lastMs, accFirstMs: accFirst ? accFirst.t : null };'''),
  ('''    const res = counter ? await rainCounterWindow(device, iso(sMs), iso(eMs), leadMin) : await rainRateWindow(device, iso(sMs), iso(eMs));''',
   '''    const res = counter ? await rainCounterWindow(device, iso(sMs), iso(eMs), leadMin) : await rainRateWindow(device, iso(sMs), iso(eMs), step);'''),
  ('''  console.log(`[${name}] ${counter ? 'μετρητής' : 'ρυθμός (εκτίμηση)'} · ''',
   '''  console.log(`[${name}] ${counter ? 'μετρητής' : 'ρυθμός (εκτίμηση' + (step ? ', βήμα ' + (step.stepMin == null ? '?' : step.stepMin + '΄') + ' ×' + step.factor : '') + ')'} · '''),
  ('''rainCounterWindow, rainRateWindow, RAIN_VERSION };''', '''rainCounterWindow, rainRateWindow, _sagRateStepFactor, RAIN_VERSION };'''),
], M)

# ── 2. Πυρήνας runPerTich (v50.197) ──
P2 = "analysis/runPerTich.js"
o2 = patch(P2, [
  (ANCHOR, HELPER),
  ("const SAG_KERNEL_VERSION = 'v50.196 · 2026-11-27';   // ",
   "const SAG_KERNEL_VERSION = 'v50.197 · 2026-12-10';   // T-RAIN-STEP-01 (σταθμοί χωρίς μετρητή: το άθροισμα του rain_height = ένταση × 5/60 πολλαπλασιάζεται με βήμα/5 — οι σταθμοί των 10΄ έδιναν τη μισή βροχή στα 24ωρα και ωριαία αθροίσματα· σταθμοί 5΄ αμετάβλητοι) · "),
  ('''        if (_accEnd && !_accDay.ok) {
          console.log(`[${info?.name || value}] T-RAIN-ACC-01: μετρητής βροχής 24ω ΑΚΥΡΟΣ''',
   '''        // T-RAIN-STEP-01 (v50.197): χωρίς μετρητή, κάθε δείγμα rain_height αξίζει βήμα/5 πεντάλεπτα — ίδιος βοηθός με τη βροχή v34.6.
        const _rateStep = _accEnd ? null : await _sagRateStepFactor(device, now);
        if (_accEnd && !_accDay.ok) {
          console.log(`[${info?.name || value}] T-RAIN-ACC-01: μετρητής βροχής 24ω ΑΚΥΡΟΣ'''),
  ('''        } else {
          // Ίδια οροφή και στο κανονικό μονοπάτι, για συμμετρία.
          const _v = Number(totalRain[0].value);''',
   '''        } else {
          if (_rateStep && _rateStep.factor !== 1) {   // T-RAIN-STEP-01
            totalRain = [{ ...totalRain[0], value: Number(totalRain[0].value) * _rateStep.factor }];
            console.log(`[${info?.name || value}] T-RAIN-STEP-01: βήμα ${_rateStep.stepMin}΄ → βροχή 24ω ×${_rateStep.factor} = ${Number(totalRain[0].value).toFixed(2)} mm`);
          }
          // Ίδια οροφή και στο κανονικό μονοπάτι, για συμμετρία.
          const _v = Number(totalRain[0].value);'''),
  ('''            deviceData.rain_height_hourly = Math.min(60, _h1v);   // οροφή 60 mm/h''',
   '''            deviceData.rain_height_hourly = Math.min(60, _h1v * (_rateStep ? _rateStep.factor : 1));   // οροφή 60 mm/h · T-RAIN-STEP-01'''),
], M)

open(P1, "wb").write(o1.encode("utf-8"))
open(P2, "wb").write(o2.encode("utf-8"))
print("ΟΚ", M)
