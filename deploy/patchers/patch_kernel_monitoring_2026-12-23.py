# -*- coding: utf-8 -*-
# Patcher πυρήνα v50.199 → v50.200 (23/12/2026) · T-MONITOR-01, απόφαση Μιχάλη 23/12 («Δήλωση "μόνο μετρήσεις"»).
# Νέος σκοπός εγκατάστασης `monitoring` (ετικέτα field_purpose): αγρός πελάτη που έχει όργανα αλλά όχι καλλιέργεια.
# Στον πίνακα στόλου κρίνεται όπως ο σταθμός: ΚΑΝΕΝΑ κενό ρύθμισης (έκταση, φυτά, έδαφος, καλλιέργεια). Τα όργανά του
# και οι βλάβες τους κρίνονται κανονικά. ΚΑΝΕΝΑΣ υπολογισμός αγρού δεν αλλάζει: όποιος δεν έχει την ετικέτα μένει όπως ήταν.
# Μαζί (Α5): δύο σχόλια που ανέφεραν ακόμη AccuWeather. Όλα-ή-τίποτα, κάθε άγκυρα ΑΚΡΙΒΩΣ μία φορά, CRLF χωρίς BOM.
# Χρήση: python deploy/patchers/patch_kernel_monitoring_2026-12-23.py   (από τη ρίζα του αποθετηρίου)
import io
P = "analysis/runPerTich.js"
raw = io.open(P, "rb").read()
assert not raw.startswith(b"\xef\xbb\xbf"), "BOM"
assert raw.count(b"\r\n") == raw.count(b"\n"), "όχι καθαρό CRLF"
s = raw.decode("utf-8")
assert "T-MONITOR-01" not in s, "ήδη εφαρμοσμένο"

def sub(a, b, label):
    global s
    n = s.count(a)
    assert n == 1, "%s: βρέθηκε %d φορές" % (label, n)
    s = s.replace(a, b)

sub("const SAG_KERNEL_VERSION = 'v50.199 · 2026-12-20';   // ",
    "const SAG_KERNEL_VERSION = 'v50.200 · 2026-12-23';   // T-MONITOR-01 (σκοπός «μόνο μετρήσεις»: αγρός πελάτη χωρίς καλλιέργεια "
    "με ετικέτα field_purpose=monitoring δεν χρεώνεται κενά ρύθμισης στον πίνακα στόλου· κανένας υπολογισμός αγρού δεν αλλάζει) · ",
    "έκδοση")
sub("const SAG_FIELD_PURPOSES = ['agronomy', 'weather', 'automation'];",
    "/* T-MONITOR-01 (v50.200 · 23/12/2026, απόφαση Μιχάλη): «monitoring» = αγρός πελάτη με όργανα αλλά ΧΩΡΙΣ καλλιέργεια —\r\n"
    "   μόνο μετρήσεις. Δηλώνεται ρητά με την ετικέτα· κρίνεται όπως ο σταθμός (κανένα κενό ρύθμισης), τα όργανά του κανονικά. */\r\n"
    "const SAG_FIELD_PURPOSES = ['agronomy', 'weather', 'automation', 'monitoring'];",
    "λίστα σκοπών")
sub("if (_purposeF !== 'weather') {",
    "if (_purposeF !== 'weather' && _purposeF !== 'monitoring') {",
    "πύλη κενών")
sub(" * AccuWeather helpers (5-day forecast)",
    " * (Ιστορικό) Εδώ ήταν οι βοηθητικές του AccuWeather — καταργήθηκαν. Η πρόγνωση έρχεται από το Open-Meteo (ανάλυση forecast).",
    "σχόλιο 1")
sub("// AccuWeather API key (used only when dailyTich is enabled and the field has accuweather_LocationKey)",
    "// (Ιστορικό) Κλειδί AccuWeather και ετικέτα accuweather_LocationKey: καταργήθηκαν· η ετικέτα αφαιρέθηκε από τους αγρούς 23/12/2026.",
    "σχόλιο 2")

out = s.encode("utf-8")
assert out.count(b"\r\n") == out.count(b"\n"), "χάλασε το CRLF"
io.open(P, "wb").write(out)
print("OK", P, len(raw), "→", len(out), "bytes")
