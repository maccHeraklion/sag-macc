# Στάδιο 3 · συγκριτική δοκιμή εναλλακτικών κανόνων, εκτός συστήματος, μόνο ανάγνωση.
# Χρήση: python -I -X utf8 alternatives_compare.py <export.csv> <παθογόνο[,παθογόνο]> [<λεπτό παλμού, 22>]
# ΑΠΛΟΠΟΙΗΣΗ (δηλωμένη): υγρή ώρα = μόνο ο αισθητήρας φύλλου με τον σημερινό κανόνα (άνω διάμεσος > 15).
# Δεν εφαρμόζονται ζώνη θερμοκρασίας, εποχή, αναστολή βροχής, προστασία ψεκασμού. Συγκρίνει ΜΟΝΟ τον κανόνα
# θερμοκρασίας αναφοράς του W(T), το ξηρό διάλειμμα, τους κανόνες πληρότητας και την ημερήσια αναφορά αλατότητας.
import sys, csv, io, math, bisect, statistics as st
from datetime import datetime, timedelta, timezone
p = sys.argv[1]; PATHS = sys.argv[2].split(','); TICK = int(sys.argv[3]) if len(sys.argv) > 3 else 22
WT = {  # αντίγραφο του _SAG_WET_HOURS_BY_T του πυρήνα v50.204
 'pseudoperonospora_cubensis': [[8, 8], [12, 4], [15, 3], [20, 2], [25, 3], [30, 6]],
 'plasmopara_viticola': [[10, 8], [13, 5], [16, 3], [20, 2], [25, 3], [28, 6]],
 'phytophthora_infestans': [[8, 10], [12, 6], [15, 4], [20, 3], [24, 5], [27, 9]],
 'botrytis_cinerea': [[5, 24], [10, 14], [15, 8], [20, 6], [25, 10], [30, 16]],
 'spilocaea_oleagina': [[5, 24], [10, 12], [15, 9], [20, 9], [25, 12]]}
def wreq(k, T):
    tab = WT[k]
    if T <= tab[0][0]: return tab[0][1]
    if T >= tab[-1][0]: return tab[-1][1]
    for i in range(1, len(tab)):
        if T <= tab[i][0]:
            (t0, h0), (t1, h1) = tab[i - 1], tab[i]; return h0 + (h1 - h0) * (T - t0) / (t1 - t0)
rows = list(csv.reader(io.open(p, encoding='utf-8-sig'))); hdr = rows[2]; data = rows[3:]
starts = [i for i, h in enumerate(hdr) if h.strip() == 'Χρόνος UTC'] + [len(hdr)]
def ts(s): return datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc).timestamp()
def fl(x):
    try: return float(x)
    except Exception: return None
blocks = []
for a, b in zip(starts, starts[1:]):
    pts = []
    for r in data:
        if a < len(r) and r[a]:
            try: pts.append((ts(r[a]), [fl(r[k]) if k < len(r) else None for k in range(a + 2, b)]))
            except Exception: pass
    pts.sort(key=lambda x: x[0]); blocks.append((hdr[a + 2:b], pts))
def find(names):
    best = None
    for cols, pts in blocks:
        if all(any(c.startswith(n) for c in cols) for n in names) and (best is None or len(pts) > len(best[1])): best = (cols, pts)
    return best
def col(blk, name):
    cols, pts = blk; k = [i for i, c in enumerate(cols) if c.startswith(name)][0]
    return [(t, v[k]) for t, v in pts if v[k] is not None]
def win(s, T, lo, hi): return s[bisect.bisect_right(T, lo):bisect.bisect_right(T, hi)]
def ticks(t0, t1):
    d = datetime.fromtimestamp(t0, timezone.utc).replace(minute=TICK, second=0, microsecond=0) + timedelta(hours=1); o = []
    while d.timestamp() <= t1: o.append(d.timestamp()); d += timedelta(hours=1)
    return o
def pct(a, b): return round(100.0 * a / b, 1) if b else float('nan')

air = find(['Θερμοκρασία (°C)', 'Υγρασία (%)']); A = [(t, v) for t, v in col(air, 'Θερμοκρασία (°C)') if -25 <= v <= 65]; AT = [x[0] for x in A]
leaf = find(['Υγρασία Φύλλου (%)']); L = [(t, v) for t, v in col(leaf, 'Υγρασία Φύλλου (%)') if 0 <= v <= 100]; LT = [x[0] for x in L]
astep = st.median(b - a for a, b in zip(AT, AT[1:])) / 60; lstep = st.median(b - a for a, b in zip(LT, LT[1:])) / 60
tk = ticks(max(AT[0], LT[0]) + 86400, min(AT[-1], LT[-1]))
# --- πληρότητα ώρας και 24ώρου
expA = round(60 / astep); expL = round(60 / lstep); full = part = unk = 0; loose = strict = 0
hourT = {}
for t in tk:
    w = win(A, AT, t - 3600, t); n = len(w)
    if n: hourT[t] = st.mean(v for _, v in w)
    if n >= expA: full += 1
    elif n >= math.ceil(expA * 2 / 3): part += 1
    else: unk += 1
HK = sorted(hourT); 
for t in tk:
    w24 = win(A, AT, t - 86400, t); hrs = len([h for h in win(HK, HK, t - 86400, t)])
    okL = len(w24) >= 6 and (w24[-1][0] - w24[0][0]) >= 6 * 3600 if w24 else False
    okS = hrs >= 20
    loose += okL; strict += okS
print('ΠΛΗΡΟΤΗΤΑ αέρα · αναμενόμενα ανά ώρα', expA, '· ώρες πλήρεις', pct(full, len(tk)), '% · μερικές (≥2/3)', pct(part, len(tk)), '% · κάτω από 2/3', pct(unk, len(tk)), '%')
print(' 24ωρος μέσος: δεκτός με τον σημερινό κανόνα (6 δείγματα/6 ώρες)', pct(loose, len(tk)), '% των παλμών · με «≥20 από 24 ώρες»', pct(strict, len(tk)), '% · διαφορά', loose - strict, 'παλμοί')
# --- υγρές ώρες με τον σημερινό κανόνα
wet = {}
for t in tk:
    w = [v for _, v in win(L, LT, t - 3900, t)][-10:]
    if not w: wet[t] = None; continue
    s = sorted(w, reverse=True); wet[t] = s[math.ceil(len(s) / 2) - 1] > 15
def t24(t):
    w = win(HK, HK, t - 86400, t); return st.mean(hourT[h] for h in w) if len(w) >= 6 else None
def episodes(gap):
    eps = []; cur = []; dry = 0
    for t in tk:
        f = wet[t]
        if f: cur.append(t); dry = 0
        elif f is None: continue        # άγνωστη ώρα: ούτε μετρά ούτε μηδενίζει
        else:
            dry += 1
            if dry > gap:
                if cur: eps.append(cur)
                cur = []; dry = 0
    if cur: eps.append(cur)
    return eps
def classify(eps, mode, k):
    hi = sev = 0
    for e in eps:
        best = 0.0; tw = []
        for i, t in enumerate(e):
            if t in hourT: tw.append(hourT[t])
            T = t24(t) if mode == '24h' else (st.mean(tw) if tw else None)
            if T is None: continue
            best = max(best, (i + 1) / max(1.0, wreq(k, T)))
        hi += best >= 1.0; sev += best >= 1.5
    return hi, sev
for k in PATHS:
    e0 = episodes(0); e1 = episodes(1)
    a = classify(e0, '24h', k); b = classify(e0, 'wet', k); c = classify(e1, 'wet', k); d = classify(e1, '24h', k)
    print('W(T)', k, '· υγρές περίοδοι', len(e0), '(με ένωση διαλείμματος 1 ώρας:', len(e1), ')')
    print('  σημερινό (T 24ώρου, χωρίς ένωση): ≥W(T)', a[0], '· ≥1,5×W(T)', a[1])
    print('  T υγρής περιόδου, χωρίς ένωση:      ≥W(T)', b[0], '· ≥1,5×W(T)', b[1])
    print('  T 24ώρου, ένωση 1 ώρας:             ≥W(T)', d[0], '· ≥1,5×W(T)', d[1])
    print('  T υγρής περιόδου, ένωση 1 ώρας:     ≥W(T)', c[0], '· ≥1,5×W(T)', c[1])
# --- ημερήσια αναφορά αλατότητας νερού πόρων (απλή αλυσίδα: 25 °C 2 %/°C, Topp, Hilhorst ε0 = 4,1)
soil = find(['Υγρασία Εδάφους - Ρηχό'])
if soil:
    cols, pts = soil; ki = {n: [i for i, c in enumerate(cols) if c.startswith(n)][0] for n in ('Υγρασία Εδάφους - Ρηχό', 'Θερμοκρασία Εδάφους - Ρηχό', 'Αγωγιμότητα Εδάφους - Ρηχό')}
    S = []
    for t, v in pts:
        m, T, ec = v[ki['Υγρασία Εδάφους - Ρηχό']], v[ki['Θερμοκρασία Εδάφους - Ρηχό']], v[ki['Αγωγιμότητα Εδάφους - Ρηχό']]
        if None in (m, T, ec) or not (0.5 <= m <= 60) or ec < 30: continue
        th = m / 100; eb = 3.03 + 9.3 * th + 146 * th * th - 76.7 * th ** 3
        if eb <= 4.6: continue
        ec25 = ec / 1000 / (1 + 0.02 * (T - 25)); ep = 80.3 - 0.37 * (T - 20)
        S.append((t, m, ep * ec25 / (eb - 4.1)))
    days = {}
    for t, m, pw in S: days.setdefault(int(t // 86400), []).append((t, m, pw))
    A1 = {}; A2 = {}
    for d, xs in days.items():
        v = [x for x in xs if x[1] > 15]
        if v: A1[d] = min(v, key=lambda x: x[1])[2]
        v2 = [x[2] for x in xs if x[1] >= 22 and 2 * 3600 <= (x[0] % 86400) < 6 * 3600]
        if len(v2) >= 3: A2[d] = st.median(v2)
    def jit(D):
        ks = sorted(D); r = [abs(D[b] - D[a]) / D[a] * 100 for a, b in zip(ks, ks[1:]) if b == a + 1 and D[a] > 0]
        return (round(st.median(r), 1), round(sorted(r)[int(.9 * len(r))], 1), len(D)) if len(r) > 5 else None
    both = [d for d in A1 if d in A2 and A2[d] > 0]
    print('ΑΛΑΤΟΤΗΤΑ νερού πόρων (ρηχό) · έγκυρα δείγματα', len(S))
    print('  σημερινό (δείγμα στη χαμηλότερη υγρασία >15 %): μεταβολή ημέρα-σε-ημέρα διάμεσος/90ό %, ημέρες =', jit(A1))
    print('  εναλλακτικό (διάμεσος 04–08 ώρα Ελλάδας χειμώνα, υγρασία ≥22 %): ', jit(A2))
    if both:
        r = [(A1[d] - A2[d]) / A2[d] * 100 for d in both]
        print('  σημερινό έναντι εναλλακτικού την ίδια ημέρα: διάμεση διαφορά', round(st.median(r), 1), '% · ημέρες με |διαφορά| > 20 %:', pct(sum(abs(x) > 20 for x in r), len(r)), '% από', len(r))
