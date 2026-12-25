# T-LEAFBAND-01 · 25/12/2026 · ΕΚΤΟΣ ΣΥΣΤΗΜΑΤΟΣ, ΜΟΝΟ ΑΝΑΓΝΩΣΗ.
# Πόσο καλά προβλέπει ο ΑΕΡΑΣ το «υγρό» του αισθητήρα φύλλου, και σε ποια ωμή ένδειξη υγρασίας; Μέθοδος Bassimba κ.ά. 2017
# (καμπύλη ROC, δείκτης Youden) πάνω σε ωριαίο αρχείο {rows:[{d,h,T,RH,LX,LL,LT}]} (ώρα UTC+2). Νύχτα = 20:00–07:59.
# Εκτιμητές: ωμή RH· απόσταση αέρα από σημείο δρόσου (T − Td)· απόσταση αισθητήρα φύλλου από σημείο δρόσου (LT − Td).
# Χρήση: python -I -X utf8 rh_threshold_roc.py <ωριαίο.json> <οροφή οργάνου> [<από μήνα, π.χ. 10>]
import sys, json, math
rows = json.load(open(sys.argv[1], encoding="utf-8"))["rows"]; ceil = float(sys.argv[2]); m0 = sys.argv[3] if len(sys.argv) > 3 else "10"
def td(T, H): a, b = 17.62, 243.12; g = math.log(max(1, min(100, H)) / 100) + a * T / (b + T); return b * g / (a - g)
ok = lambda x: isinstance(x, (int, float)) and math.isfinite(x)
N = [r for r in rows if r["d"][5:7] >= m0 and (r["h"] >= 20 or r["h"] < 8) and ok(r.get("RH")) and ok(r.get("T")) and ok(r.get("LX"))]
print("νυχτερινές ώρες από μήνα %s: %d · οροφή οργάνου %.1f · ώρες με ωμή RH στην οροφή (≥ οροφή − 0,5): %d" % (m0, len(N), ceil, sum(1 for r in N if r["RH"] >= ceil - 0.5)))
def auc(pos, neg):   # πιθανότητα ο εκτιμητής να είναι μεγαλύτερος σε υγρή ώρα
    allv = sorted([(v, 1) for v in pos] + [(v, 0) for v in neg]); rank = 0.0; i = 0; n = len(allv); s = 0.0
    while i < n:
        j = i
        while j < n and allv[j][0] == allv[i][0]: j += 1
        avg = (i + j + 1) / 2.0
        s += avg * sum(1 for k in range(i, j) if allv[k][1] == 1); i = j
    return (s - len(pos) * (len(pos) + 1) / 2.0) / (len(pos) * len(neg))
def roc(name, val, wetlim, higher_is_wet, fixed):
    P = [(val(r), r["LX"] > wetlim) for r in N if val(r) is not None]
    pos = [v for v, w in P if w]; neg = [v for v, w in P if not w]
    if len(pos) < 20 or len(neg) < 20: print("  %-34s λίγα δεδομένα" % name); return
    sgn = 1 if higher_is_wet else -1
    A = auc([sgn * v for v in pos], [sgn * v for v in neg]); best = None
    for t in sorted(set(round(v, 1) for v, _ in P)):
        tp = sum(1 for v in pos if sgn * v >= sgn * t); tn = sum(1 for v in neg if sgn * v < sgn * t)
        se, sp = tp / len(pos), tn / len(neg)
        if best is None or se + sp - 1 > best[0]: best = (se + sp - 1, t, se, sp)
    line = "  %-34s AUC %.2f · βέλτιστο όριο %6.1f (ευαισθησία %.2f, ειδικότητα %.2f)" % (name, A, best[1], best[2], best[3])
    for lab, t in fixed:
        tp = sum(1 for v in pos if sgn * v >= sgn * t); tn = sum(1 for v in neg if sgn * v < sgn * t)
        line += " · %s %.1f: %.2f / %.2f" % (lab, t, tp / len(pos), tn / len(neg))
    print(line)
for wl in (15, 10):
    print("«υγρό» = μέγιστο ώρας αισθητήρα πάνω από %d %% (%d από %d ώρες)" % (wl, sum(1 for r in N if r["LX"] > wl), len(N)))
    roc("ωμή RH", lambda r: r["RH"], wl, True, [("σημερινό (οροφή−5,3)", ceil - 5.3), ("στην οροφή", ceil - 0.5), ("Bassimba", 87.45)])
    roc("T αέρα − σημείο δρόσου (ωμό)", lambda r: r["T"] - td(r["T"], r["RH"]), wl, False, [("Kim", 3.7), ("Rao", 2.0)])
    roc("T αισθητήρα − σημείο δρόσου (ωμό)", lambda r: (r["LT"] - td(r["T"], r["RH"])) if ok(r.get("LT")) else None, wl, False, [("Kim", 3.7), ("σημερινό με ωμό", 0.5)])
