# -*- coding: utf-8 -*-
import sys, os, re, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cards_a import A, A_OK
from cards_b import B, B_OK
from cards_c import C, C_OK, D
from cards_e import E, E_OK

OUT = sys.argv[1]

def md(s):
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    s = re.sub(r'`(.+?)`', r'<code>\1</code>', s)
    return s

VERD = {'D': ('Θέλει διόρθωση', 'vd'), 'U': ('Δεν ξέρουμε ακόμη', 'vu'), 'N': ('Καμία αλλαγή τώρα', 'vn')}
EVID = {'M': 'Μετρήθηκε σε δεδομένα αγρών', 'K': 'Διαβάστηκε στον κώδικα και δοκιμάστηκε', 'Y': 'Ένδειξη που δεν επιβεβαιώθηκε'}

# ---------- σχήματα μέσα σε κάρτες ----------
def fig_hour():
    return '''<figure class="chart"><figcaption>Σχήμα 5 · Μία ώρα με τρεις μετρήσεις θερμοκρασίας: ποια τιμή κρατά ο πυρήνας</figcaption>
<svg viewBox="0 0 720 170" role="img" aria-label="Τρεις μετρήσεις μέσα σε μία ώρα· ο πυρήνας κρατά μόνο την τελευταία">
<line x1="60" y1="130" x2="680" y2="130" stroke="#9aa5b1"/>
<text x="60" y="148" class="ax" text-anchor="middle">09:22</text><text x="140" y="148" class="ax" text-anchor="middle">09:30</text>
<text x="340" y="148" class="ax" text-anchor="middle">09:50</text><text x="540" y="148" class="ax" text-anchor="middle">10:10</text>
<text x="660" y="148" class="ax" text-anchor="middle">10:22</text>
<line x1="60" y1="86" x2="660" y2="86" stroke="#2f6f9f" stroke-dasharray="5 4"/>
<text x="66" y="80" class="lg">μέσος όρος της ώρας: 20 °C (αυτό προτείνουμε)</text>
<polyline points="140,110 340,98 540,50" fill="none" stroke="#9db8cc" stroke-width="2"/>
<circle cx="140" cy="110" r="6" fill="#9db8cc" stroke="#fff" stroke-width="2"><title>09:30 · 18 °C</title></circle><text x="140" y="126" class="vl" text-anchor="middle">18 °C</text>
<circle cx="340" cy="98" r="6" fill="#9db8cc" stroke="#fff" stroke-width="2"><title>09:50 · 19 °C</title></circle><text x="340" y="116" class="vl" text-anchor="middle">19 °C</text>
<circle cx="540" cy="50" r="7" fill="#b4541a" stroke="#fff" stroke-width="2"><title>10:10 · 23 °C</title></circle><text x="540" y="40" class="vl" text-anchor="middle">23 °C</text>
<line x1="660" y1="24" x2="660" y2="130" stroke="#1f2933" stroke-width="2"/>
<text x="654" y="20" class="lg" text-anchor="end">εδώ τρέχει ο πυρήνας και κρατά μόνο το 23 °C (σήμερα)</text>
</svg><p class="fn">Οι γκρίζες κουκκίδες είναι μετρήσεις που έφτασαν αλλά δεν χρησιμοποιούνται. Η πορτοκαλί είναι η μόνη που μπαίνει στους υπολογισμούς της ώρας.</p></figure>'''

def fig_dose():
    rows = [('Δροσερή ημέρα, 24 °C', 3004), ('Ζεστή ημέρα, 30 °C', 1299), ('Πολύ ζεστή ημέρα, 34 °C', 1131), ('Καύσωνας, 39 °C', 1131)]
    o = ['<figure class="chart"><figcaption>Σχήμα 6 · Λίτρα που προτείνει η κάρτα την πρώτη φορά που γράφει «απαιτείται άρδευση», ανάλογα με τη ζέστη της ημέρας</figcaption>',
         '<svg viewBox="0 0 720 150" role="img" aria-label="Η προτεινόμενη ποσότητα μικραίνει όσο αυξάνεται η θερμοκρασία">']
    y = 14
    for lab, v in rows:
        w = v / 3200 * 420
        o.append('<text x="220" y="%d" class="lb" text-anchor="end">%s</text>' % (y + 14, lab))
        o.append('<rect x="230" y="%d" width="%.1f" height="20" rx="3" fill="#2f6f9f"><title>%s: %s λίτρα</title></rect>' % (y, w, lab, format(v, ',').replace(',', '.')))
        o.append('<text x="%.1f" y="%d" class="vl">%s λίτρα</text>' % (236 + w, y + 14, format(v, ',').replace(',', '.')))
        y += 34
    o.append('</svg><p class="fn">Ντομάτα σε άνθηση, πηλώδες έδαφος, στάγδην, 1 στρέμμα, Ιούλιος. Υπολογισμός με την πραγματική συνάρτηση του πυρήνα.</p></figure>')
    return '\n'.join(o)

def fig_cold():
    X = lambda t: 80 + (t - 4) * 56
    Y = lambda v: 150 - v * 12
    o = ['<figure class="chart"><figcaption>Σχήμα 7 · Δείκτης καταπόνησης (0 έως 10) ανάλογα με τη θερμοκρασία εδάφους, σε πορτοκαλιά με όριο 10 °C</figcaption>',
         '<svg viewBox="0 0 720 200" role="img" aria-label="Σήμερα ο δείκτης πηδά από 0 σε 9,42 στους 10 βαθμούς· προτείνεται σταδιακή μετάβαση">']
    for v in (0, 5, 10):
        o.append('<line x1="80" y1="%d" x2="640" y2="%d" stroke="#e4e8ec"/><text x="72" y="%d" class="ax" text-anchor="end">%d</text>' % (Y(v), Y(v), Y(v) + 4, v))
    for t in (4, 6, 8, 10, 12, 14):
        o.append('<text x="%d" y="168" class="ax" text-anchor="middle">%d °C</text>' % (X(t), t))
    o.append('<polyline points="%d,%.1f %d,%.1f %d,%.1f %d,%.1f" fill="none" stroke="#b4541a" stroke-width="2.5"/>' % (X(4), Y(9.42), X(10), Y(9.42), X(10), Y(0), X(14), Y(0)))
    o.append('<polyline points="%d,%.1f %d,%.1f %d,%.1f" fill="none" stroke="#2f6f9f" stroke-width="2.5" stroke-dasharray="6 4"/>' % (X(6), Y(9.42), X(10), Y(0), X(14), Y(0)))
    o.append('<text x="%d" y="%d" class="lg">σήμερα: «ΜΗΝ ποτίζετε — κρύο έδαφος»</text>' % (X(4) + 4, Y(9.42) - 8))
    o.append('<text x="%d" y="%d" class="lg">σήμερα: «Ιδανικό»</text>' % (X(10) + 10, Y(0) - 8))
    o.append('<text x="%d" y="%d" class="lg" fill="#2f6f9f">προτεινόμενο: σταδιακά από 10 ως 6 °C</text>' % (X(8) + 24, Y(5) + 4))
    o.append('<text x="360" y="192" class="ax" text-anchor="middle">θερμοκρασία εδάφους</text>')
    o.append('</svg><p class="fn">Η πορτοκαλί γραμμή είναι η σημερινή συμπεριφορά: ένα εκατοστό του βαθμού αλλάζει τη συμβουλή. Η μπλε διακεκομμένη είναι η πρόταση.</p></figure>')
    return '\n'.join(o)

def fig_pest():
    X = lambda d: 70 + d * 19
    Y = lambda v: 150 - v / 3400.0 * 110
    o = ['<figure class="chart"><figcaption>Σχήμα 8 · Άθροισμα βαθμοημερών της Tuta σε θερμοκήπιο γύρω από την Πρωτοχρονιά</figcaption>',
         '<svg viewBox="0 0 720 200" role="img" aria-label="Σήμερα το άθροισμα μηδενίζεται την 1η Ιανουαρίου· με την αλλαγή συνεχίζει">']
    o.append('<line x1="70" y1="150" x2="670" y2="150" stroke="#9aa5b1"/>')
    for d, lab in ((0, '20/12'), (6, '26/12'), (12, '1/1'), (18, '7/1'), (27, '16/1')):
        o.append('<text x="%d" y="168" class="ax" text-anchor="middle">%s</text>' % (X(d), lab))
    o.append('<line x1="%d" y1="26" x2="%d" y2="150" stroke="#9aa5b1" stroke-dasharray="3 4"/>' % (X(12), X(12)))
    o.append('<polyline points="%d,%.1f %d,%.1f %d,%.1f %d,%.1f" fill="none" stroke="#b4541a" stroke-width="2.5"/>' % (X(0), Y(3000), X(12), Y(3100), X(12), Y(0), X(31), Y(95)))
    o.append('<polyline points="%d,%.1f %d,%.1f" fill="none" stroke="#2f6f9f" stroke-width="2.5" stroke-dasharray="6 4"/>' % (X(12), Y(3100), X(31), Y(3195)))
    o.append('<text x="%d" y="%.1f" class="lg">κάρτα: «Υψηλός κίνδυνος»</text>' % (X(1), Y(3000) - 10))
    o.append('<text x="%d" y="%.1f" class="lg" fill="#2f6f9f">με την αλλαγή: συνεχίζει, η κάρτα μένει «Υψηλός»</text>' % (X(13), Y(3195) - 10))
    o.append('<text x="%d" y="%.1f" class="lg" fill="#b4541a">σήμερα: μηδενίζεται, η κάρτα γράφει «Δεν ξεκίνησε» για 15 ημέρες</text>' % (X(13), Y(0) - 14))
    o.append('</svg><p class="fn">Το έντομο δεν εξαφανίστηκε την Πρωτοχρονιά· άλλαξε μόνο ο αριθμός του έτους. Η μπλε γραμμή ισχύει μόνο για τα έξι είδη θερμοκηπίου σε καλυμμένο αγρό.</p></figure>')
    return '\n'.join(o)

def fig_knot():
    X = lambda t: 150 + t * 15
    rows = [('Πότε προειδοποιεί σήμερα', 20, 25, '#b4541a', '20–25 °C'),
            ('Τι γράφει το προφίλ του βακτηρίου', 0, 32, '#9db8cc', '0–32 °C'),
            ('Πότε γίνονται οι μολύνσεις τον χειμώνα', 8, 16, '#2f6f9f', '8–16 °C, μετά το κλάδεμα')]
    o = ['<figure class="chart"><figcaption>Σχήμα 9 · Καρκίνωση της ελιάς: σε ποιες θερμοκρασίες μπορεί να βγει προειδοποίηση</figcaption>',
         '<svg viewBox="0 0 720 150" role="img" aria-label="Η προειδοποίηση βγαίνει μόνο στους 20 με 25 βαθμούς, ενώ οι μολύνσεις γίνονται στους 8 με 16">']
    y = 12
    for lab, a, b, col, txt in rows:
        o.append('<text x="20" y="%d" class="lb">%s</text>' % (y + 10, lab))
        o.append('<rect x="%d" y="%d" width="%d" height="16" rx="3" fill="%s"><title>%s: %s</title></rect>' % (X(a), y + 16, (b - a) * 15, col, lab, txt))
        o.append('<text x="%d" y="%d" class="vl">%s</text>' % (X(b) + 6, y + 28, txt))
        y += 40
    for t in (0, 10, 20, 30):
        o.append('<text x="%d" y="146" class="ax" text-anchor="middle">%d °C</text>' % (X(t), t))
    o.append('</svg><p class="fn">Η πορτοκαλί και η σκούρα μπλε ζώνη δεν επικαλύπτονται καθόλου: τις ημέρες που γίνονται οι μολύνσεις, η κάρτα γράφει «Χαμηλός».</p></figure>')
    return '\n'.join(o)

FIGS = {'hour': fig_hour, 'dose': fig_dose, 'cold': fig_cold, 'pest': fig_pest, 'knot': fig_knot}

# ---------- κάρτες ----------
def card(code, c):
    vt, vc = VERD[c['v']]
    tags = '<span class="tag %s">%s</span><span class="tag ev">%s</span>' % (vc, vt, EVID[c['e']])
    if c.get('new'):
        tags += '<span class="tag nw">Νέο εύρημα του δεύτερου ελέγχου</span>'
    foot = (c.get('wl') or 'Πού στον κώδικα του πυρήνα') + ': ' + md(c['where']) + '.'
    if c.get('pi'):
        foot += ' Στην προηγούμενη εκδοχή της έκθεσης ήταν η πρόταση %s.' % c['pi']
    fig = FIGS[c['fig']]() if c.get('fig') else ''
    return '''<article class="card %s" id="%s">
<header><span class="code">%s</span><h4>%s</h4><div class="tags">%s</div></header>
<dl>
<dt>Τι κάνει σήμερα το σύστημα</dt><dd>%s</dd>
<dt>Παράδειγμα</dt><dd>%s%s</dd>
<dt>Τι προτείνουμε</dt><dd>%s</dd>
<dt>Γιατί αυτό, και τι άλλο αγγίζει</dt><dd>%s</dd>
</dl>
<p class="where">%s</p>
</article>''' % (vc, code, code, md(c['t']), tags, md(c['today']), md(c['ex']), fig, md(c['fix']), md(c['why']), foot)

def index_table(prefix, lst):
    o = ['<div class="tw"><table class="idx"><tr><th>Κωδικός</th><th>Εύρημα</th><th>Κρίση</th></tr>']
    for i, c in enumerate(lst, 1):
        vt, vc = VERD[c['v']]
        o.append('<tr><td><a href="#%s%d">%s%d</a></td><td>%s</td><td><span class="tag %s">%s</span></td></tr>' % (prefix, i, prefix, i, md(c['t']), vc, vt))
    o.append('</table></div>')
    return '\n'.join(o)

def group(prefix, title, intro, lst, ok=None):
    o = ['<h3 id="g%s">Ομάδα %s · %s</h3>' % (prefix, prefix, title), '<p>%s</p>' % intro, index_table(prefix, lst)]
    for i, c in enumerate(lst, 1):
        o.append(card('%s%d' % (prefix, i), c))
    if ok:
        o.append('<div class="box ok"><b>Τι ελέγχθηκε σε αυτή την ομάδα και βρέθηκε σωστό.</b><ul>' + ''.join('<li>%s</li>' % md(x) for x in ok) + '</ul></div>')
    return '\n'.join(o)

GROUPS = [('Α', 'Πώς διαβάζονται και πώς φυλάσσονται οι μετρήσεις', A), ('Β', 'Άρδευση, έδαφος και αλατότητα', B),
          ('Γ', 'Ασθένειες και έντομα', C), ('Δ', 'Λήψη δεδομένων, οθόνες και ενιαίοι ορισμοί', D),
          ('Ε', 'Αρχική ρύθμιση εγκατάστασης και φάση καλλιέργειας', E)]
TOT = sum(len(g[2]) for g in GROUPS)
def cnt(lst, v): return sum(1 for c in lst if c['v'] == v)
nD = sum(cnt(g[2], 'D') for g in GROUPS); nU = sum(cnt(g[2], 'U') for g in GROUPS); nN = sum(cnt(g[2], 'N') for g in GROUPS)
nM = sum(1 for g in GROUPS for c in g[2] if c['e'] == 'M')

def summary_chart():
    o = ['<figure class="chart"><figcaption>Σχήμα 1 · Πόσα ευρήματα έχει κάθε ομάδα και πώς κρίθηκαν</figcaption>',
         '<svg viewBox="0 0 720 %d" role="img" aria-label="Ευρήματα ανά ομάδα και κρίση">' % (44 + 38 * len(GROUPS))]
    lx = 250
    for lab, col in (('Θέλει διόρθωση', '#b4541a'), ('Δεν ξέρουμε ακόμη', '#8a97a5'), ('Καμία αλλαγή τώρα', '#c9d6df')):
        o.append('<rect x="%d" y="6" width="12" height="12" rx="2" fill="%s"/><text x="%d" y="16" class="lg">%s</text>' % (lx, col, lx + 17, lab))
        lx += 150
    y = 34
    for p, t, lst in GROUPS:
        short = {'Α': 'Μετρήσεις', 'Β': 'Άρδευση και έδαφος', 'Γ': 'Ασθένειες και έντομα', 'Δ': 'Λήψη και οθόνες', 'Ε': 'Αρχική ρύθμιση'}[p]
        o.append('<text x="240" y="%d" class="lb" text-anchor="end">Ομάδα %s · %s</text>' % (y + 16, p, short))
        x = 250
        for v, col, ink in (('D', '#b4541a', '#fff'), ('U', '#8a97a5', '#fff'), ('N', '#c9d6df', '#1f2933')):
            n = cnt(lst, v)
            if not n: continue
            w = max(n * 14, 16)
            o.append('<rect x="%d" y="%d" width="%d" height="24" fill="%s" stroke="#fff" stroke-width="2"><title>Ομάδα %s · %s: %d ευρήματα</title></rect>' % (x, y, w, col, p, VERD[v][0], n))
            o.append('<text x="%.1f" y="%d" class="in" text-anchor="middle" fill="%s">%d</text>' % (x + w / 2.0, y + 16, ink, n))
            x += w
        o.append('<text x="%d" y="%d" class="vl">σύνολο %d</text>' % (x + 8, y + 16, len(lst)))
        y += 38
    o.append('</svg></figure>')
    return '\n'.join(o)

# ---------- διαγράμματα μετρήσεων ----------
def hbars(num, cap, aria, series, groups, maxv, unit, note, cols=('#9db8cc', '#2f6f9f', '#c9d6df')):
    top = 16 * len(series) + 14
    h = top + 6 + sum(len(g[1]) * 19 + 16 for g in groups)
    o = ['<figure class="chart"><figcaption>Σχήμα %d · %s</figcaption>' % (num, cap), '<svg viewBox="0 0 720 %d" role="img" aria-label="%s">' % (h, aria)]
    for i, s in enumerate(series):
        o.append('<rect x="250" y="%d" width="12" height="12" rx="2" fill="%s"/><text x="267" y="%d" class="lg">%s</text>' % (4 + 16 * i, cols[i], 14 + 16 * i, s))
    y = top
    for lab, vals in groups:
        o.append('<text x="240" y="%d" class="lb" text-anchor="end">%s</text>' % (y + len(vals) * 9.5 + 3, lab))
        for i, v in enumerate(vals):
            w = max(1.5, v / float(maxv) * 380)
            vs = (('%g' % v).replace('.', ',')) + unit
            o.append('<rect x="250" y="%d" width="%.1f" height="15" rx="3" fill="%s"><title>%s · %s: %s</title></rect>' % (y, w, cols[i], lab, series[i], vs))
            o.append('<text x="%.1f" y="%d" class="vl">%s</text>' % (256 + w, y + 12, vs))
            y += 19
        y += 16
    o.append('</svg><p class="fn">%s</p></figure>' % note)
    return '\n'.join(o)

def stacked_samples():
    rows = [('Θερμοκήπιο ντομάτας', 82.6, 16.9, 0.5), ('Θερμοκήπιο αγγουριού', 39.5, 54.6, 5.9), ('Ανοιχτός αγρός', 74.4, 22.8, 2.8)]
    o = ['<figure class="chart"><figcaption>Σχήμα 10 · Σε πόσες ώρες έφτασαν όλες οι μετρήσεις του αισθητήρα αέρα (περιμέναμε 6 την ώρα)</figcaption>',
         '<svg viewBox="0 0 720 150" role="img" aria-label="Ποσοστό ωρών με 6, με 4 έως 5 και με λιγότερες από 4 μετρήσεις">']
    lx = 250
    for lab, col in (('έφτασαν και οι 6', '#2f6f9f'), ('έφτασαν 4 ή 5', '#9db8cc'), ('έφτασαν λιγότερες από 4', '#c9d6df')):
        o.append('<rect x="%d" y="6" width="12" height="12" rx="2" fill="%s"/><text x="%d" y="16" class="lg">%s</text>' % (lx, col, lx + 17, lab)); lx += 150
    y = 34
    for lab, a, b, c in rows:
        o.append('<text x="240" y="%d" class="lb" text-anchor="end">%s</text>' % (y + 16, lab))
        x = 250.0
        for v, col, ink, nm in ((a, '#2f6f9f', '#fff', '6 μετρήσεις'), (b, '#9db8cc', '#1f2933', '4 ή 5 μετρήσεις'), (c, '#c9d6df', '#1f2933', 'λιγότερες από 4')):
            w = v * 4.4
            vs = ('%g' % v).replace('.', ',') + ' %'
            o.append('<rect x="%.1f" y="%d" width="%.1f" height="24" fill="%s" stroke="#fff" stroke-width="2"><title>%s · %s: %s των ωρών</title></rect>' % (x, y, w, col, lab, nm, vs))
            if w > 44: o.append('<text x="%.1f" y="%d" class="in" text-anchor="middle" fill="%s">%s</text>' % (x + w / 2, y + 16, ink, vs))
            x += w
        y += 36
    o.append('</svg><p class="fn">Ο αισθητήρας έστελνε κάθε 10 λεπτά. Στο θερμοκήπιο αγγουριού μόνο 4 στις 10 ώρες είναι πλήρεις. Η απώλεια είναι μετρημένη· η αιτία της δεν είναι γνωστή (εύρημα Δ4).</p></figure>')
    return '\n'.join(o)

def setup_chart():
    rows = [('Μετρημένη αγωγιμότητα νερού', 20), ('Αισθητήρας που κρίνει το πότισμα', 22), ('Υψόμετρο', 14), ('Βάθος αισθητήρα εδάφους', 10),
            ('Ημερομηνία έναρξης καλλιέργειας', 7), ('Ημερομηνία παλαιότερη από 400 ημέρες', 6), ('Στοιχεία σταλακτών (αγροί με στάγδην)', 5),
            ('Δήλωση κάλυψης', 2), ('Έκταση ανά καλλιέργεια', 2), ('Συνολική έκταση', 1), ('Αριθμός φυτών', 1)]
    o = ['<figure class="chart"><figcaption>Σχήμα 15 · Σε πόσους από τους 22 αγρούς με ρύθμιση λείπει κάθε στοιχείο (μέτρηση 25/12/2026)</figcaption>',
         '<svg viewBox="0 0 720 %d" role="img" aria-label="Αριθμός αγρών στους οποίους λείπει κάθε στοιχείο της αρχικής ρύθμισης">' % (len(rows) * 24 + 12)]
    y = 6
    for lab, v in rows:
        w = v / 22.0 * 330
        o.append('<text x="300" y="%d" class="lb" text-anchor="end">%s</text>' % (y + 13, lab))
        o.append('<rect x="310" y="%d" width="%.1f" height="17" rx="3" fill="#2f6f9f"><title>%s: λείπει σε %d από 22 αγρούς</title></rect>' % (y, w, lab, v))
        o.append('<text x="%.1f" y="%d" class="vl">%d από 22</text>' % (316 + w, y + 13, v))
        y += 24
    o.append('</svg><p class="fn">Πώς διαβάζεται: η μετρημένη αγωγιμότητα του νερού άρδευσης λείπει σε 20 από τους 22 αγρούς. Ο κατάλογος του ελέγχου έχει 17 στοιχεία· μόνο 2 αγροί τα έχουν όλα. '
             'Δεν λείπουν σε κανέναν: θέση, καλλιέργεια, σύστημα άρδευσης, ποιότητα νερού, τύπος εδάφους. Η «δήλωση κάλυψης» υποτιμά το κενό, γιατί η φόρμα γράφει «όχι» μόνη της (Ε10). '
             'Ο αισθητήρας απόφασης είναι προαιρετικός με απόφαση της 29/10· όπου λείπει ισχύει ο μέσος όρος των σονδών.</p></figure>')
    return '\n'.join(o)

CSS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'style.css'), encoding='utf-8').read()
BODY = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'body.html'), encoding='utf-8').read()

cards_html = '\n'.join([
    group('Α', GROUPS[0][1], 'Αυτή η ομάδα αφορά το πρώτο βήμα κάθε υπολογισμού: ποια μέτρηση διαλέγει ο πυρήνας, πόσο παλιά τη δέχεται, τι κάνει όταν ένα όργανο σιωπά, και τι θυμάται από τη μία ώρα στην άλλη. Ένα λάθος εδώ περνά σε όλους τους υπολογισμούς που ακολουθούν.', A, A_OK),
    group('Β', GROUPS[1][1], 'Αυτή η ομάδα αφορά τη συμβουλή άρδευσης: πότε η κάρτα γράφει «απαιτείται άρδευση», πόσα λίτρα προτείνει, πότε γράφει «μην ποτίζετε», και πώς υπολογίζεται η αλατότητα. Κάθε αλλαγή εδώ δοκιμάζεται πρώτα σκιωδώς, γιατί αλλάζει αυτό που κάνει ο παραγωγός στο χωράφι.', B, B_OK),
    group('Γ', GROUPS[2][1], 'Αυτή η ομάδα αφορά τις κάρτες κινδύνου: πώς μετριούνται οι ώρες μόλυνσης, πώς βγαίνει η κλάση «Χαμηλός / Μέτριος / Υψηλός / Σοβαρός», και πώς λειτουργούν τα μοντέλα των εντόμων.', C, C_OK),
    group('Δ', GROUPS[3][1], 'Αυτή η ομάδα αφορά όσα βρίσκονται γύρω από τον πυρήνα: την αποκωδικοποίηση των μηνυμάτων των οργάνων, τη λήψη, τις οθόνες, και τους ορισμούς που πρέπει να είναι ίδιοι παντού.', D),
    group('Ε', GROUPS[4][1], 'Αυτή η ομάδα αφορά όσα δηλώνονται όταν στήνεται μια εγκατάσταση και όσα πρέπει να επιβεβαιώνονται στη συνέχεια: τη δημιουργία του αγρού, την καταχώριση των οργάνων, τη φόρμα ρυθμίσεων, τη μεταφορά της ρύθμισης στον πυρήνα και το στάδιο της καλλιέργειας. Οι αριθμοί «σε Χ από 22 αγρούς» προέρχονται από μέτρηση της 25/12 στις ετικέτες των 26 εγγραφών αγρών· οι 22 έχουν ρύθμιση και οι 4 είναι σταθμοί καιρού χωρίς ρύθμιση. Η περιγραφή της διαδρομής και ο πίνακας των υποχρεωτικών στοιχείων βρίσκονται στο τέλος της ενότητας 3.', E, E_OK),
])

charts = '\n'.join([
    stacked_samples(),
    hbars(11, 'Πόσο απέχει η τελευταία μέτρηση της ώρας από τον μέσο όρο της ώρας, στην ξηρότητα του αέρα (kPa)',
          'Μέση απόσταση τελευταίας μέτρησης από τον μέσο όρο της ώρας', ['όλη η περίοδος 1/6–23/12', 'μόνο οι εβδομάδες με καλλιέργεια'],
          [('Θερμοκήπιο ντομάτας', [0.135, 0.073]), ('Θερμοκήπιο αγγουριού', [0.153, 0.075]), ('Ανοιχτός αγρός', [0.098])], 0.2, ' kPa',
          'Πώς διαβάζεται: στο θερμοκήπιο ντομάτας, όταν υπάρχει καλλιέργεια, η τιμή που κρατά ο πυρήνας απέχει κατά μέσο όρο 0,073 kPa από τον μέσο όρο της ώρας, άλλοτε προς τα πάνω και άλλοτε προς τα κάτω. Για σύγκριση, ο αέρας θεωρείται υγρός κάτω από 0,5 kPa και πολύ ξηρός πάνω από 2 kPa. Οι ανοιχτόχρωμες μπάρες περιλαμβάνουν και τις εβδομάδες όπου το θερμοκήπιο ήταν άδειο και ξεπερνούσε τους 45 °C· γι’ αυτό είναι σχεδόν διπλάσιες.'),
    hbars(12, 'Πόσες «υγρές ώρες» βγαίνουν με τρεις διαφορετικούς κανόνες (ο σημερινός κανόνας = 100)',
          'Υγρές ώρες ανά κανόνα ως ποσοστό του σημερινού', ['σημερινός: οι μισές μετρήσεις υγρές', 'αν αρκούσε μία υγρή μέτρηση', 'αν μετρούσε μόνο η τελευταία'],
          [('Θερμοκήπιο ντομάτας (1.430 υγρές ώρες)', [100, 109.8, 98.3]), ('Θερμοκήπιο αγγουριού (642)', [100, 105.1, 97.5]), ('Ανοιχτός αγρός (109)', [100, 132.1, 98.2])], 140, '',
          'Πώς διαβάζεται: αν ο κανόνας ήταν «αρκεί μία υγρή μέτρηση μέσα στην ώρα», το θερμοκήπιο ντομάτας θα είχε 9,8 % περισσότερες υγρές ώρες και ο ανοιχτός αγρός 32,1 % περισσότερες. Ο σημερινός κανόνας είναι ο πιο ισορροπημένος από τους τρεις και δεν προτείνουμε να αλλάξει.', cols=('#2f6f9f', '#9db8cc', '#c9d6df')),
    hbars(13, 'Σε πόσες υγρές περιόδους η ασθένεια φτάνει την ανώτερη εσωτερική κλάση, ανάλογα με τη θερμοκρασία που χρησιμοποιείται',
          'Υγρές περίοδοι στην ανώτερη κλάση με δύο τρόπους υπολογισμού', ['σήμερα: μέση θερμοκρασία 24ώρου', 'σωστότερα: θερμοκρασία των υγρών ωρών'],
          [('Ντομάτα · περονόσπορος', [62, 66]), ('Ντομάτα · βοτρύτης', [49, 47]), ('Αγγούρι · περονόσπορος', [40, 37]), ('Αγγούρι · βοτρύτης', [30, 19]), ('Ανοιχτός αγρός · κυκλοκόνιο', [0, 0])], 80, '',
          'Πώς διαβάζεται: στο θερμοκήπιο αγγουριού ο βοτρύτης έφτασε την ανώτερη κλάση σε 30 υγρές περιόδους με τον σημερινό υπολογισμό και θα έφτανε σε 19 με τον σωστότερο. Η δοκιμή έγινε εκτός συστήματος και χρησιμοποιεί μόνο τον αισθητήρα φύλλου, χωρίς τους υπόλοιπους ελέγχους του πυρήνα (εποχή, βροχή, ψεκασμός). Δείχνει πόσο αλλάζει ο κανόνας, όχι πόσες ειδοποιήσεις θα έβγαιναν (εύρημα Γ4).'),
])

page = BODY.replace('{{CSS}}', CSS).replace('{{CARDS}}', cards_html).replace('{{CHARTS}}', charts).replace('{{SUMCHART}}', summary_chart()).replace('{{SETUPCHART}}', setup_chart())
for k, v in (('TOT', TOT), ('ND', nD), ('NU', nU), ('NN', nN), ('NM', nM), ('NA', len(A)), ('NB', len(B)), ('NC', len(C)), ('NDD', len(D)), ('NE', len(E))):
    page = page.replace('{{%s}}' % k, str(v))
assert '{{' not in page, re.findall(r'\{\{.*?\}\}', page)[:5]
open(OUT, 'w', encoding='utf-8', newline='\n').write(page)

for t in ('table', 'tr', 'td', 'th', 'div', 'span', 'article', 'dl', 'dt', 'dd', 'figure', 'svg', 'ul', 'ol', 'li', 'p', 'h2', 'h3', 'h4', 'section'):
    a = len(re.findall(r'<%s[\s>]' % t, page)); b = page.count('</%s>' % t)
    print(('OK  ' if a == b else 'BAD ') + t, a, b)
print('ευρήματα', TOT, 'διόρθωση', nD, 'δεν ξέρουμε', nU, 'καμία αλλαγή', nN, 'μετρημένα', nM, 'bytes', len(page.encode('utf-8')))
