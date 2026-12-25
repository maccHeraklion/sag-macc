# T-NEMLAB-01 · δήλωση αποτελέσματος δείγματος νηματωδών: φόρμα (v31) → συγχρονισμός (v19) → πυρήνας (v50.207).
#   Καθαρό δείγμα: η κάρτα ησυχάζει 90 ημέρες από την ημερομηνία του δείγματος, μετά επιστρέφει. Βρέθηκαν: η κάρτα το λέει και δεν ξαναζητά δείγμα.
#   ΔΕΝ αλλάζει: όρια, βάρη, μετρητής γενεών, καμία άλλη ασθένεια, άρδευση. Αγρός χωρίς δήλωση: ίδιο αποτέλεσμα με πριν.
# Χρήση: python -X utf8 patch_nemlab.py <ρίζα αποθετηρίου> <φάκελος εξόδου>. Δεν γράφει ποτέ πάνω στην είσοδο.
import sys, os
root, out = sys.argv[1], sys.argv[2]; assert os.path.abspath(root) != os.path.abspath(out)
def load(p):
    b = open(os.path.join(root, p), 'rb').read(); s = b.decode('utf-8'); crlf = '\r\n' in s
    assert not crlf or s.count('\r\n') == s.count('\n'); assert 'T-NEMLAB-01' not in s, p
    return s.replace('\r\n', '\n'), crlf
def save(p, s, crlf):
    q = os.path.join(out, os.path.basename(p)); open(q, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print('OK', os.path.basename(p))
def sub(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:90]); return s.replace(a, b)
# ── ΦΟΡΜΑ ──
P = 'custom_html_files/configuration.html'; s, c = load(P)
s = sub(s, '''      <div class="grid-3">
        <div class="field" id="fld_nem_solar">''', '''      <!-- v31 · T-NEMLAB-01: αποτέλεσμα δείγματος νηματωδών -->
      <div class="grid-3">
        <div class="field" id="fld_nem_lab_result">
          <label>Τελευταίο δείγμα για νηματώδεις: αποτέλεσμα</label>
          <select id="nem_lab_result">
            <option value="">Δεν έχει γίνει δείγμα</option>
            <option value="clean">Καθαρό — δεν βρέθηκαν</option>
            <option value="found">Βρέθηκαν νηματώδεις ριζών</option>
          </select>
          <div class="muted" style="font-size:.85rem; margin-top:4px">Από την απάντηση του εργαστηρίου. Η κάρτα στο ταμπλό αλλάζει το επόμενο πρωί.</div>
        </div>
        <div class="field" id="fld_nem_lab_date">
          <label>Ημερομηνία που πάρθηκε το δείγμα</label>
          <input id="nem_lab_date" type="date" />
          <div class="muted" style="font-size:.85rem; margin-top:4px">Η ημέρα που πάρθηκε το χώμα, όχι η ημέρα της απάντησης. Μετά από καθαρό δείγμα η υπενθύμιση σταματά για 90 ημέρες.</div>
        </div>
      </div>

      <div class="grid-3">
        <div class="field" id="fld_nem_solar">''')
s = sub(s, "  fld_nem_found:     { sel: 'nem_found_3yr',          hosts: NEM_HOSTS },\n", "  fld_nem_found:     { sel: 'nem_found_3yr',          hosts: NEM_HOSTS },\n  fld_nem_lab_result: { sel: 'nem_lab_result', hosts: NEM_HOSTS },   /* v31 · T-NEMLAB-01 */\n  fld_nem_lab_date:   { sel: 'nem_lab_date',   hosts: NEM_HOSTS },\n")
s = sub(s, "'nem_found_3yr','nem_solarization_12mo','nem_resistant_cultivar',", "'nem_found_3yr','nem_lab_result','nem_lab_date','nem_solarization_12mo','nem_resistant_cultivar',")
s = sub(s, "    nem_found_3yr: $('nem_found_3yr').value || null,\n", "    nem_found_3yr: $('nem_found_3yr').value || null,\n    nem_lab_result: $('nem_lab_result').value || null,   /* v31 · T-NEMLAB-01 */\n    nem_lab_date: $('nem_lab_date').value || null,\n")
s = sub(s, "         'nem_found_3yr','knot_observations','wound_pruning_date','wound_hail_date',", "         'nem_found_3yr','nem_lab_result','nem_lab_date','knot_observations','wound_pruning_date','wound_hail_date',")
s = sub(s, "  /* v27 · T-DEPTH1-02: δύο βάθη → το βαθύ", '''  /* v31 · T-NEMLAB-01: ο πυρήνας αγνοεί μισή δήλωση ή μελλοντική ημερομηνία — ο παραγωγός πρέπει να το δει */
  (function(){
    var r = $('nem_lab_result').value, d = $('nem_lab_date').value, n = new Date();
    var today = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
    if (r && !d) msgs.push('Δηλώσατε αποτέλεσμα <b>δείγματος για νηματώδεις</b> χωρίς ημερομηνία — συμπληρώστε πότε πάρθηκε το δείγμα, αλλιώς το αποτέλεσμα δεν λαμβάνεται υπόψη.');
    if (d && !r) msgs.push('Δηλώσατε ημερομηνία <b>δείγματος για νηματώδεις</b> χωρίς αποτέλεσμα — επιλέξτε «Καθαρό» ή «Βρέθηκαν».');
    if (d && d > today) msgs.push('Η ημερομηνία <b>δείγματος για νηματώδεις</b> είναι στο μέλλον — το αποτέλεσμα δεν λαμβάνεται υπόψη.');
  })();
  /* v27 · T-DEPTH1-02: δύο βάθη → το βαθύ''')
save(P, s, c)
# ── ΣΥΓΧΡΟΝΙΣΜΟΣ ──
P = 'analysis/setFieldParametersFromDeviceData.js'; s, c = load(P)
s = sub(s, '** v18 · 3/11/2026 — T-ZONES-01', '** v19 · 25/12/2026 — T-NEMLAB-01: +nem_lab_result, nem_lab_date (φόρμα v31· πυρήνας v50.207).\n** v18 · 3/11/2026 — T-ZONES-01')
s = sub(s, '  "nem_found_3yr", "nem_solarization_12mo", "nem_resistant_cultivar",\n', '  "nem_found_3yr", "nem_solarization_12mo", "nem_resistant_cultivar",\n  "nem_lab_result", "nem_lab_date",   /* v19 · T-NEMLAB-01: αποτέλεσμα δείγματος */\n')
save(P, s, c)
# ── ΠΥΡΗΝΑΣ ──
P = 'analysis/runPerTich.js'; s, c = load(P); assert c
s = sub(s, "const SAG_KERNEL_VERSION = 'v50.206 · 2026-12-25';   // ", "const SAG_KERNEL_VERSION = 'v50.207 · 2026-12-25';   // T-NEMLAB-01: αποτέλεσμα δείγματος νηματωδών από τη φόρμα\n// Προηγούμενη: v50.206 · 2026-12-25 · ")
s = sub(s, "    if (Object.keys(_nfh).length) configuration.nematode_field_history = _nfh;", """    // T-NEMLAB-01: η ισχύς της δήλωσης (ημερομηνία, ηλικία) κρίνεται στην _sagNemLab
    if (configuration.nem_lab_result) { _nfh.lab_result = configuration.nem_lab_result; _nfh.lab_date = configuration.nem_lab_date; }
    if (Object.keys(_nfh).length) configuration.nematode_field_history = _nfh;""")
s = sub(s, "        decay_tau_days: 180,\n        decay_formula: \"w5_effective", "        clean_sample_quiet_days: 90,   // T-NEMLAB-01: πόσο ησυχάζει η κάρτα μετά από καθαρό δείγμα\n        decay_tau_days: 180,\n        decay_formula: \"w5_effective")
s = sub(s, "// Ημερήσιος υπολογισμός κινδύνου νηματωδών — v4.1 risk_formula_v2:", """// T-NEMLAB-01: δηλωμένο αποτέλεσμα δείγματος → κάρτα. null = καμία ισχύουσα δήλωση (ελλιπής, μελλοντική, παλαιότερη από 3 έτη).
function _sagNemLab(fh, nowIso, quietDays) {
  const t = Date.parse(String(fh?.lab_date || '') + 'T00:00:00Z');
  if (!Number.isFinite(t) || (fh.lab_result !== 'clean' && fh.lab_result !== 'found')) return null;
  const days = Math.floor((new Date(nowIso || Date.now()).getTime() - t) / 86400000);
  if (!(days >= 0 && days <= 1095)) return null;
  const el = (ms) => { const d = new Date(ms); return d.getUTCDate() + '/' + (d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); }, on = el(t);
  if (fh.lab_result === 'found') return { found: true, days: days, on: on, card: { value: 'Νηματώδεις: βρέθηκαν στο δείγμα', color: 'orange',
    text: 'Στο δείγμα της ' + on + ' βρέθηκαν νηματώδεις ριζών. Συζητήστε με τον γεωπόνο σας τι θα γίνει πριν από την επόμενη φύτευση. Μετά την αντιμετώπιση δηλώστε νέο δείγμα στη φόρμα ρυθμίσεων.' } };
  const m = new Date(t).getUTCMonth() + 1;
  return { found: false, days: days, on: on, card: days >= quietDays ? null : { value: 'Νηματώδεις: καθαρό δείγμα', color: 'green',
    text: 'Στο δείγμα της ' + on + ' δεν βρέθηκαν νηματώδεις. Η υπενθύμιση για νέο δείγμα σταματά έως ' + el(t + quietDays * 86400000) + '. Αν δείτε κόμβους στις ρίζες, στείλτε νέο δείγμα νωρίτερα.'
      + (m === 12 || m <= 3 ? ' Το δείγμα πάρθηκε σε κρύα εποχή, όταν οι νηματώδεις συχνά δεν φαίνονται: επαναλάβετέ το προς το τέλος της καλλιέργειας.' : '') } };
}

// Ημερήσιος υπολογισμός κινδύνου νηματωδών — v4.1 risk_formula_v2:""")
s = sub(s, "    const st = _sagSoilTempRead(measurements);\n    if (st.v === null) {   // T-NOSILENT-CARD-01: κάρτα, όχι σιωπή\n", """    const _lab = _sagNemLab(parameters?.nematode_field_history, measurements?.now, Number(spec.observed_evidence?.clean_sample_quiet_days) || 90);
    const st = _sagSoilTempRead(measurements);
    if (st.v === null && _lab?.card) {   // T-NEMLAB-01: το αποτέλεσμα του εργαστηρίου δεν χρειάζεται αισθητήρα
      indicators.push({ variable: 'fir_message_' + speciesKey, value: _lab.card.value, metadata: { color: _lab.card.color, text: _lab.card.text } });
      continue;
    }
    if (st.v === null) {   // T-NOSILENT-CARD-01: κάρτα, όχι σιωπή
""")
s = sub(s, "    const fh = parameters?.nematode_field_history || {};\n    let resistanceFactor", "    const fh = _lab?.found ? { ...parameters.nematode_field_history, prior_infestation_last_3_years: true } : (parameters?.nematode_field_history || {});   // T-NEMLAB-01\n    let resistanceFactor")
s = sub(s, "    const color = _SAG_NEM_TIER_COLOR[tier] || 'grey';\n    const firNorm", """    if (_lab && !_lab.card && !_lab.found && tier === 'sample_now')
      text += ' Το τελευταίο δείγμα (' + _lab.on + ') ήταν καθαρό, αλλά πέρασαν ' + _lab.days + ' ημέρες.';
    if (_lab?.card) text = _lab.card.text;
    const color = _lab?.card ? _lab.card.color : (_SAG_NEM_TIER_COLOR[tier] || 'grey');
    const firNorm""")
s = sub(s, "      value: _insufficient ? 'Νηματώδεις: δεν αρκούν", "      value: _lab?.card ? _lab.card.value : _insufficient ? 'Νηματώδεις: δεν αρκούν")
save(P, s, c)
