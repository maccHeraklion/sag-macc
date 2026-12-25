# W-NEMLIST-01 · αρχική λίστα «Συναγερμοί Παθογόνων»: δείχνει το «πάρτε δείγμα εδάφους» των νηματωδών.
#   (α) «πάρτε δείγμα εδάφους» = επίπεδο 3, «άμεση ενέργεια» = 4, στην αρχική λίστα και στις μπάρες του παραθύρου,
#   (β) στη λίστα μπαίνουν κάτω από τις ασθένειες ίδιου επιπέδου, με δικό τους σταθερό κείμενο (το κείμενο του πυρήνα μπορεί να κοπεί).
# «Παρακολούθηση», «καμία ένδειξη», «δεν αρκούν τα στοιχεία» δεν μπαίνουν στη λίστα. Καμία άλλη κάρτα δεν αλλάζει.
# Χρήση: python -X utf8 patch_widget_nemlist.py <index-7cbd9a4e.js εισόδου> <αρχείο εξόδου>
import sys, os
src, dst = sys.argv[1], sys.argv[2]
assert os.path.abspath(src) != os.path.abspath(dst)
s = open(src, 'rb').read().decode('utf-8'); assert '\r' not in s and 'W-NEMLIST-01' not in s
def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:80]); s = s.replace(a, b)
RULE = 's.includes("χαμηλ")?1:s.includes("μέτρι")||s.includes("μετρι")?2:s.includes("υψηλ")?3:s.includes("σοβαρ")?4:0}'
def lv(x): return RULE.replace('s.inc', x + '.inc').replace('?4:0}', '?4:' + x + '==="νηματώδεις: πάρτε δείγμα εδάφους"?3:' + x + '==="νηματώδεις: άμεση ενέργεια"?4:0}')
sub('function Ba(t){const s=String(t||"").toLowerCase();return ' + RULE, 'function Ba(t){const s=String(t||"").toLowerCase();return ' + lv('s'))
sub('O=m=>{const o=String(m||"").toLowerCase();return ' + RULE.replace('s.inc', 'o.inc'), 'O=m=>{const o=String(m||"").toLowerCase();return ' + lv('o').replace('?4:0}', '?4:o==="νηματώδεις: βρέθηκαν στο δείγμα"?3:0}'))   # T-NEMLAB-01: μπάρες, όχι λίστα
sub('n.push({level:R,name:sagKindIcon(f.key)+f.name,text:((c=S==null?void 0:S.metadata)==null?void 0:c.text)||""',
    'const _nl=R>2&&/^Νηματώδεις: /.test(Q);/*W-NEMLIST-01*/n.push({level:_nl?R-.5:R,name:sagKindIcon(f.key)+f.name,text:_nl?"Η θερμοκρασία και η υγρασία του εδάφους ευνοούν τους νηματώδεις των ριζών. Στείλτε δείγμα εδάφους και ριζών σε εργαστήριο. Είναι εκτίμηση από τον αισθητήρα εδάφους, όχι διαπίστωση προσβολής.":((c=S==null?void 0:S.metadata)==null?void 0:c.text)||""')
sub('badgeClass:X,value:Q,pending', 'badgeClass:X,value:_nl?Q.slice(12):Q,pending')
open(dst, 'wb').write(s.encode('utf-8')); print('OK', len(s.encode('utf-8')))
