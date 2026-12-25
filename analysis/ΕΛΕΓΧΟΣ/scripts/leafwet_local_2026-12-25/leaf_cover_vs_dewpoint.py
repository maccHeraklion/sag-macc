# T-LEAFWET-CAL-01 · 25/12/2026 · μόνο ανάγνωση τοπικών αρχείων εξαγωγής (UTC).
# Ερώτημα: σε ποια ένδειξη του αισθητήρα φύλλου (% κάλυψης) η θερμοκρασία ήταν κοντά στο σημείο δρόσου;
# Χρήση: python -I -X utf8 leaf_cover_vs_dewpoint.py <csv> [<csv>…]
# Ζευγάρωμα δείγματος φύλλου με το πλησιέστερο δείγμα αέρα έως 20 λεπτά. Μόνο νύχτα (20:00–07:59 ώρα Ελλάδας), για να μη μετρά
# ο ήλιος και οι εργασίες της ημέρας. Td = σημείο δρόσου (Magnus). ΑΑ = Tαέρα − Td · ΦΑ = Tφύλλου − Td.
# «Διορθωμένη» υγρασία = όπως ο πυρήνας (T-RH-CEILING-01): αν το όργανο δεν ξεπερνά ποτέ μια οροφή 85–96 %, τα 8 τελευταία
# ποσοστά ως την οροφή απλώνονται γραμμικά ως το 100.
import csv, io, sys, math, bisect
from datetime import datetime, timedelta, timezone
DST_END = datetime(2026, 10, 25, 1, tzinfo=timezone.utc)
def f(x):
    try: return float(x)
    except ValueError: return None
def ts(s): return datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
def loc(u): return u + timedelta(hours=3 if u < DST_END else 2)
def td(T, RH):
    g = math.log(min(100, max(1, RH)) / 100) + 17.62 * T / (243.12 + T); return 243.12 * g / (17.62 - g)
def q(v, p):
    v = sorted(v); return v[min(len(v) - 1, int(p / 100 * len(v)))] if v else float('nan')
def eff(r, top):
    if top is None: return r
    if r >= top - 0.5: return 100.0
    lo = top - 8
    return r if r <= lo else min(100.0, lo + (r - lo) * (100 - lo) / (top - 0.5 - lo))
night = lambda l: l.hour >= 20 or l.hour < 8
LB = [(0, 2), (2, 5), (5, 8), (8, 10), (10, 15), (15, 20), (20, 30), (30, 50), (50, 100.01)]
DB = [(0, 0.5), (0.5, 1), (1, 1.5), (1.5, 2), (2, 2.5), (2.5, 3), (3, 4), (4, 6), (6, 99)]
for path in sys.argv[1:]:
    r = csv.reader(io.open(path, encoding='utf-8-sig')); dev = next(r); eui = next(r); col = next(r)
    ia = il = None
    for i, c in enumerate(col):
        if c.startswith('Χρόνος UTC'):
            if 'Θερμοκρασία & Υγρασία' in dev[i] and ia is None: ia = i
            if 'Φύλλου' in dev[i] and il is None: il = i
    lc = {c: i for i, c in enumerate(col) if i > il and i < il + 6}
    iT, iM = lc['Θερμοκρασία Φύλλου (°C)'], lc['Υγρασία Φύλλου (%)']
    A = []; L = []
    for row in r:
        if ia < len(row) and row[ia]:
            T, RH = f(row[ia + 2]), f(row[ia + 3])
            if T is not None and RH is not None: A.append((ts(row[ia]), T, RH))
        if il < len(row) and row[il] and iM < len(row):
            lt, lm = f(row[iT]), f(row[iM])
            if lm is not None and lt is not None: L.append((ts(row[il]), lt, lm))
    A.sort(); L.sort(); at = [a[0] for a in A]
    rmax = max(a[2] for a in A); top = rmax if 85 <= rmax < 96 else None
    P = []
    for t, lt, lm in L:
        if not night(loc(t)): continue
        j = bisect.bisect_left(at, t); best = None
        for k in (j - 1, j):
            if 0 <= k < len(A):
                d = abs((A[k][0] - t).total_seconds())
                if d <= 1200 and (best is None or d < best[0]): best = (d, A[k])
        if best:
            T, RH = best[1][1], best[1][2]; P.append((lm, T - td(T, RH), lt - td(T, RH), T - td(T, eff(RH, top)), RH))
    print('\n' + '=' * 96)
    print('ΦΥΛΛΟ …%s · ΑΕΡΑΣ …%s · ζεύγη νύχτας %d · μέγιστη υγρασία αέρα %.1f %% %s' % (eui[il][-4:], eui[ia][-4:], len(P), rmax,
          '(όργανο με οροφή → και διορθωμένη στήλη)' if top else '(φτάνει τον κορεσμό, χωρίς διόρθωση)'))
    print('Α) ΑΝΑ ΕΝΔΕΙΞΗ ΦΥΛΛΟΥ: πόσο απείχε ο αέρας από το σημείο δρόσου (ΑΑ, °C)')
    print('   ένδειξη %%     n    ΑΑ p25 / διάμεσος / p75   ΑΑ ≤ 1: / ≤ 2: / ≤ 3:   RH διάμεσος   ΦΑ διάμεσος' + ('   ΑΑ διορθ. διάμεσος · ≤ 1,5:' if top else ''))
    for lo, hi in LB:
        s = [p for p in P if lo <= p[0] < hi]
        if len(s) < 20: continue
        aa = [p[1] for p in s]
        line = '   %3g–%-3g  %5d   %4.1f / %4.1f / %4.1f        %3.0f%% / %3.0f%% / %3.0f%%      %5.1f        %5.1f' % (lo, min(100, hi), len(s), q(aa, 25), q(aa, 50), q(aa, 75),
            100 * sum(x <= 1 for x in aa) / len(s), 100 * sum(x <= 2 for x in aa) / len(s), 100 * sum(x <= 3 for x in aa) / len(s), q([p[4] for p in s], 50), q([p[2] for p in s], 50))
        if top: line += '          %4.1f · %3.0f%%' % (q([p[3] for p in s], 50), 100 * sum(p[3] <= 1.5 for p in s) / len(s))
        print(line)
    for nm, k in (('ωμή', 1),) + ((('διορθωμένη', 3),) if top else ()):
        print('Β) ΑΝΑ ΑΠΟΣΤΑΣΗ ΑΕΡΑ ΑΠΟ ΤΟ ΣΗΜΕΙΟ ΔΡΟΣΟΥ (%s υγρασία): η ένδειξη φύλλου' % nm)
        print('   ΑΑ °C        n    ένδειξη p10 / p25 / διάμεσος / p75 / p90     > 5 %   > 10 %   > 15 %')
        for lo, hi in DB:
            s = [p[0] for p in P if lo <= p[k] < hi]
            if len(s) < 20: continue
            print('   %3.1f–%-4.1f %5d     %5.1f / %5.1f / %5.1f / %5.1f / %5.1f        %3.0f%%    %3.0f%%     %3.0f%%' % (lo, hi, len(s), q(s, 10), q(s, 25), q(s, 50), q(s, 75), q(s, 90),
                100 * sum(x > 5 for x in s) / len(s), 100 * sum(x > 10 for x in s) / len(s), 100 * sum(x > 15 for x in s) / len(s)))
