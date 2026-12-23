# Εκδοχή 2 (διόρθωση λογικής μετά την πρώτη δοκιμή): η ζώνη μαθαίνει ΜΟΝΟ από ημέρες με πότισμα, ώστε να
# μην ακολουθεί την πτώση όταν το πότισμα σταματά. Μένει ενεργή έως HOLD ημέρες μετά το τελευταίο πότισμα.
exec(open('zone_card.py', encoding='utf-8').read().split("for sfx in ('a67124', 'afec9f'):")[0])
def card2(S, WIN=14, MARGIN=1.0, HOLD=14, NEED=2):
    MINWET = int(round(WIN*8/14))
    d = {}
    for x in S: d.setdefault(x['t'].date(), []).append(x)
    W = wet_days(S); Z = {}; lastz = None; lastday = None
    for day in sorted(d):
        y = day - dt.timedelta(days=1)
        if y in W and sum((y - dt.timedelta(days=i)) in W for i in range(WIN)) >= MINWET:
            past = sorted(w for w in W if w < day and (day - w).days <= 60)[-WIN:]
            lastz = (pct([min(x['M'] for x in d[p]) for p in past], 10) - MARGIN, pct([max(x['M'] for x in d[p]) for p in past], 90) + MARGIN); lastday = y
        if lastz and (day - lastday).days <= HOLD: Z[day] = lastz
    out = []; prev = None
    for x in S:
        z = Z.get(x['t'].date())
        raw = None if z is None else ('below' if x['M'] < z[0] else 'above' if x['M'] > z[1] else 'in')
        state = raw
        if raw in ('below', 'above') and NEED == 2 and prev != raw: state = 'in'
        prev = raw; out.append((x, z, state))
    return out, Z
def future(S, D, fnM, days=11):   # συνθετικά δείγματα 6 ωρών από το πρωί της D
    t0 = dt.datetime(D.year, D.month, D.day, 6)
    return [x for x in S if x['t'] < t0] + [dict(t=t0 + dt.timedelta(hours=6*i), M=fnM(i/4), c='-') for i in range(days*4)]
def under_fixed(S2, D, thr, horizon=10):
    t0 = dt.datetime(D.year, D.month, D.day, 6)
    for x in S2:
        if x['t'] >= t0 and (x['t']-t0).total_seconds() <= horizon*86400 and x['M'] <= thr: return (x['t']-t0).total_seconds()/86400
FIX = {'a67124': (('βαθμονόμηση 24,4 (σήμερα)', 24.36), ('πίνακας 35,7', 35.7)), 'afec9f': (('πίνακας 30,4 (σήμερα)', 30.35),)}
NOWFROM = {'a67124': dt.date(2026, 11, 27), 'afec9f': dt.date(2026, 11, 7)}   # το σημερινό επίπεδο υγρασίας κάθε αγρού
for sfx in ('a67124', 'afec9f'):
    f = F[sfx]; S, d = days_of(sfx); r, _ = drawdown(S); W = wet_days(S)
    o, Z = card2(S); A = sorted(Z); inA = [s for _, _, s in o if s is not None]
    print(f"\n===== {sfx} · ενεργή {len(A)}/{len(d)} ημέρες ({A[0]:%d/%m}→{A[-1]:%d/%m}) · εύρος ζώνης διάμεσος {med([h-l for l,h in Z.values()]):.1f} · σήμερα {Z[A[-1]][0]:.1f}–{Z[A[-1]][1]:.1f}")
    print(f"  δείγματα: μέσα {inA.count('in')} · κάτω {inA.count('below')} · πάνω {inA.count('above')}")
    for k, el in (('below', 'ΚΑΤΩ'), ('above', 'ΠΑΝΩ')):
        for e in episodes(o, k):
            x0, z0 = e[0]; vals = [x['M'] for x, _ in e]
            print(f"    {el} {x0['t']:%d/%m %H}h · {len(e)} δείγμ. · υγρασία {min(vals):.1f}–{max(vals):.1f} · ζώνη {z0[0]:.1f}–{z0[1]:.1f}")
    starts = [D for D in A if any(x['t'] == dt.datetime(D.year, D.month, D.day, 6) for x in S)]
    recent = [D for D in starts if D >= NOWFROM[sfx]]
    for label, sel in (('όλη η περίοδος', starts), (f'από {NOWFROM[sfx]:%d/%m} (σημερινό επίπεδο)', recent)):
        print(f"  [{label}] διακοπή ποτίσματος με πτώση {r:.1f}/ημ., {len(sel)} εκκινήσεις, ορίζοντας 10 ημ.:")
        a = []; fx = {n: [] for n, _ in FIX[sfx]}
        for D in sel:
            m0 = next(x['M'] for x in S if x['t'] == dt.datetime(D.year, D.month, D.day, 6))
            S2 = future(S, D, lambda t: m0 - r*t); o2, _z = card2(S2); a.append(first_below(o2, D, 10))
            for n, thr in FIX[sfx]: fx[n].append(under_fixed(S2, D, thr))
        for n, v in [('ζώνη του παραγωγού', a)] + list(fx.items()):
            z = [q for q in v if q is not None]
            print(f"      {n:<28} ειδοποιεί {len(z):>3}/{len(sel)} · διάμεσος {med(z):.1f} ημ. · χειρότερη {max(z) if z else float('nan'):.1f}")
    print('  ευαισθησία (WIN, περιθώριο): επεισόδια κάτω/πάνω · διακοπή: πιάνεται %, διάμεσος ημ.')
    for WIN in (10, 14, 21):
        row = []
        for MG in (0.5, 1.0, 1.5):
            o3, z3 = card2(S, WIN, MG); a = []
            for D in [D for D in sorted(z3) if any(x['t'] == dt.datetime(D.year, D.month, D.day, 6) for x in S)]:
                m0 = next(x['M'] for x in S if x['t'] == dt.datetime(D.year, D.month, D.day, 6))
                a.append(first_below(card2(future(S, D, lambda t: m0 - r*t), WIN, MG)[0], D, 10))
            za = [q for q in a if q is not None]
            row.append(f"±{MG}: {len(episodes(o3,'below'))}/{len(episodes(o3,'above'))} · {100*len(za)/len(a):.0f}% {med(za):.1f}ημ")
        print(f"    WIN {WIN:>2}  " + ' | '.join(row))
    # σταδιακή βλάβη: τα πραγματικά δεδομένα μείον 0,3 μονάδες/ημέρα από τη D
    a = []
    for D in [D for D in starts if D <= A[-1] - dt.timedelta(days=10)]:
        a.append(first_below(card2(inject(S, D, rate=0.3))[0], D, 10))
    z = [q for q in a if q is not None]
    print(f"  σταδιακή βλάβη 0,3/ημ. (ποτίζει αλλά λίγο): ζώνη {len(z)}/{len(a)} σε 10 ημ., διάμεσος {med(z):.1f}")
    a = []
    for D in [D for D in starts if D <= A[-1] - dt.timedelta(days=10)]:
        a.append(first_below(card2(inject(S, D, step=3.0))[0], D, 10))
    z = [q for q in a if q is not None]
    print(f"  απότομη πτώση 3 μονάδων: ζώνη {len(z)}/{len(a)} σε 10 ημ., διάμεσος {med(z):.1f}")
