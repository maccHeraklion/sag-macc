# T-PRESSURE-OFF-01 (10/12/2026) — προετοιμασία αφαίρεσης του +550 Pa (+5,5 hPa) από τον connector S2120.
# Φάση 1 (αυτό το αρχείο): ο κώδικας γίνεται «χρονικά ενήμερος» με σταθερά ώρας αλλαγής = null → ΚΑΜΙΑ αλλαγή συμπεριφοράς.
#   - payload_parsers/sensecap_s210_parser.js : η γραμμή πίεσης χωρίς +550 (αυτή επικολλάται στον ζωντανό connector)
#   - custom_html_files/weatherStation/weather-dashboard.js (Cretaweather): αφαιρεί 5,5 ΜΟΝΟ από τιμές πριν την αλλαγή
#   - analysis/stationHealth.js : ο έλεγχος «απότομης αλλαγής» (H3s) αγνοεί τα ζεύγη ωρών γύρω από την αλλαγή
# Φάση 2 (finalize_pressure_offset01.py <ISO UTC>): ορίζει την ώρα αλλαγής + SC-0024, αφού επικολληθεί ο connector.
import subprocess, sys

def patch(path, subs, eol):
    raw = open(path, "rb").read().decode("utf-8")
    s = raw.replace("\r\n", "\n")
    for a, b in subs:
        assert s.count(a) == 1, (path, a[:80], s.count(a))
        s = s.replace(a, b)
    if eol == "crlf":
        s = s.replace("\n", "\r\n")
    open(path, "wb").write(s.encode("utf-8"))

# ---------- 1. connector (αντίγραφο git) ----------
patch("payload_parsers/sensecap_s210_parser.js", [(
    '          data.push({ variable: "barometric_pressure_hpa",  value: (messages[ii].measurementValue+550)/100, unit: "hPa" });',
    '          // T-PRESSURE-OFF-01 (10/12/2026): χωρίς το +550 Pa — δεν υπάρχει στον decoder της Seeed· έναντι Open-Meteo\n'
    '          // (12 σταθμοί, 48 ω) η διαφορά πέφτει από +4,7 σε −0,8 hPa. Τιμές πριν την αλλαγή: +5,5 hPa (SC-0024).\n'
    '          data.push({ variable: "barometric_pressure_hpa",  value: messages[ii].measurementValue/100, unit: "hPa" });',
)], "crlf")

# ---------- 2. Cretaweather ----------
W = "custom_html_files/weatherStation/weather-dashboard.js"
patch(W, [
    ("  // Ο connector των S2120 προσθέτει 550 Pa σε κάθε μέτρηση πίεσης: `(τιμή + 550) / 100`. Δεν υπάρχει στον decoder\n"
     "  // της Seeed και απομακρύνει τις τιμές από το μοντέλο (με αυτό 3–7 hPa, χωρίς 1–2 hPa). Αφαιρείται εδώ.\n"
     "  // ΑΝ διορθωθεί ο connector (ενέργεια Α6 της αναφοράς), αυτή η τιμή γίνεται 0 ΤΗΝ ΙΔΙΑ ΣΤΙΓΜΗ.\n"
     "  const PARSER_PRESSURE_OFFSET_HPA = 5.5;\n",
     "  // Ο connector των S2120 πρόσθετε 550 Pa σε κάθε μέτρηση πίεσης: `(τιμή + 550) / 100`. Δεν υπάρχει στον decoder\n"
     "  // της Seeed και απομακρύνει τις τιμές από το μοντέλο (με αυτό 3–7 hPa, χωρίς 1–2 hPa). Αφαιρείται εδώ.\n"
     "  // T-PRESSURE-OFF-01: ο connector διορθώνεται· από την ώρα PARSER_PRESSURE_OFFSET_REMOVED_AT (UTC, SC-0024) οι τιμές\n"
     "  // έρχονται ήδη σωστές. Οι παλαιότερες (ιστορικό, διαγράμματα) κρατούν το +5,5 και διορθώνονται εδώ. null = ακόμη ενεργό.\n"
     "  const PARSER_PRESSURE_OFFSET_HPA = 5.5;\n"
     "  const PARSER_PRESSURE_OFFSET_REMOVED_AT = null;\n"
     "  function pressureOffsetAt(timeMs) {\n"
     "    const t0 = PARSER_PRESSURE_OFFSET_REMOVED_AT ? Date.parse(PARSER_PRESSURE_OFFSET_REMOVED_AT) : NaN;\n"
     "    if (!Number.isFinite(t0)) return PARSER_PRESSURE_OFFSET_HPA;\n"
     "    if (!Number.isFinite(timeMs)) return 0;            // χωρίς χρόνο: τρέχουσα τιμή, μετά την αλλαγή\n"
     "    return timeMs < t0 ? PARSER_PRESSURE_OFFSET_HPA : 0;\n"
     "  }\n"),
    ("  function pressureToMsl(hpa, altitudeM) {\n"
     "    const p = Number(hpa) - PARSER_PRESSURE_OFFSET_HPA;\n",
     "  function pressureToMsl(hpa, altitudeM, timeMs) {\n"
     "    const p = Number(hpa) - pressureOffsetAt(timeMs);\n"),
    ("  function displayValue(variable, value) {\n"
     "    if (!PRESSURE_VARS.has(variable)) return value;\n"
     "    const msl = pressureToMsl(value, stationAltitude());\n"
     "    return msl == null ? value : msl;\n",
     "  function displayValue(variable, value, time) {\n"
     "    if (!PRESSURE_VARS.has(variable)) return value;\n"
     "    const t = new Date(time).getTime();\n"
     "    const msl = pressureToMsl(value, stationAltitude(), t);\n"
     "    // χωρίς υψόμετρο: πίεση στο ύψος του σταθμού, πάντα χωρίς το +5,5 του connector\n"
     "    return msl == null ? (Number.isFinite(Number(value)) ? Number(value) - pressureOffsetAt(t) : value) : msl;\n"),
    ("    return { ...rec, value: displayValue(rec.variable, rec.value) };",
     "    return { ...rec, value: displayValue(rec.variable, rec.value, rec.time) };"),
    ("fmt(displayValue(rec.variable, rec.value), digits)",
     "fmt(displayValue(rec.variable, rec.value, rec.time || row.time), digits)"),
    ("value: Number(displayValue(rec.variable, rec.value)) });",
     "value: Number(displayValue(rec.variable, rec.value, rec.time || row.time)) });"),
], "lf")

# ---------- 3. stationHealth ----------
S = "analysis/stationHealth.js"
patch(S, [
    ('const HEALTH_VERSION = "stationHealth v1.1 · 2026-12-09";',
     'const HEALTH_VERSION = "stationHealth v1.2 · 2026-12-10";   // T-PRESSURE-OFF-01: η αλλαγή −5,5 hPa του connector δεν είναι «απότομη αλλαγή»\n'
     '// v1.1 '),
    ("const P_MIN = 850, P_MAX = 1085, P_STEP = 6;\n",
     "const P_MIN = 850, P_MAX = 1085, P_STEP = 6;\n"
     "// T-PRESSURE-OFF-01 (SC-0024): ώρα (UTC) που ο connector S2120 έπαψε να προσθέτει +5,5 hPa. Οι ωριαίοι μέσοι γύρω της\n"
     "// πέφτουν κατά ~5,5 χωρίς να φταίει ο αισθητήρας → τα δύο ζεύγη ωρών που την περιέχουν δεν κρίνονται. null = όχι ακόμη.\n"
     "const PRESSURE_OFFSET_REMOVED_AT = null;\n"),
    ("    let step = null;\n"
     "    for (let i = 1; i < pv.length; i++) if (pv[i][0] - pv[i - 1][0] === H && Math.abs(pv[i][1] - pv[i - 1][1]) > P_STEP) { step = { at: pv[i][0], d: pv[i][1] - pv[i - 1][1] }; break; }\n",
     "    const step = pressureStep(pv);\n"),
    ("function mergeSince(checks, prev, nowIso) {",
     "/** πρώτο ζεύγος διαδοχικών ωρών με μεταβολή > P_STEP, εκτός των ζευγών γύρω από την αλλαγή του connector */\n"
     "function pressureStep(pv, offAt = PRESSURE_OFFSET_REMOVED_AT) {\n"
     "  const t0 = offAt ? Date.parse(offAt) : NaN;\n"
     "  for (let i = 1; i < pv.length; i++) {\n"
     "    if (pv[i][0] - pv[i - 1][0] !== H) continue;\n"
     "    if (Number.isFinite(t0) && pv[i - 1][0] <= t0 && t0 < pv[i][0] + H) continue;\n"
     "    if (Math.abs(pv[i][1] - pv[i - 1][1]) > P_STEP) return { at: pv[i][0], d: pv[i][1] - pv[i - 1][1] };\n"
     "  }\n"
     "  return null;\n"
     "}\n"
     "function mergeSince(checks, prev, nowIso) {"),
    ("module.exports = { run, inspect, parseCoords, km, bestDaily, mergeSince, markChronic, worst, fmt, athensHour, HEALTH_VERSION };",
     "module.exports = { run, inspect, parseCoords, km, bestDaily, mergeSince, markChronic, worst, fmt, athensHour, pressureStep, HEALTH_VERSION };"),
], "crlf")

for f in [W, S, "payload_parsers/sensecap_s210_parser.js"]:
    subprocess.run(["node", "--check", f], check=True)
print("ok")
