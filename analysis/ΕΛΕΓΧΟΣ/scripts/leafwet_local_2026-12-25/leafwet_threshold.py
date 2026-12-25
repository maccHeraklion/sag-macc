# T-LEAFWET-CAL-01 · 25/12/2026 · μόνο ανάγνωση τοπικών αρχείων εξαγωγής (UTC). Δεν αλλάζει τίποτα στο σύστημα.
# Ερώτημα: πού είναι το όριο «υγρό φύλλο» του αισθητήρα φύλλου (σήμερα 15 %), πώς σχετίζεται με την απόσταση από το σημείο δρόσου
# του αισθητήρα αέρα, και ποιες διαβροχές είναι δρόσος (σταδιακές) ή νερό που έπεσε (απότομες).
# Χρήση: python -I -X utf8 leafwet_threshold.py <csv> [<csv>…]
# Κάθε δείγμα φύλλου ζευγαρώνει με το πλησιέστερο δείγμα αέρα έως 20 λεπτά. Td = σημείο δρόσου (Magnus), DPD = Tαέρα − Td.
# Νύχτα = 20:00–07:59 ώρα Ελλάδας. Επεισόδιο = συνεχόμενα δείγματα με υγρασία φύλλου > όριο (κενό ≤ 60 λεπτά).
# Απότομο = από ≤ 5 σε > 15 μέσα σε ένα βήμα ≤ 30 λεπτών· αλλιώς σταδιακό.
import csv, io, sys, math, bisect, collections, statistics
from datetime import datetime, timedelta, timezone
DST_END = datetime(2026, 10, 25, 1, tzinfo=timezone.utc)
def f(x):
    try: return float(x)
    except ValueError: return None
def ts(s): return datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
def loc(u): return u + timedelta(hours=3 if u < DST_END else 2)
def td(T, RH):
    g = math.log(min(100, max(1, RH)) / 100) + 17.62 * T / (243.12 + T); return 243.12 * g / (17.62 - g)
def pct(v, p):
    v = sorted(v); return v[min(len(v) - 1, int(p / 100 * len(v)))] if v else float('nan')
night = lambda l: l.hour >= 20 or l.hour < 8
BINS = [0, 2, 5, 10, 15, 20, 30, 50, 75, 100.01]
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
        if il < len(row) and row[il]:
            lt, lm = f(row[il + 2]), f(row[il + 3])
            if lm is not None: L.append((ts(row[il]), lt, lm))
    A.sort(); L.sort(); at = [a[0] for a in A]
    tag = eui[il][-4:]
    print('\n' + '=' * 100); print('ΑΙΣΘΗΤΗΡΑΣ ΦΥΛΛΟΥ …%s · αέρας …%s · δείγματα φύλλου %d, αέρα %d · %s → %s' % (tag, eui[ia][-4:], len(L), len(A), L[0][0].date(), L[-1][0].date()))
    steps = sorted((b[0] - a[0]).total_seconds() / 60 for a, b in zip(L, L[1:])); print('βήμα φύλλου: διάμεσος %.0f΄ · υγρασία αέρα: μέγιστη %.1f, p99 %.1f' % (steps[len(steps) // 2], max(a[2] for a in A), pct([a[2] for a in A], 99)))
    P = []   # (local, lt, lm, T, RH, Td)
    for t, lt, lm in L:
        j = bisect.bisect_left(at, t); best = None
        for k in (j - 1, j):
            if 0 <= k < len(A):
                d = abs((A[k][0] - t).total_seconds())
                if d <= 1200 and (best is None or d < best[0]): best = (d, A[k])
        if best: P.append((loc(t), lt, lm, best[1][1], best[1][2], td(best[1][1], best[1][2])))
        else: P.append((loc(t), lt, lm, None, None, None))
    # 1. ανά μήνα
    print('\n1) ΑΝΑ ΜΗΝΑ (όλα τα δείγματα): διάμεσος / p90 / p99 / μέγιστο υγρασίας φύλλου · % δειγμάτων > 5 / > 15 / > 50 · υγρασία αέρα νύχτας p90')
    M = collections.defaultdict(list)
    for p in P: M[(p[0].year, p[0].month)].append(p)
    for m in sorted(M):
        v = [p[2] for p in M[m]]; n = len(v); rh = [p[4] for p in M[m] if p[4] is not None and night(p[0])]
        print('  %d-%02d  n=%5d  %5.1f / %5.1f / %5.1f / %5.1f   %5.1f%% / %5.1f%% / %5.1f%%   RH νύχτας p90 %s' % (m[0], m[1], n, pct(v, 50), pct(v, 90), pct(v, 99), max(v),
              100 * sum(x > 5 for x in v) / n, 100 * sum(x > 15 for x in v) / n, 100 * sum(x > 50 for x in v) / n, ('%.1f' % pct(rh, 90)) if rh else '—'))
    # 2. ιστόγραμμα
    print('\n2) ΚΑΤΑΝΟΜΗ ΕΝΔΕΙΞΗΣ (πλήθος δειγμάτων ανά ζώνη %): ' + ' | '.join('%g–%g' % (BINS[i], min(100, BINS[i + 1])) for i in range(len(BINS) - 1)))
    for name, sel in (('όλα', P), ('νύχτα', [p for p in P if night(p[0])]), ('ημέρα', [p for p in P if not night(p[0])])):
        h = [0] * (len(BINS) - 1)
        for p in sel:
            for i in range(len(BINS) - 1):
                if BINS[i] <= p[2] < BINS[i + 1]: h[i] += 1; break
        print('  %-6s n=%5d  ' % (name, len(sel)) + ' | '.join('%5d' % x for x in h))
    fine = collections.Counter(int(p[2] // 2) * 2 for p in P if 2 <= p[2] < 40)
    print('  λεπτή κατανομή 2–40 % ανά 2 μονάδες: ' + ' '.join('%d:%d' % (k, fine[k]) for k in range(2, 40, 2)))
    # 3. έναντι DPD και RH (νύχτα)
    N = [p for p in P if night(p[0]) and p[5] is not None]
    print('\n3) ΝΥΧΤΑ · ένδειξη φύλλου ανά απόσταση αέρα από το σημείο δρόσου (DPD = Tαέρα − Td), n=%d' % len(N))
    for lo, hi in ((0, 1), (1, 1.5), (1.5, 2), (2, 2.5), (2.5, 3), (3, 4), (4, 6), (6, 99)):
        s = [p for p in N if lo <= p[3] - p[5] < hi]
        if s: print('  DPD %3.1f–%-4.1f n=%5d  διάμεσος %5.1f  p90 %5.1f  >5: %5.1f%%  >15: %5.1f%%  >50: %5.1f%%' % (lo, hi, len(s), pct([p[2] for p in s], 50), pct([p[2] for p in s], 90),
            100 * sum(p[2] > 5 for p in s) / len(s), 100 * sum(p[2] > 15 for p in s) / len(s), 100 * sum(p[2] > 50 for p in s) / len(s)))
    print('   ανά σχετική υγρασία αέρα:')
    for lo, hi in ((0, 70), (70, 80), (80, 85), (85, 88), (88, 90), (90, 92), (92, 101)):
        s = [p for p in N if lo <= p[4] < hi]
        if s: print('  RH %3d–%-3d n=%5d  διάμεσος %5.1f  >5: %5.1f%%  >15: %5.1f%%' % (lo, hi, len(s), pct([p[2] for p in s], 50), 100 * sum(p[2] > 5 for p in s) / len(s), 100 * sum(p[2] > 15 for p in s) / len(s)))
    s = [p for p in N if p[1] is not None]
    print('   θερμοκρασία φύλλου − Td (νύχτα): διάμεσος %.1f · p10 %.1f · ≤ 0,5 °C στο %.1f%% των δειγμάτων · όταν φύλλο > 15: διάμεσος %.1f' % (
        pct([p[1] - p[5] for p in s], 50), pct([p[1] - p[5] for p in s], 10), 100 * sum(p[1] - p[5] <= 0.5 for p in s) / len(s),
        pct([p[1] - p[5] for p in s if p[2] > 15], 50) if any(p[2] > 15 for p in s) else float('nan')))
    print('   θερμοκρασία φύλλου − θερμοκρασία αέρα (νύχτα): διάμεσος %.2f · p10 %.2f · p90 %.2f' % (pct([p[1] - p[3] for p in s], 50), pct([p[1] - p[3] for p in s], 10), pct([p[1] - p[3] for p in s], 90)))
    # 4. κανόνες αέρα έναντι αισθητήρα (νύχτα, ανά δείγμα)
    print('\n4) ΚΑΝΟΝΕΣ ΑΕΡΑ ΕΝΑΝΤΙ ΑΙΣΘΗΤΗΡΑ (νύχτα· «υγρό» = φύλλο > όριο): πιάνει % των υγρών · ψευδείς % των θετικών του κανόνα · CSI')
    for thr in (5, 15):
        wet = [p[2] > thr for p in N]; nw = sum(wet)
        print('  όριο φύλλου %d %% (υγρά δείγματα %d από %d):' % (thr, nw, len(N)))
        rules = [('DPD<%.1f' % d, [p[3] - p[5] < d for p in N]) for d in (1.5, 2.0, 2.5, 2.7, 3.0, 3.5, 4.0)] + [('RH>=%d' % h, [p[4] >= h for p in N]) for h in (80, 85, 88, 90)]
        for nm, pr in rules:
            tp = sum(a and b for a, b in zip(wet, pr)); fp = sum((not a) and b for a, b in zip(wet, pr)); fn = nw - tp
            print('    %-8s πιάνει %5.1f%%  ψευδείς %5.1f%%  CSI %.2f' % (nm, 100 * tp / nw if nw else 0, 100 * fp / (tp + fp) if tp + fp else 0, tp / (tp + fp + fn) if tp + fp + fn else 0))
    # 5. επεισόδια
    print('\n5) ΕΠΕΙΣΟΔΙΑ ΔΙΑΒΡΟΧΗΣ (φύλλο > 15 %)')
    ep = []; cur = None; prev = None
    for p in P:
        if p[2] > 15:
            if cur is None or (p[0] - cur['end']).total_seconds() > 3600:
                if cur: ep.append(cur)
                abrupt = prev is not None and prev[2] <= 5 and (p[0] - prev[0]).total_seconds() <= 1800
                cur = dict(start=p[0], end=p[0], mx=p[2], abrupt=abrupt, rh=p[4], dpd=(p[3] - p[5]) if p[5] is not None else None)
            else: cur['end'] = p[0]; cur['mx'] = max(cur['mx'], p[2])
        prev = p
    if cur: ep.append(cur)
    for nm, sel in (('απότομα', [e for e in ep if e['abrupt']]), ('σταδιακά', [e for e in ep if not e['abrupt']])):
        if not sel: print('  %-9s 0' % nm); continue
        dur = [(e['end'] - e['start']).total_seconds() / 3600 for e in sel]; rh = [e['rh'] for e in sel if e['rh'] is not None]; dp = [e['dpd'] for e in sel if e['dpd'] is not None]
        hrs = collections.Counter('νύχτα' if night(e['start']) else 'ημέρα' for e in sel)
        print('  %-9s %3d · έναρξη νύχτα %d / ημέρα %d · διάρκεια διάμεσος %.1f ω (≥ 4 ω: %d, ≥ 6 ω: %d) · στην έναρξη RH διάμεσος %s, DPD διάμεσος %s · μέγιστη ένδειξη διάμεσος %.0f' % (
            nm, len(sel), hrs['νύχτα'], hrs['ημέρα'], pct(dur, 50), sum(d >= 4 for d in dur), sum(d >= 6 for d in dur), ('%.0f' % pct(rh, 50)) if rh else '—', ('%.1f' % pct(dp, 50)) if dp else '—', pct([e['mx'] for e in sel], 50)))
    hh = collections.Counter(e['start'].hour for e in ep if e['abrupt']); print('  ώρα έναρξης απότομων (ώρα Ελλάδας:πλήθος): ' + ' '.join('%02d:%d' % (h, hh[h]) for h in sorted(hh)))
    em = collections.Counter((e['start'].month, 'Α' if e['abrupt'] else 'Σ') for e in ep); print('  ανά μήνα (Α απότομα / Σ σταδιακά): ' + ' '.join('%02d: %d/%d' % (m, em[(m, 'Α')], em[(m, 'Σ')]) for m in sorted({k[0] for k in em})))
    # 6. ευαισθησία νυχτών στο όριο
    print('\n6) ΝΥΧΤΕΣ ΜΕ ≥ 4 ΚΑΙ ≥ 6 ΥΓΡΕΣ ΩΡΕΣ ανά όριο (ώρα υγρή = τα μισά δείγματά της πάνω από το όριο· νύχτα 20:00–08:00)')
    H = collections.defaultdict(list)
    for p in P:
        if night(p[0]): H[((p[0] - timedelta(hours=8)).date(), p[0].hour)].append(p[2])
    nights = sorted({k[0] for k in H})
    for thr in (3, 5, 8, 10, 15, 20, 30):
        c = collections.Counter()
        for (d, h), v in H.items():
            if sum(x > thr for x in v) * 2 >= len(v): c[d] += 1
        bym = collections.Counter(d.month for d in nights if c[d] >= 6)
        print('  όριο %2d %%: νύχτες ≥4 ω: %3d · ≥6 ω: %3d (από %d) · ≥6 ω ανά μήνα: %s' % (thr, sum(c[d] >= 4 for d in nights), sum(c[d] >= 6 for d in nights), len(nights), ' '.join('%02d:%d' % (m, bym[m]) for m in sorted(bym))))
