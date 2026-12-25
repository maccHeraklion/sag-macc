# T-PESTCARRY-01 · τα έξι είδη εντόμων θερμοκηπίου ΔΕΝ μηδενίζουν τις βαθμοημέρες τους στην αλλαγή έτους,
# όταν ο αγρός είναι καλυμμένος → v50.205.
# Χρήση: python -X utf8 patch_v50205_pestcarry.py <runPerTich.js εισόδου> <αρχείο εξόδου>
# Δεν γράφει ποτέ πάνω στην είσοδο. Κάθε σημείο αλλαγής πρέπει να βρεθεί ΑΚΡΙΒΩΣ μία φορά, αλλιώς σταματά.
# Ο πυρήνας είναι καθαρό CRLF χωρίς BOM· η έξοδος το ίδιο.
import sys, os
src, dst = sys.argv[1], sys.argv[2]
assert os.path.abspath(src) != os.path.abspath(dst), 'η έξοδος δεν μπορεί να είναι η είσοδος'
raw = open(src, 'rb').read()
assert not raw.startswith(b'\xef\xbb\xbf') and b'\x00' not in raw
s = raw.decode('utf-8')
assert s.count('\r\n') == s.count('\n') and s.count('\r') == s.count('\n'), 'η είσοδος δεν είναι καθαρό CRLF'
s = s.replace('\r\n', '\n')

def sub(a, b):
    global s
    assert s.count(a) == 1, 'σημείο αλλαγής όχι μοναδικό (%d): %s' % (s.count(a), a[:70])
    s = s.replace(a, b)

assert '_sagPestCarriesYear' not in s and 'gdd_pest_year_carried' not in s, 'ο πυρήνας έχει ήδη την αλλαγή'

# 1. Έκδοση
sub("const SAG_KERNEL_VERSION = 'v50.204 · 2026-12-25';   // ",
    "const SAG_KERNEL_VERSION = 'v50.205 · 2026-12-25';   // T-PESTCARRY-01: είδη θερμοκηπίου χωρίς μηδενισμό βαθμοημερών την 1/1 σε καλυμμένο αγρό\n"
    "// Προηγούμενη: 'v50.204 · 2026-12-25';   // ")

# 2. Κανόνας: ποιο είδος κρατά το άθροισμά του στην αλλαγή έτους
sub("// Θερινή παύση: μέγιστη ημέρας πάνω από το όριο καταστέλλει τον πληθυσμό",
    "// T-PESTCARRY-01 (v50.205): τα ίδια είδη, στον ίδιο καλυμμένο αγρό, ΔΕΝ μηδενίζουν το άθροισμα βαθμοημερών στην αλλαγή\n"
    "// έτους. Ο πυρήνας τα θεωρεί ενεργά όλο τον χρόνο (γραμμή από πάνω)· με τον μηδενισμό της 1/1 η κάρτα τους γύριζε σε\n"
    "// «Δεν ξεκίνησε» για εβδομάδες, με τον πληθυσμό μέσα στο θερμοκήπιο. Υπαίθριοι αγροί και όλα τα άλλα είδη: όπως πριν.\n"
    "function _sagPestCarriesYear(key) {\n"
    "  return _SAG_COVERED_ACTIVE === true && _SAG_SEASON_COVERED_EXEMPT.indexOf(key) >= 0;\n"
    "}\n"
    "// Θερινή παύση: μέγιστη ημέρας πάνω από το όριο καταστέλλει τον πληθυσμό")

# 3. Ο κλάδος της αλλαγής έτους στο calculate_GDD
sub("          let prevAcc, _seedUsed = 0;\n"
    "          if (_rolled) {\n"
    "            // ετήσιος μηδενισμός: εδώ σβήνει και τυχόν seed προηγούμενης σεζόν\n"
    "            prevAcc = 0;\n",
    "          let prevAcc, _seedUsed = 0;\n"
    "          if (_rolled && !_virgin && _sagPestCarriesYear(pathogenKey)) {\n"
    "            // T-PESTCARRY-01: είδος θερμοκηπίου σε καλυμμένο αγρό — το άθροισμα συνεχίζει στο νέο έτος.\n"
    "            prevAcc = Number(_rawPrevAcc) || 0;\n"
    "            _pestCarried.push(pathogenKey);\n"
    "          } else if (_rolled) {\n"
    "            // ετήσιος μηδενισμός: εδώ σβήνει και τυχόν seed προηγούμενης σεζόν\n"
    "            prevAcc = 0;\n")

# 4. Λίστα ειδών που κράτησαν το άθροισμα σε αυτή την εκτέλεση + εσωτερικός δείκτης (μόνο την ώρα της αλλαγής έτους)
sub("    const GDD_CATEGORIES = [\"insects\", \"mites\"];\n    for (const categoryKey of GDD_CATEGORIES) {\n      const category = PATHOGEN_PROFILE[categoryKey] ?? {};\n      for (const [pathogenKey, pathogen] of Object.entries(category)) {\n        // ✅ only pests that list this field’s cultivation",
    "    const _pestCarried = [];   // T-PESTCARRY-01\n    const GDD_CATEGORIES = [\"insects\", \"mites\"];\n    for (const categoryKey of GDD_CATEGORIES) {\n      const category = PATHOGEN_PROFILE[categoryKey] ?? {};\n      for (const [pathogenKey, pathogen] of Object.entries(category)) {\n        // ✅ only pests that list this field’s cultivation")
sub("    gddIndicators = [...gddIndicators,\n      { variable: 'gdd_pest_season_key', value: _pestSeasonKey, metadata: { internal: true } },",
    "    if (_pestCarried.length) {\n"
    "      gddIndicators = [...gddIndicators,\n"
    "        { variable: 'gdd_pest_year_carried', value: _pestCarried.join(','), metadata: { internal: true, year: _pestSeasonKey } }];\n"
    "    }\n"
    "    gddIndicators = [...gddIndicators,\n      { variable: 'gdd_pest_season_key', value: _pestSeasonKey, metadata: { internal: true } },")

out = s.replace('\n', '\r\n').encode('utf-8')
open(dst, 'wb').write(out)
print('ok', len(out), 'bytes')
