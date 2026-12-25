# T-NEMTIER-01 · κάρτα νηματωδών → v50.206:
#   (α) όταν το μήνυμα που αντιστοιχεί στον βαθμό δεν επιτρέπεται, επιλέγεται το ΑΜΕΣΩΣ χαμηλότερο επιτρεπτό — όχι το «καμία ένδειξη»,
#   (β) με «χαμηλή» βεβαιότητα και βαθμό πάνω από το κατώτερο σκαλί, η κάρτα λέει ότι δεν αρκούν τα στοιχεία και τι λείπει,
#   (γ) οι απαντήσεις «Όχι» της φόρμας (ηλιοαπολύμανση, ανθεκτική ποικιλία) μετρούν ως απαντήσεις,
#   (δ) όταν λείπει θερμοκρασία ή υγρασία ΑΕΡΑ, η κάρτα νηματωδών δεν σβήνεται (δεν χρησιμοποιεί μέτρηση αέρα).
# ΔΕΝ αλλάζει: βαθμός κινδύνου, όρια, βάρη, βεβαιότητα, μετρητής γενεών, καμία άλλη ασθένεια, άρδευση.
# Χρήση: python -X utf8 patch_v50206_nemtier.py <runPerTich.js εισόδου> <αρχείο εξόδου>. Δεν γράφει ποτέ πάνω στην είσοδο.
import sys, os
src, dst = sys.argv[1], sys.argv[2]
assert os.path.abspath(src) != os.path.abspath(dst), 'η έξοδος δεν μπορεί να είναι η είσοδος'
raw = open(src, 'rb').read()
assert not raw.startswith(b'\xef\xbb\xbf') and b'\x00' not in raw
s = raw.decode('utf-8')
assert s.count('\r\n') == s.count('\n') == s.count('\r'), 'η είσοδος δεν είναι καθαρό CRLF'
s = s.replace('\r\n', '\n')
def sub(a, b):
    global s
    assert s.count(a) == 1, 'σημείο αλλαγής όχι μοναδικό (%d): %s' % (s.count(a), a[:70])
    s = s.replace(a, b)
assert 'T-NEMTIER-01' not in s, 'ο πυρήνας έχει ήδη την αλλαγή'

sub("const SAG_KERNEL_VERSION = 'v50.205 · 2026-12-25';   // ",
    "const SAG_KERNEL_VERSION = 'v50.206 · 2026-12-25';   // T-NEMTIER-01: κάρτα νηματωδών — ψηλός βαθμός δεν γίνεται πια «καμία ένδειξη»\n"
    "// Προηγούμενη: 'v50.205 · 2026-12-25';   // ")
# (α)
sub("""  return pl.allowed_tiers.includes(tier) ? tier : (pl.allowed_tiers[0] || 'informational');
}""", """  // T-NEMTIER-01: το ψηλότερο επιτρεπτό που ΔΕΝ ξεπερνά το σκαλί του βαθμού. Πριν επέλεγε το πρώτο της λίστας, δηλαδή το
  // χαμηλότερο: βαθμός 82 ή 100 με «μέτρια» βεβαιότητα έδινε «καμία ένδειξη», ενώ ο βαθμός 70 «πάρτε δείγμα εδάφους».
  const _order = ['informational', 'watch', 'sample_now', 'action_required'];
  for (let i = _order.indexOf(tier); i >= 0; i--) if (pl.allowed_tiers.includes(_order[i])) return _order[i];
  return 'informational';
}""")
# (β)
sub("""    tier = _applyConfidenceGate(tier, confidence, spec.confidence_emission_policy);
""", """    const _rawTier = tier;
    tier = _applyConfidenceGate(tier, confidence, spec.confidence_emission_policy);
    // T-NEMTIER-01: «δεν ξέρω» δεν είναι «καμία ένδειξη». Ο βαθμός δείχνει κάτι, τα στοιχεία δεν αρκούν για να ειπωθεί πόσο.
    const _insufficient = confidence === 'low' && tier === 'informational' && _rawTier !== 'informational';
""")
sub("""    const color = _SAG_NEM_TIER_COLOR[tier] || 'grey';
    const firNorm""", """    if (_insufficient) {
      text = 'Νηματώδεις: πιθανός αυξημένος κίνδυνος, αλλά τα στοιχεία του αγρού δεν αρκούν για εκτίμηση. '
        + (_populated < _histFields.length ? 'Συμπληρώστε στη φόρμα ρυθμίσεων τις ερωτήσεις για τους νηματώδεις. ' : '')
        + 'Για σίγουρη απάντηση στείλτε δείγμα εδάφους και ριζών σε εργαστήριο.';
    }
    const color = _SAG_NEM_TIER_COLOR[tier] || 'grey';
    const firNorm""")
sub("""      value: _SAG_NEM_TIER_VALUE[tier] || _SAG_NEM_TIER_VALUE.informational,
""", """      value: _insufficient ? 'Νηματώδεις: δεν αρκούν τα στοιχεία' : (_SAG_NEM_TIER_VALUE[tier] || _SAG_NEM_TIER_VALUE.informational),
""")
# (γ)
sub("""    if (String(configuration.nem_solarization_12mo ?? '').trim().toLowerCase() === 'true'
        || String(configuration.nem_solarization_12mo ?? '').trim().toLowerCase() === 'yes')
      _nfh.solarization_applied_last_12mo = true;
""", """    const _solRaw = String(configuration.nem_solarization_12mo ?? '').trim().toLowerCase();
    if (_solRaw === 'true' || _solRaw === 'yes') _nfh.solarization_applied_last_12mo = true;
    else if (_solRaw === 'false' || _solRaw === 'no') _nfh.solarization_applied_last_12mo = false;   // T-NEMTIER-01: το «Όχι» είναι απάντηση
""")
sub("""    if (_resRaw === 'true' || _resRaw === 'yes') _nfh.resistant_cultivar_planted = true;
""", """    if (_resRaw === 'true' || _resRaw === 'yes') _nfh.resistant_cultivar_planted = true;
    else if (_resRaw === 'false' || _resRaw === 'no') _nfh.resistant_cultivar_planted = false;   // T-NEMTIER-01
""")
# (δ)
sub("""        if (!Array.isArray(pth.crops) || !pth.crops.some(_match)) continue;
        out.push({ variable: `fir_message_${pKey}`, value: 'Μη διαθέσιμο',
          metadata: { color: 'grey', text: reason } });
""", """        if (!Array.isArray(pth.crops) || !pth.crops.some(_match)) continue;
        if (pth.type === 'Soil_Phenology_DD') continue;   // T-NEMTIER-01: δική τους ημερήσια κάρτα, χωρίς μέτρηση αέρα
        out.push({ variable: `fir_message_${pKey}`, value: 'Μη διαθέσιμο',
          metadata: { color: 'grey', text: reason } });
""")
open(dst, 'wb').write(s.replace('\n', '\r\n').encode('utf-8'))
print('OK', dst, len(s))
