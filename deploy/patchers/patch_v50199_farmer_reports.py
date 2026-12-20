# -*- coding: utf-8 -*-
# Patcher v50.199 (20/12/2026): T-FARMER-REPORT-01 στον πυρήνα analysis/runPerTich.js.
# Κουμπιά widget «Βρήκα προσβολή» και «Πότισα»: ο πυρήνας τα γράφει στο ημερολόγιο του αγρού (field_journal)
# ΜΟΝΟ ως καταγραφή — καμία επίδραση σε κινδύνους, υποθέσεις ή άρδευση. Αναιρούνται όπως ψεκασμός/επιθεώρηση.
# Όλα-ή-τίποτα: κάθε άγκυρα ΑΚΡΙΒΩΣ μία φορά. Ο πυρήνας μένει καθαρό CRLF, χωρίς BOM.
# Χρήση: python deploy/patchers/patch_v50199_farmer_reports.py   (από τη ρίζα του αποθετηρίου)
import io
P = "analysis/runPerTich.js"
raw = io.open(P, "rb").read()
assert not raw.startswith(b"\xef\xbb\xbf"), "BOM"
src = raw.decode("utf-8")
assert src.count("\r\n") == src.count("\n") and src.count("\r") == src.count("\n"), "όχι καθαρό CRLF"
s = src.replace("\r\n", "\n")
assert "v50.199" not in s.split("\n")[7], "ήδη εφαρμοσμένο"

def sub(a, b, label):
    global s
    n = s.count(a)
    assert n == 1, "%s: βρέθηκε %d φορές" % (label, n)
    s = s.replace(a, b)

# 1 · έκδοση
sub("const SAG_KERNEL_VERSION = 'v50.198 · 2026-12-20';   // T-DORMANT-IRR-01 (",
    "const SAG_KERNEL_VERSION = 'v50.199 · 2026-12-20';   // T-FARMER-REPORT-01 (κουμπιά «Βρήκα προσβολή» και «Πότισα»: καταγράφονται στο ημερολόγιο του αγρού, χωρίς επίδραση στους υπολογισμούς) · T-DORMANT-IRR-01 (",
    "έκδοση")

# 2 · καθαρή συνάρτηση ανάγνωσης
A2 = "const _SAG_UNDO_MAX_D = 7;\n"
B2 = A2 + r"""// ── T-FARMER-REPORT-01 (v50.199 · 20/12/2026) · «Βρήκα προσβολή» και «Πότισα» ───────────────────────
// Ο έλεγχος T-FEEDBACK-01 (19–20/12) έδειξε ότι ο αγρότης μπορούσε να πει μόνο «ψέκασα» ή «επιθεώρησα,
// καθαρό». Τα δύο νέα κουμπιά του widget στέλνουν από το ΙΔΙΟ κανάλι inspection_declaration (ρυθμισμένο σε
// όλα τα ταμπλό, δοκιμασμένη αποστολή) με result 'found' ή 'irrigated' και ΧΩΡΙΣ target_pathogens: ένας
// παλαιότερος πυρήνας τα προσπερνά («δήλωση χωρίς παθογόνα-στόχους»), άρα ποτέ δεν διαβάζονται ως «καθαρό».
// ΜΟΝΟ ΚΑΤΑΓΡΑΦΗ: γραμμή στο field_journal (k 'f' ή 'w') — κανένας κίνδυνος, υπόθεση, μετρητής ή δόση δεν
// αλλάζει. Σκοπός: να μαζευτούν παρατηρήσεις αγρού για σύγκριση με τις εκτιμήσεις. Επιστρέφει null αν το
// φορτίο δεν είναι τέτοια αναφορά, {skip: λόγος} αν είναι αλλά άκυρη, αλλιώς {j: γραμμή ημερολογίου}.
function _sagParseFarmerReport(variable, pl, tMs, nowMs) {
  if (variable !== 'inspection_declaration' || !pl || typeof pl !== 'object') return null;
  const res = pl.result;
  if (res !== 'found' && res !== 'irrigated') return null;
  const t = Math.floor(Number(tMs) / 60000);
  if (!Number.isFinite(t) || t <= 0) return { skip: 'χωρίς ώρα' };
  if (res === 'found') {
    const raw = Array.isArray(pl.found_pathogens) ? pl.found_pathogens : [];
    const g = raw.filter(x => typeof x === 'string' && x.length <= 64 && _sagKnownPathogenKeySet().has(x)).slice(0, 4);
    if (!g.length) return { skip: 'άγνωστο ή κανένα παθογόνο' };
    return { j: { t: t, k: 'f', g: g, l: pl.level === 'many' ? 'many' : 'few' } };
  }
  const j = { t: t, k: 'w' };
  const h = Number(pl.hours);
  if (pl.hours !== undefined && pl.hours !== null && pl.hours !== '' && Number.isFinite(h) && h > 0 && h <= 48) {
    j.h = Math.round(h * 10) / 10;
  }
  const L = Number(pl.liters);
  if (pl.liters !== undefined && pl.liters !== null && pl.liters !== '' && Number.isFinite(L) && L > 0 && L <= 1e7) {
    j.L = Math.round(L);
  }
  const d = String(pl.irrigation_date || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const dMs = Date.parse(d + 'T12:00:00Z');
    const nMs = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    if (Number.isFinite(dMs) && dMs <= nMs + 86400000 && dMs >= nMs - 8 * 86400000) j.d = d;
  }
  return { j: j };
}
// Ποια είδη γραμμών ημερολογίου αναιρεί ο αγρότης (η εντολή άρδευσης 'r' ΠΟΤΕ — το νερό έτρεξε, απόφαση 31/8).
const _SAG_UNDO_KINDS = new Set(['s', 'i', 'f', 'w']);
"""
sub(A2, B2, "συνάρτηση")

# 3 · αναίρεση: δέχεται και f/w· υποθέσεις επαναφέρονται ΜΟΝΟ για s/i
sub("              if ((_uk !== 's' && _uk !== 'i') || !Number.isFinite(_ut) || _ut <= 0) {",
    "              if (!_SAG_UNDO_KINDS.has(_uk) || !Number.isFinite(_ut) || _ut <= 0) {   // T-FARMER-REPORT-01: και f/w",
    "αναίρεση είδος")
sub("""                if (_uk === 's') _undoSpray[_gk] = true;
                _undoCase[_gk] = true;""",
    """                if (_uk === 's') _undoSpray[_gk] = true;
                if (_uk === 's' || _uk === 'i') _undoCase[_gk] = true;   // T-FARMER-REPORT-01: f/w δεν άγγιξαν υπόθεση""",
    "αναίρεση υπόθεσης")
sub("+ (_uk === 's' ? 'ψεκασμού' : 'επιθεώρησης') + ' '",
    "+ ({ s: 'ψεκασμού', i: 'επιθεώρησης', f: 'αναφοράς προσβολής', w: 'αναφοράς ποτίσματος' }[_uk]) + ' '",
    "αναίρεση log")

# 4 · ανάγνωση αναφοράς πριν από τον έλεγχο στόχων
A4 = "            const _targets = _pl.target_pathogens || _pl.targets || _pl.pathogens;\n"
B4 = r"""            // T-FARMER-REPORT-01: «Βρήκα προσβολή» / «Πότισα» — μόνο γραμμή ημερολογίου.
            {
              const _frp = _sagParseFarmerReport(r.variable, _pl, t, Date.now());
              if (_frp) {
                if (_frp.j) {
                  _newJournal.push(_frp.j);
                  console.log(`[${fieldName}] T-FARMER-REPORT-01: ` + (_frp.j.k === 'f'
                    ? 'προσβολή για ' + _frp.j.g.join(', ') + ' (' + _frp.j.l + ')'
                    : 'πότισμα' + (_frp.j.h ? ' ' + _frp.j.h + ' ώρες' : '') + (_frp.j.L ? ' ' + _frp.j.L + ' λίτρα' : '')));
                } else {
                  console.log(`[${fieldName}] T-FARMER-REPORT-01: άκυρη αναφορά (${_frp.skip}) — παραλείπεται`);
                }
                continue;
              }
            }
""" + A4
sub(A4, B4, "ανάγνωση")

# 5 · αφαίρεση αναιρεμένων γραμμών ημερολογίου
sub("_e && _e.k === _u.k && (_e.k === 's' || _e.k === 'i')\n",
    "_e && _e.k === _u.k && _SAG_UNDO_KINDS.has(_e.k)   // T-FARMER-REPORT-01\n",
    "φίλτρο ημερολογίου")

out = s.replace("\n", "\r\n").encode("utf-8")
io.open(P, "wb").write(out)
print("OK", len(out))
