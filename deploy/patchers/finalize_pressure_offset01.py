# T-PRESSURE-OFF-01 Φάση 2 — τρέχει ΑΦΟΥ επικολληθεί η νέα γραμμή πίεσης στον ζωντανό connector 67adaf5b.
# Χρήση: python deploy/patchers/finalize_pressure_offset01.py 2026-12-10T11:03:00Z
#   (ώρα UTC της ΠΡΩΤΗΣ τιμής πίεσης χωρίς +5,5 — ή η ώρα αποθήκευσης του connector, στρογγυλεμένη ΠΡΟΣ ΤΑ ΠΙΣΩ στο λεπτό)
# Ορίζει την ώρα σε Cretaweather + stationHealth, προσθέτει SC-0024 (ΜΟΝΟ προσθήκη) και ενημερώνει το λεξικό δεδομένων.
import json, re, subprocess, sys
from datetime import datetime, timezone

T = sys.argv[1]
assert re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z", T), T
tdt = datetime.strptime(T, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
assert abs((datetime.now(timezone.utc) - tdt).total_seconds()) < 7 * 86400, "η ώρα πρέπει να είναι πρόσφατη"

def patch(path, a, b, eol):
    s = open(path, "rb").read().decode("utf-8").replace("\r\n", "\n")
    assert s.count(a) == 1, (path, a)
    s = s.replace(a, b)
    if eol == "crlf": s = s.replace("\n", "\r\n")
    open(path, "wb").write(s.encode("utf-8"))

patch("custom_html_files/weatherStation/weather-dashboard.js",
      "  const PARSER_PRESSURE_OFFSET_REMOVED_AT = null;\n",
      f'  const PARSER_PRESSURE_OFFSET_REMOVED_AT = "{T}";   // SC-0024\n', "lf")
patch("analysis/stationHealth.js",
      "const PRESSURE_OFFSET_REMOVED_AT = null;\n",
      f'const PRESSURE_OFFSET_REMOVED_AT = "{T}";   // SC-0024\n', "crlf")

# ---- SC-0024 (μόνο προσθήκη) ----
p = "changelog/system_changelog.json"
j = json.loads(open(p, encoding="utf-8").read())
assert j["entries"][-1]["id"] == "SC-0023" and not any(e["id"] == "SC-0024" for e in j["entries"])
tel = tdt.strftime("%d/%m/%Y %H:%M")
j["entries"].append({
    "id": "SC-0024",
    "date_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "effective_utc": T,
    "kind": "fix",
    "audience": ["researchers", "operators"],
    "reconstructed": False,
    "title_el": "Βαρομετρική πίεση σταθμών S2120: αφαιρέθηκε η πρόσθεση +5,5 hPa του κώδικα αποκωδικοποίησης",
    "summary_el": ("Ο κώδικας αποκωδικοποίησης (connector) των σταθμών S2120 πρόσθετε 550 Pa (5,5 hPa) σε κάθε μέτρηση πίεσης· η πρόσθεση "
                   "δεν υπάρχει στον επίσημο decoder του κατασκευαστή. Σύγκριση με την πίεση επιφάνειας του Open-Meteo (48 ώρες, 12 σταθμοί "
                   "με συνεπή θέση) έδειξε μέση διαφορά +4,7 hPa με την πρόσθεση και −0,8 hPa χωρίς αυτήν· στους χαμηλούς σταθμούς ακριβώς "
                   f"+5,5 → 0. Από {tel} UTC η barometric_pressure_hpa γράφεται χωρίς την πρόσθεση. Οι παλαιότερες τιμές ΔΕΝ αλλάζουν "
                   "(το ιστορικό είναι αμετάβλητο) και είναι υψηλότερες κατά 5,5 hPa. Η δημόσια σελίδα Cretaweather διορθώνει τις παλιές "
                   "τιμές αυτόματα· ο έλεγχος υγείας σταθμών δεν κρίνει ως «απότομη αλλαγή» την ώρα της διόρθωσης."),
    "affects": ["barometric_pressure_hpa", "station_health", "Cretaweather"],
    "user_action_el": (f"Ερευνητές: για τιμές barometric_pressure_hpa πριν από τις {tel} UTC αφαιρέστε 5,5 hPa ώστε η σειρά να είναι "
                       "ενιαία. Παραγωγοί: καμία ενέργεια (η πίεση δεν μπαίνει σε υπολογισμούς άρδευσης ή ασθενειών)."),
    "source": ("T-PRESSURE-OFF-01 · connector 67adaf5b (γραμμή πίεσης: measurementValue/100) · αντίγραφο payload_parsers/sensecap_s210_parser.js · "
               "Cretaweather weather-dashboard.js (PARSER_PRESSURE_OFFSET_REMOVED_AT) · stationHealth v1.2 (pressureStep) · patchers "
               "deploy/patchers/patch_pressure_offset01.py + finalize_pressure_offset01.py · ελεγκτής analysis/test/pressure_offset_check.mjs · "
               "σύγκριση analysis/ΕΛΕΓΧΟΣ/scripts/check_pressure_vs_openmeteo_2026-12-10.js"),
})
open(p, "wb").write((json.dumps(j, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))

# ---- λεξικό δεδομένων (επιτόπια αντικατάσταση κειμένου, η μορφή του αρχείου μένει ίδια) ----
d = "changelog/data_dictionary.json"
raw = open(d, "rb").read().decode("utf-8")
old = '"meaning_el": "Πίεση στο υψόμετρο του σταθμού (όχι αναγωγή στη θάλασσα). Τιμές κάτω από 540 hPa = βλάβη οργάνου."'
assert raw.count(old) == 1
new = (f'"meaning_el": "Πίεση στο υψόμετρο του σταθμού (όχι αναγωγή στη θάλασσα). Τιμές κάτω από 540 hPa = βλάβη οργάνου. '
       f'ΠΡΟΣΟΧΗ: τιμές πριν από τις {tel} UTC είναι υψηλότερες κατά 5,5 hPa (πρόσθεση του connector)· αφαιρέστε 5,5 για ενιαία σειρά (SC-0024).", "known_issue": "SC-0024"')
open(d, "wb").write(raw.replace(old, new).encode("utf-8"))
json.loads(open(d, encoding="utf-8").read())

for f in ["custom_html_files/weatherStation/weather-dashboard.js", "analysis/stationHealth.js"]:
    subprocess.run(["node", "--check", f], check=True)
print("ok", T)
