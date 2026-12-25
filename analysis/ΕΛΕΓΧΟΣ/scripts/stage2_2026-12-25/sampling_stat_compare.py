# Στάδιο 2 · ποσοτική σύγκριση «τελευταίο δείγμα» έναντι στατιστικών ώρας, εκτός συστήματος, μόνο ανάγνωση.
# Χρήση: python -I -X utf8 sampling_stat_compare.py <export.csv> [<λεπτό παλμού, προεπιλογή 22>]
# Είσοδος: αρχείο εξαγωγής αγρού (UTC). Δεν γράφει τίποτα· τυπώνει μόνο συγκεντρωτικά, χωρίς ονόματα.
import sys, csv, io, math, bisect, statistics as st
from datetime import datetime, timedelta, timezone
p = sys.argv[1]; TICK = int(sys.argv[2]) if len(sys.argv) > 2 else 22
rows = list(csv.reader(io.open(p, encoding='utf-8-sig')))
hdr = rows[2]; data = rows[3:]
starts = [i for i, h in enumerate(hdr) if h.strip() == 'Χρόνος UTC'] + [len(hdr)]
def ts(s): return datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc).timestamp()
def fl(x):
    try: return float(x)
    except Exception: return None
blocks = []
for a, b in zip(starts, starts[1:]):
    cols = hdr[a + 2:b]; pts = []
    for r in data:
        if a < len(r) and r[a]:
            try: pts.append((ts(r[a]), [fl(r[k]) if k < len(r) else None for k in range(a + 2, b)]))
            except Exception: pass
    pts.sort(key=lambda x: x[0]); blocks.append((cols, pts))
def find(names):
    best = None
    for cols, pts in blocks:
        if all(any(c.startswith(n) for c in cols) for n in names):
            if best is None or len(pts) > len(best[1]): best = (cols, pts)
    return best
def series(blk, name):
    cols, pts = blk; k = [i for i, c in enumerate(cols) if c.startswith(name)][0]
    return [(t, v[k]) for t, v in pts if v[k] is not None]
def es(T): return 0.6108 * math.exp(17.27 * T / (T + 237.3))
def pct(a, b): return 100.0 * a / b if b else float('nan')
def q(xs, f):
    xs = sorted(xs); return xs[min(len(xs) - 1, int(f * len(xs)))] if xs else float('nan')
def ticks(t0, t1):
    d = datetime.fromtimestamp(t0, timezone.utc).replace(minute=TICK, second=0, microsecond=0) + timedelta(hours=1)
    out = []
    while d.timestamp() <= t1: out.append(d.timestamp()); d += timedelta(hours=1)
    return out
def window(s, T, lo, hi):
    i = bisect.bisect_right(T, lo); j = bisect.bisect_right(T, hi); return s[i:j]

air = find(['Θερμοκρασία (°C)', 'Υγρασία (%)'])
if air:
    Ts = series(air, 'Θερμοκρασία (°C)'); Hs = dict(series(air, 'Υγρασία (%)'))
    S = [(t, T, Hs[t]) for t, T in Ts if t in Hs and -25 <= T <= 65 and 1 <= Hs[t] <= 100]
    TT = [x[0] for x in S]
    gaps = [b - a for a, b in zip(TT, TT[1:])]
    print('ΑΕΡΑΣ δείγματα', len(S), 'διάμεσο βήμα λεπτά', round(st.median(gaps) / 60, 1))
    tk = ticks(TT[0], TT[-1])
    n_hist = {}; dv = []; dT = []; cross = {1.5: 0, 1.8: 0, 2.5: 0}; nh = 0
    band = 0; rh90 = {85: [0, 0, 0], 90: [0, 0, 0]}; stale = 0
    g_last = g_mean = 0.0; BASE, UP = 10.0, 35.0
    day = {}; hourly = {}
    for t in tk:
        w = window(S, TT, t - 3600, t)
        n_hist[min(len(w), 7)] = n_hist.get(min(len(w), 7), 0) + 1
        j = bisect.bisect_right(TT, t) - 1
        if j < 0 or t - TT[j] > 86400: continue
        last = S[j]
        if t - last[0] > 5400: stale += 1
        gl = max(0.0, min(last[1], UP) - BASE) / 24.0
        if not w:
            g_last += gl; continue
        nh += 1
        vl = es(last[1]) * (1 - last[2] / 100)
        vm = st.mean(es(T) * (1 - H / 100) for _, T, H in w)
        Tm = st.mean(x[1] for x in w); Hm = st.mean(x[2] for x in w)
        dv.append(vl - vm); dT.append(last[1] - Tm)
        for th in cross:
            if (vl > th) != (vm > th): cross[th] += 1
        if (15 <= last[1] <= 25) != (15 <= Tm <= 25): band += 1
        for th in rh90:
            a = last[2] >= th; b = Hm >= th; c = any(x[2] >= th for x in w)
            rh90[th][0] += a != b; rh90[th][1] += a; rh90[th][2] += c
        g_last += gl; g_mean += st.mean(max(0.0, min(x[1], UP) - BASE) for x in w) / 24.0
        hourly[t] = (Tm, Hm, vm)
    print(' δείγματα ανά ώρα παλμού (0..7+) %:', {k: round(pct(v, len(tk)), 1) for k, v in sorted(n_hist.items())})
    print(' ώρες με τελευταίο δείγμα > 90 λεπτά:', stale, 'από', len(tk))
    ad = [abs(x) for x in dv]
    print(' VPD τελευταίο − μέσος ώρας: μέση', round(st.mean(dv), 4), 'kPa · μέση απόλυτη', round(st.mean(ad), 3), '· p95', round(q(ad, .95), 3), '· p99', round(q(ad, .99), 3), '· ώρες |Δ|>0,2:', round(pct(sum(a > .2 for a in ad), nh), 2), '%')
    print(' T τελευταίο − μέσος ώρας: μέση απόλυτη', round(st.mean(abs(x) for x in dT), 2), '°C · p95', round(q([abs(x) for x in dT], .95), 2))
    print(' διαφωνία στο κατώφλι VPD (ώρες %):', {k: round(pct(v, nh), 2) for k, v in cross.items()})
    print(' διαφωνία στη ζώνη 15–25 °C (ώρες %):', round(pct(band, nh), 2))
    for th, (d, a, c) in rh90.items():
        print(' RH ≥', th, ': διαφωνία τελευταίου/μέσου', round(pct(d, nh), 2), '% · ώρες με τελευταίο ≥', a, '· με οποιοδήποτε δείγμα ≥', c)
    print(' βαθμοημέρες (βάση 10, άνω 35) όλη η περίοδος: τελευταίο', round(g_last, 1), '· μέσος ώρας', round(g_mean, 1), '· διαφορά %', round(pct(g_last - g_mean, g_mean), 2))
    # ημερήσιο VPD: μέσος ωριαίων έναντι από ημερήσιους μέσους T και RH (ημέρα UTC)
    dd = {}
    for t, (Tm, Hm, vm) in hourly.items(): dd.setdefault(int(t // 86400), []).append((Tm, Hm, vm))
    r = []
    for d, xs in dd.items():
        if len(xs) >= 20:
            a = st.mean(x[2] for x in xs); b = es(st.mean(x[0] for x in xs)) * (1 - st.mean(x[1] for x in xs) / 100)
            if a > 0.05: r.append((b - a) / a * 100)
    if r: print(' ημερήσιο VPD από ημερήσιους μέσους έναντι μέσου ωριαίων: διάμεση απόκλιση', round(st.median(r), 1), '% · p5', round(q(r, .05), 1), '· p95', round(q(r, .95), 1), '· ημέρες', len(r))
    # κυλιόμενο 24ωρο έναντι ημερολογιακής ημέρας (UTC+2 σταθερή) για μέσο T
    hs = sorted(hourly.items()); HT = [h[0] for h in hs]
    cal = {}
    for t, (Tm, _, _) in hs: cal.setdefault(int((t + 7200) // 86400), []).append(Tm)
    dif = []
    for t, _ in hs:
        w = window(hs, HT, t - 86400, t)
        dkey = int((t + 7200) // 86400) - 1
        if len(w) >= 20 and dkey in cal and len(cal[dkey]) >= 20: dif.append(st.mean(x[1][0] for x in w) - st.mean(cal[dkey]))
    if dif: print(' μέσος T κυλιόμενου 24ώρου − μέσος προηγούμενης ημερολογιακής ημέρας: μέση απόλυτη', round(st.mean(abs(x) for x in dif), 2), '°C · p95', round(q([abs(x) for x in dif], .95), 2))

leaf = find(['Υγρασία Φύλλου (%)'])
if leaf:
    L = [(t, v) for t, v in series(leaf, 'Υγρασία Φύλλου (%)') if 0 <= v <= 100]
    LT = [x[0] for x in L]; gaps = [b - a for a, b in zip(LT, LT[1:])]
    print('ΦΥΛΛΟ δείγματα', len(L), 'διάμεσο βήμα λεπτά', round(st.median(gaps) / 60, 1))
    step_h = st.median(gaps) / 3600.0
    tk = ticks(LT[0], LT[-1]); c = dict(last=0, umed=0, half=0, anyv=0); wetmin = 0.0; nh = 0; nd = {}
    flags = []
    for t in tk:
        w = [v for _, v in window(L, LT, t - 3900, t)][-10:]
        w60 = [v for _, v in window(L, LT, t - 3600, t)]
        nd[min(len(w), 6)] = nd.get(min(len(w), 6), 0) + 1
        if not w: flags.append((t, None)); continue
        nh += 1
        s = sorted(w, reverse=True); um = s[math.ceil(len(s) / 2) - 1]
        wet = sum(v > 15 for v in w)
        c['last'] += w[-1] > 15; c['umed'] += um > 15; c['half'] += wet * 2 >= len(w) and wet > 0; c['anyv'] += wet > 0
        wetmin += sum(v > 15 for v in w60) * step_h
        flags.append((t, um > 15))
    print(' δείγματα στο παράθυρο 65 λεπτών (0..6+) %:', {k: round(pct(v, len(tk)), 1) for k, v in sorted(nd.items())})
    print(' υγρές ώρες (όριο 15) από', nh, 'ώρες: τελευταίο', c['last'], '· άνω διάμεσος (σημερινό)', c['umed'], '· ≥ μισά δείγματα', c['half'], '· οποιοδήποτε', c['anyv'], '· υγρός χρόνος από δείγματα × βήμα (ώρες)', round(wetmin, 0))
    if air:
        # θερμοκρασία υγρής περιόδου έναντι κυλιόμενου 24ώρου στο τέλος της (περίοδοι ≥ 3 ωρών)
        hs = sorted(hourly.items()); HT = [h[0] for h in hs]; hd = dict(hs)
        per = []; cur = []
        for t, f in flags:
            if f: cur.append(t)
            else:
                if len(cur) >= 3: per.append(cur)
                cur = []
        d = []
        for cur in per:
            tw = [hd[t][0] for t in cur if t in hd]; w = window(hs, HT, cur[-1] - 86400, cur[-1])
            if len(tw) >= 3 and len(w) >= 20: d.append(st.mean(x[1][0] for x in w) - st.mean(tw))
        if d: print(' υγρές περίοδοι ≥3 ωρών:', len(d), '· μέσος T 24ώρου − μέσος T της υγρής περιόδου: διάμεσος', round(st.median(d), 2), '°C · p5', round(q(d, .05), 2), '· p95', round(q(d, .95), 2))

soil = find(['Υγρασία Εδάφους - Ρηχό'])
if soil:
    M = [(t, v) for t, v in series(soil, 'Υγρασία Εδάφους - Ρηχό') if 0.5 <= v <= 100]
    MT = [x[0] for x in M]; tk = ticks(MT[0], MT[-1]); d = []; big = 0; dd = []
    for t in tk:
        w = [v for _, v in window(M, MT, t - 3600, t)]
        if len(w) >= 2:
            x = w[-1] - st.median(w); d.append(abs(x)); big += abs(x) > 1.0
        w24 = [v for _, v in window(M, MT, t - 86400, t)]
        if len(w24) >= 20: dd.append(abs(w24[-1] - st.mean(w24)))
    print('ΕΔΑΦΟΣ (ρηχό) δείγματα', len(M), '· |τελευταίο − διάμεσος ώρας|: μέση', round(st.mean(d), 3), 'μονάδες · p99', round(q(d, .99), 2), '· ώρες >1 μονάδα:', round(pct(big, len(d)), 2), '%')
    print(' |τελευταίο − μέσος 24ώρου|: διάμεσος', round(st.median(dd), 2), '· p95', round(q(dd, .95), 2), '(μέγεθος της σιωπηλής αλλαγής όταν ο πυρήνας πέφτει στον 24ωρο μέσο)')
