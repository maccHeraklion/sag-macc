# T-DRYAIR-01 · έλεγχος: ηλιακή ακτινοβολία (Open-Meteo, αρχείο επανανάλυσης, ΕΞΩ από το θερμοκήπιο) και VPD (μέσα) έναντι κατανάλωσης νερού στη ρίζα.
# Μόνο ανάγνωση τοπικών αρχείων. Χρήση: python -I -X utf8 rad_vpd_vs_water_use.py <csv> <open-meteo.json> [<csv> <json> …]
# Το json: archive-api.open-meteo.com, hourly=shortwave_radiation, timezone=UTC, θέση στρογγυλεμένη σε 0,1° (όχι η ακριβής θέση του αγρού).
# Ημέρα Ελλάδας. RAD = άθροισμα ωριαίας ακτινοβολίας της ημέρας σε MJ/m². VPDsum, πτώση_ημέρας, κριτήρια ημερών: ίδια με το vpd_vs_water_use.py.
# Spearman (κατάταξης) και μερική συσχέτιση (η μία μεταβλητή με σταθερή την άλλη). «Εντός μήνα» = μέσος όρος των μηνών με >= 10 ημέρες.
import csv, io, sys, math, json, collections, statistics
from datetime import datetime, timedelta, timezone
DST_END = datetime(2026, 10, 25, 1, tzinfo=timezone.utc)
es = lambda t: 0.6108 * math.exp(17.27 * t / (t + 237.3))
def f(x):
    try: return float(x)
    except ValueError: return None
def ts(s): return datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
def loc(u): return u + timedelta(hours=3 if u < DST_END else 2)
def rank(v):
    o = sorted(range(len(v)), key=lambda i: v[i]); r = [0.0] * len(v); i = 0
    while i < len(o):
        j = i
        while j + 1 < len(o) and v[o[j + 1]] == v[o[i]]: j += 1
        for k in range(i, j + 1): r[o[k]] = (i + j) / 2 + 1
        i = j + 1
    return r
def spear(x, y):
    if len(x) < 10: return None
    a, b = rank(x), rank(y); ma, mb = statistics.mean(a), statistics.mean(b)
    sa = math.sqrt(sum((p - ma) ** 2 for p in a)); sb = math.sqrt(sum((q - mb) ** 2 for q in b))
    return None if sa == 0 or sb == 0 else sum((p - ma) * (q - mb) for p, q in zip(a, b)) / (sa * sb)
def partial(rxy, rxz, ryz):
    if None in (rxy, rxz, ryz): return None
    d = math.sqrt((1 - rxz ** 2) * (1 - ryz ** 2)); return None if d == 0 else (rxy - rxz * ryz) / d
fmt = lambda r: '  — ' if r is None else '%+.2f' % r
def within(days, X, Y, Z=None):
    bym = collections.defaultdict(list)
    for i, d in enumerate(days): bym[d.strftime('%m')].append(i)
    out = []
    for m, ix in bym.items():
        if len(ix) < 10: continue
        x = [X[i] for i in ix]; y = [Y[i] for i in ix]
        if Z is None: v = spear(x, y)
        else: z = [Z[i] for i in ix]; v = partial(spear(x, y), spear(x, z), spear(y, z))
        if v is not None: out.append(v)
    return statistics.mean(out) if out else None
args = sys.argv[1:]
for path, jpath in zip(args[0::2], args[1::2]):
    om = json.load(io.open(jpath, encoding='utf-8'))['hourly']; RAD = collections.defaultdict(float)
    for t, w in zip(om['time'], om['shortwave_radiation']):
        if w is not None: RAD[loc(datetime.strptime(t, '%Y-%m-%dT%H:%M').replace(tzinfo=timezone.utc)).date()] += w * 0.0036
    r = csv.reader(io.open(path, encoding='utf-8-sig')); dev = next(r); eui = next(r); col = next(r)
    air = None; ch = []; cur = None; name = ''
    for i, c in enumerate(col):
        if c.startswith('Χρόνος UTC'):
            cur = i; name = dev[i]
            if 'Θερμοκρασία & Υγρασία' in name and air is None: air = dict(t=i)
        elif air and air['t'] == cur and c in ('Θερμοκρασία (°C)', 'Υγρασία (%)'): air[c] = i
        elif 'Εδάφους' in name and c.startswith('Υγρασία Εδάφους'): ch.append((cur, i, eui[i][-4:] + ' ' + c[17:].replace(' (%)', '')))
    V = collections.defaultdict(lambda: collections.defaultdict(list)); TM = collections.defaultdict(list); S = {k: [] for k in ch}
    for row in r:
        if air['t'] < len(row) and row[air['t']]:
            T, RH = f(row[air['Θερμοκρασία (°C)']]), f(row[air['Υγρασία (%)']])
            if T is not None and RH is not None:
                l = loc(ts(row[air['t']])); TM[l.date()].append(T)
                if 8 <= l.hour <= 18: V[l.date()][l.hour].append(es(T) * (1 - RH / 100))
        for k in ch:
            t, i, _ = k
            if t < len(row) and row[t] and i < len(row):
                q = f(row[i])
                if q is not None: S[k].append((loc(ts(row[t])), q))
    VS = {d: sum(statistics.mean(v) for v in h.values()) for d, h in V.items() if len(h) >= 8}
    dd = [d for d in sorted(VS) if d in RAD]
    print('==', path.replace('\\', '/').split('/')[-1][:14], '| ημέρες με VPDsum και RAD:', len(dd), '| συσχέτιση RAD–VPDsum όλη η περίοδος', fmt(spear([RAD[d] for d in dd], [VS[d] for d in dd])),
          '· εντός μήνα', fmt(within(dd, [RAD[d] for d in dd], [VS[d] for d in dd])))
    print('  RAD ανά μήνα (MJ/m²/ημέρα, διάμεσος):', ' '.join('%02d:%.1f' % (m, statistics.median([RAD[d] for d in dd if d.month == m])) for m in range(6, 13) if any(d.month == m for d in dd)))
    print('  κανάλι      | ημέρες || ΟΛΗ Η ΠΕΡΙΟΔΟΣ: πτώση~RAD | πτώση~VPD || ΕΝΤΟΣ ΜΗΝΑ: πτώση~RAD | πτώση~VPD | RAD με σταθερό VPD | VPD με σταθερό RAD || πτώση στο κάτω/μεσαίο/πάνω τρίτο RAD')
    for k in ch:
        s = sorted(S[k])
        if len(s) < 500: continue
        drop = collections.defaultdict(float); nirr = collections.defaultdict(int); med = collections.defaultdict(list); lastrise = None
        for a, b in zip(s, s[1:]):
            med[b[0].date()].append(b[1])
            if (b[0] - a[0]).total_seconds() > 5400: continue
            dq = b[1] - a[1]; d = b[0].date()
            if dq >= 1: nirr[d] += 1; lastrise = b[0]
            if dq < 0 and 8 <= b[0].hour <= 18 and (lastrise is None or (b[0] - lastrise).total_seconds() > 7200): drop[d] += -dq
        days = [d for d in dd if d in med and statistics.median(med[d]) > 5 and max(TM[d]) <= 45 and sum(1 for n in range(10) if nirr.get(d - timedelta(n), 0) > 0) >= 2]
        if len(days) < 20: continue
        R = [RAD[d] for d in days]; X = [VS[d] for d in days]; Y = [drop.get(d, 0.0) for d in days]
        o = sorted(range(len(days)), key=lambda i: R[i]); n3 = len(o) // 3
        t3 = [statistics.mean(Y[i] for i in ix) for ix in (o[:n3], o[n3:2 * n3], o[2 * n3:])]
        print('  %-11s | %3d || %s | %s || %s | %s | %s | %s || %.2f / %.2f / %.2f' % (k[2], len(days), fmt(spear(R, Y)), fmt(spear(X, Y)),
              fmt(within(days, R, Y)), fmt(within(days, X, Y)), fmt(within(days, R, Y, X)), fmt(within(days, X, Y, R)), t3[0], t3[1], t3[2]))
