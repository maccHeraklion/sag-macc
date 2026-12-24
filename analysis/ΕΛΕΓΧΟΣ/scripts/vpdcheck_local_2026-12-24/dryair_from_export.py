# T-DRYAIR-01 βήμα 1 · αναδρομικός δείκτης «ξηρός αέρας» από το αρχείο εξαγωγής ενός αγρού (UTC). Μόνο ανάγνωση τοπικού αρχείου.
# Χρήση: python -I -X utf8 dryair_from_export.py <csv> [<csv>…]
# Ημέρα Ελλάδας, ώρες 08–18. Ωριαίο VPD = μέσος όρος των μετρήσεων της ώρας (και, για σύγκριση με τον πυρήνα, η τελευταία μέτρηση).
# dry6 = μέσος όρος των 6 ξηρότερων ωρών· θέλει >= 8 ώρες. Βαθμίδες <=1,6 / 1,6–2,2 / >2,2.
# «Σόνδα στο έδαφος» = διάμεσος ρηχής υγρασίας της ημέρας > 5 %. «Πολύ ζεστό» = μέγιστη θερμοκρασία αέρα ημέρας > 45 °C (κλειστό/άδειο θερμοκήπιο ή όργανο).
import csv, io, sys, math, collections, statistics
from datetime import datetime, timedelta, timezone
DST_END = datetime(2026, 10, 25, 1, tzinfo=timezone.utc)
es = lambda t: 0.6108 * math.exp(17.27 * t / (t + 237.3))
def f(x):
    try: return float(x)
    except ValueError: return None
def ts(s): return datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
def loc(u): return u + timedelta(hours=3 if u < DST_END else 2)
cls = lambda d: 2 if d > 2.2 else 1 if d > 1.6 else 0
for path in sys.argv[1:]:
    r = csv.reader(io.open(path, encoding='utf-8-sig')); dev = next(r); eui = next(r); col = next(r)
    blocks = collections.OrderedDict()
    for i, c in enumerate(col):
        if c.startswith('Χρόνος UTC'): cur = eui[i][-4:] + ' ' + dev[i].split(' - ')[-1]; blocks[cur] = dict(t=i, cols={})
        elif not c.startswith('Ώρα Ελλάδας'): blocks[cur]['cols'][c] = i
    air = next(b for k, b in blocks.items() if 'Θερμοκρασία & Υγρασία' in k); soilb = [b for k, b in blocks.items() if 'Εδάφους' in k]
    A = collections.defaultdict(lambda: collections.defaultdict(list)); TM = collections.defaultdict(list); SO = collections.defaultdict(list)
    for row in r:
        if air['t'] < len(row) and row[air['t']]:
            T, RH = f(row[air['cols']['Θερμοκρασία (°C)']]), f(row[air['cols']['Υγρασία (%)']])
            if T is not None and RH is not None:
                l = loc(ts(row[air['t']])); d = l.date().isoformat(); TM[d].append(T)
                if 8 <= l.hour <= 18: A[d][l.hour].append((l, es(T) * (1 - RH / 100)))
        for b in soilb:
            if b['t'] < len(row) and row[b['t']]:
                i = b['cols'].get('Υγρασία Εδάφους - Ρηχό (%)'); q = f(row[i]) if i is not None and i < len(row) else None
                if q is not None: SO[loc(ts(row[b['t']])).date().isoformat()].append(q)
    print('==', path.replace('\\', '/').split('/')[-1][:14], '| ημέρες με μέτρηση αέρα', len(TM))
    print('  μήνας | ημέρες | με >=8 ώρες | σόνδα στο έδαφος | πολύ ζεστό (>45°C) || ΜΕ ΣΟΝΔΑ ΣΤΟ ΕΔΑΦΟΣ ΚΑΙ ΟΧΙ >45°C: ημέρες | <=1,6 | 1,6–2,2 | >2,2 | διάμεσος dry6 | μέγιστο | ώρες ημέρας | ώρες >1,5 || ίδια βαθμίδα με την «τελευταία μέτρηση της ώρας»')
    M = collections.OrderedDict(); hot = []
    for d in sorted(A):
        m = M.setdefault(d[:7], dict(d=0, ok=0, soil=0, hotT=0, n=0, c=[0, 0, 0], d6=[], hh=0, h15=0, same=0))
        hv = {h: statistics.mean(x[1] for x in v) for h, v in A[d].items()}; hl = {h: max(v)[1] for h, v in A[d].items()}
        m['d'] += 1; insoil = d in SO and statistics.median(SO[d]) > 5; toohot = max(TM[d]) > 45
        m['soil'] += insoil; m['hotT'] += toohot
        if len(hv) < 8: continue
        m['ok'] += 1
        if not insoil or toohot: continue
        d6 = statistics.mean(sorted(hv.values())[-6:]); d6l = statistics.mean(sorted(hl.values())[-6:])
        m['n'] += 1; m['c'][cls(d6)] += 1; m['d6'].append(d6); m['hh'] += len(hv); m['h15'] += sum(v > 1.5 for v in hv.values()); m['same'] += cls(d6) == cls(d6l)
        if d6 > 2.2: hot.append('%s=%.1f' % (d[5:], d6))
    for k, m in M.items():
        print('  %s | %2d | %2d | %2d | %2d || %2d | %2d | %2d | %2d | %s | %s | %3d | %3d || %d/%d' % (k[5:], m['d'], m['ok'], m['soil'], m['hotT'], m['n'], m['c'][0], m['c'][1], m['c'][2],
              '%.2f' % statistics.median(m['d6']) if m['d6'] else '-', '%.2f' % max(m['d6']) if m['d6'] else '-', m['hh'], m['h15'], m['same'], m['n']))
    print('  ημέρες >2,2:', ' '.join(hot) or '-')
