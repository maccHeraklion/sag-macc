import re, glob, sys, datetime as dt, statistics as st
sys.argv = ['x', '50']
src = open('shadow_irr.py', encoding='utf-8').read().split("rows = []; tot = {}")[0]
exec(src)
for sfx in order:
    f = F[sfx]; V = [x for x in f['S'] if x['M'] is not None]; ev = events(V)
    print('\n===', sfx, f['cfg'].get('crops'), 'δείγματα', len(V), 'υγράνσεις', len(ev))
    # ανά μήνα: υγράνσεις, pre (min/med/max), peak med, παλιό κατώφλι, όρια
    for mo in (8, 9, 10, 11, 12):
        E = [e for e in ev if e['t'].month == mo]; Dm = [d for d in f['D'] if d.month == mo]
        if not Dm or not [x for x in V if x["t"].month == mo]: continue
        thr = sorted(set((f['D'][d]['thr'], f['D'][d]['lo'], f['D'][d]['up'], f['D'][d]['src']) for d in Dm), key=lambda x: str(x))
        Mm = [x['M'] for x in V if x['t'].month == mo]
        m6 = [x for x in V if x['t'].month == mo and x['t'].hour == 6]
        codes = ''.join(x['c'] for x in m6)
        pre = sorted(e['pre'] for e in E)
        print(f" {mo:02d}: ημ {len(Dm)} υγρ {len(E)} σε {len(set(e['t'].date() for e in E))} ημ | pre " + (f"{pre[0]}/{st.median(pre):.1f}/{pre[-1]}" if pre else '—') + " | κορυφή " + (f"{st.median([e['peak'] for e in E]):.1f}" if E else '—') + f" | M min/med/max {min(Mm)}/{st.median(Mm):.1f}/{max(Mm)} | 06:00 N{codes.count('N')} A{codes.count('A')} X{codes.count('X')} -{codes.count('-')} D{codes.count('D')}")
        print('     κατώφλι·όρια:', ' ; '.join(f"s{a} {b}-{c}{d}" for a, b, c, d in thr)[:300])
    if sfx == '7fb3aa':
        for e in ev: print('    ', e['t'], e['pre'], '→', e['peak'], 'κωδ', e['code'], 's', f['D'][e['t'].date()]['thr'])
    # ώρα ύγρανσης (UTC δείγμα όπου φάνηκε η άνοδος)
    hrs = {}
    for e in ev: hrs[e['t'].hour] = hrs.get(e['t'].hour, 0) + 1
    print('   ώρα δείγματος ανόδου (UTC):', dict(sorted(hrs.items())))
    # διάστημα μεταξύ υγράνσεων (ημέρες)
    gaps = [(ev[i]['t'] - ev[i-1]['t']).total_seconds() / 86400 for i in range(1, len(ev))]
    if gaps: print('   διάστημα μεταξύ υγράνσεων ημ.: διάμεσος %.1f · p90 %.1f · max %.1f' % (st.median(gaps), pct(gaps, 90), max(gaps)))
    rises = [e['peak'] - e['pre'] for e in ev]
    if rises: print('   άνοδος: διάμεσος %.1f · max %.1f' % (st.median(rises), max(rises)))
