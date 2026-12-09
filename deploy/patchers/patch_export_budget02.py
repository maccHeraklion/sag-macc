# T-EXPORT-BUDGET-02 (9/12/2026, Μιχάλης: «διόρθωσε τον φρουρό και το τυπογραφικό»).
# Ο φρουρός αναγνώσεων της εξαγωγής (T-EXPORT-BUDGET-01) έγραφε πάντα «εκτίμηση 0»: το SDK v11 (Resources.devices.getDeviceData)
# τυλίγει την απάντηση query=count (αριθμό) σε [{ id: "none", value: N, ... }] και το Number(λίστα) έδινε NaN → `|| 0` → 0.
# Άρα κανένα όριο δεν εφαρμοζόταν (9/12: 610 χιλ. και 424 χιλ. αναγνώσεις με εκτίμηση 0). Διόρθωση: countOf() διαβάζει και τις δύο
# μορφές· μη αριθμητική απάντηση = άγνωστη εκτίμηση (καταγράφεται), όχι 0. Και: «αρχείοα» → «αρχεία».
import subprocess, sys, os
P = "analysis/fieldExportData.js"
raw = open(P, "rb").read().decode("utf-8"); crlf = "\r\n" in raw; s = raw.replace("\r\n", "\n")
assert "T-EXPORT-BUDGET-02" not in s, "ήδη εφαρμοσμένο"
subs = [
 ("// Αμιγής απόφαση: logs = προηγούμενες εγγραφές export_log",
  "// T-EXPORT-BUDGET-02 (9/12/2026): πλήθος από απάντηση query=count. Το SDK v11 επιστρέφει [{ id: \"none\", value: N }] αντί για N·\n"
  "// το Number(λίστα) έδινε NaN και το `|| 0` το έκανε 0, άρα ο φρουρός δεν σταματούσε ποτέ τίποτα. NaN = άγνωστο, ΠΟΤΕ 0.\n"
  "function countOf(r) {\n"
  "  if (typeof r === \"number\") return Number.isFinite(r) ? r : NaN;\n"
  "  if (typeof r === \"string\" && r.trim() !== \"\") { const v = Number(r); return Number.isFinite(v) ? v : NaN; }\n"
  "  if (Array.isArray(r) && r.length === 1 && r[0] && r[0].id === \"none\") { const v = Number(r[0].value); return Number.isFinite(v) ? v : NaN; }\n"
  "  return NaN;\n"
  "}\n"
  "// Αμιγής απόφαση: logs = προηγούμενες εγγραφές export_log"),
 ("        for (const n of counts) est += Number(n) || 0;",
  "        for (const n of counts) {   // T-EXPORT-BUDGET-02\n"
  "          const c = countOf(n);\n"
  "          if (!Number.isFinite(c)) throw new Error(\"μη αριθμητική απάντηση count για \" + sensor.id + \": \" + String(JSON.stringify(n)).slice(0, 80));\n"
  "          est += c;\n"
  "        }"),
 ('στάλθηκε με email (${n} αρχείο${n > 1 ? "α" : ""}).`', 'στάλθηκε με email (${n} ${n > 1 ? "αρχεία" : "αρχείο"}).`'),
 ('στάλθηκε (${n} αρχείο${n > 1 ? "α" : ""}), ΑΛΛΑ', 'στάλθηκε (${n} ${n > 1 ? "αρχεία" : "αρχείο"}), ΑΛΛΑ'),
]
for a, b in subs:
    n = s.count(a)
    if n != 1: sys.exit(f"ΑΠΟΤΥΧΙΑ: {n} εμφανίσεις του {a[:70]!r}")
    s = s.replace(a, b)
out = s.replace("\n", "\r\n") if crlf else s
tmp = P + ".tmp_check.js"; open(tmp, "wb").write(out.encode("utf-8"))
r = subprocess.run(["node", "--check", tmp], capture_output=True, text=True); os.remove(tmp)
if r.returncode: sys.exit("node --check: " + r.stderr)
open(P, "wb").write(out.encode("utf-8")); print("ok")
