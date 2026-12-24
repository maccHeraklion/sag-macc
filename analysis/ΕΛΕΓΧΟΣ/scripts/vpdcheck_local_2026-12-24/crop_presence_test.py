# T-DRYAIR-01 · δοκιμή κανόνα «υπάρχει καλλιέργεια» στα αρχεία εξαγωγής. Μόνο ανάγνωση τοπικού αρχείου.
# Χρήση: python -I -X utf8 crop_presence_test.py <csv> [<csv>…]
# Πότισμα (ίδιος ορισμός με τη σκιώδη ζώνη v50.201): άνοδος υγρασίας >= 1 μονάδα μεταξύ διαδοχικών εξαώρων UTC (πρώτο δείγμα κάθε εξαώρου), σε οποιαδήποτε σόνδα/βάθος.
# Καλλιέργεια την ημέρα D: τουλάχιστον K ημέρες με πότισμα στις τελευταίες W ημέρες (D μαζί).
import csv, io, sys, collections
from datetime import datetime, timedelta, timezone, date
def f(x):
    try: return float(x)
    except ValueError: return None
def ts(s): return datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
for path in sys.argv[1:]:
    r = csv.reader(io.open(path, encoding='utf-8-sig')); dev = next(r); eui = next(r); col = next(r)
    ch = []; cur = None
    for i, c in enumerate(col):
        if c.startswith('Χρόνος UTC'): cur = i; name = dev[i]
        elif 'Εδάφους' in name and c.startswith('Υγρασία Εδάφους'): ch.append((cur, i, eui[i][-4:] + ' ' + c[17:]))
    S = {k: {} for k in ch}
    for row in r:
        for k in ch:
            t, i, _ = k
            if t < len(row) and row[t] and i < len(row):
                q = f(row[i])
                if q is not None:
                    u = ts(row[t]); slot = int(u.timestamp() // 21600)
                    if slot not in S[k] or u < S[k][slot][0]: S[k][slot] = (u, q)
    wet = collections.defaultdict(set); lastval = {}
    for k, d in S.items():
        for slot in sorted(d):
            if slot - 1 in d and d[slot][1] - d[slot - 1][1] >= 1.0: wet[datetime.fromtimestamp(slot * 21600, timezone.utc).date()].add(k[2])
    days = [date(2026, 6, 1) + timedelta(n) for n in range(206)]
    print('==', path.replace('\\', '/').split('/')[-1][:14], '| κανάλια υγρασίας:', ', '.join(k[2] for k in ch))
    print('  ημέρες με πότισμα ανά μήνα:', ' '.join('%02d:%d' % (m, sum(1 for d in wet if d.month == m)) for m in range(6, 13)))
    for K, W in ((1, 7), (2, 7), (2, 10), (2, 14), (3, 14)):
        pres = [sum(1 for n in range(W) if d - timedelta(n) in wet) >= K for d in days]
        runs = []; s = None
        for d, p in zip(days, pres):
            if p and s is None: s = d
            if not p and s is not None: runs.append((s, d - timedelta(1))); s = None
        if s is not None: runs.append((s, days[-1]))
        print('  K=%d W=%2d | ημέρες με καλλιέργεια %3d | διαστήματα: %s' % (K, W, sum(pres), ' · '.join('%s→%s' % (a.strftime('%d/%m'), b.strftime('%d/%m')) for a, b in runs)))
