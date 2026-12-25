# T-LEAFBAND-01 · προσθέτει στον πυρήνα τον ΣΚΙΩΔΗ δείκτη «ζώνη 10–15 % + βραδινή διαβροχή» → v50.204.
# Χρήση: python -X utf8 patch_v50204_leafband.py <runPerTich.js εισόδου> <αρχείο εξόδου>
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

assert 'leaf_band' not in s.lower() and '_sagleafband' not in s.lower(), 'ο πυρήνας έχει ήδη κώδικα leaf_band'

# 1. Έκδοση
sub("const SAG_KERNEL_VERSION = 'v50.203 · 2026-12-24';   // SC-0056 · T-DRYAIR-01: σκιώδης δείκτης «ξηρός αέρας» (μόνο νέα μεταβλητή dryair_shadow)",
    "const SAG_KERNEL_VERSION = 'v50.204 · 2026-12-25';   // T-LEAFBAND-01: σκιώδης δείκτης ζώνης 10–15 % και βραδινής διαβροχής (μόνο νέος εσωτερικός δείκτης leaf_band_shadow, μόνο σε καλυμμένους)\n"
    "// Προηγούμενη: 'v50.203 · 2026-12-24';   // SC-0056 · T-DRYAIR-01: σκιώδης δείκτης «ξηρός αέρας» (μόνο νέα μεταβλητή dryair_shadow)")

# 2. Σταθερές και καθαρές συναρτήσεις, αμέσως μετά το όριο του αισθητήρα
BLOCK = r'''
// ══ T-LEAFBAND-01 (v50.204) · ΣΚΙΩΔΗΣ δείκτης: ζώνη 10–15 % του αισθητήρα φύλλου και βραδινή διαβροχή ════════════
// ΜΟΝΟ σε καλυμμένη καλλιέργεια. ΔΕΝ αλλάζει το όριο υγρού φύλλου (_SAG_LWS_WET μένει 15), τους μετρητές ωρών μόλυνσης,
// το FIR, τα μηνύματα ή την κάρτα. Γράφει ΕΝΑΝ εσωτερικό δείκτη, leaf_band_shadow, που δεν τον διαβάζει καμία οθόνη.
// (α) Σκιώδης μετρητής ανά ασθένεια που θέλει υγρό φύλλο: ίδιος με τον κανονικό, εκτός από τις ώρες όπου ο πυρήνας
//     έκρινε το φύλλο στεγνό ενώ ο αισθητήρας έδειχνε πάνω από 10 και έως 15 %· τότε προσθέτει (κάλυψη − 10)/5 της ώρας
//     αντί να μηδενίσει, αν θερμοκρασία και εποχή ευνοούν. Δοκιμή εκτός συστήματος 25/12: replay_band.mjs, παραλλαγή Α.
// (β) Βραδινή διαβροχή: άνοδος κάλυψης ≥ 10 μονάδων από την προηγούμενη ώρα, από τις 17:00 ώρα αγρού και μετά, χωρίς
//     βροχή, με τον αισθητήρα > 2 °C πάνω από το σημείο δρόσου· σημαία όταν το φύλλο μένει υγρό συνεχώς ως τις 02:00–11:59.
// (γ) Σκιώδης δακτύλιος διαφωνίας αισθητήρα–αέρα (dr, da): ίδιος με τον leaf_disagree_ring του T-LEAF-DISAGREE-01, με μία διαφορά —
//     ώρα όπου ο αισθητήρας έδειχνε πάνω από 10 % ΔΕΝ μετρά ως «στεγνός αισθητήρας». Ο κανονικός δακτύλιος και η σημαία
//     leaf_sensor_disagrees μένουν αμετάβλητα· το da λέει μόνο τι ΘΑ έκρινε ο κανόνας (2 νύχτες στις 10) με αυτή τη διαφορά.
// Χρόνος: στιγμές σε UTC (ms)· η «νύχτα» n είναι ημέρα στη ζώνη του αγρού και συνοδεύεται από tz.
// Τα 10 % και τα όρια της βραδινής διαβροχής τα χρησιμοποιεί ΜΟΝΟ αυτός ο δείκτης.
const _SAG_LB = { VAR: 'leaf_band_shadow', LO: 10, EW_RISE: 10, EW_H0: 17, EW_END0: 2, EW_END1: 11, EW_DT: 2, EW_MAX_H: 18 };
function _sagLeafBandParse(raw) {
  try { const o = (typeof raw === 'string') ? JSON.parse(raw) : raw; return (o && o.v === 1 && typeof o === 'object') ? o : null; }
  catch (_e) { return null; }
}
// Κλάσμα ώρας για κάλυψη στη ζώνη· null εκτός ζώνης ή όταν ο πυρήνας έκρινε ήδη το φύλλο υγρό.
function _sagLeafBandFrac(lm, wet) {
  const x = (lm === null || lm === undefined || lm === '') ? NaN : Number(lm);
  if (wet || !Number.isFinite(x) || !(x > _SAG_LB.LO) || !(x <= _SAG_LWS_WET)) return null;
  return (x - _SAG_LB.LO) / (_SAG_LWS_WET - _SAG_LB.LO);
}
// Επόμενη τιμή σκιώδους μετρητή. Ίδια σειρά αποφάσεων με τον κανονικό μετρητή· διαφέρει μόνο στον κλάδο frac.
function _sagLeafBandNext(base, o) {
  const b = Number.isFinite(Number(base)) ? Number(base) : 0, r2 = (x) => parseFloat(x.toFixed(2));
  if (o.lfHere) return o.lfOk ? r2(b + o.tick) : 0;
  if (o.frozen) return b;
  if (o.rainInhibit) return 0;
  if (o.frac !== null && o.frac !== undefined) return o.bandOk ? r2(b + o.tick * o.frac) : 0;
  return o.conditionsOk ? r2(b + o.tick) : 0;
}
// Σκιώδης δακτύλιος διαφωνίας: disHour = η ώρα μέτρησε ως διαφωνία στον κανονικό κανόνα· lm = η ένδειξη που έκρινε εκείνος.
function _sagLeafBandRing(prev, nk, disHour, lm, tick) {
  const r = _sagLeafDisRing(prev).map((e) => [e[0], Number(e[1])]);
  let last = r[r.length - 1];
  if (!last || last[0] !== nk) { last = [nk, 0]; r.push(last); }
  if (disHour && !(Number(lm) > _SAG_LB.LO)) last[1] = parseFloat((last[1] + tick).toFixed(1));
  return r.slice(-_SAG_LDIS_NIGHTS);
}
// Κατάσταση βραδινής διαβροχής: { o: έναρξη (ms UTC) ή null, n: νύχτα της τελευταίας σημαίας, on: 1 όσο ισχύει }.
function _sagLeafBandEw(prev, x) {
  const C = _SAG_LB;
  const st = { o: (prev && Number.isFinite(Number(prev.o)) && prev.o !== null) ? Number(prev.o) : null,
    n: (prev && typeof prev.n === 'string') ? prev.n : null, on: 0 };
  if (!Number.isFinite(x.lmNow)) return st;                       // χωρίς μέτρηση η κατάσταση μένει
  if (!(x.lmNow > _SAG_LWS_WET)) { st.o = null; return st; }      // στέγνωσε: τέλος επεισοδίου
  const rise = Number.isFinite(x.lmPrev) && (x.lmNow - x.lmPrev) >= C.EW_RISE && x.hour >= C.EW_H0 && !x.rain
    && Number.isFinite(x.leafTemp) && Number.isFinite(x.dp) && (x.leafTemp - x.dp) > C.EW_DT;
  if (rise && (st.o === null || (x.now - st.o) > C.EW_MAX_H * 36e5)) st.o = x.now;
  if (st.o !== null && x.hour >= C.EW_END0 && x.hour <= C.EW_END1 && (x.now - st.o) <= C.EW_MAX_H * 36e5 && x.now > st.o) {
    st.on = 1; st.n = moment(st.o).tz(x.tz).format('YYYY-MM-DD');
  }
  return st;
}
'''
sub("const _SAG_LWS_HIGH       = 50;   // συμφωνία με τη γραμμή v4.1 (bySensor > 50)\n",
    "const _SAG_LWS_HIGH       = 50;   // συμφωνία με τη γραμμή v4.1 (bySensor > 50)\n" + BLOCK)

# 3. Φόρτωση κατάστασης αμέσως μετά την κρίση υγρού φύλλου (καμία επίδραση στην κρίση)
sub("  const leafIsWet = _lws.wet;\n",
    "  const leafIsWet = _lws.wet;\n"
    "  // T-LEAFBAND-01 (σκιώδες): μόνο σε καλυμμένη καλλιέργεια· δεν επηρεάζει το leafIsWet ούτε κανέναν μετρητή.\n"
    "  const _lbOn = !!(parameters && parameters.covered_cultivation === true);\n"
    "  const _lbPrev = _lbOn ? _sagLeafBandParse(getVal(measurements, _SAG_LB.VAR, null)) : null;\n"
    "  const _lbFrac = _lbOn ? _sagLeafBandFrac(_lws.lm, leafIsWet) : null;\n"
    "  const _lbC = {};\n"
    "  let _lbDr = null;\n"
    "  let _lbEw = _lbOn ? { o: (_lbPrev && _lbPrev.ew) ? _lbPrev.ew.o : null, n: (_lbPrev && _lbPrev.ew) ? _lbPrev.ew.n : null, on: 0 } : null;\n")

# 4. Βραδινή διαβροχή: στο ίδιο σημείο που ο πυρήνας έχει ήδη την προηγούμενη και την τρέχουσα ώρα
A4 = "      indicators.push({ variable: 'leaf_moisture_prev_hour', value: parseFloat(_weNow.toFixed(1)), metadata: { internal: true } });\n"
sub(A4, A4
    + "      if (_lbOn) {   // T-LEAFBAND-01 (σκιώδες)\n"
    + "        const _lbTz = measurements.timezone || 'Europe/Athens', _lbNow = new Date(measurements.now).getTime();\n"
    + "        if (Number.isFinite(_lbNow)) _lbEw = _sagLeafBandEw(_lbPrev && _lbPrev.ew, { now: _lbNow, hour: moment(_lbNow).tz(_lbTz).hour(), tz: _lbTz,\n"
    + "          lmNow: _weNow, lmPrev: _wePrev, leafTemp: Number(leafTemp), dp: Number(_dpD), rain: _lwsRain1h > _SAG_LWS_RAIN_MM });\n"
    + "      }\n")

# 4β. Σκιώδης δακτύλιος διαφωνίας, δίπλα στον κανονικό (ο κανονικός γράφεται αμέσως μετά, αμετάβλητος)
A4B = "      indicators.push({ variable: 'leaf_disagree_ring', value: JSON.stringify(_ring.slice(-_SAG_LDIS_NIGHTS)),\n"
sub(A4B, "      if (_lbOn) _lbDr = _sagLeafBandRing(_lbPrev && _lbPrev.dr, _nk, _ldHour, _ldLm, _sagTickHours());   // T-LEAFBAND-01 (σκιώδες)\n" + A4B)

# 5. Σκιώδης μετρητής ανά ασθένεια, αμέσως μετά την εγγραφή των κανονικών μετρητών
A5 = "      indicators.push({ variable: maxKey, value: Math.max(prevMaxFir, newCount) });\n"
sub(A5, A5
    + "      if (_lbOn && needsWet) {   // T-LEAFBAND-01 (σκιώδες): ο κανονικός μετρητής έχει ήδη γραφτεί παραπάνω, αμετάβλητος\n"
    + "        const _lbB = (_lbPrev && _lbPrev.c && Number.isFinite(Number(_lbPrev.c[pathogenKey]))) ? Number(_lbPrev.c[pathogenKey]) : prevCount;\n"
    + "        _lbC[pathogenKey] = _sagLeafBandNext(_lbB, { lfHere: _lfHere, lfOk: _lfTempOk && _inSeason, frozen: _frozenHere, rainInhibit,\n"
    + "          frac: _lbFrac, bandOk: tempOk && _inSeason && !_wetInhibit, conditionsOk, tick: _sagTickHours() });\n"
    + "      }\n")

# 6. Ένας δείκτης με όλη την κατάσταση, μετά τον βρόχο των ασθενειών
A6 = "  // T-SOILMODELS-01: συσσωρευτής βαθμοωρών Maryblyt"
sub(A6, "  // T-LEAFBAND-01 (σκιώδες): ΕΝΑΣ εσωτερικός δείκτης· η τιμή είναι κείμενο JSON με την κατάσταση της επόμενης ώρας.\n"
    "  if (_lbOn) {\n"
    "    const _lbDrOut = _lbDr || _sagLeafDisRing(_lbPrev && _lbPrev.dr);   // χωρίς μέτρηση αυτή την ώρα ο δακτύλιος μένει\n"
    "    indicators.push({ variable: _SAG_LB.VAR, value: JSON.stringify({ v: 1, f: _lbFrac === null ? null : parseFloat(_lbFrac.toFixed(2)),\n"
    "      c: _lbC, ew: _lbEw, dr: _lbDrOut, da: _sagLeafDisState(_lbDrOut).active ? 1 : 0, tz: measurements.timezone || 'Europe/Athens' }),\n"
    "      metadata: { internal: true, shadow: true } });\n"
    "  }\n\n" + A6)

# 7. Εξαγωγή για τους ελέγχους
sub("    _sagDryAirShadow,\n", "    _sagDryAirShadow,\n    _sagLeafBandParse,\n    _sagLeafBandFrac,\n    _sagLeafBandNext,\n    _sagLeafBandEw,\n    _sagLeafBandRing,\n")

assert '\r' not in s
out = s.replace('\n', '\r\n').encode('utf-8')
open(dst, 'wb').write(out)
print('OK', dst, len(raw), '→', len(out), 'bytes (+%d)' % (len(out) - len(raw)))
