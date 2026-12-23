exec(open('zone_card2.py', encoding='utf-8').read().split("for sfx in ('a67124', 'afec9f'):\n    f = F[sfx]")[0])
for sfx in ('a67124', 'afec9f'):
    S, d = days_of(sfx); o, Z = card2(S)
    for e in episodes(o, 'below'):
        print(sfx, 'κάτω από', f"{e[0][0]['t']:%d/%m %H}h έως {e[-1][0]['t']:%d/%m %H}h")
    A = sorted(Z); starts = [D for D in A if D >= NOWFROM[sfx] and D <= A[-1] - dt.timedelta(days=10) and any(x['t'] == dt.datetime(D.year, D.month, D.day, 6) for x in S)]
    for label, kw in (('απότομη −3', dict(step=3.0)), ('σταδιακή 0,3/ημ.', dict(rate=0.3))):
        za = [first_below(card2(inject(S, D, **kw))[0], D, 10) for D in starts]
        line = f"{sfx} {label} στο σημερινό επίπεδο ({len(starts)} εκκινήσεις): ζώνη {sum(v is not None for v in za)}"
        for n, thr in FIX[sfx]:
            base = sum(under_fixed(S, D, thr) is not None for D in starts)
            v = sum(under_fixed(inject(S, D, **kw), D, thr) is not None for D in starts)
            line += f" · {n}: {v} (χωρίς βλάβη ήδη {base})"
        print(line)
