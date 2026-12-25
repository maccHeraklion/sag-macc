# T-FORMUX-01 (v32): νέα διάταξη της φόρμας ρυθμίσεων. Ίδια πεδία, ίδια ids, ίδιος κώδικας φόρτωσης/αποθήκευσης.
# Χρήση: python -X utf8 patch_form_ux.py <configuration.html v31> <αρχείο εξόδου>
import re, sys
src = open(sys.argv[1], encoding='utf-8', newline='').read(); assert '\r' not in src
A, Z = src.index('<div class="wrap">'), src.index('<!-- Modals -->')
old = src[A:Z]; used = []
def block(start):
    d = 0
    for m in re.finditer(r'<div\b|</div>', old[start:]):
        d += 1 if m.group() != '</div>' else -1
        if d == 0: return old[start:start + m.end()]
    raise SystemExit('ανοιχτό div')
def f(i, label=None):
    p = old.index('id="%s"' % i); s = old.rindex('<div class="field"', 0, p + 1); b = block(s); assert 'id="%s"' % i in b, i
    used.append(b); b = b.replace(' style="grid-column:1/-1; display:none"', ' style="display:none"')
    if label: b, n = re.subn(r'<label([^>]*)>.*?</label>', lambda m: '<label%s>%s</label>' % (m.group(1), label), b, count=1, flags=re.S); assert n == 1
    return b
def sub(t, d='', i=''): return '<div class="subhead"%s><h3>%s</h3>%s</div>' % (' id="%s"' % i if i else '', t, '<p>%s</p>' % d if d else '')
def qs(*x): return '<div class="qs">' + '\n'.join(x) + '</div>'
def plain(i, label, ph='', typ='text', h=''):
    assert 'id="%s"' % i in old
    a = 'type="date"' if typ == 'date' else 'type="text" inputmode="decimal" placeholder="%s"' % ph
    return '<div class="field"><label>%s</label><input id="%s" %s />%s</div>' % (label, i, a, '<div class="muted">%s</div>' % h if h else '')
def between(a, b): s = old.index(a); return old[s:old.index(b, s)]
zone_help = re.search(r'<label>Ζώνες άρδευσης \(προαιρετικό\)</label>\s*<div class="muted"[^>]*>(.*?)</div>', old, re.S).group(1)
S = [
 ('field', 'Αγρός και θέση', 'Πού βρίσκεται ο αγρός, πόσο μεγάλος είναι και αν είναι θερμοκήπιο.',
  '<div id="map" class="mapbox"></div>' + qs(
   '<div class="field"><label>Συντεταγμένες</label><div class="muted">Πατήστε στον χάρτη ή γράψτε πλάτος και μήκος. Από τη θέση βγαίνει η πρόγνωση καιρού.</div>'
   '<div class="ctl"><input id="coordinates" type="text" class="mono" placeholder="π.χ. 35.3469073, 24.7392214" /><button id="btnClearMarker" class="linkbtn">Καθαρισμός σημείου</button></div></div>',
   f('area'), f('total_plants'), f('elevation_m'), f('covered_cultivation'), f('cover_transmissivity_pct'), f('cover_light_sensor_inside'))),
 ('crops', 'Καλλιέργειες', 'Τι καλλιεργείται στον αγρό και πότε ξεκίνησε κάθε στάδιο.',
  '<div id="cropsList" class="stack"></div><button id="btnAddCrop" class="btn add" type="button">+ Προσθήκη καλλιέργειας</button>'),
 ('soil', 'Έδαφος και αισθητήρες', 'Πόσο νερό κρατά το χώμα και σε ποιο βάθος μετρούν οι αισθητήρες.',
  qs(f('soil_type'), f('stone_fraction_pct')) + sub('Αισθητήρες εδάφους') + between('<div class="muted" id="depthMixNote"', '</div>') + '</div>'
  + qs(f('soilRefWrap'), f('soil_depth_count'), f('soil_depth_port'), f('sensorShallow_depth_cm'), f('sensor_deep_depth_cm'))),
 ('water', 'Πότισμα και νερό', 'Από εδώ βγαίνουν τα λίτρα και η διάρκεια κάθε ποτίσματος.',
  qs(f('irrigation_system'), f('water_quality'), f('has_water_meter'))
  + sub('Σταλάκτες και δίκτυο', 'Με τα στοιχεία του δικτύου σας η δόση και η διάρκεια υπολογίζονται ακριβώς. Χωρίς αυτά χρησιμοποιούνται τυπικές τιμές.')
  + qs(f('irrig_emitter_lph'), f('irrig_emitter_spacing_m'), f('irrig_row_spacing_m'), f('irrig_fw_pct'), f('irrig_efficiency_pct'), f('irrig_rate_calc'))
  + sub('Αλατότητα νερού', 'Συμπληρώστε τα αν έχετε ανάλυση νερού. Χωρίς ανάλυση χρησιμοποιείται η τυπική τιμή της κατηγορίας που επιλέξατε.')
  + qs(plain('water_ecw_dsm', 'EC νερού άρδευσης / έκπλυσης (dS/m)', 'π.χ. 1,6', h='Αυτή η τιμή μπαίνει στον υπολογισμό έκπλυσης αλάτων. Αν η ανάλυση δίνει μS/cm, διαιρέστε με 1.000.'),
       plain('water_ecw_measured_on', 'Ημερομηνία μέτρησης του νερού', typ='date'),
       plain('fert_ecw_dsm', 'EC μείγματος λίπανσης στον σταλάκτη (dS/m)', 'π.χ. 2,8', h='Το τελικό διάλυμα όπως πέφτει στο χωράφι. Αν δεν κάνετε υδρολίπανση, αφήστε το κενό.'),
       plain('fert_ecw_measured_on', 'Ημερομηνία μέτρησης του μείγματος', typ='date'))),
 ('zones', 'Ζώνες άρδευσης', zone_help,
  '<div id="zonesList" class="stack"></div><button id="btnAddZone" class="btn add" type="button" onclick="_sagZoneAdd()">+ Προσθήκη ζώνης</button>'),
 ('hist', 'Ιστορικό και πληγές', 'Βοηθά στην πρόβλεψη ασθενειών που μένουν στο έδαφος ή μπαίνουν από πληγές. Εμφανίζονται μόνο όσα αφορούν τις καλλιέργειές σας.',
  sub('Ασθένειες εδάφους και νηματώδεις', i='histSectionTitle')
  + qs(*[f(i) for i in 'fld_hist_vert fld_hist_phyt fld_hist_scler fld_hist_rhizo fld_susc_years fld_nem_found fld_nem_lab_result fld_nem_lab_date fld_nem_solar fld_nem_resistant fld_knot'.split()])
  + sub('Πληγές στα φυτά', i='woundTitle') + qs(f('fld_wound_pruning'), f('fld_wound_hail'), f('fld_wound_frost'))),
]
OPT = {'zones', 'hist'}
nav = ''.join('<button type="button" class="step%s" data-step="%s"><span class="num">%d</span><span class="tx"><b>%s</b><small id="st_%s">%s</small></span></button>'
  % (' on' if k == 0 else '', s[0], k + 1, s[1], s[0], 'Προαιρετικό' if s[0] in OPT else '') for k, s in enumerate(S))
panels = ''.join('\n<section class="panel" id="p_%s"%s>\n<header><h2>%s</h2><p>%s</p></header>\n%s\n</section>'
  % (s[0], '' if k == 0 else ' hidden', s[1], s[2], s[3]) for k, s in enumerate(S))
new = '''<div class="wrap">
  <div class="topbar"><h1 class="title-main">Ρυθμίσεις αγρού</h1><button id="homeBtn" type="button" class="home-btn">Αρχική</button></div>
  <div id="banner" class="banner" style="display:none"></div>
  <div class="shell">
    <nav class="steps" aria-label="Ενότητες">%s</nav>
    <main class="sheet">%s
      <footer class="actions">
        <button type="button" id="uxPrev" class="btn ghost">Προηγούμενο</button><button type="button" id="uxNext" class="btn ghost">Επόμενο</button>
        <span class="grow"></span><button id="btnSave" class="btn save">Καταχώριση</button>
      </footer>
      <div class="last"><span class="muted">Τελευταία καταχώριση:</span> <span id="lastValidation">—</span> <span id="lastValidationText" class="muted"></span></div>
    </main>
  </div>
  <div style="display:none"><select id="cultivation_type_general"></select><select id="cultivation_type"></select></div>
</div>

''' % (nav, panels)
ids = lambda t: re.findall(r'\bid="([^"]+)"', re.sub(r'<!--.*?-->', '', t, flags=re.S))
miss = set(ids(old)) - set(ids(new)); assert not miss, miss
dup = [i for i in set(ids(new)) if ids(new).count(i) > 1]; assert not dup, dup
CSS = '''
  /* ══ T-FORMUX-01 · v32: έξι ενότητες, μία ερώτηση ανά γραμμή (εξήγηση αριστερά, πεδίο δεξιά). Τα <section hidden> μένουν στο έγγραφο: φόρτωση και αποθήκευση διαβάζουν όλα τα πεδία. ══ */
  :root{ --accent:#1c7a50; --ok:#1c7a50; --ring:rgba(28,122,80,.16); --bg:#f3f6f4; --line:#e2e9e5; --ink:#17251e; --sub:#586860; }
  .wrap{ max-width:1180px; padding:20px 20px 40px; }
  .topbar{ background:none; border:0; box-shadow:none; padding:4px 2px 14px; margin:0; }
  .title-main{ font-size:1.6rem; font-weight:750; letter-spacing:-.02em; }
  .home-btn{ background:#fff; color:var(--ink); border:1px solid var(--line); font-weight:600; font-size:.95rem; }
  .home-btn:hover{ background:#fff; border-color:#b9c9c0; }
  .shell{ display:grid; grid-template-columns:250px minmax(0,1fr); gap:24px; align-items:start; }
  .steps{ display:flex; flex-direction:column; gap:4px; }
  .step{ display:flex; gap:12px; align-items:center; text-align:left; border:0; background:none; border-radius:12px; padding:11px 12px; cursor:pointer; color:var(--ink); font:inherit; }
  .step:hover{ background:#e8efeb; }
  .step.on{ background:#fff; box-shadow:0 1px 3px rgba(20,40,30,.12); }
  .step:focus-visible, .linkbtn:focus-visible, .btn:focus-visible, .home-btn:focus-visible{ outline:3px solid var(--ring); outline-offset:1px; }
  .step .num{ flex:none; width:28px; height:28px; border-radius:50%; display:grid; place-items:center; font-size:.85rem; font-weight:700; background:#dfe8e3; color:#3c4f45; }
  .step.on .num{ background:var(--accent); color:#fff; }
  .step b{ display:block; font-size:.97rem; font-weight:650; line-height:1.25; }
  .step small{ display:block; font-size:.82rem; color:var(--sub); margin-top:2px; }
  .step small.miss{ color:#96500a; } .step small.done{ color:var(--accent); }
  .sheet{ background:#fff; border:1px solid var(--line); border-radius:18px; padding:26px 30px 18px; min-height:560px; display:flex; flex-direction:column; }
  .panel > header{ margin-bottom:18px; } .panel h2{ margin:0; font-size:1.3rem; letter-spacing:-.01em; } .panel header p{ margin:5px 0 0; color:var(--sub); line-height:1.5; max-width:70ch; }
  .subhead{ margin:28px 0 4px; } .subhead h3{ margin:0; font-size:1.03rem; } .subhead p{ margin:4px 0 0; color:var(--sub); font-size:.92rem; line-height:1.5; max-width:70ch; }
  .mapbox{ height:300px; margin-bottom:8px; }
  .town i{ position:absolute; left:-3px; top:-3px; width:6px; height:6px; border-radius:50%; background:#fff; border:1px solid #17251e; }   .town.up span{ left:-46px !important; top:-23px !important; } .town span{ position:absolute; left:7px; top:-9px; white-space:nowrap; color:#fff; font-size:12.5px; font-weight:650; text-shadow:0 0 3px #000,0 0 3px #000,0 1px 2px #000; }
  .stack{ display:flex; flex-direction:column; gap:14px; }
  .btn.add{ margin-top:14px; width:100%; background:#f6faf8; border:1.5px dashed #b6cbc0; color:var(--accent); font-weight:650; }
  .linkbtn{ border:0; background:none; color:var(--accent); font:inherit; font-size:.88rem; font-weight:600; padding:8px 0 0; cursor:pointer; text-decoration:underline; }
  .qs > .field{ display:grid; grid-template-columns:minmax(0,1fr) minmax(0,300px); column-gap:24px; align-items:center; margin:0; padding:10px 0; border-top:1px solid #edf2ef; }
  .qs > .field:first-child{ border-top:0; }
  .qs > .field > label{ grid-column:1; min-height:0; margin:0; font-size:.97rem; color:var(--ink); font-weight:600; }
  /* σύντομη σημείωση κάτω από τον τίτλο, στο ύψος του πεδίου· η μεγάλη επεξήγηση ανοίγει με «?» σε όλο το πλάτος */
  .qs > .field > .muted{ grid-column:1; font-size:.86rem !important; margin-top:2px !important; line-height:1.35; }
  .qs > .field > .muted + .muted{ grid-row:3; }
  .qs > .field > .muted:empty{ display:none; }
  .qs > .field > input, .qs > .field > select, .qs > .field > .ctl{ grid-column:2; grid-row:1 / span 2; }
  .qs > .field:not(:has(> .muted:not(.help))) > input, .qs > .field:not(:has(> .muted:not(.help))) > select{ grid-row:1; }
  .qs > .field > .unitHint{ grid-column:1 / -1; grid-row:5; }
  .qs > .field > .muted.help{ grid-column:1 / -1; grid-row:4; font-size:.9rem !important; background:#f1f7f4; border-left:3px solid var(--accent); border-radius:0 8px 8px 0; padding:10px 14px; color:#33443b; line-height:1.5; margin-top:10px !important; }
  .qs > .field > .muted.help[hidden]{ display:none; }
  .q{ position:relative; display:inline-grid; place-items:center; width:22px; height:22px; margin-left:8px; padding:0; border-radius:50%; border:1px solid #b6cbc0; background:#fff; color:var(--accent); font-family:inherit; font-size:.82rem; font-weight:700; line-height:1; cursor:pointer; vertical-align:middle; }
  .q::after{ content:''; position:absolute; inset:-11px; }
  .q:hover, .q[aria-expanded=true]{ background:var(--accent); border-color:var(--accent); color:#fff; } .q:focus-visible{ outline:3px solid var(--ring); outline-offset:2px; }
  input[type=text], input[type=number], input[type=date], select{ font-size:1rem; min-height:44px; border-color:#cfdbd4; }
  .cropRow{ background:#fff; border-color:var(--line); }
  .cropGrid{ grid-template-columns:repeat(2,minmax(0,1fr)); }
  .periodRow{ grid-template-columns:minmax(0,1fr) minmax(0,260px); align-items:center; }
  .periodRow .field label{ display:none; } .periodName{ padding:0; }
  .btn{ font-weight:650; } .btn.danger{ background:none; color:#b3261e; box-shadow:none; }
  .btn.danger:hover{ background:#fdf0ef; }
  .actions{ display:flex; gap:10px; align-items:center; margin-top:auto; padding-top:26px; } .actions .grow{ flex:1; }
  .actions [disabled]{ visibility:hidden; }
  .last{ margin-top:14px; padding-top:12px; border-top:1px solid #edf2ef; font-size:.88rem; } .last .dot{ display:inline-block; margin-right:6px; }
  @media (max-width:920px){
    .wrap{ padding:12px 12px 28px; } .shell{ grid-template-columns:minmax(0,1fr); gap:12px; }
    .steps{ display:grid; grid-template-columns:1fr 1fr; gap:6px; } .step{ background:#fff; border:1px solid var(--line); padding:9px 10px; gap:9px; min-width:0; } .step.on{ border-color:var(--accent); }
    .step b{ font-size:.88rem; } .step small{ font-size:.76rem; } .step .num{ width:24px; height:24px; }
    .sheet{ padding:18px 16px 14px; border-radius:14px; min-height:0; }
  }
  @media (max-width:680px){
    .qs > .field{ display:flex; flex-direction:column; gap:0; padding:12px 0; align-items:stretch; } .qs > .field > input, .qs > .field > select, .qs > .field > .ctl{ margin-top:9px; align-self:stretch; }
    .qs > .field > .muted.help{ order:0; } .qs > .field > input, .qs > .field > select, .qs > .field > .ctl{ order:1; } .qs > .field > .muted:not(.help), .qs > .field > .unitHint{ order:2; }
    .cropGrid, .periodRow{ grid-template-columns:minmax(0,1fr); } .cropRow{ padding:14px; } .cropExtra, .cropIrrigGrid{ grid-template-columns:minmax(0,1fr) !important; }
    .actions{ flex-wrap:wrap; } .actions .btn.ghost{ flex:1; } .actions .grow{ display:none; } .actions .save{ flex-basis:100%; } .actions [disabled]{ display:none; }
  }
</style>'''
JS = '''
/* T-FORMUX-01 (v32): εναλλαγή ενοτήτων και ένδειξη ελλείψεων. Δεν γράφει σε κανένα πεδίο. */
var _uxOrder = ['field','crops','soil','water','zones','hist'], _uxAt = 0;
function _uxGo(i){
  _uxAt = Math.max(0, Math.min(_uxOrder.length - 1, i));
  _uxOrder.forEach(function(k, j){ $('p_' + k).hidden = j !== _uxAt; });
  document.querySelectorAll('.step').forEach(function(b, j){ b.classList.toggle('on', j === _uxAt); if (j === _uxAt) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  $('uxPrev').disabled = _uxAt === 0; $('uxNext').disabled = _uxAt === _uxOrder.length - 1;
  if (_uxAt === 0 && state.map) state.map.invalidateSize();
  _uxStatus();
}
function _uxJump(i){ _uxGo(i); try { $('p_' + _uxOrder[_uxAt]).parentNode.scrollIntoView({ block: 'start' }); } catch (e) {} }
function _uxStatus(){
  try{
    var has = function(id){ return String($(id).value || '').trim() !== ''; };
    var miss = {
      field: [!parseCoordinates($('coordinates').value) && 'θέση', !has('area') && 'έκταση'],
      crops: [!currentCropTypes().length && 'καλλιέργεια'],
      soil:  [!has('soil_type') && 'τύπος εδάφους'],
      water: [!has('irrigation_system') && 'μέθοδος', !has('water_quality') && 'ποιότητα νερού']
    };
    Object.keys(miss).forEach(function(k){ var m = miss[k].filter(Boolean), e = $('st_' + k); e.textContent = m.length ? (m.length > 1 ? 'Λείπουν: ' : 'Λείπει: ') + m.join(', ') : 'Τα βασικά υπάρχουν'; e.className = m.length ? 'miss' : 'done'; });
    $('woundTitle').style.display = ['fld_wound_pruning','fld_wound_hail','fld_wound_frost'].some(function(i){ return $(i).style.display !== 'none'; }) ? '' : 'none';
    document.querySelectorAll('#cropsList .cropRow').forEach(function(r, i){
      var t = r.querySelector('.crop_type'), o = t && t.value && t.options[t.selectedIndex];
      r.querySelector('.cropRowTop .muted').textContent = 'Καλλιέργεια ' + (i + 1) + (o ? ' · ' + o.text : '');
    });
  }catch(e){}
}
/* επεξηγήσεις: όσες είναι σταθερές και μεγάλες κλείνουν πίσω από «?». Όσες έχουν id τις γράφει ο κώδικας ανάλογα με την επιλογή και μένουν ορατές. */
document.querySelectorAll('.qs > .field').forEach(function(f, n){
  var l = f.querySelector('label'); if (!l || f.querySelector('#coordinates')) return;
  Array.prototype.filter.call(f.children, function(e){ return e.className === 'muted' && !e.id && e.textContent.replace(/\\s+/g, ' ').trim().length > 30; }).forEach(function(e, k){
    var b = document.createElement('button'); b.type = 'button'; b.className = 'q'; b.textContent = '?';
    e.id = 'help_' + n + '_' + k; e.classList.add('help'); e.hidden = true;
    b.setAttribute('aria-label', 'Επεξήγηση: ' + l.textContent.trim()); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', e.id);
    b.onclick = function(ev){ ev.preventDefault(); e.hidden = !e.hidden; b.setAttribute('aria-expanded', String(!e.hidden)); };
    l.appendChild(b);
  });
});
document.querySelectorAll('.step').forEach(function(b, j){ b.onclick = function(){ _uxJump(j); }; });
$('uxPrev').onclick = function(){ _uxJump(_uxAt - 1); }; $('uxNext').onclick = function(){ _uxJump(_uxAt + 1); };
/* το μήνυμα της καταχώρισης γράφεται και δίπλα στο κουμπί: η κορυφή είναι συνήθως εκτός οθόνης όταν το πατάς */
$('btnSave').addEventListener('click', function(){ _uxSaid = true; }, true);
['input','change','click'].forEach(function(ev){ document.addEventListener(ev, function(){ setTimeout(_uxStatus, 0); }); });
_uxGo(0);

'''
out = src[:A] + new + src[Z:]
def rep(a, b):
    global out; assert out.count(a) == 1, (out.count(a), a[:70]); out = out.replace(a, b)
rep('</style>', CSS)
rep('/* TagoIO Bindings + Home button */', JS + '/* TagoIO Bindings + Home button */')
rep('else if (state.loaded && !state.confCorrupt){ hideBanner(); }\n}', 'else if (state.loaded && !state.confCorrupt){ hideBanner(); }\n  _uxStatus();   /* v32 · T-FORMUX-01 */\n}')
assert out.count('καλλιέργεια παραπάνω.') == 4; out = out.replace('καλλιέργεια παραπάνω.', 'καλλιέργεια, στην ενότητα «Καλλιέργειες».')
rep('.setView([38.0, 23.7], 6);', ".setView([35.22, 24.9], $('map').clientWidth < 560 ? 7 : 8);   /* v32: αρχική εικόνα η Κρήτη */")
rep("{ maxZoom: 19, attribution: 'Labels &copy; Esri' }", "{ minZoom: 10, maxZoom: 19, attribution: 'Labels &copy; Esri' }")
rep("  L.control.layers(state.baseLayers, state.overlayLayers", """  /* v32: ως το επίπεδο 9 τα πλακίδια γράφουν λίγες πόλεις και μόνο λατινικά — δικά μας ελληνικά ονόματα· από το 10 και μέσα τα χωριά έρχονται από τα πλακίδια */
  const towns = L.layerGroup([['Χανιά',35.512,24.018],['Παλαιόχωρα',35.231,23.681],['Ρέθυμνο',35.366,24.482],['Τυμπάκι',35.072,24.768],['Ηράκλειο',35.339,25.133],['Άγιος Νικόλαος',35.191,25.717,'up'],['Ιεράπετρα',35.008,25.736],['Σητεία',35.208,26.105]]
    .filter(function(t){ return !(t[3] && $('map').clientWidth < 560); })
    .map(function(t){ return L.marker([t[1], t[2]], { interactive:false, icon: L.divIcon({ className:'town ' + (t[3] || ''), iconSize:[0,0], html:'<i></i><span>' + t[0] + '</span>' }) }); }));
  const townsSync = function(){ if (state.map.getZoom() < 10) towns.addTo(state.map); else state.map.removeLayer(towns); };
  state.map.on('zoomend', townsSync); townsSync();
  L.control.layers(state.baseLayers, state.overlayLayers""")
rep("dh.textContent = 'Ή δηλώστε τα φυτά ανά καλλιέργεια, στην ενότητα «Καλλιέργειες».'", "dh.textContent = ''")
# το παράθυρο επιβεβαίωσης χωρά και σε σύντομη ενότητα
rep("card.style.marginTop = modalTop(anchor) + 'px';", "card.style.marginTop = Math.max(12, Math.min(modalTop(anchor), h - card.offsetHeight - 16)) + 'px';   /* v32 · T-FORMUX-01 */")
rep("function showBanner(msg, kind='warn'){", "var _uxSaid = false;   /* v32: true αφού πατηθεί «Καταχώριση» */\nfunction showBanner(msg, kind='warn'){\n  if (_uxSaid && $('saveMsg')){ $('saveMsg').textContent = msg; $('saveMsg').className = 'savemsg ' + (kind==='info'?'info':'warn'); $('saveMsg').hidden = false; }")
rep("function hideBanner(){ ", "function hideBanner(){ if ($('saveMsg')) $('saveMsg').hidden = true; ")
rep('<footer class="actions">', '<div id="saveMsg" class="savemsg" role="status" hidden></div>\n      <footer class="actions">')
rep('</style>', '.savemsg{margin-top:16px;padding:12px 14px;border-radius:10px;border:1px solid;font-weight:600;line-height:1.45}.savemsg[hidden]{display:none}.savemsg.warn{background:#fff1ec;border-color:#f3c9bb;color:#8a1c12}.savemsg.info{background:#eaf4ee;border-color:#bfdccb;color:#14532d}\n</style>')
open(sys.argv[2], 'w', encoding='utf-8', newline='').write(out); print('OK', len(out.encode()), 'πεδία', len(re.findall(r'<(?:input|select)\b', new)), 'από', len(re.findall(r'<(?:input|select)\b', re.sub(r'<!--.*?-->', '', old, flags=re.S))))
