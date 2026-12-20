# -*- coding: utf-8 -*-
# Patcher v50.198 (20/12/2026): T-DORMANT-IRR-01 + T-ALERT-EPISODE-01 στον πυρήνα analysis/runPerTich.js.
# Όλα-ή-τίποτα: κάθε άγκυρα πρέπει να βρεθεί ΑΚΡΙΒΩΣ μία φορά. Ο πυρήνας μένει καθαρό CRLF, χωρίς BOM.
# Χρήση: python deploy/patchers/patch_v50198_dormancy_alert_episode.py   (από τη ρίζα του αποθετηρίου)
import io, sys
P = "analysis/runPerTich.js"
raw = io.open(P, "rb").read()
assert not raw.startswith(b"\xef\xbb\xbf"), "BOM"
src = raw.decode("utf-8")
assert src.count("\r\n") == src.count("\n") and src.count("\r") == src.count("\n"), "όχι καθαρό CRLF"
s = src.replace("\r\n", "\n")
assert "v50.198" not in s.split("\n")[7], "ήδη εφαρμοσμένο"

def sub(a, b, label):
    global s
    n = s.count(a)
    assert n == 1, "%s: βρέθηκε %d φορές" % (label, n)
    s = s.replace(a, b)

# 1 · έκδοση
sub("const SAG_KERNEL_VERSION = 'v50.197 · 2026-12-10';   // T-RAIN-STEP-01 (",
    "const SAG_KERNEL_VERSION = 'v50.198 · 2026-12-20';   // T-DORMANT-IRR-01 (φυλλοβόλα σε χειμερινό λήθαργο στο ύπαιθρο: η άρδευση δεν βγάζει δόση ούτε ημερήσια ειδοποίηση και η κάρτα καταπόνησης λέει «Λήθαργος»· ο δείκτης IPSI, το BPI και οι ασθένειες αμετάβλητα) · T-ALERT-EPISODE-01 (ειδοποιήσεις κινδύνου και οργάνου: μία ανά ασθένεια/όργανο ανά επεισόδιο — νέα μόνο αν δεν ήταν παρόν τις τελευταίες 7 ημέρες, όχι σε κάθε αλλαγή του συνόλου) · T-RAIN-STEP-01 (",
    "έκδοση")

# 2 · σταθερές και βοηθητικές
A2 = "const _SAG_X_START = 'Πότισμα όταν η υγρασία πέσει σε αυτό το ποσοστό.';\n"
B2 = A2 + r"""// ── T-DORMANT-IRR-01 (v50.198 · 20/12/2026) · ΦΥΛΛΟΒΟΛΑ ΣΕ ΧΕΙΜΕΡΙΝΟ ΛΗΘΑΡΓΟ ──
// ΜΕΤΡΗΜΕΝΟ 19–20/12 (T-FEEDBACK-01): οι αγροί καστανιάς πήραν 39 ειδοποιήσεις «Πότισμα σήμερα» τον Δεκέμβριο
// (διάμεσος 45.882 λίτρα) με το δέντρο χωρίς φύλλα. Αιτία: το στάδιο βγαίνει από τις βαθμοημέρες της χρονιάς,
// που μηδενίζουν την 1η Ιανουαρίου — τον Δεκέμβριο η καστανιά είναι ακόμη «συγκομιδή» (Kc 0,60) και το
// ισοζύγιο νερού ζητά δόση. Δέντρο χωρίς φύλλα δεν διαπνέει: η δόση άρδευσης δεν έχει νόημα.
// ΚΑΝΟΝΑΣ: φυλλοβόλο στο ύπαιθρο μέσα στο παράθυρο λήθαργου → λίτρα 0 και «Λήθαργος — δεν χρειάζεται πότισμα».
// Ο υπερκορεσμός κρατά το δικό του προστατευτικό μήνυμα. Ο δείκτης IPSI ΔΕΝ αλλάζει (τροφοδοτεί BPI/ασθένειες).
// ΠΑΡΑΘΥΡΑ [από, έως] σε μήνα·ημέρα UTC — συντηρητικά: στενότερα από την περίοδο χωρίς φύλλωμα του FAO-56
// (Πίν. 11: φυλλοβόλα οπωροφόρα από Μάρτιο, αμπέλι και καρυδιά από Απρίλιο) και με τέλος πριν από την
// πρωιμότερη άνθηση στην Κρήτη (αμυγδαλιά τέλη Ιανουαρίου, πυρηνόκαρπα Φεβρουάριος).
// ΟΙ ΔΗΛΩΜΕΝΕΣ «περίοδοι λήθαργου» της φόρμας ΔΕΝ διαβάζονται εδώ: στους 7 από τους 10 αγρούς καστανιάς είναι
// η προεπιλογή των 14 ημερών (π.χ. 1–15 Ιανουαρίου), όχι δήλωση παραγωγού. Θερμοκήπιο/κάλυψη: εκτός κανόνα.
const _SAG_DORMANCY_WINDOWS = {
  'nutCrops/chestnut': [1115, 315], 'nutCrops/walnut': [1115, 315], 'nutCrops/pistachio': [1115, 228],
  'nutCrops/almond': [1201, 115],
  'stoneFruits/peach': [1201, 131], 'stoneFruits/nectarine': [1201, 131], 'stoneFruits/apricot': [1201, 131],
  'stoneFruits/plum': [1201, 131], 'stoneFruits/cherry': [1201, 228],
  'pomeFruits/apple': [1201, 228],
  'subTropicalFruits/kiwi': [1201, 228], 'subTropicalFruits/pomegranate': [1201, 228], 'subTropicalFruits/fig': [1201, 228],
  'vineCrops/wine_grapes': [1201, 228], 'vineCrops/table_grapes': [1201, 228], 'vineCrops/raisin_grapes': [1201, 228],
  'specialtyMediterranean/currants': [1201, 228],
};
const _SAG_T_DORM = 'Λήθαργος — δεν χρειάζεται πότισμα';
const _SAG_T_DORM_STRESS = 'Λήθαργος';
const _SAG_X_DORM_STRESS = 'Η καλλιέργεια είναι σε χειμερινό λήθαργο — χωρίς φύλλα δεν πιέζεται από έλλειψη νερού. '
  + 'Δεν χρειάζεται πότισμα τώρα.';
function _sagMonthDayUtc(measurements) {
  const n = measurements && measurements.now ? new Date(measurements.now) : new Date();
  const d = isNaN(n.getTime()) ? new Date() : n;
  return (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}
function _sagDormantNow(parameters, measurements) {
  if (_SAG_COVERED_ACTIVE) return null;
  const w = _SAG_DORMANCY_WINDOWS[(parameters && parameters.cultivation_type_general) + '/' + (parameters && parameters.cultivation_type)];
  if (!w) return null;
  const md = _sagMonthDayUtc(measurements);
  const inside = w[0] <= w[1] ? (md >= w[0] && md <= w[1]) : (md >= w[0] || md <= w[1]);
  return inside ? { from: w[0], to: w[1] } : null;
}
function _sagDormancyText(win) {
  const to = win ? Number(win.to) : NaN;
  const until = Number.isFinite(to) ? (to % 100) + '/' + Math.floor(to / 100) : '';
  return 'Η καλλιέργεια είναι σε χειμερινό λήθαργο: χωρίς φύλλα δεν καταναλώνει νερό, οπότε δεν βγαίνει δόση άρδευσης. '
    + 'Αν ο χειμώνας είναι άνυδρος και το χώμα μείνει στεγνό, αρκεί ένα πότισμα λίγο πριν φουσκώσουν τα μάτια.'
    + (until ? ' Ο υπολογισμός δόσης ξαναρχίζει μετά τις ' + until + '.' : '');
}
// ── T-ALERT-EPISODE-01 (v50.198 · 20/12/2026) · ΜΙΑ ΕΙΔΟΠΟΙΗΣΗ ΑΝΑ ΕΠΕΙΣΟΔΙΟ ──
// ΜΕΤΡΗΜΕΝΟ (T-FEEDBACK-01, 70 ημέρες): 762 ειδοποιήσεις κινδύνου και 341 οργάνου, έως 7 την ημέρα σε έναν αγρό.
// Ο παλιός κανόνας έγραφε νέα ειδοποίηση σε ΚΑΘΕ αλλαγή του συνόλου: μια ασθένεια που μπαινοβγαίνει στο
// «Σοβαρός» ξανάστελνε όλες τις υπόλοιπες μαζί της.
// ΤΩΡΑ: μνήμη ανά ασθένεια/όργανο με την τελευταία ημέρα (UTC) που ήταν παρόν. Ειδοποίηση ΜΟΝΟ για όσα δεν ήταν
// παρόντα τις τελευταίες _SAG_ALERT_EPISODE_GAP_D ημέρες· το κείμενο αναφέρει μόνο τα νέα. Όσο το επεισόδιο
// συνεχίζεται, καμία επανάληψη — η κάρτα στο ταμπλό δείχνει την κατάσταση.
// Αναπαραγωγή στο ιστορικό 70 ημερών (ανώτατο όριο): κίνδυνος 746 → 166, όργανο 342 → 49.
// ΜΕΤΑΒΑΣΗ: την πρώτη φορά η μνήμη σπέρνεται από την παλιά υπογραφή (risk/fault), ώστε η αλλαγή έκδοσης να
// μην ξαναστείλει τα τρέχοντα· η παλιά υπογραφή σβήνεται — ένας μηχανισμός, όχι δύο.
const _SAG_ALERT_EPISODE_GAP_D = 7;
function _sagAlertEpisode(state, mapKey, legacyKey, keys, dayNow) {
  let mp = state[mapKey];
  if (!mp || typeof mp !== 'object' || Array.isArray(mp)) {
    mp = {};
    if (typeof state[legacyKey] === 'string' && state[legacyKey]) {
      state[legacyKey].split(',').filter(Boolean).forEach((k) => { mp[k] = dayNow; });
    }
  }
  delete state[legacyKey];
  const fresh = [];
  for (const k of (Array.isArray(keys) ? keys : [])) {
    const last = Number(mp[k]);
    if (!Number.isFinite(last) || dayNow - last > _SAG_ALERT_EPISODE_GAP_D) fresh.push(k);
    mp[k] = dayNow;
  }
  for (const k of Object.keys(mp)) { if (dayNow - Number(mp[k]) > _SAG_ALERT_EPISODE_GAP_D) delete mp[k]; }
  state[mapKey] = mp;
  return fresh;
}
"""
sub(A2, B2, "σταθερές")

# 3 · πύλη στην άρδευση (πριν από το βέτο κρύου· ο υπερκορεσμός προηγείται ρητά)
A3 = "  if (_vetoType === 'COLD_PHYSIOLOGICAL_DROUGHT') {\n    return emitIrrigationState(["
B3 = """  // T-DORMANT-IRR-01 (v50.198): φυλλοβόλο σε χειμερινό λήθαργο στο ύπαιθρο — καμία δόση, καμία ημερήσια ειδοποίηση.
  // Ο υπερκορεσμός κρατά το δικό του προστατευτικό μήνυμα (ασφυξία ριζών και τον χειμώνα).
  const _dormWin = _sagDormantNow(parameters, measurements);
  if (_dormWin && _vetoType !== 'WATERLOGGING') {
    return emitIrrigationState([
      { variable: 'grossIrrigationLiters', value: 0 },
      { variable: 'irrigationDurationHours', value: 0 },
      { variable: 'irrigation_message', value: _SAG_T_DORM,
        metadata: { color: 'green', text: _sagDormancyText(_dormWin), dormancy: true } },
    ]);
  }
""" + A3
sub(A3, B3, "πύλη άρδευσης")

# 4 · κάρτα καταπόνησης: μία φωνή
A4 = '  if (stressType === "COLD_PHYSIOLOGICAL_DROUGHT") {\n    return [{ variable: \'plant_stress\', value: _SAG_T_COLD,'
B4 = """  // T-DORMANT-IRR-01 (v50.198): ΜΙΑ ΦΩΝΗ — όταν η κάρτα άρδευσης λέει «Λήθαργος», η κάρτα καταπόνησης δεν
  // λέει «Ποτίστε τώρα!». Ο αριθμός IPSI δεν αλλάζει· μόνο η ετικέτα (όπως στο T-STRESS-DUE-01).
  if (Array.isArray(irrigationVolumeParams) && irrigationVolumeParams.some(x => x
      && x.variable === 'irrigation_message' && x.metadata && x.metadata.dormancy === true)) {
    return [{ variable: 'plant_stress', value: _SAG_T_DORM_STRESS,
      metadata: { color: 'green', text: _SAG_X_DORM_STRESS }}];
  }
""" + A4
sub(A4, B4, "κάρτα καταπόνησης")

# 5 · ειδοποιήσεις: επικεφαλίδα
sub("""        // Τα πολλά push σκοτώνουν τα λίγα: dedup ΗΜΕΡΑΣ για την άρδευση,
        // dedup ΥΠΟΓΡΑΦΗΣ (σύνολο ονομάτων) για κίνδυνο/βλάβες — νέα
        // ειδοποίηση ΜΟΝΟ όταν αλλάξει το σύνολο. Γράφεται push_alert στη
""", """        // Τα πολλά push σκοτώνουν τα λίγα: dedup ΗΜΕΡΑΣ για την άρδευση,
        // ΕΠΕΙΣΟΔΙΟ ανά ασθένεια/όργανο για κίνδυνο/βλάβες (T-ALERT-EPISODE-01,
        // v50.198 — πριν: νέα σε κάθε αλλαγή του συνόλου). Γράφεται push_alert στη
""", "επικεφαλίδα ειδοποιήσεων")

# 6 · ημέρα UTC
sub("          const _today = new Date().toISOString().slice(0, 10);\n          const _all = Object.values(perCropIndicators).flat();\n",
    "          const _today = new Date().toISOString().slice(0, 10);\n          const _dayNowA = Math.floor(Date.now() / 864e5);   // T-ALERT-EPISODE-01: αριθμός ημέρας UTC\n          const _all = Object.values(perCropIndicators).flat();\n",
    "ημέρα UTC")

# 7 · κίνδυνος
sub("""          const _sevSig = _sev.join(',');
          if (_sev.length && _aState.risk !== _sevSig) {
            _aState.risk = _sevSig;
            _toSend.push({ kind: 'risk',
              text: 'Σοβαρός κίνδυνος: ' + _sev.map(k2 => _sagPathogenNameByKey(k2) || k2).join(', ')
                + ' — δείτε το ταμπλό για το παράθυρο ψεκασμού.' });
          } else if (!_sev.length && _aState.risk) { _aState.risk = ''; }
""", """          const _sevNew = _sagAlertEpisode(_aState, 'rk', 'risk', _sev, _dayNowA);   // T-ALERT-EPISODE-01
          if (_sevNew.length) {
            _toSend.push({ kind: 'risk',
              text: 'Σοβαρός κίνδυνος: ' + _sevNew.map(k2 => _sagPathogenNameByKey(k2) || k2).join(', ')
                + ' — δείτε το ταμπλό για το παράθυρο ψεκασμού.' });
          }
""", "κίνδυνος")

# 8 · όργανο
sub("""          const _kSig = _kills.join(',');
          if (_kills.length && _aState.fault !== _kSig) {
            _aState.fault = _kSig;
            _toSend.push({ kind: 'sensor',
              text: 'Όργανο εκτός λειτουργίας: ' + _kills.join(', ') + ' — χρειάζεται επιτόπιος έλεγχος.' });
          } else if (!_kills.length && _aState.fault) { _aState.fault = ''; }
""", """          const _killsNew = _sagAlertEpisode(_aState, 'fk', 'fault', _kills, _dayNowA);   // T-ALERT-EPISODE-01
          if (_killsNew.length) {
            _toSend.push({ kind: 'sensor',
              text: 'Όργανο εκτός λειτουργίας: ' + _killsNew.join(', ') + ' — χρειάζεται επιτόπιος έλεγχος.' });
          }
""", "όργανο")

out = s.replace("\n", "\r\n").encode("utf-8")
assert out.count(b"\r\n") == out.count(b"\n")
io.open(P, "wb").write(out)
print("OK · %d bytes (πριν %d)" % (len(out), len(raw)))
