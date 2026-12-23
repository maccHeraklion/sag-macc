import re, glob, collections
INS = set("bactrocera_oleae prays_oleae palpita_unionalis tuta_absoluta myzus_persicae ceratitis_capitata bemisia_tabaci rhynchites_cribripennis rhopalosiphum_padi sitobion_avenae lobesia_botrana cydia_pomonella thrips_tabaci phyllocnistis_citrella euphyllura_phillyreae saissetia_oleae parlatoria_oleae phthorimaea_operculella leptinotarsa_decemlineata tetranychus_urticae panonychus_ulmi panonychus_citri asymmetrasca_decedens empoasca_decipiens".split())
SOILB = set("verticillium_dahliae phytophthora_capsici sclerotinia_sclerotiorum meloidogyne_incognita rhizoctonia_solani".split())
TEST = {'fcd3b4'}
ev = {}; cur = None
for fn in sorted(glob.glob('cc_cmp_*.txt')):
    for line in open(fn, encoding='utf-8'):
        line = line.rstrip('\n')
        if line.startswith('CC|E'):
            p = line[3:].split('|'); cur = dict(i=int(p[0][1:]), f=p[1], kind=p[3], t=p[4], txt='|'.join(p[5:]), off={}); ev[cur['i']] = cur
        elif line.startswith('  ') and cur:
            m = re.match(r'\s+([+-]?\d+)ημ: (.*)$', line)
            if m: cur['off'][int(m.group(1))] = m.group(2)
def lv(s):
    if not s or s.startswith('χωρίς'): return None
    L = set()
    for m in re.finditer(r'★[a-z0-9_.]+=([^·/‖]*)', s):
        x = m.group(1).strip()
        if 'Σοβαρ' in x: L.add(3)
        elif 'Υψηλ' in x or 'πλήρης' in x or 'προς «θερ' in x: L.add(2)
        elif 'Μέτρι' in x: L.add(1)
        elif 'Χαμηλ' in x or 'πριν την' in x: L.add(0)
    return max(L) if L else None
T = collections.Counter(); rows = []
for i in sorted(ev):
    e = ev[i]
    if e['kind'] == 'ημερολόγιο': continue
    path = e['txt'].split(' ')[0].split(',')[0]
    grp = 'έντομα/ακάρεα' if path in INS else ('εδαφογενή' if path in SOILB else 'μύκητες φυλλώματος')
    who = 'δοκιμαστικός αγρός εταιρείας' if e['f'] in TEST else 'παραγωγών'
    pre = [lv(e['off'].get(o)) for o in (-3, -1, 0)]
    pre = [x for x in pre if x is not None]
    if not pre: T[(who, grp, e['kind'], 'χωρίς πακέτο')] += 1; continue
    mx = max(pre)
    lab = 'Υψηλός/Σοβαρός' if mx >= 2 else ('Μέτριος' if mx == 1 else 'Χαμηλός')
    T[(who, grp, 'ψεκασμός' if e['kind'].startswith('ψεκ') else 'καθαρή επιθεώρηση', lab)] += 1
    post = lv(e['off'].get(3))
    rows.append((who, grp, e['kind'][:9], e['f'], e['t'][:10], path, lab, post))
for k in sorted(T): print(k, T[k])
print()
# καθαρές επιθεωρήσεις παραγωγών: πόσες έμειναν Υ/Σ στις +3 ημέρες
c = [r for r in rows if r[0] == 'παραγωγών' and r[2].startswith('επιθ') and r[6] == 'Υψηλός/Σοβαρός']
print('καθαρές με Υ/Σ πριν:', len(c), '· ακόμη Υ/Σ στις +3 ημ.:', sum(1 for r in c if r[7] is not None and r[7] >= 2))
for r in c: print('  ', r[3], r[4], r[5], r[1], '→ +3ημ', r[7])
