# T-VPDCHECK-01 · μέτρηση με τα όρια της βιβλιοθήκης GH_CLIMATE_TARGETS_v7 (SAGDSS_GH, υποψήφια, μη εγκεκριμένη).
# Χρήση: python -X utf8 vpd_library_limits.py <αρχείο VP|> <από ΜΜ-ΗΗ> <ως ΜΜ-ΗΗ> <άνω άριστο> <άνω αποδεκτό>
# Ημέρα = 08:00–18:59 ώρα Ελλάδας. Δείκτης Leonardi 2000: μέσος όρος των 6 ξηρότερων ωρών της ημέρας (1,6 χωρίς απώλειες, 2,2 με απώλειες στη ντομάτα).
import sys, collections
path, a, b = sys.argv[1:4]; opt, acc = float(sys.argv[4]), float(sys.argv[5])
D = collections.OrderedDict()
for l in open(path, encoding='utf-8'):
    if not l.startswith('VP|R|'): continue
    for part in l.strip()[5:].split(' ## '):
        p = part.split('|')
        if not (a <= p[0] <= b): continue
        o = 3 if p[0] < '10-25' else 2
        for h, s in enumerate(p[1].split(' ')):
            if s == '-': continue
            q = (s.split('/') + [''] * 5)[:5]
            if q[0] and q[1] and 8 <= (h + o) % 24 <= 18: D.setdefault(p[0], []).append((float(q[0]), float(q[1]), q[2] == '0'))
print(path.replace('\\', '/').split('/')[-1], a, '→', b, '| άνω άριστο', opt, '| άνω αποδεκτό', acc)
print('μήνας | ημέρες | ώρες ημέρας | >άριστο | >αποδεκτό | >αποδεκτό με υγρό έδαφος και στρες 0 | ημέρες με μέσο 6 ξηρότερων ωρών >1,6 | >2,2')
M = collections.OrderedDict()
for d, v in D.items():
    r = M.setdefault(d[:2], collections.Counter()); r['d'] += 1; r['h'] += len(v)
    r['o'] += sum(x[0] > opt for x in v); r['a'] += sum(x[0] > acc for x in v); r['a0'] += sum(x[0] > acc and x[2] and x[1] < 0.05 for x in v)
    if len(v) >= 6:
        m6 = sum(sorted(x[0] for x in v)[-6:]) / 6; r['m16'] += m6 > 1.6; r['m22'] += m6 > 2.2
T = collections.Counter()
for k, r in list(M.items()) + [('ΣΥΝ', None)]:
    if r is None: r = T
    else: T.update(r)
    print(' %s | %3d | %4d | %4d (%2d%%) | %4d (%2d%%) | %4d | %3d | %3d' % (k, r['d'], r['h'], r['o'], 100 * r['o'] / max(1, r['h']), r['a'], 100 * r['a'] / max(1, r['h']), r['a0'], r['m16'], r['m22']))
