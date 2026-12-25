# T-LEAFWET-CAL-01 · 25/12/2026 · μόνο ανάγνωση τοπικών αρχείων εξαγωγής (UTC).
# Ερώτημα: φαίνεται στον αισθητήρα φύλλου διαβροχή που δεν είναι δρόσος (π.χ. υδρονέφωση); Ψάχνουμε απότομες αυξήσεις κάλυψης
# (≥ 10 μονάδες από το προηγούμενο δείγμα, βήμα ≤ 30 λεπτά): πότε μέσα στη μέρα, πόσες τη μέρα, κάθε πότε, και τι κάνουν
# την ίδια στιγμή η θερμοκρασία του αισθητήρα, η θερμοκρασία και η υγρασία του αέρα. Ώρα Ελλάδας.
# Χρήση: python -I -X utf8 misting_signature.py <csv> [<από ΕΕΕΕ-ΜΜ-ΗΗ>]
import csv, io, sys, math, bisect
from datetime import datetime, timedelta, timezone
from collections import defaultdict, Counter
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
path = sys.argv[1]; since = sys.argv[2] if len(sys.argv) > 2 else '2026-01-01'
r = csv.reader(io.open(path, encoding='utf-8-sig')); dev = next(r); eui = next(r); col = next(r)
ia = il = None
for i, c in enumerate(col):
    if c.startswith('Χρόνος UTC'):
        if 'Θερμοκρασία & Υγρασία' in dev[i] and ia is None: ia = i
        if 'Φύλλου' in dev[i] and il is None: il = i
A = []; L = []
for row in r:
    if ia < len(row) and row[ia] and row[ia][:10] >= since:
        T, RH = f(row[ia + 2]), f(row[ia + 3])
        if T is not None and RH is not None: A.append((ts(row[ia]), T, RH))
    if il + 3 < len(row) and row[il] and row[il][:10] >= since:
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
steps = [(L[i][0] - L[i - 1][0]).total_seconds() / 60 for i in range(1, len(L))]
print('ΦΥΛΛΟ …%s · δείγματα %d από %s · βήμα δειγματοληψίας διάμεσος %.0f λεπτά' % (eui[il][-4:], len(L), since, q(steps, 50)))
J = []   # άλματα
for i in range(1, len(L)):
    dt = (L[i][0] - L[i - 1][0]).total_seconds() / 60
    if dt <= 30 and L[i][2] - L[i - 1][2] >= 10:
        a0, a1 = air(L[i - 1][0]), air(L[i][0])
        J.append((loc(L[i][0]), L[i - 1][2], L[i][2], L[i][1] - L[i - 1][1], (a1[1] - a0[1]) if a0 and a1 else None, (a1[2] - a0[2]) if a0 and a1 else None,
                  (L[i - 1][1] - td(a0[1], a0[2])) if a0 else None))
byM = defaultdict(list)
for j in J: byM[j[0].strftime('%Y-%m')].append(j)
days = defaultdict(set)
for t, _, _ in L: days[loc(t).strftime('%Y-%m')].add(loc(t).date())
print('\nΑΛΜΑΤΑ ΚΑΛΥΨΗΣ ≥ 10 μονάδες σε ένα βήμα')
print('  μήνας   άλματα  ημέρες με άλμα/σύνολο  άλματα ανά τέτοια ημέρα (διάμ.)  πριν→μετά (διάμ.)  ΔTαισθητήρα  ΔTαέρα  ΔRH αέρα  φύλλο−Td πριν')
for m in sorted(byM):
    s = byM[m]; dj = Counter(j[0].date() for j in s)
    g = lambda k: q([j[k] for j in s if j[k] is not None], 50)
    print('  %s  %5d   %3d / %3d               %4.0f                       %4.0f → %4.0f      %+5.1f     %+5.1f    %+5.1f     %+5.1f' % (m, len(s), len(dj), len(days[m]), q(list(dj.values()), 50), g(1), g(2), g(3), g(4), g(5), g(6)))
print('\nΩΡΑ ΤΗΣ ΗΜΕΡΑΣ ΤΩΝ ΑΛΜΑΤΩΝ (πλήθος ανά ώρα Ελλάδας)')
for m in sorted(byM):
    c = Counter(j[0].hour for j in byM[m]); print('  %s  ' % m + ' '.join('%2d' % c.get(h, 0) for h in range(24)))
print('           ' + ' '.join('%02d' % h for h in range(24)))
print('\nΛΕΠΤΟ ΤΗΣ ΩΡΑΣ ΤΩΝ ΑΛΜΑΤΩΝ και ΑΠΟΣΤΑΣΗ ΔΙΑΔΟΧΙΚΩΝ ΑΛΜΑΤΩΝ ΤΗΝ ΙΔΙΑ ΗΜΕΡΑ (λεπτά)')
for m in sorted(byM):
    s = byM[m]; gaps = [round((s[i][0] - s[i - 1][0]).total_seconds() / 60) for i in range(1, len(s)) if s[i][0].date() == s[i - 1][0].date()]
    gc = Counter(int(round(g / 20.0) * 20) for g in gaps).most_common(6)
    print('  %s  αποστάσεις (στρογγ. στα 20′): %s · διάμεσος %s' % (m, ', '.join('%d′×%d' % x for x in gc), q(gaps, 50)))
print('\nΚΑΛΥΨΗ ΑΝΑ ΩΡΑ ΕΛΛΑΔΑΣ (διάμεσος %) και πόσες ώρες μένει υγρό (>15 %) μετά από άλμα')
byH = defaultdict(lambda: defaultdict(list))
for t, lt, lm in L: l = loc(t); byH[l.strftime('%Y-%m')][l.hour].append(lm)
for m in sorted(byH): print('  %s  ' % m + ' '.join('%2.0f' % q(byH[m][h], 50) for h in range(24)))
print('           ' + ' '.join('%02d' % h for h in range(24)))
# διάρκεια υγρού μετά από άλμα
lt_ = [x[0] for x in L]
for m in sorted(byM):
    du = []
    for j in byM[m]:
        u = j[0] - (loc(j[0].replace(tzinfo=timezone.utc)) - j[0].replace(tzinfo=timezone.utc)) if False else None
    # απλούστερα: μήκος συνεχόμενης σειράς >15 % που ξεκινά από κάθε άλμα
for m in sorted(byM):
    du = []
    for i in range(1, len(L)):
        if loc(L[i][0]).strftime('%Y-%m') == m and (L[i][0] - L[i - 1][0]).total_seconds() <= 1800 and L[i][2] - L[i - 1][2] >= 10:
            k = i
            while k + 1 < len(L) and L[k + 1][2] > 15 and (L[k + 1][0] - L[k][0]).total_seconds() <= 3600: k += 1
            du.append((L[k][0] - L[i][0]).total_seconds() / 3600)
    print('  %s  διάρκεια υγρού μετά από άλμα: διάμεσος %.1f ώρες · p90 %.1f' % (m, q(du, 50), q(du, 90)))
