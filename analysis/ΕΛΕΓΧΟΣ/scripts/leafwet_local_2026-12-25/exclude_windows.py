# T-XCHECK-01 · 25/12/2026 · αντίγραφο αρχείου εξαγωγής χωρίς τις μετρήσεις ενός διαστήματος (π.χ. αλλαγή καλλιέργειας με τα όργανα βγαλμένα).
# Κάθε όργανο έχει δική του στήλη «Χρόνος UTC»· αδειάζει το μπλοκ του οργάνου όταν η ώρα του πέφτει στο διάστημα. Το αρχικό αρχείο δεν αλλάζει.
# Χρήση: python -I -X utf8 exclude_windows.py <csv> <έξοδος.csv> <από ΕΕΕΕ-ΜΜ-ΗΗ> <έως ΕΕΕΕ-ΜΜ-ΗΗ> (ημέρες UTC, και οι δύο μέσα)
import csv, io, sys
src, dst, a, b = sys.argv[1:5]
r = csv.reader(io.open(src, encoding='utf-8-sig')); head = [next(r), next(r), next(r)]
starts = [i for i, c in enumerate(head[2]) if c.startswith('Χρόνος UTC')] + [len(head[2])]
n = k = 0
with io.open(dst, 'w', encoding='utf-8-sig', newline='') as fo:
    w = csv.writer(fo); w.writerows(head)
    for row in r:
        row = row + [''] * (len(head[2]) - len(row))
        for s, e in zip(starts, starts[1:]):
            if row[s]:
                n += 1
                if a <= row[s][:10] <= b:
                    k += 1
                    for i in range(s, e): row[i] = ''
        w.writerow(row)
print('μπλοκ οργάνων: %d · αφαιρέθηκαν %d (%s έως %s)' % (n, k, a, b))
