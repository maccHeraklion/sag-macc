# T-VPDCHECK-01 · ώρες πάνω από το άνω άριστο VPD ανά στάδιο και φως (Shamshiri et al. 2018, Πίνακας 4, ντομάτα θερμοκηπίου).
# Χρήση: python -X utf8 vpd_stage_limits.py <αρχείο VP|> <από ΜΜ-ΗΗ> <ως ΜΜ-ΗΗ> <ΜΜ-ΗΗ αλλαγής σε καρποφορία ή 00-00>
# Παραδοχές: στάδιο από ημερομηνία (όχι από δήλωση παραγωγού)· ημέρα = 08:00–18:59 ώρα Ελλάδας· το φως δεν μετριέται, άρα δίνονται και τα δύο όρια (ήλιος, συννεφιά).
import sys, collections
path, a, b, sw = sys.argv[1:5]
LIM = {'veg': (1.069, 0.895, 0.701), 'fruit': (1.425, 1.193, 0.935)}   # ήλιος, συννεφιά, νύχτα
M = collections.OrderedDict()
def off(d): return 3 if d < '10-25' else 2
for l in open(path, encoding='utf-8'):
    if not l.startswith('VP|R|'): continue
    for part in l.strip()[5:].split(' ## '):
        p = part.split('|')
        if not (a <= p[0] <= b): continue
        st = 'fruit' if p[0] >= sw else 'veg'
        for h, s in enumerate(p[1].split(' ')):
            if s == '-': continue
            q = (s.split('/') + [''] * 5)[:5]
            if not (q[0] and q[1]): continue
            v, ip, fm = float(q[0]), float(q[1]), (float(q[2]) if q[2] else None)
            lh = (h + off(p[0])) % 24; day = 8 <= lh <= 18
            r = M.setdefault((p[0][:2], st), collections.Counter()); dd = M.setdefault(('days', p[0][:2], st), collections.defaultdict(int))
            r['hours'] += 1; r['dayh'] += day
            sun, cl, ni = LIM[st]
            if day and v > sun:
                r['sun'] += 1; dd[p[0]] += 1
                if fm == 0: r['sun_wet'] += 1; r['sun_wet0'] += ip < 0.05
            if day and v > cl: r['cloud'] += 1
            if (not day) and v > ni: r['night'] += 1
            if v > 2 and fm == 0: r['gt2wet'] += 1
print(path.replace('\\', '/').split('/')[-1], a, '→', b, 'αλλαγή σταδίου', sw)
print('μήνας στάδιο | ώρες ημέρας | >όριο ήλιου | από αυτές υγρό έδαφος | από αυτές στρες 0 | ημέρες με ≥4 τέτοιες ώρες / ημέρες με ≥1 | >όριο συννεφιάς | νύχτα >όριο νύχτας | (παλιά μέτρηση: >2 με υγρό έδαφος)')
T = collections.Counter()
for k, r in M.items():
    if k[0] == 'days': continue
    dd = M[('days',) + k]
    print(' %s %-5s | %4d | %4d (%2d%%) | %4d | %4d | %2d / %2d | %4d | %4d | %4d' % (k[0], k[1], r['dayh'], r['sun'], 100 * r['sun'] / max(1, r['dayh']), r['sun_wet'], r['sun_wet0'], sum(1 for x in dd.values() if x >= 4), len(dd), r['cloud'], r['night'], r['gt2wet']))
    T.update(r); T['d4'] += sum(1 for x in dd.values() if x >= 4); T['d1'] += len(dd)
print(' ΣΥΝΟΛΟ   | %4d | %4d (%2d%%) | %4d | %4d | %2d / %2d | %4d | %4d | %4d' % (T['dayh'], T['sun'], 100 * T['sun'] / max(1, T['dayh']), T['sun_wet'], T['sun_wet0'], T['d4'], T['d1'], T['cloud'], T['night'], T['gt2wet']))
