# T-VPDCHECK-01 · VPD αέρα και VPD φύλλου από το αρχείο εξαγωγής ενός αγρού (UTC). Χρήση: python -I -X utf8 vpd_from_export.py <csv> [<csv>…]
# Το αρχείο έχει ανά όργανο δικές του στήλες χρόνου· οι γραμμές ΔΕΝ είναι συγχρονισμένες μεταξύ οργάνων.
import csv, io, sys, math, bisect, collections
from datetime import datetime, timedelta, timezone
DST_END = datetime(2026, 10, 25, 1, tzinfo=timezone.utc)
es = lambda t: 0.6108 * math.exp(17.27 * t / (t + 237.3))
def f(x):
    try: return float(x)
    except ValueError: return None
def ts(s): return datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
def loc(u): return u + timedelta(hours=3 if u < DST_END else 2)
def pct(a, p): a = sorted(a); return a[min(len(a) - 1, int(p * len(a)))] if a else float('nan')
for path in sys.argv[1:]:
    r = csv.reader(io.open(path, encoding='utf-8-sig')); dev = next(r); eui = next(r); col = next(r)
    blocks = collections.OrderedDict()
    for i, c in enumerate(col):
        if c.startswith('Χρόνος UTC'): cur = eui[i][-4:] + ' ' + dev[i].split(' - ')[-1]; blocks[cur] = dict(t=i, cols={})
        elif not c.startswith('Ώρα Ελλάδας'): blocks[cur]['cols'][c] = i
    S = {k: [] for k in blocks}
    for row in r:
        for k, b in blocks.items():
            if b['t'] < len(row) and row[b['t']]:
                S[k].append((ts(row[b['t']]), {c: f(row[i]) for c, i in b['cols'].items()}))
    for k in S: S[k].sort(key=lambda x: x[0])
    air = next(v for k, v in S.items() if 'Θερμοκρασία & Υγρασία' in k); leaf = next(v for k, v in S.items() if 'Φύλλου' in k)
    soil = [v for k, v in S.items() if 'Εδάφους' in k]
    print('==', path.replace('\\', '/').split('/')[-1][:14], {k: len(v) for k, v in S.items()})
    lt = [x[0] for x in leaf]
    hours = collections.defaultdict(lambda: dict(v=[], vl=[], dt=[], lw=[]))
    for u, d in air:
        T, RH = d.get('Θερμοκρασία (°C)'), d.get('Υγρασία (%)')
        if T is None or RH is None: continue
        h = hours[u.replace(minute=0, second=0)]; ea = es(T) * RH / 100; h['v'].append(es(T) - ea); h['last'] = es(T) - ea; h['T'] = T
        j = bisect.bisect_left(lt, u)
        for q in (j - 1, j):
            if 0 <= q < len(leaf) and abs((leaf[q][0] - u).total_seconds()) <= 600 and leaf[q][1].get('Θερμοκρασία Φύλλου (°C)') is not None:
                TL = leaf[q][1]['Θερμοκρασία Φύλλου (°C)']; h['dt'].append(TL - T); h['vl'].append(es(TL) - ea); h['lw'].append(leaf[q][1].get('Υγρασία Φύλλου (%)') or 0); break
    st = [x[0] for x in soil[0]]
    print('  μήνας | ώρες με μέτρηση | σόνδα εδάφους >5 % (ποσοστό ωρών) | VPD αέρα: μέγιστο · μέσο 10–17 τοπική | ώρες με μέσο VPD >2 · >2,5 · >3 | ημέρες με ώρα >2 | ίδιες ώρες με την ΤΕΛΕΥΤΑΙΑ μέτρηση της ώρας >2 · >2,5')
    for m in range(6, 13):
        H = [(u, h) for u, h in hours.items() if loc(u).month == m]
        if not H: continue
        mv = [sum(h['v']) / len(h['v']) for u, h in H]; dayv = [sum(h['v']) / len(h['v']) for u, h in H if 10 <= loc(u).hour <= 17]
        insoil = 0
        for u, h in H:
            j = bisect.bisect_left(st, u); q = soil[0][min(j, len(st) - 1)][1].get('Υγρασία Εδάφους - Ρηχό (%)')
            insoil += 1 if (q or 0) > 5 else 0
        print('  %02d | %d | %d%% | %.2f · %.2f | %d · %d · %d | %d | %d · %d' % (m, len(H), 100 * insoil / len(H), max(max(h['v']) for u, h in H), sum(dayv) / max(1, len(dayv)),
              sum(x > 2 for x in mv), sum(x > 2.5 for x in mv), sum(x > 3 for x in mv), len({loc(u).date() for u, h in H if sum(h['v']) / len(h['v']) > 2}),
              sum(h['last'] > 2 for u, h in H), sum(h['last'] > 2.5 for u, h in H)))
    print('  φύλλο−αέρας (°C), ώρες 10–17 τοπική, στεγνό φύλλο (υγρασία φύλλου <5): μήνας | ώρες | 10% · διάμεσος · 90% | VPD αέρα διάμεσος → VPD φύλλου διάμεσος | ώρες VPD αέρα >2 · VPD φύλλου >2')
    for m in range(6, 13):
        H = [h for u, h in hours.items() if loc(u).month == m and 10 <= loc(u).hour <= 17 and h['dt'] and max(h['lw']) < 5]
        if not H: continue
        dt = [sum(h['dt']) / len(h['dt']) for h in H]; va = [sum(h['v']) / len(h['v']) for h in H]; vl = [sum(h['vl']) / len(h['vl']) for h in H]
        print('  %02d | %d | %.1f · %.1f · %.1f | %.2f → %.2f | %d · %d' % (m, len(H), pct(dt, .1), pct(dt, .5), pct(dt, .9), pct(va, .5), pct(vl, .5), sum(x > 2 for x in va), sum(x > 2 for x in vl)))
