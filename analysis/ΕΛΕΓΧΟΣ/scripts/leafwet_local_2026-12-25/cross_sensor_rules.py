# T-XCHECK-01 · 25/12/2026 · μόνο ανάγνωση τοπικών αρχείων εξαγωγής (UTC). Δεν αγγίζει το σύστημα.
# Ερώτημα: αν είχαμε κανόνες διασταύρωσης οργάνων (φύλλο–αέρας–έδαφος), πόσες μέρες θα χτυπούσε ο καθένας και πότε;
# «Νύχτα» = 21:00–05:59 ώρα Ελλάδας, χρεώνεται στην ημέρα που ξεκινά. «Ημέρα» = ημερολογιακή ημέρα Ελλάδας.
# Κ1 νύχτα: |διάμεσος (Tφύλλου − Tαέρα)| > όριο      Κ2 ημέρα: εύρος Tφύλλου / εύρος Tαέρα < 1/3 (εύρος αέρα ≥ 6 °C)
# Κ3 νύχτα: ≥ 50 % των δειγμάτων «υγρό» (>15 %) ενώ το φύλλο είναι ≥ 5 °C πάνω από το σημείο δρόσου
# Κ4 νύχτα: ≥ 3 ώρες με υγρασία αέρα ≥ 90 % και μέγιστη κάλυψη φύλλου < 5 %
# Κ5 ημέρα: εύρος Tεδάφους (ρηχό) / εύρος Tαέρα > 0,6 (εύρος αέρα ≥ 6 °C)
# Ειδοποίηση = ο κανόνας ισχύει 3 συνεχόμενες ημέρες/νύχτες. Χρήση: python -I -X utf8 cross_sensor_rules.py <csv> [<csv>…]
import csv, io, sys, math, bisect
from datetime import datetime, timedelta, timezone, date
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
    RH = max(RH, 1.0); a = math.log(RH / 100) + 17.27 * T / (T + 237.3); return 237.3 * a / (17.27 - a)
def nightkey(l): return (l - timedelta(hours=6)).date() if l.hour < 6 else l.date()
def episodes(days, need=3):
    days = sorted(days); out = []; run = []
    for d in days:
        if run and (d - run[-1]).days == 1: run.append(d)
        else:
            if len(run) >= need: out.append((run[0], run[-1]))
            run = [d]
    if len(run) >= need: out.append((run[0], run[-1]))
    return out
def show(tag, hit, total, extra=''):
    ep = episodes(hit); al = sum((b - a).days + 1 - 2 for a, b in ep)
    print('  %-4s ισχύει σε %3d από %3d · επεισόδια ≥3 συνεχόμενων: %d · ημέρες με ειδοποίηση: %3d %s' % (tag, len(hit), total, len(ep), al, extra))
    for a, b in ep: print('         %s → %s (%d)' % (a, b, (b - a).days + 1))
for path in sys.argv[1:]:
    r = csv.reader(io.open(path, encoding='utf-8-sig')); dev = next(r); eui = next(r); col = next(r)
    ia = il = None; soils = []
    for i, c in enumerate(col):
        if c.startswith('Χρόνος UTC'):
            if 'Θερμοκρασία & Υγρασία' in dev[i] and ia is None: ia = i
            if 'Φύλλου' in dev[i] and il is None: il = i
            if 'Εδάφους' in dev[i]: soils.append(i)
    iT = next(i for i in range(il, il + 6) if col[i].startswith('Θερμοκρασία Φύλλου')); iM = next(i for i in range(il, il + 6) if col[i].startswith('Υγρασία Φύλλου'))
    sT = {s: next(i for i in range(s, s + 8) if col[i].startswith('Θερμοκρασία Εδάφους - Ρηχό')) for s in soils}
    A = []; L = []; S = {s: [] for s in soils}
    for row in r:
        if ia < len(row) and row[ia]:
            T, RH = f(row[ia + 2]), f(row[ia + 3])
            if T is not None and RH is not None: A.append((ts(row[ia]), T, RH))
        if il < len(row) and row[il] and iM < len(row):
            lt, lm = f(row[iT]), f(row[iM])
            if lt is not None: L.append((ts(row[il]), lt, lm))
        for s in soils:
            if sT[s] < len(row) and row[s]:
                v = f(row[sT[s]])
                if v is not None: S[s].append((ts(row[s]), v))
    A.sort(); L.sort(); at = [a[0] for a in A]
    def near(t):
        j = bisect.bisect_left(at, t); best = None
        for k in (j - 1, j):
            if 0 <= k < len(A):
                d = abs((A[k][0] - t).total_seconds())
                if d <= 1200 and (best is None or d < best[0]): best = (d, A[k])
        return best[1] if best else None
    # ημερήσια εύρη
    aD = defaultdict(list); lD = defaultdict(list)
    for t, T, RH in A: aD[loc(t).date()].append(T)
    for t, lt, lm in L: lD[loc(t).date()].append(lt)
    rng = lambda v: max(v) - min(v)
    # νύχτες
    N = defaultdict(list)   # νύχτα -> (Δ, φύλλο−Td, κάλυψη, RH, ώρα)
    for t, lt, lm in L:
        l = loc(t)
        if l.hour >= 21 or l.hour < 6:
            a = near(t)
            if a: N[nightkey(l)].append((lt - a[1], lt - td(a[1], a[2]), lm, a[2], l.replace(minute=0, second=0)))
    nights = {k: v for k, v in N.items() if len(v) >= 8}
    print('\n' + '=' * 100)
    print('ΦΥΛΛΟ …%s · ΑΕΡΑΣ …%s · νύχτες με ≥8 ζεύγη: %d · ημέρες αέρα: %d' % (eui[il][-4:], eui[ia][-4:], len(nights), len(aD)))
    med = {k: q([x[0] for x in v], 50) for k, v in nights.items()}
    print('  Κ1 νυχτερινή διάμεσος Δ ανά νύχτα: p1 %+.1f · p10 %+.1f · p50 %+.1f · p90 %+.1f · p99 %+.1f' % tuple(q(list(med.values()), p) for p in (1, 10, 50, 90, 99)))
    for thr in (2.0, 3.0, 4.0): show('Κ1', [k for k, m in med.items() if abs(m) > thr], len(med), '(όριο %.0f °C)' % thr)
    dd = [d for d in aD if d in lD and len(aD[d]) >= 30 and len(lD[d]) >= 30 and rng(aD[d]) >= 6]
    ratio = {d: rng(lD[d]) / rng(aD[d]) for d in dd}
    print('  Κ2 λόγος εύρους φύλλου/αέρα ανά ημέρα: p1 %.2f · p10 %.2f · p50 %.2f · p90 %.2f · p99 %.2f' % tuple(q(list(ratio.values()), p) for p in (1, 10, 50, 90, 99)))
    for thr in (0.33, 0.5): show('Κ2', [d for d, x in ratio.items() if x < thr], len(ratio), '(όριο %.2f)' % thr)
    k3 = [k for k, v in nights.items() if sum(1 for x in v if x[2] is not None and x[2] > 15 and x[1] >= 5) >= 0.5 * len(v)]
    show('Κ3', k3, len(nights))
    k4 = []
    for k, v in nights.items():
        hrs = set(x[4] for x in v if x[3] >= 90); mx = max((x[2] for x in v if x[2] is not None), default=None)
        if len(hrs) >= 3 and mx is not None and mx < 5: k4.append(k)
    show('Κ4', k4, len(nights))
    hum = [k for k, v in nights.items() if len(set(x[4] for x in v if x[3] >= 90)) >= 3]
    print('       (νύχτες με ≥3 ώρες υγρασία αέρα ≥ 90 %%: %d)' % len(hum))
    for s in soils:
        sD = defaultdict(list)
        for t, v in S[s]: sD[loc(t).date()].append(v)
        ds = [d for d in aD if d in sD and len(aD[d]) >= 30 and len(sD[d]) >= 20 and rng(aD[d]) >= 6]
        rs = {d: rng(sD[d]) / rng(aD[d]) for d in ds}
        if not rs: continue
        print('  Κ5 σόνδα …%s λόγος εύρους εδάφους/αέρα: p10 %.2f · p50 %.2f · p90 %.2f · p99 %.2f · μέγιστο %.2f' % ((eui[s][-4:],) + tuple(q(list(rs.values()), p) for p in (10, 50, 90, 99, 100))))
        for thr in (0.6, 0.8): show('Κ5', [d for d, x in rs.items() if x > thr], len(rs), '(όριο %.1f)' % thr)
