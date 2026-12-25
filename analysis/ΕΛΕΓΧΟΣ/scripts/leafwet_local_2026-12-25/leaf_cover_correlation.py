# T-LEAFWET-CAL-01 · 25/12/2026 · μόνο ανάγνωση τοπικών αρχείων εξαγωγής (UTC).
# Ερώτημα: συσχετίζεται η ένδειξη κάλυψης φύλλου με την απόσταση αέρα (ΑΑ = Tαέρα − Td) και φύλλου (ΦΑ = Tφύλλου − Td)
# από το σημείο δρόσου; Συντελεστής Spearman (σειρά κατάταξης) σε ζεύγη νύχτας (20:00–07:59 ώρα Ελλάδας), ζευγάρωμα ≤ 20 λεπτά.
# Χρήση: python -I -X utf8 leaf_cover_correlation.py <csv> [<csv>…]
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
def eff(r, top):
    if top is None: return r
    if r >= top - 0.5: return 100.0
    lo = top - 8
    return r if r <= lo else min(100.0, lo + (r - lo) * (100 - lo) / (top - 0.5 - lo))
def rank(v):
    o = sorted(range(len(v)), key=lambda i: v[i]); r = [0.0] * len(v); i = 0
    while i < len(o):
        j = i
        while j + 1 < len(o) and v[o[j + 1]] == v[o[i]]: j += 1
        for k in range(i, j + 1): r[o[k]] = (i + j) / 2 + 1
        i = j + 1
    return r
def sp(a, b):
    if len(a) < 30: return float('nan')
    ra, rb = rank(a), rank(b); ma = sum(ra) / len(ra); mb = sum(rb) / len(rb)
    num = sum((x - ma) * (y - mb) for x, y in zip(ra, rb)); da = sum((x - ma) ** 2 for x in ra); db = sum((y - mb) ** 2 for y in rb)
    return num / math.sqrt(da * db) if da and db else float('nan')
night = lambda l: l.hour >= 20 or l.hour < 8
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
        l = loc(t)
        if not night(l): continue
        j = bisect.bisect_left(at, t); best = None
        for k in (j - 1, j):
            if 0 <= k < len(A):
                d = abs((A[k][0] - t).total_seconds())
                if d <= 1200 and (best is None or d < best[0]): best = (d, A[k])
        if best:
            T, RH = best[1][1], best[1][2]; tdc = td(T, eff(RH, top))
            P.append((l.strftime('%Y-%m'), lm, T - td(T, RH), T - tdc, lt - tdc, lt - T, RH))
    print('\n' + '=' * 100)
    print('ΦΥΛΛΟ …%s · ΑΕΡΑΣ …%s · ζεύγη νύχτας %d · οροφή υγρασίας %s' % (eui[il][-4:], eui[ia][-4:], len(P), ('%.1f %% (διορθώνεται)' % top) if top else 'καμία'))
    print('Spearman της ένδειξης κάλυψης φύλλου με: (αρνητικό = όσο πιο κοντά στο σημείο δρόσου, τόσο μεγαλύτερη κάλυψη)')
    print('  περίοδος     n    ΑΑ ωμή   ΑΑ διορθ.   ΦΑ (φύλλο−Td)   Tφύλλου−Tαέρα   RH αέρα   | διάμεσος κάλυψης · διάμεσος ΦΑ')
    months = sorted(set(p[0] for p in P))
    for tag in ['ΟΛΑ'] + months:
        s = P if tag == 'ΟΛΑ' else [p for p in P if p[0] == tag]
        if len(s) < 30: continue
        c = [p[1] for p in s]; med = lambda v: sorted(v)[len(v) // 2]
        print('  %-8s %5d   %+5.2f     %+5.2f        %+5.2f           %+5.2f        %+5.2f    | %5.1f %% · %+4.1f °C' % (tag, len(s), sp(c, [p[2] for p in s]), sp(c, [p[3] for p in s]),
              sp(c, [p[4] for p in s]), sp(c, [p[5] for p in s]), sp(c, [p[6] for p in s]), med(c), med([p[4] for p in s])))
    print('Συμφωνία ναι/όχι (όλη η περίοδος): γραμμές = φύλλο κοντά στο σημείο δρόσου (ΦΑ ≤ 0,5 °C, όπως ο πυρήνας)')
    for thr in (15, 10, 5):
        a = sum(1 for p in P if p[4] <= 0.5 and p[1] > thr); b = sum(1 for p in P if p[4] <= 0.5 and p[1] <= thr)
        c2 = sum(1 for p in P if p[4] > 0.5 and p[1] > thr); d = sum(1 for p in P if p[4] > 0.5 and p[1] <= thr)
        print('  όριο %2d %%: ΦΑ≤0,5 & υγρό %5d · ΦΑ≤0,5 & στεγνό %5d · ΦΑ>0,5 & υγρό %5d · ΦΑ>0,5 & στεγνό %5d · συμφωνία %3.0f %%' % (thr, a, b, c2, d, 100 * (a + d) / max(1, len(P))))
