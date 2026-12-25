# T-LEAFWET-CAL-01 · 25/12/2026 · μόνο ανάγνωση τοπικών αρχείων εξαγωγής (UTC).
# Ερώτημα: πόσο διαφέρει η θερμοκρασία του αισθητήρα φύλλου από του αισθητήρα αέρα (Δ = Tφύλλου − Tαέρα), μέρα και νύχτα, ανά μήνα
# και ανά ώρα; Ζευγάρωμα δείγματος φύλλου με το πλησιέστερο δείγμα αέρα έως 20 λεπτά. Ώρα Ελλάδας.
# Χρήση: python -I -X utf8 leaf_minus_air_temp.py <csv> [<csv>…]
import csv, io, sys, math, bisect
from datetime import datetime, timedelta, timezone
DST_END = datetime(2026, 10, 25, 1, tzinfo=timezone.utc)
def f(x):
    try: return float(x)
    except ValueError: return None
def ts(s): return datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
def loc(u): return u + timedelta(hours=3 if u < DST_END else 2)
def q(v, p):
    v = sorted(v); return v[min(len(v) - 1, int(p / 100 * len(v)))] if v else float('nan')
def es(T): return 0.6108 * math.exp(17.27 * T / (T + 237.3))
def line(tag, s):
    d = [p[2] for p in s]; n = len(d)
    return '  %-12s %5d   %+5.1f / %+5.1f / %+5.1f      %3.0f%%        %3.0f%%        %3.0f%%       %3.0f%%' % (tag, n, q(d, 10), q(d, 50), q(d, 90),
        100 * sum(-3 <= x <= -1 for x in d) / n, 100 * sum(abs(x) < 1 for x in d) / n, 100 * sum(x >= 1 for x in d) / n, 100 * sum(x >= 3 for x in d) / n)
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
            if lt is not None: L.append((ts(row[il]), lt, lm))
    A.sort(); L.sort(); at = [a[0] for a in A]
    P = []   # (μήνας, ώρα, Δ, Tαέρα, VPD, κάλυψη)
    for t, lt, lm in L:
        j = bisect.bisect_left(at, t); best = None
        for k in (j - 1, j):
            if 0 <= k < len(A):
                d = abs((A[k][0] - t).total_seconds())
                if d <= 1200 and (best is None or d < best[0]): best = (d, A[k])
        if best:
            T, RH = best[1][1], best[1][2]; l = loc(t)
            P.append((l.strftime('%Y-%m'), l.hour, lt - T, T, es(T) * (1 - RH / 100), lm))
    day = [p for p in P if 10 <= p[1] < 17]; ngt = [p for p in P if p[1] >= 21 or p[1] < 6]
    print('\n' + '=' * 104)
    print('ΦΥΛΛΟ …%s · ΑΕΡΑΣ …%s · ζεύγη %d (μέρα 10–17: %d · νύχτα 21–06: %d)' % (eui[il][-4:], eui[ia][-4:], len(P), len(day), len(ngt)))
    hd = '  %-12s     n    Δ p10 / διάμεσος / p90   −3…−1 °C   μέσα σε ±1   ≥ +1 °C    ≥ +3 °C'
    print(hd % 'ΜΕΡΑ 10–17'); print(line('όλη η περίοδος', day))
    for m in sorted(set(p[0] for p in day)):
        s = [p for p in day if p[0] == m]
        if len(s) >= 30: print(line(m, s))
    print(hd % 'ΝΥΧΤΑ 21–06'); print(line('όλη η περίοδος', ngt))
    for m in sorted(set(p[0] for p in ngt)):
        s = [p for p in ngt if p[0] == m]
        if len(s) >= 30: print(line(m, s))
    print('  ΑΝΑ ΩΡΑ (διάμεσος Δ):  ' + '  '.join('%02d:%+4.1f' % (h, q([p[2] for p in P if p[1] == h], 50)) for h in range(0, 24, 2)))
    print('  ΜΕΡΑ ανά ξηρότητα αέρα (VPD kPa): ' + ' · '.join('%s: Δ %+4.1f (n %d)' % (nm, q([p[2] for p in day if lo <= p[4] < hi], 50), sum(lo <= p[4] < hi for p in day))
          for nm, lo, hi in (('<0,5', 0, .5), ('0,5–1', .5, 1), ('1–2', 1, 2), ('2–3', 2, 3), ('>3', 3, 99)) if sum(lo <= p[4] < hi for p in day) >= 30))
    w = [p[2] for p in ngt if p[5] is not None and p[5] > 15]; dr = [p[2] for p in ngt if p[5] is not None and p[5] < 2]
    print('  ΝΥΧΤΑ: Δ με αισθητήρα υγρό (>15 %%) %+4.1f (n %d) · στεγνό (<2 %%) %+4.1f (n %d)' % (q(w, 50), len(w), q(dr, 50), len(dr)))
