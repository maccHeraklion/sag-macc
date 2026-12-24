# T-DRYAIR-01 · προσθέτει στον πυρήνα τον ΣΚΙΩΔΗ δείκτη «ξηρός αέρας» → v50.203.
# Χρήση: python -X utf8 patch_v50203_dryair.py <runPerTich.js εισόδου> <αρχείο εξόδου>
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

assert 'dryair' not in s.lower(), 'ο πυρήνας έχει ήδη κώδικα dryair'

# 1. Έκδοση
sub("const SAG_KERNEL_VERSION = 'v50.202 · 2026-12-24';   // SC-0049: μόνο διατύπωση στην κάρτα «Αξιοπιστία μετρήσεων»",
    "const SAG_KERNEL_VERSION = 'v50.203 · 2026-12-24';   // SC-0056 · T-DRYAIR-01: σκιώδης δείκτης «ξηρός αέρας» (μόνο νέα μεταβλητή dryair_shadow)\n"
    "// Προηγούμενη: 'v50.202 · 2026-12-24';   // SC-0049: μόνο διατύπωση στην κάρτα «Αξιοπιστία μετρήσεων»")

# 2. Το στάδιο της καλλιέργειας κρατιέται για τον σκιώδη δείκτη (καμία άλλη χρήση)
sub("            const _stNow = cropParams.stage;\n",
    "            const _stNow = cropParams.stage;\n"
    "            _SAG_DRYAIR_STAGE[crop.id] = _stNow;   // T-DRYAIR-01: μόνο για τον σκιώδη δείκτη\n")

# 3. Ο κώδικας του δείκτη, πριν από το _sagZonesSend
BLOCK = r'''// ══ T-DRYAIR-01 (v50.203) · ΣΚΙΩΔΗΣ δείκτης «ξηρός αέρας» σε καλυμμένους αγρούς ══════════════════════
// ΔΕΝ αγγίζει την κάρτα, το field_bundle, το στρες, την άρδευση ή ειδοποίηση. Γράφει ΜΟΝΟ τη μεταβλητή
// dryair_shadow στον αγρό, που δεν τη διαβάζει καμία οθόνη ή εξαγωγή. Μία εγγραφή την ημέρα.
// Χρόνος: η εγγραφή έχει χρονοσήμανση UTC· το πεδίο day είναι ημέρα Ελλάδας και συνοδεύεται από tz (SC-0056, εξαίρεση από το UTC).
// Πρόταση: analysis/ΕΛΕΓΧΟΣ/ΠΡΟΤΑΣΗ_ΣΚΙΩΔΗΣ_ΔΕΙΚΤΗΣ_ΞΗΡΟΥ_ΑΕΡΑ_2026-12-24.md
// Πότε τρέχει: στην πρώτη ωριαία εκτέλεση μεταξύ 19:00 και 22:59 ώρα Ελλάδας (η ημέρα 08–18 έχει κλείσει).
// Τι διαβάζει: 1 εγγραφή dryair_shadow (έγινε ήδη σήμερα;) και, μία φορά την ημέρα, το field_bundle
//   από χθες 00:00 (περίπου 55 εγγραφές)· στην πρώτη εκτέλεση ή μετά από κενό > 2 ημερών, 10 ημέρες.
// Ωριαία τιμή = η τελευταία εγγραφή field_bundle της ώρας (παράθυρο 1 ώρα, βήμα 1 ώρα).
//   dry6 = μέσος όρος των 6 ξηρότερων ωριαίων VPD της ημέρας Ελλάδας μεταξύ 08:00 και 18:59· θέλει >= 8 ώρες.
//   βαθμίδα: <= 1,6 normal · 1,6–2,2 dry · > 2,2 very_dry (Leonardi 2000, ντομάτα· αλλού παραδοχή).
//   πότισμα = άνοδος υγρασίας ριζοστρώματος >= 1 μονάδα μεταξύ διαδοχικών εξαώρων UTC (ορισμός T-ZONECARD-01).
//   υπάρχει καλλιέργεια = >= 2 ημέρες με πότισμα στις τελευταίες 10· αλλιώς no_crop, χωρίς βαθμίδα.
// Όρια ανά καλλιέργεια: GH_CLIMATE_TARGETS_v7 (SAGDSS_GH, υποψήφια). Τα χρησιμοποιεί ΜΟΝΟ αυτός ο δείκτης.
const _SAG_DRYAIR = { VAR: 'dryair_shadow', TZ: 'Europe/Athens', H0: 8, H1: 18, MINH: 8, TOP: 6, C1: 1.6, C2: 2.2,
  RISE: _SAG_ZONE.RISE, SLOT_MS: _SAG_ZONE.SLOT_MS, WIN: 10, MINWET: 2, RUN_H0: 19, RUN_H1: 22, SEED_DAYS: 10 };
const _SAG_DRYAIR_LIMITS = {
  tomato:   { ok: 1.5, opt: { transplant: 1.07, vegetative: 1.07, flowering: 1.43, fruiting: 1.43 }, optDefault: 1.43 },
  cucumber: { ok: 1.5, opt: {}, optDefault: 1.10 },
};
let _SAG_DRYAIR_STAGE = {};
// Εγγραφές field_bundle -> [{t, vpd, ipsi, fm, rz}] κατά χρόνο. Ό,τι δεν διαβάζεται παραλείπεται.
function _sagDryAirRows(records, cropId) {
  const out = [];
  const num = (e) => { const v = (e && typeof e === 'object') ? e.value : e; return (v === null || v === undefined || v === '') ? NaN : Number(v); };
  for (const r of (records || [])) {
    const t = Date.parse(r && r.time);
    if (!Number.isFinite(t)) continue;
    let payload = null;
    try {
      const meta = r.metadata || {};
      payload = (meta.schema && meta.schema.compression === 'deflate-raw-base64' && meta.data)
        ? decompressFieldBundle(meta.data) : meta;
    } catch (_e) { continue; }
    if (!payload) continue;
    const list = Array.isArray(payload.crops) ? payload.crops : [];
    const crop = list.find(c => c && c.id === cropId) || list[0];
    const ind = Object.assign({}, payload.shared || {}, (crop && crop.indicators) || {});
    const rzE = ind.soil_moisture_rootzone;
    const rzStale = !!(rzE && typeof rzE === 'object' && rzE.metadata && rzE.metadata._s === 1);
    out.push({ t, vpd: num(ind.vpd), ipsi: num(ind.ipsi), fm: num(ind.ipsi_f_M_base), rz: rzStale ? NaN : num(rzE) });
  }
  return out.sort((a, b) => a.t - b.t);
}
function _sagDryAirClass(d6) {
  if (!Number.isFinite(d6)) return null;
  return d6 > _SAG_DRYAIR.C2 ? 'very_dry' : (d6 > _SAG_DRYAIR.C1 ? 'dry' : 'normal');
}
// Καθαρή συνάρτηση: τα μεγέθη μίας ημέρας Ελλάδας (dayKey 'YYYY-MM-DD'). lim = {ok, opt} ή null.
function _sagDryAirDay(rows, dayKey, lim) {
  const C = _SAG_DRYAIR, byHour = {};
  for (const x of (rows || [])) {
    if (!Number.isFinite(x.vpd)) continue;
    const m = moment(x.t).tz(C.TZ);
    if (m.format('YYYY-MM-DD') !== dayKey) continue;
    const h = m.hour();
    if (h < C.H0 || h > C.H1) continue;
    if (!byHour[h] || x.t >= byHour[h].t) byHour[h] = x;        // η τελευταία εγγραφή της ώρας
  }
  const hrs = Object.values(byHour), v = hrs.map(x => x.vpd).sort((a, b) => b - a);
  const r2 = (x) => Math.round(x * 100) / 100;
  const res = { n_hours: hrs.length, dry6: null, vpd_max: v.length ? r2(v[0]) : null,
    h_above_ok: null, h_above_opt: null, soil_wet_hours: null };
  if (hrs.length >= C.MINH) res.dry6 = r2(v.slice(0, C.TOP).reduce((a, b) => a + b, 0) / C.TOP);
  if (lim && Number.isFinite(lim.ok)) {
    res.h_above_ok = hrs.filter(x => x.vpd > lim.ok).length;
    res.soil_wet_hours = hrs.filter(x => x.vpd > lim.ok && x.fm === 0).length;
  }
  if (lim && Number.isFinite(lim.opt)) res.h_above_opt = hrs.filter(x => x.vpd > lim.opt).length;
  return res;
}
// Καθαρή συνάρτηση: (προηγούμενη κατάσταση, γραμμές) -> νέα κατάσταση {v, s, m, wd[]}. wd = ημέρες Ελλάδας με πότισμα.
function _sagDryAirWater(prev, rows) {
  const C = _SAG_DRYAIR;
  const st = (prev && prev.v === 1) ? { v: 1, s: prev.s, m: prev.m, wd: (prev.wd || []).slice() } : { v: 1, s: null, m: null, wd: [] };
  for (const x of (rows || [])) {
    if (!Number.isFinite(x.rz)) continue;
    const slot = Math.floor(x.t / C.SLOT_MS);
    if (st.s !== null && slot <= st.s) continue;                // μόνο το πρώτο δείγμα κάθε εξαώρου
    if (st.s !== null && slot - st.s === 1 && x.rz - st.m >= C.RISE) {
      const d = moment(x.t).tz(C.TZ).format('YYYY-MM-DD');
      if (!st.wd.includes(d)) st.wd.push(d);
    }
    st.s = slot; st.m = x.rz;
  }
  st.wd = st.wd.sort().slice(-C.WIN);
  return st;
}
function _sagDryAirPresent(st, dayKey) {
  const C = _SAG_DRYAIR, d0 = Date.parse(dayKey + 'T00:00:00Z');
  const n = ((st && st.wd) || []).filter(d => { const k = (d0 - Date.parse(d + 'T00:00:00Z')) / 864e5; return k >= 0 && k < C.WIN; }).length;
  return n >= C.MINWET;
}
async function _sagDryAirShadow(dev, fieldConfig, fieldName, crops, nowMs) {
  if (!fieldConfig || !fieldConfig.covered_cultivation) return false;
  const C = _SAG_DRYAIR, loc = moment(nowMs).tz(C.TZ), hh = loc.hour();
  if (hh < C.RUN_H0 || hh > C.RUN_H1) return false;
  const crop = (crops || [])[0];
  if (!crop) return false;
  const day = loc.format('YYYY-MM-DD');
  // Αν η ανάγνωση αποτύχει, πετάει: ΠΟΤΕ δεν ξαναρχίζουμε από κενή κατάσταση πάνω σε υπάρχουσα.
  const last = ((await dev.getData({ variables: [C.VAR], qty: 1 })) || [])[0];
  const lm = (last && last.metadata) || null;
  if (lm && lm.day === day) return false;                       // η σημερινή εγγραφή υπάρχει
  let prev = lm ? lm.state : null;
  const gapDays = lm && lm.day ? (Date.parse(day + 'T00:00:00Z') - Date.parse(lm.day + 'T00:00:00Z')) / 864e5 : Infinity;
  const seeded = !prev || !(gapDays <= 2);
  if (seeded) prev = null;
  const startMs = seeded ? nowMs - C.SEED_DAYS * 864e5 : loc.clone().startOf('day').subtract(1, 'day').valueOf();
  const hist = await dev.getData({ variables: [FIELD_BUNDLE_VAR], qty: seeded ? 500 : 200, start_date: new Date(startMs).toISOString() });
  const rows = _sagDryAirRows(hist, crop.id);
  const type = String(crop.cultivation_type || '');
  const stage = _SAG_DRYAIR_STAGE[crop.id] || null;
  const L = _SAG_DRYAIR_LIMITS[type] || null;
  const lim = L ? { ok: L.ok, opt: (stage && L.opt[stage]) || L.optDefault } : null;
  const dv = _sagDryAirDay(rows, day, lim);
  const st = _sagDryAirWater(prev, rows);
  const present = _sagDryAirPresent(st, day);
  const cls = _sagDryAirClass(dv.dry6);
  const value = !present ? 'no_crop' : (cls === null ? 'no_data' : (L ? cls : 'no_limit'));
  await dev.sendData([{ variable: C.VAR, value, metadata: { shadow: true, day, tz: C.TZ, crop: type, stage,
    dry6: dv.dry6, n_hours: dv.n_hours, vpd_max: dv.vpd_max, h_above_ok: dv.h_above_ok, h_above_opt: dv.h_above_opt,
    soil_wet_hours: dv.soil_wet_hours, crop_present: present ? 1 : 0, lim_ok: lim ? lim.ok : null, lim_opt: lim ? lim.opt : null,
    seeded, state: st } }]);
  console.log('[' + (fieldName || '—') + '] T-DRYAIR-01 (σκιώδες): ' + value + ' · dry6 ' + (dv.dry6 === null ? '—' : dv.dry6)
    + ' · ώρες ' + dv.n_hours + (seeded ? ' · από ιστορικό' : ''));
  return true;
}

'''
sub("async function _sagZonesSend(dev, fieldConfig, fieldName, dailyTich) {\n",
    BLOCK + "async function _sagZonesSend(dev, fieldConfig, fieldName, dailyTich) {\n")

# 4. Κλήση: μετά το σκιώδες της ζώνης, ποτέ δεν ρίχνει τον αγρό
A = "          catch (_eZc) { console.log('[' + fieldName + '] T-ZONECARD-01: το σκιώδες απέτυχε (' + ((_eZc && _eZc.message) || _eZc) + ')'); } }\n"
sub(A, A
    + "        // T-DRYAIR-01: σκιώδες — ΜΕΤΑ το bundle, δεν αγγίζει την κάρτα, ποτέ δεν ρίχνει τον αγρό.\n"
    + "        if (hourTich) { try { await _sagDryAirShadow(dev_to_send_meas, fieldConfig, fieldName, crops, Date.now()); }\n"
    + "          catch (_eDa) { console.log('[' + fieldName + '] T-DRYAIR-01: το σκιώδες απέτυχε (' + ((_eDa && _eDa.message) || _eDa) + ')'); } }\n")

# 5. Εξαγωγή για τους ελέγχους
sub("    _sagZoneShadow,\n", "    _sagZoneShadow,\n    _sagDryAirRows,\n    _sagDryAirDay,\n    _sagDryAirWater,\n    _sagDryAirPresent,\n    _sagDryAirClass,\n    _sagDryAirShadow,\n")

assert '\r' not in s
out = s.replace('\n', '\r\n').encode('utf-8')
open(dst, 'wb').write(out)
print('OK', dst, len(raw), '→', len(out), 'bytes (+%d)' % (len(out) - len(raw)))
