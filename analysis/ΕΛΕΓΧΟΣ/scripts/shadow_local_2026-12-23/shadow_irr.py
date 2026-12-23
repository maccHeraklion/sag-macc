# T-SHADOW-IRR-01 · Αναδρομική σκιώδης σύγκριση ορίων άρδευσης (μόνο τοπικός υπολογισμός πάνω στην έξοδο του probe).
# ΠΑΛΙΟ = η σύσταση που έγραψε ο πυρήνας. ΝΕΟ = κατώφλι από την πρακτική του ίδιου του αγρού (υποψήφιος κανόνας Π1+Π2):
#   - «ύγρανση» = άνοδος υγρασίας ριζοστρώματος >= RISE μεταξύ δειγμάτων 6 ωρών
#   - μαθαίνει ΜΟΝΟ από παρελθόν: τις τελευταίες WIN υγράνσεις των τελευταίων MAXAGE ημερών, θέλει >= MINEV
#   - ύπαιθρο: μαθαίνει μόνο από υγράνσεις έως 31/10 (χωρίς βροχόμετρο στη σειρά, οι χειμερινές άνοδοι είναι κυρίως βροχή)
#   - κατώφλι «πότισε» = Q-οστό εκατοστημόριο της υγρασίας πριν την ύγρανση· «γεμάτο» = διάμεσος κορυφής
#   - υστέρηση: το δημοσιευμένο κατώφλι αλλάζει μόνο αν το νέο διαφέρει >= HYST
#   - πριν μαζευτούν MINEV υγράνσεις: ΝΕΟ = ΠΑΛΙΟ (καμία αλλαγή)
import re, glob, sys, json, statistics as st, datetime as dt
RISE, WIN, MAXAGE, MINEV, HYST = 1.0, 8, 90, 3, 1.0
Q = float(sys.argv[1]) if len(sys.argv) > 1 else 50.0
OUT = sys.argv[2] if len(sys.argv) > 2 else None
def pct(a, p):
    a = sorted(a); k = (len(a) - 1) * p / 100; f = int(k); c = min(f + 1, len(a) - 1)
    return a[f] + (a[c] - a[f]) * (k - f)
def num(s):
    try: return float(s)
    except Exception: return None
TOK = re.compile(r'^(\d\d)(\d\d) (\S+) s(\S+) (-|[0-9.]+)-(-|[0-9.]+)([πβ?]) ([NAXD?·\-]{1,4})(?:a(\d+)/(\d+))? L(-|\d+) v(.*)$')
F = {}; order = []
for fn in sorted(glob.glob('sh_s_*.txt')):
    for line in open(fn, encoding='utf-8'):
        line = line.rstrip('\r\n')
        if line.startswith('CC|F|'):
            p = line.split('|'); sfx = p[3]
            if sfx not in F: order.append(sfx)
            cfg = dict(x.split('=', 1) for x in p[5:] if '=' in x)
            F[sfx] = dict(sfx=sfx, ok=(p[4] == 'OK'), cfg=cfg, S=[], D={})
        elif line.startswith('CC|S|'):
            p = line.split('|', 3); f = F[p[2]]
            for tok in p[3].split(';'):
                m = TOK.match(tok.strip())
                if not m: print('ΑΓΝΩΣΤΟ', p[2], tok[:60]); continue
                mo, dd = int(m.group(1)), int(m.group(2)); vals = m.group(3).split('/'); codes = m.group(8)
                day = dt.date(2026, mo, dd)
                f['D'][day] = dict(thr=num(m.group(4)), lo=num(m.group(5)), up=num(m.group(6)), src=m.group(7), L=num(m.group(11)), ver=m.group(12))
                for i, v in enumerate(vals):
                    f['S'].append(dict(t=dt.datetime(2026, mo, dd, 6 * i), M=num(v), c=(codes[i] if i < len(codes) else '·')))
def klass(f):
    c = f['cfg']; crops = c.get('crops', '')
    if c.get('covered') == '1': return 'θερμοκήπιο'
    if re.search(r'lawn|turf|grass|ornament|garden|hedge|palm', crops, re.I) or f['sfx'] in HOTEL: return 'ξενοδοχείο'
    if re.search(r'koroneiki|olive|orange|lemon|mandarin|grape|peach|apricot|chestnut|walnut|almond|avocado|fig|carob|pomegranate|cherry|apple|pear', crops, re.I): return 'δέντρα υπαίθρου'
    return 'ετήσια υπαίθρου'
HOTEL = set(json.load(open('hotel_sfx.json'))) if glob.glob('hotel_sfx.json') else set()
def events(V):
    ev = []; i = 1
    while i < len(V):
        a, b = V[i - 1], V[i]
        if b['M'] - a['M'] >= RISE and (b['t'] - a['t']).total_seconds() <= 12 * 3600:
            j = i; peak = b['M']
            while j + 1 < len(V) and V[j + 1]['M'] > V[j]['M'] and (V[j + 1]['t'] - V[j]['t']).total_seconds() <= 6 * 3600: j += 1; peak = V[j]['M']
            ev.append(dict(t=b['t'], tpre=a['t'], pre=a['M'], peak=peak, code=a['c'], known=V[j]['t']))
            i = j + 1
        else: i += 1
    return ev
rows = []; tot = {}
for sfx in order:
    f = F[sfx]
    if not f['ok']: continue
    V = [x for x in f['S'] if x['M'] is not None]
    if len(V) < 40: rows.append(dict(sfx=sfx, k=klass(f), note='λίγα δείγματα (%d)' % len(V))); continue
    ev = events(V); k = klass(f); openf = (k != 'θερμοκήπιο')
    learn = [e for e in ev if not (openf and (e['t'].month >= 11 or e['t'].month <= 3))]
    days = sorted(f['D'])
    pub = None; R = dict(sfx=sfx, k=k, crops=f['cfg'].get('crops', ''), ndays=len(days), nev=len(ev), nlearn=len(learn), eng=0,
                         oldA=0, newA=0, oldAun=0, newAun=0, oldX=0, newX=0, evE=0, evOldA=0, evNewA=0, chg={}, jumpsOld=0, jumpsNew=0, pubs=[], wOldA=0, wNewA=0, wdays=0, Lun=0.0)
    evdays = set(e['t'].date() for e in ev)
    prevthr = None; prevpub = None
    for d in days:
        morning = [x for x in V if x['t'].date() == d]
        if not morning: continue
        s0 = next((x for x in morning if x['t'].hour == 6), morning[0])
        t0 = s0['t']
        past = [e for e in learn if e['known'] < t0 and (t0 - e['t']).days <= MAXAGE][-WIN:]
        thr = f['D'][d]['thr']
        if prevthr is not None and thr is not None and abs(thr - prevthr) >= 3: R['jumpsOld'] += 1
        if thr is not None: prevthr = thr
        old = s0['c']
        if len(past) < MINEV: continue
        cand = pct([e['pre'] for e in past], Q); full = st.median([e['peak'] for e in past])
        if pub is None or abs(cand - pub) >= HYST: pub = round(cand, 1)
        if prevpub is not None and abs(pub - prevpub) >= 3: R['jumpsNew'] += 1
        prevpub = pub; R['pubs'].append(pub)
        new = 'A' if s0['M'] <= pub else ('X' if s0['M'] > full + 1.0 else 'N')
        if old not in 'NAX': continue          # ΠΑΛΙΟ άγνωστο/λήθαργος: δεν συγκρίνεται
        R['eng'] += 1
        winter = openf and (d.month >= 11 or d.month <= 3)
        un = (d not in evdays and (d + dt.timedelta(days=1)) not in evdays)
        if winter:
            R['wdays'] += 1; R['wOldA'] += (old == 'A'); R['wNewA'] += (new == 'A'); continue
        R['oldA'] += (old == 'A'); R['newA'] += (new == 'A'); R['oldX'] += (old == 'X'); R['newX'] += (new == 'X')
        if old == 'A' and un: R['oldAun'] += 1; R['Lun'] += (f['D'][d]['L'] or 0)
        if new == 'A' and un: R['newAun'] += 1
        if old != new: R['chg'][old + '>' + new] = R['chg'].get(old + '>' + new, 0) + 1
    # γεγονότα: σύσταση στο δείγμα ακριβώς πριν (εκτός χειμώνα υπαίθρου)
    for e in ev:
        if openf and (e['t'].month >= 11 or e['t'].month <= 3): continue
        past = [x for x in learn if x['known'] < e['tpre'] and (e['tpre'] - x['t']).days <= MAXAGE][-WIN:]
        if len(past) < MINEV or e['code'] not in 'NAX': continue
        thrn = pct([x['pre'] for x in past], Q)
        R['evE'] += 1; R['evOldA'] += (e['code'] == 'A'); R['evNewA'] += (e['pre'] <= thrn + 1e-9)
    rows.append(R)
def line(R):
    if 'note' in R: return f"…{R['sfx']} | {R['k']} | {R['note']}"
    ch = ' '.join(f"{k}:{v}" for k, v in sorted(R['chg'].items(), key=lambda x: -x[1]))
    pr = (f"{min(R['pubs']):.1f}–{max(R['pubs']):.1f}" if R['pubs'] else '—')
    return (f"…{R['sfx']} | {R['k']} | {R['crops'][:28]} | ημ.{R['ndays']} υγρ.{R['nev']} μάθ.{R['nlearn']} | σύγκρ.{R['eng']-R['wdays']} ημ. | «απαιτείται» {R['oldA']}→{R['newA']} | χωρίς πότισμα {R['oldAun']}→{R['newAun']} | «μην» {R['oldX']}→{R['newX']} | "
            f"πριν από υγράνσεις ({R['evE']}): «απαιτείται» {R['evOldA']}→{R['evNewA']} | άλματα≥3: {R['jumpsOld']}→{R['jumpsNew']} | νέο κατώφλι {pr} | χειμώνας {R['wdays']} ημ.: {R['wOldA']}→{R['wNewA']} | αλλαγές {ch or '—'} | λίτρα σε αναπάντητες {int(R['Lun'])}")
print(f"Q={Q:g} · αγροί με σειρά {len(rows)} από {len(order)} ({sum(1 for s in order if not F[s]['ok'])} χωρίς υγρασία ριζοστρώματος)")
for R in rows: print(line(R))
print('\n— ΣΥΝΟΛΑ ΑΝΑ ΠΕΡΙΠΤΩΣΗ (μόνο αγροί όπου το ΝΕΟ ενεργοποιήθηκε) —')
for k in sorted(set(R['k'] for R in rows)):
    G = [R for R in rows if R['k'] == k and 'note' not in R]; E = [R for R in G if R['eng'] > 0]
    s = lambda key: sum(R[key] for R in E)
    print(f"{k}: αγροί {len(G)} (ενεργό σε {len(E)}) · ημέρες σύγκρισης {s('eng')-s('wdays')} · «απαιτείται» {s('oldA')}→{s('newA')} · χωρίς πότισμα {s('oldAun')}→{s('newAun')} · «μην ποτίζετε» {s('oldX')}→{s('newX')} · "
          f"πριν από υγράνσεις ({s('evE')}) «απαιτείται» {s('evOldA')}→{s('evNewA')} · άλματα≥3 {s('jumpsOld')}→{s('jumpsNew')} · χειμώνας υπαίθρου {s('wdays')} ημ.: {s('wOldA')}→{s('wNewA')}")
if OUT: json.dump(rows, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, default=str)
