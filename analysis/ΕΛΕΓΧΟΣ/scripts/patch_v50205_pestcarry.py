# T-PESTCARRY-01 · τα έξι είδη εντόμων θερμοκηπίου σε καλυμμένο αγρό → v50.205:
#   (α) ΔΕΝ μηδενίζουν τις βαθμοημέρες στην αλλαγή έτους,
#   (β) ξαναρχίζουν από μηδέν όταν δηλωθεί νέα φύτευση ή άλλη καλλιέργεια στην ίδια θέση,
#   (γ) η κάρτα τους δεν γράφει ποτέ «Δεν ξεκίνησε» (ο πυρήνας τα θεωρεί ενεργά όλο τον χρόνο).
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

assert '_sagPestCarriesYear' not in s and 'gdd_pest_year_carried' not in s and 'gdd_pest_plant_key' not in s, 'ο πυρήνας έχει ήδη την αλλαγή'

# 1. Έκδοση
sub("const SAG_KERNEL_VERSION = 'v50.204 · 2026-12-25';   // ",
    "const SAG_KERNEL_VERSION = 'v50.205 · 2026-12-25';   // T-PESTCARRY-01: είδη θερμοκηπίου σε καλυμμένο αγρό — βαθμοημέρες από φύτευση σε φύτευση, όχι από 1/1\n"
    "// Προηγούμενη: 'v50.204 · 2026-12-25';   // ")

# 2. Κανόνας: ποιο είδος κρατά το άθροισμά του στην αλλαγή έτους
sub("// Θερινή παύση: μέγιστη ημέρας πάνω από το όριο καταστέλλει τον πληθυσμό",
    "// T-PESTCARRY-01 (v50.205): τα ίδια είδη, στον ίδιο καλυμμένο αγρό, ΔΕΝ μηδενίζουν το άθροισμα βαθμοημερών στην αλλαγή\n"
    "// έτους. Ο πυρήνας τα θεωρεί ενεργά όλο τον χρόνο (γραμμή από πάνω)· με τον μηδενισμό της 1/1 η κάρτα τους γύριζε σε\n"
    "// «Δεν ξεκίνησε» για εβδομάδες, με τον πληθυσμό μέσα στο θερμοκήπιο. Υπαίθριοι αγροί και όλα τα άλλα είδη: όπως πριν.\n"
    "function _sagPestCarriesYear(key) {\n"
    "  return _SAG_COVERED_ACTIVE === true && _SAG_SEASON_COVERED_EXEMPT.indexOf(key) >= 0;\n"
    "}\n"
    "// Κλειδί φύτευσης = καλλιέργεια | κλειδί σεζόν της δηλωμένης ημερομηνίας (το ίδιο που ξαναρχίζει τις βαθμοημέρες της\n"
    "// καλλιέργειας). Χωρίς δηλωμένη ημερομηνία το δεύτερο μέρος μένει κενό — τότε ΔΕΝ γίνεται ποτέ μηδενισμός από ημερομηνία.\n"
    "function _sagPestPlantKey(parameters, nowDate) {\n"
    "  const gen = parameters && parameters.cultivation_type_general;\n"
    "  const type = String(gen) + '/' + String(parameters && parameters.cultivation_type);\n"
    "  const def = _SAG_CROP_SEASON_OPENER[type] || _SAG_SEASON_OPENER[gen] || null;\n"
    "  const decl = def && def.key && parameters && parameters.periods ? parameters.periods[def.key] : null;\n"
    "  const start = decl && typeof decl === 'object' ? decl.start : null;\n"
    "  const ok = !!start && /^(?:\\d{4}-)?\\d{2}-\\d{2}/.test(String(start).trim());\n"
    "  return type + '|' + (ok ? _sagSeasonKey(parameters, nowDate) : '');\n"
    "}\n"
    "// Νέα φύτευση = άλλη καλλιέργεια στην ίδια θέση, ή άλλη δηλωμένη ημερομηνία. Άγνωστο προηγούμενο (πρώτη εκτέλεση μετά\n"
    "// την αναβάθμιση) ή ημερομηνία που δηλώνεται για πρώτη φορά ΔΕΝ μετρούν ως νέα φύτευση.\n"
    "function _sagPestReplanted(prevKey, nowKey) {\n"
    "  if (prevKey === null || prevKey === undefined || prevKey === '') return false;\n"
    "  const a = String(prevKey).split('|'), b = String(nowKey).split('|');\n"
    "  if (a[0] !== b[0]) return true;\n"
    "  return !!a[1] && !!b[1] && a[1] !== b[1];\n"
    "}\n"
    "// Θερινή παύση: μέγιστη ημέρας πάνω από το όριο καταστέλλει τον πληθυσμό")

# 3. Ο κλάδος της αλλαγής έτους στο calculate_GDD
sub("          let prevAcc, _seedUsed = 0;\n"
    "          if (_rolled) {\n"
    "            // ετήσιος μηδενισμός: εδώ σβήνει και τυχόν seed προηγούμενης σεζόν\n"
    "            prevAcc = 0;\n",
    "          let prevAcc, _seedUsed = 0;\n"
    "          if (_replanted && _sagPestCarriesYear(pathogenKey)) {\n"
    "            // T-PESTCARRY-01: νέα φύτευση — ο πληθυσμός της καλλιέργειας ξεκινά από την αρχή.\n"
    "            prevAcc = 0;\n"
    "            _pestReplantedList.push(pathogenKey);\n"
    "          } else if (_rolled && !_virgin && _sagPestCarriesYear(pathogenKey)) {\n"
    "            // T-PESTCARRY-01: είδος θερμοκηπίου σε καλυμμένο αγρό — το άθροισμα συνεχίζει στο νέο έτος.\n"
    "            prevAcc = Number(_rawPrevAcc) || 0;\n"
    "            _pestCarried.push(pathogenKey);\n"
    "          } else if (_rolled) {\n"
    "            // ετήσιος μηδενισμός: εδώ σβήνει και τυχόν seed προηγούμενης σεζόν\n"
    "            prevAcc = 0;\n")

# 4. Λίστα ειδών που κράτησαν το άθροισμα σε αυτή την εκτέλεση + εσωτερικός δείκτης (μόνο την ώρα της αλλαγής έτους)
sub("    const GDD_CATEGORIES = [\"insects\", \"mites\"];\n    for (const categoryKey of GDD_CATEGORIES) {\n      const category = PATHOGEN_PROFILE[categoryKey] ?? {};\n      for (const [pathogenKey, pathogen] of Object.entries(category)) {\n        // ✅ only pests that list this field’s cultivation",
    "    const _pestCarried = [], _pestReplantedList = [];   // T-PESTCARRY-01\n"
    "    const _plantKeyNow = _SAG_COVERED_ACTIVE === true ? _sagPestPlantKey(parameters, _pnow) : null;\n"
    "    const _replanted = _plantKeyNow !== null\n"
    "      && _sagPestReplanted(getVal(measurements, 'gdd_pest_plant_key', null), _plantKeyNow);\n"
    "    const GDD_CATEGORIES = [\"insects\", \"mites\"];\n    for (const categoryKey of GDD_CATEGORIES) {\n      const category = PATHOGEN_PROFILE[categoryKey] ?? {};\n      for (const [pathogenKey, pathogen] of Object.entries(category)) {\n        // ✅ only pests that list this field’s cultivation")
sub("    gddIndicators = [...gddIndicators,\n      { variable: 'gdd_pest_season_key', value: _pestSeasonKey, metadata: { internal: true } },",
    "    if (_pestCarried.length) {\n"
    "      gddIndicators = [...gddIndicators,\n"
    "        { variable: 'gdd_pest_year_carried', value: _pestCarried.join(','), metadata: { internal: true, year: _pestSeasonKey } }];\n"
    "    }\n"
    "    if (_pestReplantedList.length) {\n"
    "      gddIndicators = [...gddIndicators,\n"
    "        { variable: 'gdd_pest_replanted', value: _pestReplantedList.join(','), metadata: { internal: true, plant_key: _plantKeyNow } }];\n"
    "    }\n"
    "    if (_plantKeyNow !== null) {\n"
    "      gddIndicators = [...gddIndicators, { variable: 'gdd_pest_plant_key', value: _plantKeyNow, metadata: { internal: true } }];\n"
    "    }\n"
    "    gddIndicators = [...gddIndicators,\n      { variable: 'gdd_pest_season_key', value: _pestSeasonKey, metadata: { internal: true } },")

# 5. Η κάρτα: για αυτά τα είδη σε καλυμμένο αγρό δεν υπάρχει «Δεν ξεκίνησε»
sub("function _pestPhenology(pathogen, accumulatedGDD, dailyRate, pestName, currentTemp, currentRH) {",
    "function _pestPhenology(pathogen, accumulatedGDD, dailyRate, pestName, currentTemp, currentRH, alwaysActive) {")
sub("  const seasonStarted = acc >= 0.5 * firstMs;",
    "  // T-PESTCARRY-01: είδος θερμοκηπίου σε καλυμμένο αγρό — ενεργό όλο τον χρόνο, άρα ποτέ «Δεν ξεκίνησε».\n"
    "  const seasonStarted = alwaysActive === true || acc >= 0.5 * firstMs;")
sub("_pestPhenology(pathogen, accumulatedGDD, _rate, pathogen.name || pathogenKey, _phTemp, _phRh);",
    "_pestPhenology(pathogen, accumulatedGDD, _rate, pathogen.name || pathogenKey, _phTemp, _phRh, _sagPestCarriesYear(pathogenKey));")

out = s.replace('\n', '\r\n').encode('utf-8')
open(dst, 'wb').write(out)
print('ok', len(out), 'bytes')
