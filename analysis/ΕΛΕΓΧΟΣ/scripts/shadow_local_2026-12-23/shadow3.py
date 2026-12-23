# T-SHADOW-IRR-01 · Αναδρομική σκιώδης σύγκριση σε 3 αγρούς (τοπικός υπολογισμός, καμία αλλαγή στο σύστημα).
# Ερώτημα ανά ημέρα: τι έλεγε η κάρτα στις 06:00 UTC, και πότισε ο παραγωγός μέσα στο επόμενο 24ωρο (06:00→06:00);
# ΠΑΛΙΟ = η σύσταση του πυρήνα. ΝΕΟ(Q) = «απαιτείται» όταν η υγρασία των 06:00 <= Q-οστό εκατοστημόριο της υγρασίας
# από την οποία ξεκίνησαν οι τελευταίες 8 υγράνσεις (των τελευταίων 90 ημερών, μόνο παρελθόν, >= 3 γεγονότα,
# υστέρηση 1 μονάδα)· «μην ποτίζετε» όταν > διάμεσος κορυφής + 1. Ύπαιθρος: μαθαίνει μόνο από υγράνσεις έως 31/10.
import re, sys, datetime as dt, statistics as st
sys.argv = ['x', '50']
exec(open('shadow_irr.py', encoding='utf-8').read().split("rows = []; tot = {}")[0])
WIN, MAXAGE, MINEV, HYST = 8, 90, 3, 1.0
def run(sfx, Q, verbose=False):
    f = F[sfx]; V = [x for x in f['S'] if x['M'] is not None]; ev = events(V)
    openf = f['cfg'].get('covered') != '1'
    learn = [e for e in ev if not (openf and (e['t'].month >= 11 or e['t'].month <= 3))]
    by = {x['t']: x for x in V}
    days = sorted(f['D']); pub = None; out = []
    for d in days:
        t0 = dt.datetime(d.year, d.month, d.day, 6)
        s0 = by.get(t0)
        if not s0 or s0['c'] not in 'NAX': continue
        if t0 + dt.timedelta(hours=24) > V[-1]['t']: continue      # ατελές 24ωρο
        irr = any(t0 <= e['tpre'] < t0 + dt.timedelta(hours=24) for e in ev)
        past = [e for e in learn if e['known'] < t0 and (t0 - e['t']).days <= MAXAGE][-WIN:]
        new = None; thr = None
        if len(past) >= MINEV:
            cand = pct([e['pre'] for e in past], Q); full = st.median([e['peak'] for e in past])
            if pub is None or abs(cand - pub) >= HYST: pub = round(cand, 1)
            thr = pub; new = 'A' if s0['M'] <= pub else ('X' if s0['M'] > full + 1.0 else 'N')
        out.append(dict(d=d, M=s0['M'], old=s0['c'], new=new, irr=irr, thrOld=f['D'][d]['thr'], thrNew=thr, L=f['D'][d]['L'], winter=(openf and (d.month >= 11 or d.month <= 3))))
    return out, ev
def tab(rows, key):
    c = {}
    for r in rows:
        if r[key] is None: continue
        c[(r['irr'], r[key])] = c.get((r['irr'], r[key]), 0) + 1
    g = lambda i, k: c.get((i, k), 0)
    ni = sum(g(True, k) for k in 'ANX'); nn = sum(g(False, k) for k in 'ANX')
    return f"πότισε {ni} ημ.: A{g(True,'A')} N{g(True,'N')} X{g(True,'X')} | δεν πότισε {nn} ημ.: A{g(False,'A')} N{g(False,'N')} X{g(False,'X')}"
for sfx in ('a67124', 'afec9f', '7fb3aa'):
    print('\n=====', sfx, F[sfx]['cfg'].get('crops'), 'covered=' + F[sfx]['cfg'].get('covered'))
    for Q in (50, 75, 90):
        rows, ev = run(sfx, Q)
        comp = [r for r in rows if r['new'] is not None]
        for label, sel in (('σεζόν', [r for r in comp if not r['winter']]), ('χειμώνας υπαίθρου', [r for r in comp if r['winter']])):
            if not sel: continue
            if Q == 50: print(f"  [{label}] ΠΑΛΙΟ   · {tab(sel, 'old')} · ημέρες {len(sel)} ({sel[0]['d']}→{sel[-1]['d']})")
            thr = [r['thrNew'] for r in sel]; jn = sum(1 for i in range(1, len(sel)) if abs(sel[i]['thrNew'] - sel[i-1]['thrNew']) >= 3)
            to = [r['thrOld'] for r in sel if r['thrOld'] is not None]; jo = sum(1 for i in range(1, len(sel)) if sel[i]['thrOld'] is not None and sel[i-1]['thrOld'] is not None and abs(sel[i]['thrOld'] - sel[i-1]['thrOld']) >= 3)
            print(f"  [{label}] ΝΕΟ Q{Q} · {tab(sel, 'new')} · κατώφλι {min(thr)}–{max(thr)} (άλματα≥3: {jn}) · παλιό κατώφλι {min(to)}–{max(to)} (άλματα≥3: {jo})")
    rows, ev = run(sfx, 75)
    early = [r for r in rows if r['new'] is None]
    print(f"  πριν μαζευτούν 3 υγράνσεις (ΝΕΟ=ΠΑΛΙΟ): {len(early)} ημ. · {tab(early, 'old')}")
    # μηνιαία εικόνα Q75
    for mo in (9, 10, 11, 12):
        sel = [r for r in rows if r['d'].month == mo and r['new'] is not None]
        if sel: print(f"   μήνας {mo:02d} · ΠΑΛΙΟ {tab(sel,'old')}\n            · ΝΕΟ75 {tab(sel,'new')} · κατώφλι νέο {min(r['thrNew'] for r in sel)}–{max(r['thrNew'] for r in sel)} παλιό {min(r['thrOld'] for r in sel if r['thrOld'] is not None)}–{max(r['thrOld'] for r in sel if r['thrOld'] is not None)}")
    LA = [r['L'] for r in rows if r['old'] == 'A' and r['L']]
    if LA: print(f"  δόση όταν το ΠΑΛΙΟ είπε «απαιτείται»: διάμεσος {st.median(LA):.0f} L (min {min(LA):.0f} · max {max(LA):.0f}) σε {len(LA)} ημ.")
