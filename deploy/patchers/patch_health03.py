# T-HEALTH-03 (9/12/2026, Μιχάλης: «Ναι σε όλα, ξεκίνα με το stationHealth»).
# Αποτέλεσμα σκιώδους 28/11–9/12: ok 132 · warning 52 · fault 186. Δύο αιτίες θορύβου:
#  1. Σταθμοί με αδύνατες μπαταρίες σβήνουν το βράδυ και ξυπνούν με τον ήλιο (~08–09 ώρα Ελλάδας τον Δεκέμβριο). Ο έλεγχος
#     τρέχει 09:30 → «καμία θερμοκρασία στις 3 τελευταίες ώρες» → H2 «σιωπηλός σταθμός» (fault) πάνω από το H1 (warning).
#     Τώρα: αν η τελευταία μέτρηση ήταν το απόγευμα/βράδυ (15:00–23:59 ώρα Ελλάδας) και ΟΛΕΣ οι σιωπηλές ώρες είναι
#     νυχτερινές ή πρωινές (≥ 17:00 ή < 10:00), δεν είναι H2 αλλά η νυχτερινή σιωπή (H1).
#  2. Γνωστά, χρόνια προβλήματα (σιωπηλός σταθμός, χαλασμένο πιεσόμετρο) έβγαιναν κάθε μέρα σαν νέα βλάβη. Τώρα κάθε εύρημα
#     που κρατά ≥ 3 ημέρες (από το «since») σημειώνεται chronic = «γνωστό θέμα»· η εγγραφή κρατά value = χειρότερο όλων
#     (για τους διαχειριστές) και προσθέτει card_status = χειρότερο των ΝΕΩΝ ευρημάτων και known = τα γνωστά (για την κάρτα).
# Η σκιώδης λειτουργία μένει (SHADOW = true): τίποτα δεν φαίνεται ακόμη στον χρήστη.
import subprocess, sys, os
P = "analysis/stationHealth.js"
raw = open(P, "rb").read().decode("utf-8"); crlf = "\r\n" in raw; s = raw.replace("\r\n", "\n")
assert "T-HEALTH-03" not in s, "ήδη εφαρμοσμένο"
subs = [
 ('const HEALTH_VERSION = "stationHealth v1 · 2026-11-28";',
  'const HEALTH_VERSION = "stationHealth v1.1 · 2026-12-09";   // T-HEALTH-03: νυχτερινή σιωπή ≠ σιωπηλός σταθμός · γνωστά θέματα\n'
  'const KNOWN_DAYS = 3;                // T-HEALTH-03: εύρημα που κρατά ≥ 3 ημέρες = «γνωστό θέμα» (όχι νέα βλάβη στην κάρτα)\n'
  'const EVENING_FROM = 15, NIGHT_FROM = 17, WAKE_BY = 10;   // ώρες Ελλάδας: τελευταία μέτρηση απόγευμα, σιωπή μόνο νύχτα/πρωί'),
 ('  // H2 σιωπηλός: καμία θερμοκρασία στις 3 τελευταίες πλήρεις ώρες\n  if (lastH == null || lastH < end - 3 * H) {',
  '  // H2 σιωπηλός: καμία θερμοκρασία στις 3 τελευταίες πλήρεις ώρες — εκτός αν είναι η νυχτερινή σιωπή (T-HEALTH-03):\n'
  '  // τελευταία μέτρηση απόγευμα/βράδυ και όλες οι σιωπηλές ώρες νυχτερινές ή πρωινές (ο σταθμός ξυπνά με τον ήλιο).\n'
  '  let nightOnly = false;\n'
  '  if (lastH != null && lastH < end - 3 * H) {\n'
  '    const lh = athensHour(lastH);\n'
  '    nightOnly = lh >= EVENING_FROM;\n'
  '    for (let h = lastH + H; nightOnly && h < end; h += H) { const x = athensHour(h); if (!(x >= NIGHT_FROM || x < WAKE_BY)) nightOnly = false; }\n'
  '  }\n'
  '  if ((lastH == null || lastH < end - 3 * H) && !nightOnly) {'),
 ('function worst(checks) {',
  '// T-HEALTH-03: «γνωστό θέμα» = εύρημα που κρατά ≥ KNOWN_DAYS· η κάρτα δείχνει ως κατάσταση μόνο τα νέα.\n'
  'function markChronic(checks, nowIso) {\n'
  '  const now = Date.parse(nowIso);\n'
  '  for (const c of checks) { const s = Date.parse(c.since); c.chronic = Number.isFinite(s) && now - s >= KNOWN_DAYS * 86400000; }\n'
  '  return checks;\n'
  '}\n'
  'function worst(checks) {'),
 ('      const checks = mergeSince(a.checks, prev, nowIso);',
  '      const checks = markChronic(mergeSince(a.checks, prev, nowIso), nowIso);   // T-HEALTH-03'),
 ('        metadata: { version: HEALTH_VERSION, shadow: SHADOW, checks,',
  '        metadata: { version: HEALTH_VERSION, shadow: SHADOW, checks, card_status: worst(checks.filter((c) => !c.chronic)), known: checks.filter((c) => c.chronic).map((c) => c.id),'),
 ('module.exports = { run, inspect, parseCoords, km, bestDaily, mergeSince, worst,',
  'module.exports = { run, inspect, parseCoords, km, bestDaily, mergeSince, markChronic, worst,'),
]
for a, b in subs:
    n = s.count(a)
    if n != 1: sys.exit(f"ΑΠΟΤΥΧΙΑ: {n} εμφανίσεις του {a[:80]!r}")
    s = s.replace(a, b)
out = s.replace("\n", "\r\n") if crlf else s
tmp = P + ".tmp_check.js"; open(tmp, "wb").write(out.encode("utf-8"))
r = subprocess.run(["node", "--check", tmp], capture_output=True, text=True); os.remove(tmp)
if r.returncode: sys.exit("node --check: " + r.stderr)
open(P, "wb").write(out.encode("utf-8")); print("ok")
