# T-NEMTEXT-01 (26/12/2026): v50.207 -> v50.208. Κείμενο κάρτας νηματωδών σε ΟΛΟΥΣ τους αγρούς (θερμοκήπια και υπαίθριους).
# Πριν: η φράση διαλεγόταν από τον μήνα· Δεκέμβριο-Φεβρουάριο το «παρακολούθηση» έγραφε «Ασυνήθιστη θερμοκρασία εδάφους —
# επιβεβαιώστε αισθητήρα» χωρίς να έχει βρεθεί βλάβη. Μετά: η φράση βγαίνει από το επίπεδο κινδύνου, και «κρύο έδαφος»
# γράφεται μόνο όταν το μέτρησε ο κανόνας της χειμερινής αδράνειας. Ο βαθμός, το χρώμα, ο τίτλος και οι μετρητές δεν αλλάζουν.
# Χρήση: python patch_v50208_nemtext.py <είσοδος> <έξοδος>
import sys
b = open(sys.argv[1], 'rb').read()
assert b.count(b'\r\n') == b.count(b'\n') and not b.startswith(b'\xef\xbb\xbf'), 'CRLF/BOM'
s = b.decode('utf-8').replace('\r\n', '\n')
def sub(a, c):
    global s
    assert s.count(a) == 1, (s.count(a), a[:70]); s = s.replace(a, c)
assert 'T-NEMTEXT-01' not in s
sub("const SAG_KERNEL_VERSION = 'v50.207 · 2026-12-25';   // T-NEMLAB-01: αποτέλεσμα δείγματος νηματωδών από τη φόρμα",
    "const SAG_KERNEL_VERSION = 'v50.208 · 2026-12-26';   // T-NEMTEXT-01: κείμενο νηματωδών από το επίπεδο κινδύνου, όχι από τον μήνα")
sub("// T-NEMLAB-01: δηλωμένο αποτέλεσμα δείγματος → κάρτα. null",
"""// T-NEMTEXT-01: ο μήνας δεν λέει τίποτα για το έδαφος του αγρού, άρα η φράση βγαίνει μόνο από το επίπεδο κινδύνου.
const _SAG_NEM_TEXT = {
  informational: 'Νηματώδεις: Χαμηλός κίνδυνος — παρακολούθηση μόνο.',
  watch: 'Νηματώδεις: Μέτριος κίνδυνος. Αν δείτε κόμβους στις ρίζες, στείλτε δείγμα εδάφους και ριζών σε εργαστήριο.',
  sample_now: 'Νηματώδεις: Υψηλός κίνδυνος — στείλτε δείγμα εδάφους και ριζών σε εργαστήριο.',
  action_required: 'Νηματώδεις: Πολύ υψηλός κίνδυνος — επικοινωνήστε με τον γεωπόνο σας.',
};

// T-NEMLAB-01: δηλωμένο αποτέλεσμα δείγματος → κάρτα. null""")
sub("""    const season = (() => { const m = new Date(measurements?.now || Date.now()).getMonth() + 1;
      return (m === 12 || m <= 2) ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn'; })();
    let text = (spec.alert_copy_el?.[tier]?.[season]) || spec.alert_copy_el?.informational?.summer
      || 'Νηματώδεις: παρακολούθηση.';
""",
"""    let text = winterDormancy   // T-NEMTEXT-01
      ? 'Νηματώδεις: Το έδαφος είναι κρύο (μέσος όρος ' + _t14vals.length + ' ημερών: ' + soilT14dAvg.toFixed(1).replace('.', ',')
        + ' °C) και οι νηματώδεις δεν αναπτύσσονται. Παρακολούθηση μόνο.'
      : (_SAG_NEM_TEXT[tier] || _SAG_NEM_TEXT.informational);
""")
# ο παλιός πίνακας φράσεων ανά εποχή δεν διαβάζεται πια από πουθενά
i = s.index("      alert_copy_el: {\n"); j = s.index("      sampling_window_calc: {\n", i)
assert j - i < 2500 and s.count("alert_copy_el") == 1
s = s[:i] + s[j:]
open(sys.argv[2], 'wb').write(s.replace('\n', '\r\n').encode('utf-8'))
print('OK', len(s))
