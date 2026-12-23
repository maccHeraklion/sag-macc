# T-ZONECARD-01 · «κάρτα ζώνης του παραγωγού» · ΕΚΤΟΣ ΣΥΣΤΗΜΑΤΟΣ, πάνω στις σειρές 6 ωρών της σκιώδους σύγκρισης.
# Κανόνας (ορίστηκε πριν τρέξει): ενεργή όταν >= MINWET από τις τελευταίες WIN ημέρες έχουν ύγρανση (άνοδο >= 1).
#   κάτω όριο = 10ο εκατοστημόριο των ημερήσιων ελαχίστων των τελευταίων WIN ημερών − MARGIN
#   άνω όριο  = 90ό εκατοστημόριο των ημερήσιων μεγίστων των τελευταίων WIN ημερών + MARGIN
#   μόνο παρελθόν (όχι η σημερινή ημέρα). Ειδοποίηση όταν 2 διαδοχικά δείγματα (12 ω) είναι εκτός.
exec(open('zc_load.py', encoding='utf-8').read())
import statistics as st, datetime as dt
def card(S, WIN=14, MARGIN=1.0, MINWET=None, NEED=2):
    MINWET = MINWET if MINWET is not None else int(round(WIN*8/14))
    d = {}
    for x in S: d.setdefault(x['t'].date(), []).append(x)
    W = wet_days(S); Z = {}
    for day in sorted(d):
        past = [day - dt.timedelta(days=i) for i in range(1, WIN+1)]
        have = [p for p in past if p in d]
        if len(have) < WIN*0.75 or sum(p in W for p in have) < MINWET: continue
        lo = pct([min(x['M'] for x in d[p]) for p in have], 10) - MARGIN
        hi = pct([max(x['M'] for x in d[p]) for p in have], 90) + MARGIN
        Z[day] = (lo, hi)
    out = []; prev = None
    for x in S:
        z = Z.get(x['t'].date())
        raw = None if z is None else ('below' if x['M'] < z[0] else 'above' if x['M'] > z[1] else 'in')
        state = raw
        if raw in ('below', 'above') and NEED == 2 and prev != raw: state = 'in'
        prev = raw
        out.append((x, z, state))
    return out, Z
def episodes(out, key):
    E = []; cur = None
    for x, z, s in out:
        if s == key:
            if cur and (x['t'] - cur[-1][0]['t']).total_seconds() <= 24*3600: cur.append((x, z))
            else: cur = [(x, z)]; E.append(cur)
    return E
def gaps(S, days_ok):
    W = wet_days(S); d = {}
    for x in S: d.setdefault(x['t'].date(), []).append(x)
    G = []; cur = []
    for day in sorted(d):
        if day not in W and day in days_ok: cur.append(day)
        else:
            if len(cur) >= 2: G.append(cur)
            cur = []
    if len(cur) >= 2: G.append(cur)
    return G, d
def drawdown(S):
    W = wet_days(S); m = {x['t']: x['M'] for x in S}; v = []
    for t, M in m.items():
        n = t + dt.timedelta(days=1)
        if t.hour == 6 and n in m and t.date() not in W and M - m[n] > 0: v.append(M - m[n])
    return st.median(v), len(v)
def inject(S, D, rate=0.0, step=0.0):
    t0 = dt.datetime(D.year, D.month, D.day, 6)
    return [dict(x, M=x['M'] - step - rate*max(0, (x['t']-t0).total_seconds()/86400)) if x['t'] >= t0 else x for x in S]
def stop(S, D, rate):   # διακοπή ποτίσματος: καμία άλλη άνοδος, σταθερή πτώση από το πρωί της D
    t0 = dt.datetime(D.year, D.month, D.day, 6); m0 = next(x['M'] for x in S if x['t'] == t0)
    return [x for x in S if x['t'] < t0] + [dict(x, M=m0 - rate*(x['t']-t0).total_seconds()/86400) for x in S if x['t'] >= t0]
def first_below(out, D, horizon=21):
    t0 = dt.datetime(D.year, D.month, D.day, 6)
    for x, z, s in out:
        if x['t'] >= t0 and (x['t']-t0).days <= horizon and s == 'below': return (x['t']-t0).total_seconds()/86400
    return None
def first_under_old(S, D, f, horizon=21):
    t0 = dt.datetime(D.year, D.month, D.day, 6)
    lo = f['D'][D]['thr'] if f['D'][D]['thr'] is not None else f['D'][D]['lo']
    if lo is None: return None, None
    for x in S:
        if x['t'] >= t0 and (x['t']-t0).days <= horizon and x['M'] <= lo: return (x['t']-t0).total_seconds()/86400, lo
    return None, lo
def med(a): return st.median(a) if a else float('nan')
for sfx in ('a67124', 'afec9f'):
    f = F[sfx]; S, d = days_of(sfx); out, Z = card(S)
    act = sorted(Z); n_days = len(act)
    print(f"\n===== {sfx} · ενεργή {n_days} από {len(d)} ημέρες ({act[0]:%d/%m} → {act[-1]:%d/%m}) · εύρος ζώνης διάμεσος {med([h-l for l,h in Z.values()]):.1f} μονάδες")
    inA = [(x, z, s) for x, z, s in out if s is not None]
    for k, el in (('in', 'μέσα'), ('below', 'κάτω'), ('above', 'πάνω')):
        print(f"  {el}: {sum(s==k for _,_,s in inA)} / {len(inA)} δείγματα", '' if k == 'in' else f"· επεισόδια {len(episodes(out,k))}")
    for k, el in (('below', 'ΚΑΤΩ'), ('above', 'ΠΑΝΩ')):
        for e in episodes(out, k):
            x0, z0 = e[0]; vals = [x['M'] for x, _ in e]
            nxt = next((x for x in S if x['t'] > e[-1][0]['t'] and x['t'].date() in wet_days(S)), None)
            print(f"    {el} {x0['t']:%d/%m %H}h · {len(e)} δείγμ. · υγρασία {min(vals):.1f}–{max(vals):.1f} · ζώνη {z0[0]:.1f}–{z0[1]:.1f} · κάρτα σήμερα: {f['D'][x0['t'].date()]['lo']}–{f['D'][x0['t'].date()]['up']}{f['D'][x0['t'].date()]['src']} {''.join(x['c'] for x,_ in e)[:8]}")
    codes = [x['c'] for x, _, _ in inA]
    print(f"  σημερινή κάρτα στα ίδια δείγματα: N {codes.count('N')} · A {codes.count('A')} · X {codes.count('X')}")
    G, dd = gaps(S, set(act))
    print(f"  κενά ποτίσματος >= 2 ημερών μέσα στην ενεργή περίοδο: {len(G)}")
    for g in G:
        mins = min(x['M'] for y in g for x in dd[y])
        hit = [x for x, z, s in out if x['t'].date() in g and s == 'below']
        oldA = any(x['c'] == 'A' for y in g for x in dd[y])
        print(f"    {g[0]:%d/%m}–{g[-1]:%d/%m} ({len(g)} ημ.) ελάχ. {mins:.1f} · ζώνη κάτω {Z[g[0]][0]:.1f} · ζώνη: {'ΕΙΔΟΠΟΙΗΣΗ ' + format(hit[0]['t'],'%d/%m %Hh') if hit else 'σιωπή'} · σήμερα: {'«Απαιτείται»' if oldA else 'σιωπή'}")
    r, nr = drawdown(S)
    print(f"  πτώση υγρασίας σε ημέρα χωρίς πότισμα: διάμεσος {r:.2f} μονάδες/ημέρα ({nr} ημέρες)")
    starts = [D for D in act if D <= act[-1] - dt.timedelta(days=10) and any(x['t'] == dt.datetime(D.year,D.month,D.day,6) for x in S)]
    for label, fn in (('ΔΙΑΚΟΠΗ ποτίσματος', lambda D: stop(S, D, r)), ('σταδιακή πτώση 0,3/ημ. πάνω στα πραγματικά', lambda D: inject(S, D, rate=0.3)), ('απότομη πτώση 3 μονάδων', lambda D: inject(S, D, step=3.0))):
        a, b, bl = [], [], []
        for D in starts:
            S2 = fn(D); o2, _ = card(S2); a.append(first_below(o2, D, 10)); v, lo = first_under_old(S2, D, f, 10); b.append(v); bl.append(lo)
        za = [v for v in a if v is not None]; ob = [v for v in b if v is not None]
        print(f"  τεχνητή {label}: {len(starts)} εκκινήσεις, ορίζοντας 10 ημ. · ζώνη ειδοποιεί στις {len(za)} (διάμεσος {med(za):.1f} ημ.) · σημερινό κατώφλι στις {len(ob)} (διάμεσος {med(ob):.1f} ημ.)")
    print('  ευαισθησία (WIN, περιθώριο): ειδοποιήσεις κάτω/πάνω σε επεισόδια · διακοπή: ποσοστό που πιάνεται, διάμεσος ημέρες')
    for WIN in (10, 14, 21):
        for MG in (0.5, 1.0, 1.5):
            o, z = card(S, WIN, MG); A = sorted(z)
            st_ = [D for D in A if D <= A[-1] - dt.timedelta(days=10) and any(x['t'] == dt.datetime(D.year,D.month,D.day,6) for x in S)]
            a = [first_below(card(stop(S, D, r), WIN, MG)[0], D, 10) for D in st_]; za = [v for v in a if v is not None]
            print(f"    WIN {WIN:>2} ±{MG}: ημ. ενεργής {len(A):>3} · κάτω {len(episodes(o,'below')):>2} · πάνω {len(episodes(o,'above')):>2} · διακοπή {100*len(za)/len(st_):.0f} % στις {med(za):.1f} ημ.")
