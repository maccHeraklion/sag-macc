# Συνδυασμός: ειδοποίηση όταν η υγρασία < max(σημερινό όριο, κάτω όριο ζώνης), σε 2 διαδοχικά δείγματα. Στο σημερινό επίπεδο κάθε αγρού.
exec(open('zone_card2.py', encoding='utf-8').read().split("for sfx in ('a67124', 'afec9f'):\n    f = F[sfx]")[0])
def comb(S, thr):
    o, Z = card2(S); out = []; prev = False
    for x, z, _ in o:
        raw = x['M'] < max(thr, z[0] if z else thr)
        out.append((x, z, 'below' if raw and prev else 'in')); prev = raw
    return out, Z
for sfx in ('a67124', 'afec9f'):
    S, d = days_of(sfx); thr = FIX[sfx][0][1]; r, _ = drawdown(S)
    o, Z = comb(S, thr); A = sorted(Z)
    E = [e for e in episodes(o, 'below') if e[0][0]['t'].date() >= NOWFROM[sfx]]
    starts = [D for D in A if D >= NOWFROM[sfx] and any(x['t'] == dt.datetime(D.year, D.month, D.day, 6) for x in S)]
    a = []
    for D in starts:
        m0 = next(x['M'] for x in S if x['t'] == dt.datetime(D.year, D.month, D.day, 6))
        a.append(first_below(comb(future(S, D, lambda t: m0 - r*t), thr)[0], D, 10))
    z = [v for v in a if v is not None]
    print(f"{sfx}: από {NOWFROM[sfx]:%d/%m} επεισόδια χωρίς τεχνητή βλάβη {len(E)} {[format(e[0][0]['t'],'%d/%m') for e in E]} · διακοπή {len(z)}/{len(a)}, διάμεσος {med(z):.1f} ημ., χειρότερη {max(z):.1f}")
    s2 = [D for D in starts if D <= A[-1] - dt.timedelta(days=10)]
    for label, kw in (('απότομη −3', dict(step=3.0)), ('σταδιακή 0,3/ημ.', dict(rate=0.3))):
        v = [first_below(comb(inject(S, D, **kw), thr)[0], D, 10) for D in s2]; w = [q for q in v if q is not None]
        print(f"   {label}: {len(w)}/{len(v)} σε 10 ημ., διάμεσος {med(w):.1f}")
