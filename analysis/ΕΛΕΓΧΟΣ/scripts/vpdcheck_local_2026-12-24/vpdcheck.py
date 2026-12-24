# T-VPDCHECK-01 · πόσες ώρες είχε ο αγρός ξηρό αέρα (VPD) και τι στρες έδειχνε ο πυρήνας. Είσοδος: αρχεία VP| του probe (ορίσματα).
import sys, re, collections
from datetime import datetime, timedelta, timezone
DST_END = datetime(2026, 10, 25, 1, tzinfo=timezone.utc)
def num(x):
    try: return float(x)
    except ValueError: return None
for path in sys.argv[1:]:
    H = []
    for l in open(path, encoding='utf-8'):
        if not l.startswith('VP|R|'): continue
        for part in l.strip()[5:].split(' ## '):
            day, slots = part.split('|')[0], part.split('|')[1].split(' ')
            for h, s in enumerate(slots):
                if s == '-': continue
                v, i, fm, m, t = (s.split('/') + [''] * 5)[:5]
                u = datetime(2026, int(day[:2]), int(day[3:]), h, tzinfo=timezone.utc)
                loc = u + timedelta(hours=3 if u < DST_END else 2)
                H.append(dict(u=u, loc=loc, v=num(v), i=num(i), fm=num(fm), m=num(m), t=t))
    ok = [x for x in H if x['v'] is not None]
    print('==', path.replace('\\', '/').split('/')[-1], '| ώρες με εγγραφή', len(H), '| με VPD', len(ok), '| με στρες', sum(x['i'] is not None for x in H), '| ημέρες', len({x['loc'].date() for x in H}))
    print('  τύποι στρες:', dict(collections.Counter(x['t'] or '∅' for x in H)))
    for thr in (1.5, 2.0, 2.5, 3.0):
        hot = [x for x in ok if x['v'] > thr]
        z = [x for x in hot if x['i'] is not None and x['i'] < 0.05]
        wet = [x for x in hot if x['fm'] is not None and x['fm'] == 0]
        nz = sorted(x['i'] for x in hot if x['i'] is not None and x['i'] >= 0.05)
        print('  VPD > %.1f: ώρες %d σε %d ημέρες | στρες 0: %d ώρες σε %d ημέρες | υγρό έδαφος (συντελεστής 0): %d | στρες > 0: %d (διάμεσος %s, μέγιστο %s) | χωρίς τιμή στρες %d' % (
            thr, len(hot), len({x['loc'].date() for x in hot}), len(z), len({x['loc'].date() for x in z}), len(wet), len(nz), nz[len(nz) // 2] if nz else '-', nz[-1] if nz else '-', sum(x['i'] is None for x in hot)))
    for mth in (9, 10, 11, 12):
        q = [x for x in ok if x['loc'].month == mth]
        if not q: continue
        day = [x for x in q if 10 <= x['loc'].hour <= 17]
        print('  μήνας %02d: ώρες %d | VPD μέγιστο %.2f | μέσο 10–17 τοπική %.2f | ώρες >2: %d, >2,5: %d | από αυτές με στρες 0: %d, %d' % (
            mth, len(q), max(x['v'] for x in q), sum(x['v'] for x in day) / max(1, len(day)), sum(x['v'] > 2 for x in q), sum(x['v'] > 2.5 for x in q),
            sum(x['v'] > 2 and x['i'] is not None and x['i'] < 0.05 for x in q), sum(x['v'] > 2.5 and x['i'] is not None and x['i'] < 0.05 for x in q)))
    hot = [x for x in ok if x['v'] > 2 and x['i'] is not None and x['i'] < 0.05]
    print('  ώρα ημέρας (τοπική) των ωρών VPD>2 με στρες 0:', dict(sorted(collections.Counter(x['loc'].hour for x in hot).items())))
    byday = collections.Counter(x['loc'].date() for x in hot)
    print('  ημέρες με τις περισσότερες τέτοιες ώρες:', [(str(d)[5:], c, round(max(x['v'] for x in hot if x['loc'].date() == d), 2)) for d, c in byday.most_common(8)])
    big = sorted(ok, key=lambda x: -x['v'])[:6]
    print('  6 ώρες με το μεγαλύτερο VPD:', [(x['loc'].strftime('%m-%d %H'), x['v'], x['i'], x['fm'], x['m'], x['t']) for x in big])
