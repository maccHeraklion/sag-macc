import re, glob, json
for fn in sorted(glob.glob('cc_x_*.txt')):
    for line in open(fn, encoding='utf-8'):
        line = line.rstrip('\n')
        if line.startswith('CC|N|'):
            print('ΣΗΜ', line[5:][:1300]); continue
        if not line.startswith('CC|X|'): continue
        p = line.split('|')
        if len(p) < 7: print(' '.join(p[2:])[:120]); continue
        f, d, ver = p[2], p[3], p[4].strip(' ·')
        rest = '|'.join(p[5:])
        m = re.search(r'soilcal=(\{.*?\})\|start=', rest)
        sc = {}
        try: sc = json.loads(m.group(1)) if m else {}
        except Exception: sc = {'?': 1}
        def g(k):
            mm = re.search(k + r'=([0-9.]+)', rest); return mm.group(1) if mm else '-'
        soil = re.search(r'έδαφος «([^»]*)»', rest)
        src = 'ΒΑΘΜΟΝ.' if re.search(r'βαθμονόμ|παρατηρ', rest, re.I) else ''
        s, dd = sc.get('s') or {}, sc.get('d') or {}
        fmt = lambda o: (f"f{o.get('f','-')}/n{o.get('n',0)}/w{o.get('w','-')}" if o else '—')
        print(f"{f} {d} {ver:8s} ρίζα {g('soil_moisture_rootzone'):>6s} · όρια {g('soil_moisture_lower_limit'):>6s}–{g('soil_moisture_upper_limit'):<6s} · έναρξη {g('start'):>5s} · μάθηση ρηχό {fmt(s):26s} βαθύ {fmt(dd):26s} {('πηγή ' + str(sc.get('w'))) if sc.get('w') else ''} {(soil.group(1)[:28] if soil else '')} {src}")
