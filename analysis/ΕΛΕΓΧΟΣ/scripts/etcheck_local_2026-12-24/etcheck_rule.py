# T-ETCHECK-01 · κανόνας «ακίνητη σόνδα» και ισοζύγιο στεγνών ημερών. Είσοδος: out.txt του etcheck.js (όρισμα 1).
import sys, re, statistics as st
Z = {'a67124': (0.3, 225, 175), 'afec9f': (0.3, 200, 200)}   # κλάσμα διαβροχής, mm εδάφους που αντιπροσωπεύει ρηχή/βαθιά θύρα (15/30 και 10/30 cm, ως 40 cm)
F, cur = {}, None
for l in open(sys.argv[1], encoding='utf-8'):
    m = re.match(r'=== (\w+)', l.strip())
    if m: cur = m[1]; F[cur] = []; continue
    if re.match(r'\d\d-\d\d ', l):
        p = l.split(); F[cur].append((p[0], float(p[1]), [None if c == '-' else [float(x) for x in c.split('/')] for c in p[3:]]))
for f, R in F.items():
    names = {'a67124': ['ρηχή', 'βαθιά'], 'afec9f': ['3ab0 ρηχή', '3ab0 βαθιά', '3ab4 ρηχή', '3ab4 βαθιά']}[f]
    print('==', f)
    for mm in (10, 15, 20):
        for k, n in enumerate(names):
            acc = 0; ep = []; on = None; ndays = 0
            for d, e, C in R:
                c = C[k]
                if c is None or c[5] < 12: continue
                if c[3] + c[4] < 0.3: acc += e; ndays += 1
                else:
                    if on: ep.append((on, d))
                    acc = 0; on = None; ndays = 0
                if acc >= mm and not on: on = d + '(%dη)' % ndays
            if on: ep.append((on, 'τώρα'))
            print('  όριο %d mm' % mm, n, ep or 'κανένα')
    fw, z1, z2 = Z[f]
    for pair in range(len(names) // 2):
        q = []
        for d, e, C in R:
            a, b = C[2 * pair], C[2 * pair + 1]
            if a and b and a[5] >= 20 and b[5] >= 20 and a[4] <= 0.3 and b[4] <= 0.3 and a[0] > 5 and a[3] + b[3] > 0: q.append((d, (a[3] * z1 + b[3] * z2) / 100 * fw, e))
        if q:
            r = sorted(x[1] / x[2] for x in q)
            print('  στεγνές ημέρες', names[2 * pair], len(q), 'απώλεια εδάφους/ζήτηση: διάμεσος %.1f, εύρος 25–75%% %.1f–%.1f, ελάχ./μέγ. %.1f/%.1f' % (st.median(r), r[len(r) // 4], r[3 * len(r) // 4], r[0], r[-1]), [x[0] for x in q][:40])
