# Τοπική ανάλυση cc_irr_N.txt: γεγονότα ύγρανσης (άνοδος υγρασίας ριζοστρώματος) έναντι της σύστασης που ίσχυε.
import re, glob, sys, statistics as st, datetime as dt
RISE = 1.0   # μονάδες % κ.ό. μεταξύ διαδοχικών δειγμάτων 6 ωρών
def med(a): return round(st.median(a), 1) if a else None
def pct(a, p):
    if not a: return None
    a = sorted(a); k = (len(a) - 1) * p / 100; f = int(k); c = min(f + 1, len(a) - 1)
    return round(a[f] + (a[c] - a[f]) * (k - f), 1)
detail = len(sys.argv) > 1 and sys.argv[1]
for fn in sorted(glob.glob('cc_irr_*.txt'), key=lambda x: int(re.search(r'_(\d+)\.txt', x).group(1))):
    S = []; fld = None; hi = ''; cfg = ''
    for line in open(fn, encoding='utf-8'):
        line = line.rstrip('\n')
        if line.startswith('CC|I|'):
            p = line.split('|'); fld = p[2]
            if p[3] == 'ΡΥΘΜΙΣΗ': cfg = '|'.join(p[4:])
            if p[3].startswith('ΗΜΕΡΕΣ'): hi = '|'.join(p[4:])
        if not line.startswith('CC|S|'): continue
        p = line.split('|', 3); fld = p[2]
        for day in p[3].split(' ‖ '):
            m = re.match(r'(\d\d)-(\d\d) (\S+)(?: s(\S+) (\S+)(.*))?$', day.strip())
            if not m or m.group(3) == '·': continue
            mo, dd = int(m.group(1)), int(m.group(2))
            vals = m.group(3).split('/'); s = m.group(4); codes = m.group(5) or ''; rest = m.group(6) or ''
            cs = [codes[i:i + 2] for i in range(0, len(codes), 2)]
            L = re.search(r' L(\S+)', rest); r = re.search(r' r(\S+)', rest); A = re.search(r' A(\d+)/(\d+)', rest)
            for i, v in enumerate(vals):
                t = dt.datetime(2026, mo, dd, 6 * i)
                try: mv = float(v)
                except: mv = None
                S.append(dict(t=t, M=mv, s=(float(s) if s and s not in ('-',) else None), c=(cs[i] if i < len(cs) else '--'),
                              L=(L.group(1) if L else '-'), rain=(float(r.group(1)) if r and r.group(1) != '-' else None), inhib=(' R' in rest),
                              nA=(int(A.group(1)) if A else None)))
    if not S: print(fn, 'χωρίς σειρά'); continue
    V = [x for x in S if x['M'] is not None]
    print(f"\n=== {fld} · {cfg[:230]}")
    if not V: print('   καμία τιμή υγρασίας στα πακέτα'); 
    # γεγονότα ύγρανσης
    ev = []; i = 1
    while i < len(V):
        a, b = V[i - 1], V[i]
        if b['M'] - a['M'] >= RISE and (b['t'] - a['t']).total_seconds() <= 12 * 3600:
            j = i; peak = b['M']
            while j + 1 < len(V) and V[j + 1]['M'] > V[j]['M'] and (V[j + 1]['t'] - V[j]['t']).total_seconds() <= 6 * 3600: j += 1; peak = V[j]['M']
            # πλατό 24–30 ώρες μετά την κορυφή, αν δεν μεσολάβησε νέα άνοδος
            plat = None
            for k in range(j + 1, min(j + 6, len(V))):
                if V[k]['M'] - V[k - 1]['M'] >= RISE: break
                if 18 * 3600 <= (V[k]['t'] - V[j]['t']).total_seconds() <= 30 * 3600: plat = V[k]['M']
            ev.append(dict(t=b['t'], before=a['M'], peak=peak, rise=round(peak - a['M'], 1), code=a['c'], s=a['s'], rain=b['rain'] or a['rain'], plat=plat, inhib=b['inhib']))
            i = j + 1
        else: i += 1
    days = sorted(set(x['t'].date() for x in V))
    if V:
        print(f"   δείγματα {len(V)} · {days[0]} → {days[-1]} · υγρασία διάμεσος {med([x['M'] for x in V])} (p5 {pct([x['M'] for x in V],5)} · p95 {pct([x['M'] for x in V],95)})")
    # ανά μήνα
    for mo in sorted(set(x['t'].month for x in V)):
        Vm = [x for x in V if x['t'].month == mo]; Em = [e for e in ev if e['t'].month == mo]
        dm = sorted(set(x['t'].date() for x in Vm))
        last = {}
        for x in Vm: last[x['t'].date()] = x
        codes = [last[d]['c'][0] for d in dm]
        stress = [last[d]['c'][1] for d in dm]
        sv = [x['s'] for x in Vm if x['s'] is not None]
        befA = sum(1 for e in Em if e['code'][0] == 'A'); befN = sum(1 for e in Em if e['code'][0] == 'N'); befX = sum(1 for e in Em if e['code'][0] == 'X')
        evdays = set(e['t'].date() for e in Em)
        # ημέρες «ναι» χωρίς ύγρανση την ίδια ή την επόμενη ημέρα
        A_days = [d for d in dm if last[d]['c'][0] == 'A']
        A_un = [d for d in A_days if d not in evdays and (d + dt.timedelta(days=1)) not in evdays]
        rainy = sum(1 for e in Em if (e['rain'] or 0) > 0.5)
        print(f"   {mo:02d}: ημέρες {len(dm)} · M {med([x['M'] for x in Vm])} · κατώφλι {med(sv)} · σύσταση N{codes.count('N')}/A{codes.count('A')}/X{codes.count('X')}/-{codes.count('-')} · «πότισε τώρα» {stress.count('!')} ημ. · υγράνσεις {len(Em)} (ημέρες {len(evdays)}, με βροχή {rainy}) · πριν την ύγρανση: M {med([e['before'] for e in Em])} [{pct([e['before'] for e in Em],10)}–{pct([e['before'] for e in Em],90)}], κορυφή {med([e['peak'] for e in Em])}, άνοδος {med([e['rise'] for e in Em])}, πλατό+1ημ {med([e['plat'] for e in Em if e['plat'] is not None])} · σύσταση πριν: A{befA}/N{befN}/X{befX} · ημέρες A χωρίς ύγρανση {len(A_un)}/{len(A_days)}")
    if hi: print('   κίνδυνοι (ημέρες Σοβαρός/Υψηλός): ' + hi[:900])
    if detail and detail == fld:
        for e in ev: print('     ', e['t'], e['before'], '→', e['peak'], 'σύσταση', e['code'], 'κατώφλι', e['s'], 'βροχή', e['rain'], 'πλατό', e['plat'])
