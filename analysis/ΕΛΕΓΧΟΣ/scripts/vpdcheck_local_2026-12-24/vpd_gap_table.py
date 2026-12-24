# T-VPDCHECK-01 · πίνακας κενού: ώρες με ξηρό αέρα ΚΑΙ υγρό έδαφος (συντελεστής εδάφους 0), ανά τύπο στρες που έγραψε ο πυρήνας.
# Χρήση: python -X utf8 vpd_gap_table.py <αρχείο VP|> <από ΜΜ-ΗΗ> <ως ΜΜ-ΗΗ>   (ημέρες UTC, κλειστό διάστημα)
import sys, collections
path, a, b = sys.argv[1], sys.argv[2], sys.argv[3]
H = []
for l in open(path, encoding='utf-8'):
    if not l.startswith('VP|R|'): continue
    for part in l.strip()[5:].split(' ## '):
        p = part.split('|')
        if not (a <= p[0] <= b): continue
        for h, s in enumerate(p[1].split(' ')):
            if s == '-': continue
            q = (s.split('/') + [''] * 5)[:5]
            if q[0] and q[1]: H.append((p[0], h, float(q[0]), float(q[1]), float(q[2]) if q[2] else None, q[4]))
days = sorted({x[0] for x in H})
print(path.replace('\\', '/').split('/')[-1], a, '→', b, '| ημέρες με εγγραφές', len(days), '| ώρες', len(H), '| ώρες με έδαφος κάτω από το όριο (συντελεστής > 0):', sum(1 for x in H if x[4]), '| μέγιστο VPD', max(x[2] for x in H))
for lo, hi in ((1.5, 2.0), (2.0, 2.5), (2.5, 3.0), (3.0, 99)):
    q = [x for x in H if lo < x[2] <= hi]; wet = [x for x in q if x[4] == 0]
    z = [x for x in wet if x[3] < 0.05]; t = collections.Counter(x[5] for x in wet if x[3] >= 0.05)
    med = lambda k: (sorted(x[3] for x in wet if x[3] >= 0.05 and x[5] == k) or [0])[len([x for x in wet if x[3] >= 0.05 and x[5] == k]) // 2]
    print('  VPD %.1f–%s: ώρες %d σε %d ημέρες | υγρό έδαφος %d | από αυτές στρες 0: %d (σε %d ημέρες) | με στρες: %s' % (lo, hi if hi < 99 else '…', len(q), len({x[0] for x in q}), len(wet), len(z), len({x[0] for x in z}),
          ', '.join('%s %d ώρες (τυπικό %.1f)' % (k, c, med(k)) for k, c in t.most_common()) or '-'))
