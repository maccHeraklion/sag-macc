# -*- coding: utf-8 -*-
# Φόρμα v29 → v30 · T-CROPDRIP-01: τα στοιχεία σταλακτών ανά καλλιέργεια δεν χάνονται σε άνοιγμα + αποθήκευση. Χρήση: python <αυτό> custom_html_files/configuration.html
import io, sys
P = sys.argv[1]
s = io.open(P, encoding="utf-8", newline="").read()
assert "\r" not in s and "T-CROPDRIP-01" not in s
def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90])
    s = s.replace(a, b)
# 1 · η φόρτωση περνά και τις τρεις τιμές στην κάρτα της καλλιέργειας
sub("""          plants: c.plants ?? '',
          /* A-SPRAY-OUT""", """          plants: c.plants ?? '',
          /* v30 · T-CROPDRIP-01: χωρίς αυτά οι τρεις τιμές εμφανίζονταν κενές και σβήνονταν στην επόμενη αποθήκευση */
          irrig_emitter_spacing_m: c.irrig_emitter_spacing_m ?? '',
          irrig_row_spacing_m: c.irrig_row_spacing_m ?? '',
          irrig_emitter_lph: c.irrig_emitter_lph ?? '',
          /* A-SPRAY-OUT""")
# 2 · οι κάρτες χτίζονται ΠΡΙΝ φορτωθεί η μέθοδος ποτίσματος, άρα τα πεδία έμεναν κρυμμένα
sub("""        if (conf.irrigation_system!=null) $('irrigation_system').value = conf.irrigation_system;
""", """        if (conf.irrigation_system!=null) $('irrigation_system').value = conf.irrigation_system;
        document.querySelectorAll('#cropsList .cropRow').forEach(function(r){ if (r._syncCropIrrig) r._syncCropIrrig(); });   /* v30 · T-CROPDRIP-01 */
""")
# 3 · ο έλεγχος «εκατοστά αντί για μέτρα» ισχύει και στα πεδία της καλλιέργειας
sub("""    if (el) el.addEventListener('input', function(){ state.dirty = true; });
  });
  /* Τα πεδία εμφανίζονται ΜΟΝΟ σε στάγδην""", """    if (el) el.addEventListener('input', function(){ state.dirty = true; _sagCropUnitRules(row).forEach(_sagUnitGuard); });
  });
  /* Τα πεδία εμφανίζονται ΜΟΝΟ σε στάγδην""")
sub("""function _sagUnitGuardAll(){ _SAG_UNIT_RULES.forEach(_sagUnitGuard); }
""", """/* v30 · T-CROPDRIP-01: οι ίδιοι κανόνες αποστάσεων για τα πεδία ΤΗΣ ΚΑΛΛΙΕΡΓΕΙΑΣ (μόνο σε στάγδην, όπου τα διαβάζει ο πυρήνας). */
var _sagCropUnitSeq = 0;
function _sagCropUnitRules(row){
  var sys = $('irrigation_system');
  if (!sys || sys.value !== 'dripIrrigation') return [];
  var rows = [...document.querySelectorAll('#cropsList .cropRow')], out = [];
  (row ? [row] : rows).forEach(function(r){
    var n = rows.indexOf(r) + 1;
    [['.crop_emit_sp', 'irrig_emitter_spacing_m'], ['.crop_row_sp', 'irrig_row_spacing_m']].forEach(function(p){
      var e = r.querySelector(p[0]), base = _SAG_UNIT_RULES.find(function(x){ return x.id === p[1]; });
      if (!e || !base) return;
      if (!e.id) e.id = 'cropUnit' + (++_sagCropUnitSeq);
      out.push(Object.assign({}, base, { id: e.id, label: base.label + (n > 0 ? ' της καλλιέργειας #' + n : '') }));
    });
  });
  return out;
}
function _sagUnitGuardAll(){ _SAG_UNIT_RULES.concat(_sagCropUnitRules()).forEach(_sagUnitGuard); }
""")
sub("""  var out = [];
  _SAG_UNIT_RULES.forEach(function(rule){
    var r = _sagUnitCheck(rule);""", """  var out = [];
  _SAG_UNIT_RULES.concat(_sagCropUnitRules()).forEach(function(rule){
    var r = _sagUnitCheck(rule);""")
# 4 · «χωρίς στοιχεία σταλακτών»: μετρά και όσα δηλώθηκαν στην ίδια την καλλιέργεια
sub("""    var gens = [...document.querySelectorAll('#cropsList .cropRow .crop_gen')].map(function(x){ return x.value; });
    if (!gens.some(function(g){ return WIDE.indexOf(g) >= 0; })) return;
    var lph""", """    var wide = [...document.querySelectorAll('#cropsList .cropRow')].filter(function(r){
      var g = r.querySelector('.crop_gen'); return g && WIDE.indexOf(g.value) >= 0; });
    if (!wide.length) return;
    var lph""")
sub("""    if (!(lph > 0 && es > 0 && rs > 0)){
      msgs.push('Δεντρώδης""", """    /* v30 · T-CROPDRIP-01: κενό πεδίο καλλιέργειας = ισχύει του αγρού, όπως στον πυρήνα */
    var own = function(r, c){ var e = r.querySelector(c), v = e ? numOrNull(e.value) : null; return v > 0 ? v : null; };
    var missing = wide.some(function(r){
      return !((own(r, '.crop_emit_lph') || lph) > 0 && (own(r, '.crop_emit_sp') || es) > 0 && (own(r, '.crop_row_sp') || rs) > 0); });
    if (missing){
      msgs.push('Δεντρώδης""")
# 5 · κείμενο που δεν διαβάζεται ως αριθμός: ο παραγωγός το μαθαίνει πριν πατήσει ΟΚ, όπως στα πεδία του αγρού
sub("""  readCropsFromUI().forEach(function(c, i){
    if (!c.cultivation_type){
      msgs.push(""", """  [...document.querySelectorAll('#cropsList .cropRow')].forEach(function(r, i){   /* v30 · T-CROPDRIP-01 */
    [['.crop_emit_sp', 'απόσταση σταλακτήρων'], ['.crop_row_sp', 'απόσταση γραμμών'], ['.crop_emit_lph', 'παροχή σταλακτήρα']].forEach(function(p){
      var e = r.querySelector(p[0]);
      if (e && String(e.value).trim() !== '' && numOrNull(e.value) === null)
        msgs.push('Στην καλλιέργεια #' + (i+1) + ' η τιμή στο πεδίο <b>' + p[1] + '</b> δεν είναι έγκυρος αριθμός — θα αποθηκευτεί ΚΕΝΟ.');
    });
  });
  readCropsFromUI().forEach(function(c, i){
    if (!c.cultivation_type){
      msgs.push(""")
io.open(P, "w", encoding="utf-8", newline="").write(s)
print("OK v30")
