# T-LEAFWET-CAL-01 · 25/12/2026 · αρχείο εξαγωγής (UTC) → ωριαίες γραμμές για το analysis/test/downy_field_replay.mjs.
# Χρήση: python -I -X utf8 export_to_hourly.py <csv> <έξοδος.json>
# Ώρα = UTC+2 σταθερά (όπως περιμένει το εργαλείο επανάληψης). T, RH, θερμ. φύλλου = τελευταίο δείγμα της ώρας·
# φύλλο: LX = μέγιστο της ώρας, LL = τελευταίο. Χωρίς βροχή (τα αρχεία δεν έχουν βροχόμετρο).
import csv, io, sys, json
from datetime import datetime, timedelta
def f(x):
    try: return float(x)
    except ValueError: return None
r = csv.reader(io.open(sys.argv[1], encoding='utf-8-sig')); dev = next(r); eui = next(r); col = next(r)
ia = il = None
for i, c in enumerate(col):
    if c.startswith('Χρόνος UTC'):
        if 'Θερμοκρασία & Υγρασία' in dev[i] and ia is None: ia = i
        if 'Φύλλου' in dev[i] and il is None: il = i
lc = {c: i for i, c in enumerate(col) if il < i < il + 6}
iT, iM = lc['Θερμοκρασία Φύλλου (°C)'], lc['Υγρασία Φύλλου (%)']
H = {}
def cell(s):
    t = datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ') + timedelta(hours=2)
    k = (t.strftime('%Y-%m-%d'), t.hour); return H.setdefault(k, {'d': k[0], 'h': k[1], '_a': None, '_l': None}), t
for row in r:
    if ia < len(row) and row[ia]:
        T, RH = f(row[ia + 2]), f(row[ia + 3])
        if T is not None and RH is not None:
            e, t = cell(row[ia])
            if e['_a'] is None or t > e['_a']: e['_a'] = t; e['T'] = T; e['RH'] = RH
    if il < len(row) and row[il] and iM < len(row):
        lt, lm = f(row[iT]), f(row[iM])
        if lm is not None:
            e, t = cell(row[il]); e['LX'] = max(e.get('LX', -1), lm)
            if e['_l'] is None or t > e['_l']:
                e['_l'] = t; e['LL'] = lm
                if lt is not None: e['LT'] = lt
rows = [{k: v for k, v in e.items() if not k.startswith('_')} for _, e in sorted(H.items())]
json.dump({'rows': rows}, io.open(sys.argv[2], 'w', encoding='utf-8'))
print(len(rows), 'ώρες', rows[0]['d'], '→', rows[-1]['d'])
