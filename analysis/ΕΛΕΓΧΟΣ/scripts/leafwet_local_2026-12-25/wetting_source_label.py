# T-LEAFWET-CAL-01 · 25/12/2026 · μόνο ανάγνωση τοπικών αρχείων εξαγωγής (UTC). Δοκιμή ετικέτας «πηγή διαβροχής».
# Επεισόδιο = συνεχόμενα δείγματα φύλλου με κάλυψη > 15 % (κενό ≤ 60 λεπτά). Ετικέτα έναρξης:
#   ΑΠΟΤΟΜΗ  = στην έναρξη η κάλυψη ανεβαίνει ≥ 10 μονάδες σε ένα βήμα ≤ 30′ ΚΑΙ ο αισθητήρας ήταν > 2 °C πάνω από το σημείο δρόσου
#   ΣΤΑΔΙΑΚΗ = όλα τα άλλα (άνοδος βήμα-βήμα ή κοντά στο σημείο δρόσου) · ΑΓΝΩΣΤΗ = χωρίς δείγμα αέρα ή προηγούμενο δείγμα
# «Βραδινή διαβροχή» = απότομη άνοδος ≥ 10 μονάδων μεταξύ 17:00 και 23:59 και ο αισθητήρας μένει > 15 % συνεχώς ως μετά τις 02:00.
# Χρήση: python -I -X utf8 wetting_source_label.py <csv> [<csv>…]   (ώρα Ελλάδας)
import csv, io, sys, math, bisect
from datetime import datetime, timedelta, timezone
from collections import defaultdict
DST_END = datetime(2026, 10, 25, 1, tzinfo=timezone.utc)
def f(x):
    try: return float(x)
    except ValueError: return None
def ts(s): return datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
def loc(u): return u + timedelta(hours=3 if u < DST_END else 2)
def q(v, p):
    v = sorted(v); return v[min(len(v) - 1, int(p / 100 * len(v)))] if v else float('nan')
def td(T, RH):
    a = math.log(max(RH, 1) / 100) + 17.27 * T / (T + 237.3); return 237.3 * a / (17.27 - a)
for path in sys.argv[1:]:
    r = csv.reader(io.open(path, encoding='utf-8-sig')); dev = next(r); eui = next(r); col = next(r)
    ia = il = None
    for i, c in enumerate(col):
        if c.startswith('Χρόνος UTC'):
            if 'Θερμοκρασία & Υγρασία' in dev[i] and ia is None: ia = i
            if 'Φύλλου' in dev[i] and il is None: il = i
    A = []; L = []
    for row in r:
        if ia < len(row) and row[ia]:
            T, RH = f(row[ia + 2]), f(row[ia + 3])
            if T is not None and RH is not None: A.append((ts(row[ia]), T, RH))
        if il + 3 < len(row) and row[il]:
            lt, lm = f(row[il + 2]), f(row[il + 3])
            if lt is not None and lm is not None: L.append((ts(row[il]), lt, lm))
    A.sort(); L.sort(); at = [a[0] for a in A]
    def air(t):
        j = bisect.bisect_left(at, t); best = None
        for k in (j - 1, j):
            if 0 <= k < len(A):
                d = abs((A[k][0] - t).total_seconds())
                if d <= 1200 and (best is None or d < best[0]): best = (d, A[k])
        return best[1] if best else None
    step = lambda i: (L[i][0] - L[i - 1][0]).total_seconds()
    # επεισόδια
    E = []; i = 0
    while i < len(L):
        if L[i][2] > 15:
            j = i
            while j + 1 < len(L) and L[j + 1][2] > 15 and step(j + 1) <= 3600: j += 1
            lab = 'ΑΓΝΩΣΤΗ'
            if i > 0 and step(i) <= 1800:
                a = air(L[i - 1][0])
                if a:
                    lab = 'ΑΠΟΤΟΜΗ' if (L[i][2] - L[i - 1][2] >= 10 and L[i - 1][1] - td(a[1], a[2]) > 2) else 'ΣΤΑΔΙΑΚΗ'
            E.append((i, j, lab)); i = j + 1
        else: i += 1
    tot = defaultdict(lambda: defaultdict(lambda: [0, 0.0, 0.0]))   # μήνας -> ετικέτα -> [επεισόδια, ώρες, νυχτερινές ώρες]
    for i, j, lab in E:
        m = loc(L[i][0]).strftime('%Y-%m'); x = tot[m][lab]; x[0] += 1
        for k in range(i, j + 1):
            h = (min(step(k + 1), 3600) if k < j else 1200) / 3600.0; x[1] += h
            lh = loc(L[k][0]).hour
            if lh >= 21 or lh < 6: x[2] += h
    print('\n' + '=' * 96); print('ΦΥΛΛΟ …%s · επεισόδια υγρού (>15 %%): %d' % (eui[il][-4:], len(E)))
    print('  μήνας    ΑΠΟΤΟΜΗ: επεισόδια · ώρες · νυχτερινές   ΣΤΑΔΙΑΚΗ: επεισόδια · ώρες · νυχτερινές   ΑΓΝΩΣΤΗ: επεισόδια · ώρες')
    for m in sorted(tot):
        a, g, u = tot[m]['ΑΠΟΤΟΜΗ'], tot[m]['ΣΤΑΔΙΑΚΗ'], tot[m]['ΑΓΝΩΣΤΗ']
        print('  %s        %3d · %4.0f · %4.0f                        %3d · %4.0f · %4.0f                       %3d · %4.0f' % (m, a[0], a[1], a[2], g[0], g[1], g[2], u[0], u[1]))
    # αστάθεια ετικέτας: σταδιακά επεισόδια με απότομη επαναδιαβροχή στο εσωτερικό
    mix = sum(1 for i, j, lab in E if lab == 'ΣΤΑΔΙΑΚΗ' and any(L[k][2] - L[k - 1][2] >= 10 and step(k) <= 1800 for k in range(i + 1, j + 1)))
    print('  σταδιακά επεισόδια με απότομη επαναδιαβροχή στο εσωτερικό τους (μικτά): %d από %d' % (mix, sum(1 for e in E if e[2] == 'ΣΤΑΔΙΑΚΗ')))
    # βραδινή διαβροχή
    ev = defaultdict(list)
    for k in range(1, len(L)):
        l = loc(L[k][0])
        if 17 <= l.hour <= 23 and step(k) <= 1800 and L[k][2] - L[k - 1][2] >= 10 and L[k][2] > 15:
            a = air(L[k - 1][0])
            if a and L[k - 1][1] - td(a[1], a[2]) > 2:
                j = k
                while j + 1 < len(L) and L[j + 1][2] > 15 and step(j + 1) <= 3600: j += 1
                end = loc(L[j][0])
                if end.date() > l.date() and end.hour >= 2: ev[l.date()].append((L[j][0] - L[k][0]).total_seconds() / 3600)
    byM = defaultdict(list)
    for d, v in ev.items(): byM[d.strftime('%Y-%m')].append(max(v))
    print('  ΒΡΑΔΙΝΗ ΔΙΑΒΡΟΧΗ που κρατά ως μετά τις 02:00 — νύχτες ανά μήνα (διάμεσος διάρκεια υγρού σε ώρες): ' + (' · '.join('%s: %d (%.0f)' % (m, len(v), q(v, 50)) for m, v in sorted(byM.items())) or 'καμία'))
