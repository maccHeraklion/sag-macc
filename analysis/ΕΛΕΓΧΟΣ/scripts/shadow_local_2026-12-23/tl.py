import sys, datetime as dt, statistics as st
sys.argv = ['x', '50']
exec(open('shadow_irr.py', encoding='utf-8').read().split("rows = []; tot = {}")[0])
for sfx in ('a67124', 'afec9f', '7fb3aa'):
    f = F[sfx]; days = sorted(f['D']); V = [x for x in f['S'] if x['M'] is not None]; by = {x['t']: x for x in f['S']}
    print('\n==', sfx)
    seg = None
    def flush(seg):
        ms = [by[dt.datetime(d.year, d.month, d.day, 6)]['M'] for d in seg['days'] if dt.datetime(d.year, d.month, d.day, 6) in by and by[dt.datetime(d.year, d.month, d.day, 6)]['M'] is not None]
        cs = ''.join(by[dt.datetime(d.year, d.month, d.day, 6)]['c'] for d in seg['days'] if dt.datetime(d.year, d.month, d.day, 6) in by)
        thr = [f['D'][d]['thr'] for d in seg['days'] if f['D'][d]['thr'] is not None]
        print(f"  {seg['days'][0].strftime('%d/%m')}–{seg['days'][-1].strftime('%d/%m')} ({len(seg['days'])} ημ.) όρια {seg['k'][0]}–{seg['k'][1]}{seg['k'][2]} · κατώφλι " + (f"{min(thr)}–{max(thr)}" if thr else '—') + " · υγρασία 06:00 " + (f"{min(ms)}–{max(ms)} (διάμ. {st.median(ms):.1f})" if ms else '—') + f" · κάρτα N{cs.count('N')} A{cs.count('A')} X{cs.count('X')} -{cs.count('-')}")
    for d in days:
        D = f['D'][d]; k = (round(D['lo']) if D['lo'] is not None else None, round(D['up']) if D['up'] is not None else None, D['src'])
        if seg and seg['k'][2] == k[2] and seg['k'][0] is not None and k[0] is not None and abs(seg['lo'] - D['lo']) < 2.0: seg['days'].append(d); continue
        if seg: flush(seg)
        seg = dict(k=(D['lo'], D['up'], D['src']), lo=D['lo'], days=[d])
    flush(seg)
