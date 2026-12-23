# Τοπική ανάλυση των αρχείων cc_cmp_*.txt: για κάθε δήλωση, το επίπεδο του παθογόνου-στόχου (★) στις -14..+7 ημέρες.
import re, glob, sys, collections
ev = []
cur = None
for fn in sorted(glob.glob('cc_cmp_*.txt')):
    for line in open(fn, encoding='utf-8'):
        line = line.rstrip('\n')
        if line.startswith('CC|E'):
            p = line[3:].split('|')
            cur = dict(i=int(p[0][1:]), f=p[1], crops=p[2], kind=p[3], t=p[4], txt='|'.join(p[5:]), off={})
            ev.append(cur)
        elif line.startswith('  ') and cur is not None:
            m = re.match(r'\s+([+-]?\d+)ημ: (.*)$', line)
            if m: cur['off'][int(m.group(1))] = m.group(2)
seen = {}
for e in ev: seen[e['i']] = e
ev = [seen[k] for k in sorted(seen)]
print('events', len(ev), 'missing', [i for i in range(91) if i not in seen])
def star(s):
    # επιστρέφει λίστα (crop, level, fir) για το ★ παθογόνο σε κάθε καλλιέργεια
    out = []
    for part in s.split(' ‖ '):
        c = re.search(r'\[([a-z_]+)\]', part)
        for m in re.finditer(r'★([a-z0-9_.]+)=([^·/‖]*?)(?:/([0-9.]+))?(?= ·| ‖|$)', part):
            out.append((c.group(1) if c else '?', m.group(2).strip(), m.group(3)))
    return out
def lvl(x):
    x = x or ''
    if 'Σοβαρ' in x: return 'Σ'
    if 'Υψηλ' in x: return 'Υ'
    if 'Μέτρι' in x: return 'Μ'
    if 'Χαμηλ' in x: return 'Χ'
    if x in ('—', ''): return '·'
    return '?' + x[:8]
mode = sys.argv[1] if len(sys.argv) > 1 else 'table'
for e in ev:
    if mode == 'table':
        if e['kind'] == 'ημερολόγιο': continue
        row = []
        for o in (-14, -7, -3, -1, 0, 3, 7):
            s = e['off'].get(o)
            if s is None: row.append('  '); continue
            if s.startswith('χωρίς'): row.append('∅'); continue
            st = [x for x in star(s) if x[1] not in ('—', '')]
            row.append(''.join(sorted(set(lvl(x[1]) for x in st))) or '·')
        ver = re.match(r'(v[\d.]+|—)', e['off'].get(0, '') or '')
        print(f"E{e['i']:02d} {e['f']} {e['kind'][:12]:12s} {e['t'][:10]} {e['txt'][:52]:52s} | " + ' '.join(f'{x:>4s}' for x in row) + ' | ' + (ver.group(1) if ver else ''))
    elif mode == 'cal':
        if e['kind'] != 'ημερολόγιο': continue
        print(f"E{e['i']:02d} {e['f']} {e['t']} {e['txt'][:160]}")
        for o in (-14, -7, -3, -1, 0, 3, 7):
            s = e['off'].get(o)
            if s: print(f"   {o:+d}: {s[:int(sys.argv[2]) if len(sys.argv)>2 else 600]}")
    elif mode == 'ev' and e['i'] == int(sys.argv[2]):
        print(e['kind'], e['t'], e['txt'])
        for o in sorted(e['off']): print(f"   {o:+d}: {e['off'][o][:1500]}")
