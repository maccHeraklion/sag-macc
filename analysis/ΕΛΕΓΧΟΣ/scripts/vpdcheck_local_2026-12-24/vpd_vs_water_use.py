# T-DRYAIR-01 · έλεγχος: οι ημέρες με μεγάλο άθροισμα VPD είναι και ημέρες με περισσότερη κατανάλωση νερού στη ρίζα; Μόνο ανάγνωση τοπικού αρχείου εξαγωγής (UTC).
# Χρήση: python -I -X utf8 vpd_vs_water_use.py <csv> [<csv>…]
# Ημέρα Ελλάδας. VPDsum = άθροισμα ωριαίων μέσων VPD 08–18 (kPa·ώρες), θέλει >= 8 ώρες.
# Ανά κανάλι υγρασίας εδάφους (ρηχό/βαθύ κάθε σόνδας), από διαδοχικά δείγματα με απόσταση <= 90 λεπτά:
#   πτώση_ημέρας = άθροισμα μειώσεων 08–18, χωρίς τα δείγματα έως 2 ώρες μετά από άνοδο >= 1 (στράγγιση μετά το πότισμα)
#   άνοδος_24ω   = άθροισμα ανόδων >= 0,5 όλο το 24ωρο (νερό που δόθηκε, σε μονάδες υγρασίας) · ποτίσματα = πλήθος ανόδων >= 1
# Ημέρες που μετρούν: διάμεσος υγρασίας καναλιού > 5 (σόνδα στο έδαφος), μέγιστη θερμοκρασία αέρα <= 45 °C, και >= 2 ημέρες με πότισμα στις τελευταίες 10 (υπάρχει καλλιέργεια).
# Συσχέτιση Spearman (κατάταξης). «Εντός μήνα» = μέσος όρος των συσχετίσεων κάθε μήνα με >= 10 ημέρες, για να μη μετρά η εποχή ως αιτία.
import csv, io, sys, math, collections, statistics
from datetime import datetime, timedelta, timezone, date
DST_END = datetime(2026, 10, 25, 1, tzinfo=timezone.utc)
es = lambda t: 0.6108 * math.exp(17.27 * t / (t + 237.3))
def f(x):
    try: return float(x)
    except ValueError: return None
def ts(s): return datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
def loc(u): return u + timedelta(hours=3 if u < DST_END else 2)
def rank(v):
    o = sorted(range(len(v)), key=lambda i: v[i]); r = [0.0] * len(v); i = 0
    while i < len(o):
        j = i
        while j + 1 < len(o) and v[o[j + 1]] == v[o[i]]: j += 1
        for k in range(i, j + 1): r[o[k]] = (i + j) / 2 + 1
        i = j + 1
    return r
def spear(x, y):
    if len(x) < 10: return None
    a, b = rank(x), rank(y); ma, mb = statistics.mean(a), statistics.mean(b)
    sa = math.sqrt(sum((p - ma) ** 2 for p in a)); sb = math.sqrt(sum((q - mb) ** 2 for q in b))
    return None if sa == 0 or sb == 0 else sum((p - ma) * (q - mb) for p, q in zip(a, b)) / (sa * sb)
fmt = lambda r: ' — ' if r is None else '%+.2f' % r
for path in sys.argv[1:]:
    r = csv.reader(io.open(path, encoding='utf-8-sig')); dev = next(r); eui = next(r); col = next(r)
    air = None; ch = []; cur = None; name = ''
    for i, c in enumerate(col):
        if c.startswith('Χρόνος UTC'):
            cur = i; name = dev[i]
            if 'Θερμοκρασία & Υγρασία' in name and air is None: air = dict(t=i)
        elif air and air['t'] == cur and c in ('Θερμοκρασία (°C)', 'Υγρασία (%)'): air[c] = i
        elif 'Εδάφους' in name and c.startswith('Υγρασία Εδάφους'): ch.append((cur, i, eui[i][-4:] + ' ' + c[17:].replace(' (%)', '')))
    V = collections.defaultdict(lambda: collections.defaultdict(list)); TM = collections.defaultdict(list); S = {k: [] for k in ch}
    for row in r:
        if air['t'] < len(row) and row[air['t']]:
            T, RH = f(row[air['Θερμοκρασία (°C)']]), f(row[air['Υγρασία (%)']])
            if T is not None and RH is not None:
                l = loc(ts(row[air['t']])); TM[l.date()].append(T)
                if 8 <= l.hour <= 18: V[l.date()][l.hour].append(es(T) * (1 - RH / 100))
        for k in ch:
            t, i, _ = k
            if t < len(row) and row[t] and i < len(row):
                q = f(row[i])
                if q is not None: S[k].append((loc(ts(row[t])), q))
    VS = {d: sum(statistics.mean(v) for v in h.values()) for d, h in V.items() if len(h) >= 8}
    VX = {d: max(statistics.mean(v) for v in h.values()) for d, h in V.items() if len(h) >= 8}
    print('==', path.replace('\\', '/').split('/')[-1][:14], '| ημέρες με VPDsum:', len(VS))
    for k in ch:
        s = sorted(S[k]);
        if len(s) < 500: continue
        steps = sorted((b[0] - a[0]).total_seconds() / 60 for a, b in zip(s, s[1:]))
        drop = collections.defaultdict(float); rise = collections.defaultdict(float); nirr = collections.defaultdict(int); med = collections.defaultdict(list); lastrise = None
        for a, b in zip(s, s[1:]):
            med[b[0].date()].append(b[1]); dt = (b[0] - a[0]).total_seconds() / 60
            if dt > 90: continue
            dq = b[1] - a[1]; d = b[0].date()
            if dq >= 1: nirr[d] += 1; lastrise = b[0]
            if dq >= 0.5: rise[d] += dq
            if dq < 0 and 8 <= b[0].hour <= 18 and (lastrise is None or (b[0] - lastrise).total_seconds() > 7200): drop[d] += -dq
        days = []
        for d in sorted(VS):
            if d not in med or statistics.median(med[d]) <= 5 or max(TM[d]) > 45: continue
            if sum(1 for n in range(10) if nirr.get(d - timedelta(n), 0) > 0) < 2: continue
            days.append(d)
        print('  κανάλι %s | βήμα δείγματος (διάμεσος) %.0f λεπτά | ημέρες που μετρούν: %d | με πότισμα: %d' % (k[2], steps[len(steps) // 2], len(days), sum(1 for d in days if nirr.get(d, 0))))
        if len(days) < 20: continue
        X = [VS[d] for d in days]
        for lab, Y in (('πτώση_ημέρας', [drop.get(d, 0.0) for d in days]), ('άνοδος_24ω', [rise.get(d, 0.0) for d in days]), ('ποτίσματα', [float(nirr.get(d, 0)) for d in days])):
            bym = collections.defaultdict(list)
            for d, x, y in zip(days, X, Y): bym[d.strftime('%m')].append((x, y))
            rm = {m: spear([p[0] for p in v], [p[1] for p in v]) for m, v in sorted(bym.items())}
            ok = [v for v in rm.values() if v is not None]
            print('    %-13s | όλη η περίοδος %s | εντός μήνα (μέσος) %s | ανά μήνα: %s' % (lab, fmt(spear(X, Y)), fmt(statistics.mean(ok) if ok else None),
                  ' '.join('%s:%s(%d)' % (m, fmt(rm[m]).strip(), len(bym[m])) for m in rm)))
        # τριτημόρια VPDsum: μέση πτώση και μέση άνοδος
        o = sorted(range(len(days)), key=lambda i: X[i]); n3 = len(o) // 3
        for lab, idx in (('χαμηλό VPD', o[:n3]), ('μεσαίο', o[n3:2 * n3]), ('υψηλό VPD', o[2 * n3:])):
            print('    τρίτο %-10s | ημέρες %3d | VPDsum %.1f–%.1f kPa·ώ | μέση πτώση_ημέρας %.2f | μέση άνοδος_24ω %.2f | ημέρες με πότισμα %d%%' % (lab, len(idx), min(X[i] for i in idx), max(X[i] for i in idx),
                  statistics.mean(drop.get(days[i], 0.0) for i in idx), statistics.mean(rise.get(days[i], 0.0) for i in idx), round(100 * sum(1 for i in idx if nirr.get(days[i], 0)) / len(idx))))
