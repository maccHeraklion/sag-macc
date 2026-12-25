# R_D — Adversarial review: cards Δ1–Δ13, framing sections 1/2/3/6/7, measured numbers

Read-only. Nothing in the repository or in TagoIO was touched. No raw field data was available; Part 3 compares the report with the project's own notes.

Abbreviations: K = `scratchpad/review3/kernel_v50204.js` (line numbers of that file) · PP = `payload_parsers/` · W = `_dist-sagMain/index-7cbd9a4e.js` · F = `analysis/ΕΛΕΓΧΟΣ/stage1_2026-12-25/F_final_verification_numbers.md` · V = `V_rows_verification.md` · E = `E_verification_ingest_display.md` · D = `D_verification_kernel.md` · S2 / S3 = Stage 2 / Stage 3 reports in `reports/`.

Verdicts: CONFIRMED · PARTLY WRONG · WRONG · OVERSTATED · NOT VERIFIABLE · STALE (true when written, no longer true).

---

## PART 1 — Cards Δ1–Δ13

Summary: 4 confirmed (Δ3, Δ8, Δ9, Δ10), 8 partly wrong (Δ1, Δ2, Δ5, Δ6, Δ7, Δ11, Δ12, Δ13), 1 wrong in its title (Δ4).

### Δ1 — PARTLY WRONG

Confirmed:
- Fault code dropped. Frame `06` produces `{type:'sensor_error_event', errCode, descZh}` with no `measurementValue`; the generic branch pushes `value: undefined` (PP/sensecap_s210_parser.js:57–58, 295–375).
- Truncated frames give zeros or blanks, depending on the cut. SE0X: `(undefined<<8)|undefined` = 0 (PP/dragino_se0x_parser.js:79–92). Station: empty substring → `parseInt('',2)` = NaN, or 0 when the cut is mid-field (E §2.8, G Π11).

Not confirmed:

1. «Οι αποκωδικοποιητές δεν ελέγχουν αν το μήνυμα έφτασε ολόκληρο ούτε αν οι τιμές είναι λογικές.»
   One repo decoder does both. PP/dragino_se02_parser.js:107 throws on `bytes.length < 17`, and lines 116–127 range-check battery and ds18b20.
   Suggested: «Οι περισσότεροι αποκωδικοποιητές δεν ελέγχουν … (μόνο ένας, της σόνδας SE02, ελέγχει μήκος και όρια).»

2. «…στο γράφημα του παραγωγού εμφανίζεται υγρασία εδάφους 0 %.»
   The widget chart skips zero values for soil moisture and conductivity: W, `W-CHART-GAP-01`: `_z=/^(soil_moisture|soil_humidity|water_soil|conduct_soil)\d?(_avg)?$/ … if(_z&&Number(g.v)===0)continue`. The zero is stored and reaches the export, but it is not drawn. The kernel also rejects moisture < 0.5.
   Suggested: «…αποθηκεύονται μηδενικά ή κενά· το μηδέν φτάνει στην εξαγωγή δεδομένων ως κανονική μέτρηση (το γράφημα του ταμπλό και ο πυρήνας το απορρίπτουν).»

3. «…23 όταν έχει 15 °C και 106 όταν έχει −5 °C.»
   The formula (PP/sensecap_s210_parser.js:556–585) depends on humidity, which the sentence omits. Recomputed: 15 °C / 80 % → 23.5; −5.0 °C → at most 103.9 at any humidity; 106.0 is reached at −5.3 °C / 80 %. The source run is «23.2 at 15.3 °C / 80 %; 106 at −5.3 °C» (G item 9).
   Suggested: «…23 όταν έχει 15 °C και 80 % υγρασία, και πάνω από 100 όταν έχει −5 °C.»

4. Occurrence is not stated. LoRaWAN frames carry an integrity code, so a cut frame normally does not reach the decoder. The realistic triggers are other frame types and other ports (A item 9). The card should say the cut-frame case was run on the decoder, not observed.

### Δ2 — PARTLY WRONG

Confirmed:
- Both stamps are written once, before any field is processed: `account.analysis.edit(analysisID,{tags})` at K 20408, flags set at K 20351–20378.
- The position is a deliberate decision of 20/8, and the comment names per-field completion as the right fix and leaves it open (K 20397–20406).
- Two consecutive misses exceed the 50 h lifetime.

Not confirmed:

«Ο αγρός δεν θα πάρει ημερήσιο υπολογισμό (κίνδυνο ασθενειών, παραγωγικότητα, μάθηση εδάφους) ως την επόμενη ημέρα.»
Disease risk is not a daily calculation. `calculate_FIR` runs on every hourly tick: `if (!hourTich && !dailyTich) return;` with the note `T-FIR-HOURLY-01` (K 10613–10619), called at K 21714. Only the reset of the daily maximum counter is daily (K 10795–10797).
What a field misses when it fails in the daily run: productivity index (K 11433), soil learning (K 20839), nematodes (K 9956), salinity/pH daily values (K 20689), the 24 h diagnostic read (K 18546) and the reset of the maximum counters.
Suggested: «…δεν θα πάρει τους ημερήσιους υπολογισμούς (παραγωγικότητα, μάθηση εδάφους, νηματώδεις, ημερήσιο έλεγχο οργάνων) ως την επόμενη ημέρα· ο κίνδυνος ασθενειών φύλλου ξαναϋπολογίζεται την επόμενη ώρα.»

### Δ3 — CONFIRMED

Rule at K 18178–18183 (upper median, `> 15`). Counts 56 of 642 (8.7 %) and 9 of 1,430 match F 2.8.
Note: the card's line reference 9060–9082 is where the value is used; the rule itself is at 18164–18183.

### Δ4 — WRONG (title only; the numbers are confirmed)

«Το θερμοκήπιο αγγουριού χάνει περισσότερα από τα μισά μηνύματα του αισθητήρα αέρα»

39.5 % is the share of hours with all 6 samples, not the share of messages received. S3 table Δ for this greenhouse: full 39.5 %, 4–5 of 6 in 54.6 %, fewer than 4 in 5.9 %. That bounds the message loss at about 12–24 %.
Suggested title: «Στο θερμοκήπιο αγγουριού, 6 στις 10 ώρες έχουν τουλάχιστον μία χαμένη μέτρηση αέρα (χάνεται περίπου 1 στα 5 μηνύματα)».

Two further points:
- 82.6 / 39.5 / 74.4 % cover the whole period, including the weeks with the instruments out of the crop (F 2.1). Section 1 says such weeks are removed unless stated.
- Figure 2 places the loss at «Πύλη και δίκτυο» while this card says the cause is unknown (F 4.6).

### Δ5 — PARTLY WRONG (the example contradicts the kernel's own description of the instrument)

Confirmed:
- Counter first, rate path only without counter (K 18943–18948).
- Decoder: intensity × 5/60 (PP/sensecap_s210_parser.js:44).
- Kernel: sum × step/5 (K 18947, 18996–18999).

Not confirmed:

«Μια μπόρα 3 λεπτών πέφτει ανάμεσα σε δύο μετρήσεις που απέχουν 5 λεπτά. Και στις δύο μετρήσεις η ένταση είναι μηδέν. Η βροχή δεν καταγράφεται καθόλου.»

K 18925–18934 quotes the manufacturer: «Every minute the device calculates the cumulative rainfall of the past 10 minutes, which is then multiplied by 6». If that is right, the value is a 10-minute running total, not an instantaneous intensity:
- A 3-minute shower appears in the next two 5-minute samples and cannot be missed.
- With a 5-minute step every millimetre is counted twice at half weight, so the sum is exact.
- With a 10-minute step it is counted once at half weight, so the sum is half. That is exactly what SC-0023 measured and corrected with ×2.
- Rain would then be lost only with lost packets.

The project's other notes (SC-0023, A line 39, S2 row 17) call the same value «ένταση της στιγμής». The two descriptions cannot both be true, and the report picks one without saying so. The sentence about the World Meteorological Organization depends on the same assumption.

Suggested example: «Δεν ξέρουμε αν η τιμή του σταθμού είναι στιγμιαία ένταση ή άθροισμα των τελευταίων 10 λεπτών (ο κατασκευαστής γράφει το δεύτερο· ο πυρήνας το παραθέτει στις γραμμές 18925–18934). Στην πρώτη περίπτωση μια σύντομη μπόρα ανάμεσα σε δύο μετρήσεις χάνεται· στη δεύτερη η βροχή χάνεται μόνο όταν χάνονται μηνύματα.» Verdict tag should be «Δεν ξέρουμε ακόμη» until a counter station is compared with its own rate values.

Minor: «ο πυρήνας πολλαπλασιάζει την ένταση με το διάστημα» — the decoder multiplies by a fixed 5 minutes and the kernel corrects by step/5.

### Δ6 — PARTLY WRONG

Confirmed:
- Three definitions: kernel rolling 24 h (K 18918–18919, key `rain_height_daily`); rain analysis UTC periods since 1/12 (G Π9, SC-0017); station page Greek midnight (`custom_html_files/weatherStation/weather-dashboard.js:175–202`).
- The station page splits the 23:00–01:00 rain over two days; the rain analysis keeps it in one UTC day.

Not confirmed:

«Η κάρτα του αγρού δείχνει 10 χιλιοστά «σήμερα» ως τις 23:00 της επόμενης ημέρας.»
- The field dashboard hides the kernel's 24 h value: W `sagRainHide=new Set([…,"rain_height_daily",…])`.
- The rain tile it shows is `current_rain_height_daily`, labelled «Βροχή ημέρας», which comes from the rain analysis (UTC day). In the example that tile shows 10 mm and returns to 0 at about 02:00 Greek time.
- The kernel's 24 h rain reaches the farmer only inside the irrigation message «Δεν απαιτείται πότισμα — βροχή X mm» (K 8291), which does not say «σήμερα».

Suggested: «Ο πυρήνας θεωρεί ότι έβρεξε 10 χιλιοστά ως τις 23:00 της επόμενης ημέρας (και ως τότε γράφει «Δεν απαιτείται πότισμα — βροχή»). Το πλακίδιο «Βροχή ημέρας» του ίδιου ταμπλό μηδενίζει στις 02:00.» The proposal «να γράφει τελευταίο 24ωρο αντί για σήμερα» has no target as worded, because no kernel text says «σήμερα» for rain.

Omitted: a fourth consumer, the public snapshot, switches from Greek midnight to the UTC total at about 02:05 (E item 10). It is marked inactive in `deploy/manifest.json`.

### Δ7 — PARTLY WRONG (one step of the example)

Confirmed:
- Distinct silence limits found: 30 min, 90 min, 2 h, 3 h, 4 h, 6 h, 12 h, 24 h, 48 h, 7 days. Sources: K 15944–15951, 16160–16164, 17887; C items 10–11. That is ten, so «εννέα» is a slight undercount; «από 30 λεπτά έως 7 ημέρες» holds.
- Night: 18:00–07:59 and 17:00–09:59 (`analysis/stationHealth.js:11–13, 100`), 19:00–07:00 (city forecast).
- Two Magnus formulas: 17.27 / 237.7 (PP/sensecap_s210_parser.js:596–598) and 17.62 / 243.12 (K 8853–8857).

Not confirmed:

«Η κάρτα υγείας όχι ακόμη (όριο ανάλογα με το όργανο).»
The example's instrument is an air sensor (it is the one that freezes the disease counters). For air and leaf instruments the health-card limit is 180 minutes: `_SAG_STALE_LIMIT_MIN = { s2120:180, em300_th:180, em320_th:180, lms01_ls:180, … 720 }` (K 16160–16164). At 4 hours the card already shows «Εκπέμπει πολύ αραιά» (K 16529–16538).
Suggested: «Η κάρτα υγείας τον δείχνει ήδη (όριο 3 ώρες για αέρα και φύλλο, 12 για έδαφος).»

### Δ8 — CONFIRMED

Four maps: K 224, `analysis/createField.js:80`, `analysis/addSensorsToField.js:100`, `analysis/fieldExportData.js:266`. They disagree (G Π10). More lists exist in the kernel (K 16160, 16369, 16167).
- The pH overlap can be stated as fact for the decoder: PP/dragino_sph01_parser.js:45 emits `temp_soil`, the same name as the LSE01 probe (`createField.js:84, 110`).
- The example (new probe type, «δεν υπάρχει αισθητήρας εδάφους») is hypothetical; the quoted card text was not checked.

### Δ9 — CONFIRMED

- W: wind default unit is `Bft` with a class conversion; the chart series is built from converted values `m(g.v)` and `avg:L/U` is taken over those.
- Arithmetic: 4 km/h = 1.11 m/s → 1; 60 km/h = 16.7 m/s → 7; mean 4; 32 km/h = 8.9 m/s → 5.
- 500 points = `qty: 500` in `analysis/createField.js:166, 781, 905`; 500 × 5 min = 41.7 h, 500 × 20 min = 6.9 days.
- Two precisions: the error exists only while the unit selector is on Beaufort (the default); and the mean covers the visible zoom window of the loaded points.

### Δ10 — CONFIRMED (one word unsupported)

«έχουμε μόνο ένα παλιό αντίγραφο του αποκωδικοποιητή»: the repo copy of the station decoder carries the 10/12 pressure change (commit d4be461, PP/sensecap_s210_parser.js:47–49). It is not old; it is unverified against the live connector.
Suggested: «…έχουμε αντίγραφο που δεν έχει συγκριθεί με αυτόν που τρέχει.»

### Δ11 — PARTLY WRONG

«Εφαρμόζεται σε θερμοκρασία και υγρασία αέρα, υγρασία και θερμοκρασία εδάφους, υγρασία φύλλου, μπαταρία και πίεση σωλήνα.»

Battery is not in the stuck-value check. `_SAG_DIAG_VARS` (K 16369–16380) lists only air temperature and humidity, soil moisture and temperature, leaf moisture and pipe pressure. Battery is read in the same call (K 18557) but goes to `_inv.b` for the low-battery test, not to `_inv.stats`, which is what the check at K 16553–16565 loops over.
Suggested: remove «μπαταρία» (or: «η μπαταρία διαβάζεται μαζί, αλλά ελέγχεται μόνο για χαμηλή τάση»).

The missing list is correct and incomplete: pH, UV, barometric pressure and wind direction are not checked by the kernel either. `analysis/stationHealth.js` checks pressure range and missing variables, not stuck wind.

### Δ12 — PARTLY WRONG

Confirmed: when the last soil sample is rejected by the range gate and the 24 h mean is in range, stress and dose run on the mean with no flag (D row 16; key lists end with `_avg`).

Not confirmed:

1. «(εκτός ορίων ή πολύ παλιά)»
   Age does not reject a soil reading. The 360-minute limit is visibility only: `T-MEASUREMENT-AGE-01 (ΦΑΣΗ 1 — καμία υποβάθμιση)`, «ΔΕΝ μπλοκάρουν τίποτα» (K 15976–15990; D row 16).

2. The example: «Η σόνδα σταματά το πρωί με υγρασία 28 % … η κάρτα υπολογίζει με τον μέσο όρο της ημέρας, περίπου 27 %».
   A silent probe is not rejected. The kernel keeps using the last sample (28 %), not the mean.
   Suggested example: «Η σόνδα στέλνει 0,3 % (βγήκε από το χώμα) ή 65 %. Η τιμή απορρίπτεται ως εκτός ορίων και η κάρτα υπολογίζει με τον μέσο όρο του 24ώρου, π.χ. 24 %, χωρίς να το γράφει.»

3. «…συνήθως 0,4 έως 0,6 μονάδες, αλλά έφτασε και τις 7,5.»
   0.5 / 0.4 / 0.6 are medians. 2.0 / 2.7 / 7.5 are 95th percentiles, not maxima (S2 table, last row; script line 155). F 1.3 flagged the same error for temperature.
   Suggested: «στις μισές ώρες η διαφορά ήταν κάτω από 0,4–0,6 μονάδες· σε 1 στις 20 ξεπέρασε τις 2,0 · 2,7 · 7,5 (ντομάτα · αγγούρι · ανοιχτός αγρός).»

### Δ13 — PARTLY WRONG (contradicts card Β1)

Confirmed:
- Three deviations: rolling 24 h inputs (K 7925–7927); mean humidity (K 7989–7991); no height conversion of wind (no 4.87 factor anywhere; K 7992–7994).
- «1 χιλιοστό … 4 %»: `base + 0.04 * (5 − ETc)` (K 7420), applied to field capacity minus wilting point (K 8176–8177). Strictly it is 1 mm of crop evapotranspiration, and the start point is clamped (K 8179).

Not confirmed:

«Η εξατμισοδιαπνοή δεν αλλάζει το πόσο νερό προτείνεται, αλλά μετακινεί το πότε εμφανίζεται η πρόταση.»
The dose is `_fillTo − _mSoilNow` (K 8185). At the first hour of crossing the moisture equals the start point, so a higher start point gives a smaller first dose. This is exactly the headline of Β1: 3,004 L on a cool day, 1,131 L on a hot one.
Suggested: «Η εξατμισοδιαπνοή δεν μπαίνει στον τύπο των λίτρων, αλλά μετακινεί το σημείο έναρξης και, μέσω αυτού, το μέγεθος της πρώτης πρότασης (Β1).»

---

## PART 2 — Framing sections 1, 2, 3, 6, 7

Summary: 21 items checked, 12 confirmed, 9 not confirmed.

### Confirmed

- **Counts.** Tags counted from the cards: 69 cards (24 + 16 + 16 + 13); 56 «Θέλει διόρθωση»; 12 «Δεν ξέρουμε ακόμη»; 1 «Καμία αλλαγή τώρα»; 16 «Μετρήθηκε σε δεδομένα αγρών».
- **Daily run after 23 h 55 min.** `1435 < dailyTimeDiff`, only together with an hourly tick (K 20373).
- **Tick stamps for all fields together.** K 20408.
- **Sending intervals.** Stations 5 minutes, others 20: rule of 23/12 (SC-0041, SC-0043). The code does not enforce it.
- **6-month retention for instruments.** SC-0045. Field records keep 12 months, which the report does not say.
- **Leaf-wetness order.** Rain, sensor > 15 %, dew, humidity ≥ 90 % (K 8881–8903). The report omits one branch: a shaded sensor that reads dry overrides the dew estimate and the humidity fallback (K 8895–8896).
- **Table «Ποια τιμή χρησιμοποιείται».** Rows for air, leaf, soil, rain, light for evapotranspiration, light for the productivity index and temperature for required hours match the code and the notes. Salinity row: «σε κάθε μέτρηση» is really each hourly last sample (F 2.14); minor.
- **Headline findings Β1, Γ8, Γ10, Α14** say what their cards say.
- **«Τι διορθώνει αυτή η εκδοχή».** 23–31 of 162 days (V Α1); cucumber downy mildew at most «Υψηλός» (V Γ3); the four changed corrections Α2, Γ7, Β10, Β6 (V).
- **Section 6 cross-references.** «Οκτώ αναγνώσεις» lists eight codes; section 7's «βήμα 2» and «βήμα 5» point to the right steps.
- **Section 7 statements.** No station in the three exports (S2); 10-minute step until 23/12; 35 open-field periods (S3); literature not opened; valves out of scope.
- **Figure 4β steps 1, 3, 4, 5.** Consistent with K 8959–8975, 9334–9337, 10773–10786.

### Not confirmed

**2.1 — WRONG: disease risk described as a once-a-day calculation.** Three places:
- Section 1: «Μερικοί (κίνδυνος ασθενειών, παραγωγικότητα, εκμάθηση εδάφους) γίνονται μόνο μία φορά το 24ωρο».
- Figure 3, daily list: «Μετατρέπει τους μετρητές ωρών σε κλάση κινδύνου για κάθε ασθένεια», «Εφαρμόζει την προστασία από ψεκασμούς», «Στέλνει ειδοποιήσεις για όσες κάρτες έγιναν Σοβαρός».

All three run every hour:
- Class and spray protection are inside `calculate_FIR`, hourly since `T-FIR-HOURLY-01` (K 10613–10619; `FIR = ER × HS × (1 − PEI)` at K 10952).
- The alert block is `if (hourTich)` (K 21951).
- Daily only: reset of the maximum counter (K 10795–10797), nematodes (K 9956), productivity (K 11433), soil learning (K 20839), salinity/pH (K 20689), 24 h diagnostics (K 18546).

Suggested for section 1: «Μερικοί (παραγωγικότητα, εκμάθηση εδάφους, νηματώδεις, έλεγχος οργάνων) γίνονται μόνο μία φορά το 24ωρο. Ο κίνδυνος ασθενειών φύλλου υπολογίζεται κάθε ώρα· μία φορά το 24ωρο μηδενίζεται μόνο το «μέγιστο της ημέρας» των μετρητών, γι' αυτό μέσα στην ημέρα ο κίνδυνος ανεβαίνει αλλά δεν κατεβαίνει (Γ6).» Move the three lines of Figure 3 to the hourly column.

**2.2 — OVERSTATED: the kernel "sends" a notification to the phone.** Three places:
- Figure 2: «Η ειδοποίηση στο κινητό στέλνεται από τον πυρήνα».
- Summary Γ7: «…και στέλνει και ειδοποίηση στο κινητό».
- Figure 4β: «Ειδοποίηση στο Σοβαρός».

The kernel only writes a `push_alert` record on the field device (K 22024–22026). Its own comment says a TagoIO Action must forward it (K 21947–21949). The project's notes record that no Action does: `analysis/ΕΛΕΓΧΟΣ/ΑΞΙΟΛΟΓΗΣΗ_ΣΥΣΤΗΜΑΤΟΣ_2026-09-25.md` line 340 («Οι ειδοποιήσεις push δεν φτάνουν πουθενά»), and the 20/12 audit left delivery open. The live state today could not be checked here.
Suggested: «Ο πυρήνας γράφει εγγραφή ειδοποίησης· η παράδοσή της στον παραγωγό δεν έχει ρυθμιστεί (ανοιχτό από 25/9).»

**2.3 — PARTLY WRONG: Figure 4.** «Κρύο έδαφος (Β4), υπερβολικό νερό (Β5). Παραλείπονται αν υπάρχει αισθητήρας φύλλου (Β6).»
With a leaf sensor only the cold-soil veto is lost on the irrigation card. The waterlogging test of the irrigation card is independent (K 8218–8225; V Β6: «the irrigation card still says ΜΗΝ ποτίζετε — υπερβολικό νερό»). The leaf gate at K 13154 affects only the stress index.
Suggested: «Με αισθητήρα φύλλου χάνεται ο έλεγχος του κρύου εδάφους· ο έλεγχος υπερβολικού νερού μένει στην κάρτα άρδευσης αλλά χάνεται από τον δείκτη καταπόνησης (Β6).»

**2.4 — OVERSTATED: the summary's central sentence.** «…τα σοβαρά λάθη δεν βρίσκονται στους μαθηματικούς τύπους. Η ξηρότητα του αέρα, η εξατμισοδιαπνοή, οι βαθμοημέρες και οι τύποι αλατότητας υπολογίζονται σωστά (ελέγχθηκαν με παραδείγματα βιβλίου).»

- Salinity: Β10 is a formula error marked «Θέλει διόρθωση» (dose × (1 + LR) instead of ÷ (1 − LR), up to −49 %). Β13 says the Hilhorst/Topp chain is unvalidated on these probes. Section 7 says the FAO-29 formula and the tolerance values are «από μνήμη».
- Textbook check: the only one in the notes is evapotranspiration (FAO-56 example 18, 3.853 against 3.9). The humidity-deficit check is a hand calculation (V Β17). No textbook example for degree-days or salinity appears anywhere.
- Other findings that are formula errors: Γ7 (two decays applied together), Β14 (light as a plain sum of samples, a magnitude error), Δ9 (mean of classes), Δ1 (heat index outside its valid range), Δ13 (three deviations in evapotranspiration).

Suggested: «Οι βασικοί τύποι (ξηρότητα αέρα, εξατμισοδιαπνοή, βαθμοημέρες) δίνουν σωστά αποτελέσματα· η εξατμισοδιαπνοή ελέγχθηκε με παράδειγμα του FAO-56. Τα περισσότερα σοβαρά λάθη βρίσκονται αλλού: … Υπάρχουν και λάθη τύπου: η προσαύξηση έκπλυσης (Β10), η διπλή φθορά της προστασίας (Γ7), το φως του δείκτη παραγωγικότητας (Β14).»

**2.5 — OVERSTATED: summary Γ2.** «Η κάρτα κάθε εντόμου είναι κόκκινη «Υψηλός κίνδυνος» σχεδόν κάθε ημέρα, όποιο κι αν είναι το στάδιο του εντόμου.»
- Card Γ2 itself says the class drops outside the insect's temperature range.
- V Γ2: «Not every day»; in the open field the card is green outside the seasonal window and during summer arrest.
- The only frequency measured is one species in one greenhouse (45 of 46 days).

Suggested: «Μόλις το άθροισμα περάσει το πρώτο όριο, η κάρτα εντόμου γίνεται «Υψηλός κίνδυνος» όποτε ο καιρός είναι μέσα στο εύρος του εντόμου, όποιο κι αν είναι το στάδιό του (αφίδα θερμοκηπίου: 45 από 46 ημέρες).»

**2.6 — OVERSTATED (mild): summary Β3.** «…οπότε η κάρτα δεν γράφει ποτέ «απαιτείται άρδευση».»
The card says this for the example of a grower who irrigates daily. The measured statement is «worse agreement in 3 of 3 fields».
Suggested: «…οπότε σε παραγωγό που ποτίζει καθημερινά η κάρτα δεν φτάνει να γράψει «απαιτείται άρδευση».»

**2.7 — STALE: v50.205 is already live.** Three places:
- Summary Γ1: «Η διόρθωση είναι έτοιμη (έκδοση v50.205) και περιμένει έγκριση».
- Section 6: «Καμία από τις παρακάτω ενέργειες δεν έχει γίνει» and the whole first step.
- Section 8: «Η έτοιμη αλλαγή».

`changelog/system_changelog.json` SC-0058 has effective time 2026-12-25T16:22Z. `analysis/runPerTich.js:8` reads `v50.205 · 2026-12-25`. Commits 05cb5f2 and 4478877 are in the log.
Suggested: «Διορθώθηκε στις 25/12 με την έκδοση v50.205 (SC-0058)». Remove step 1 from section 6 or mark it done. The header sentence «δεν άλλαξε τίποτα στο σύστημα που τρέχει» needs the same qualifier.

**2.8 — PARTLY WRONG: section 6, step 2.** «Οκτώ αναγνώσεις που κλείνουν ισάριθμα «δεν ξέρουμε»».
Of the eight codes only Α4, Α12 and Α23 carry the tag «Δεν ξέρουμε ακόμη». Α7, Α11, Α14, Α22 and Δ2 are tagged «Θέλει διόρθωση».
Suggested: «Οκτώ αναγνώσεις που κλείνουν ισάριθμα ανοιχτά ερωτήματα συχνότητας ή αιτίας».
Also: of the twelve «Δεν ξέρουμε» findings, Β8 appears in no step of section 6.

**2.9 — PARTLY WRONG: section 1's rule about empty weeks.** «Όπου ένας αριθμός αφορά τα θερμοκήπια, οι εβδομάδες χωρίς καλλιέργεια έχουν αφαιρεθεί, εκτός αν γράφεται ρητά το αντίθετο.»
The rule is not kept in section 5 and in cards Δ3, Δ4, Δ12. Detail in Part 3, item 3.1.

---

## PART 3 — Measured numbers

Summary: 17 numbers or groups checked. 11 confirmed in value, statistic and filter. 6 not fully confirmed. No number differs in value from the notes; every problem is in the description or the filter.

### Confirmed

| Number | Source |
|---|---|
| Figure 11: 0.073 kPa mean absolute, tomato in crop; light bars «σχεδόν διπλάσιες» (0.135 vs 0.073; 0.153 vs 0.075) | F 2.1 |
| Figure 12: +9.8 % (1,570 / 1,430) and +32.1 % (144 / 109) | S2 table |
| Figure 13: botrytis 30 → 19, described as internal class and as simplified | S3 table Α; V Γ4 |
| Signed mean +0.001 to +0.002 kPa | S2; F §5 |
| Temperature 0.55 / 0.58 / 0.60 °C as mean absolute, in crop | F 2.1; S2 |
| Medians 2.3 / 2.5 / 2.2 °C read as «στις μισές περιόδους πάνω από» | S2; script line 142 |
| Opposite sign in 21 % / 5 % / 7 % of periods | F 4.3 |
| Δ3: 56 of 642 (8.7 %) and 9 of 1,430 | F 2.8 |
| Α1 in the summary: 23–31 of 162 days | V Α1 |
| Degree-days +0.05 % / +0.02 % / +4.3 % and 99 hours | S2; F 2.6 |
| Figure 10 values 82.6 / 39.5 / 74.4 % as «πλήρεις ώρες» | S3 table Δ |

### Not confirmed

**3.1 — Filter inconsistency.** The following greenhouse numbers come from the unchanged scripts over the whole period, including the weeks without crop. F 2.1 says: «Neither script nor report excludes or mentions them». The notes contain in-crop values only for humidity deficit, temperature and the 1.8 kPa threshold.

| Where in the report | Numbers | State |
|---|---|---|
| Figure 10, card Δ4 | 82.6 / 39.5 % | whole period |
| Table, 15–25 °C row | 3.6 / 3.9 % | whole period |
| Table, degree-days row | +0.05 / +0.02 % | whole period |
| Table, daily humidity deficit row | −12.7 / −18.1 % | whole period |
| Table, last row | 0.8 / 0.4 % | whole period |
| Card Δ12 | soil medians and percentiles | whole period |
| Table, signed mean row | +0.001 / +0.002 kPa | whole period |

The neighbouring temperature row (0.55 / 0.58) is in crop, so two adjacent rows use different periods without saying so.
Unaffected: wet hours, wet periods and the wet-period temperature difference (F 2.1 and §5).
Suggested: add «(όλη η περίοδος, μαζί με τις εβδομάδες χωρίς καλλιέργεια)» to each of these rows, or recompute them in crop.

**3.2 — 95th percentile on 15 periods.** «Σε 1 στις 20 περιόδους ξεπέρασε τους 5,7 · 6,0 · 4,5 °C»
- The statistic uses only wet periods of at least 3 hours (script lines 130–142). The row does not say so.
- For the open field it rests on 15 periods (F 4.3). A 95th percentile of 15 values is essentially the largest one, so «1 στις 20» has no meaning there.

Suggested: «(υγρές περίοδοι τουλάχιστον 3 ωρών)» and, for the open field, «η μεγαλύτερη διαφορά σε 15 περιόδους ήταν περίπου 4,5 °C».

**3.3 — Card Δ4 title.** A share of hours is described as a share of messages. See Part 1, Δ4.

**3.4 — Card Δ12.** «έφτασε και τις 7,5» presents a 95th percentile as a maximum. See Part 1, Δ12.

**3.5 — Daily humidity deficit.** «Θα έβγαινε 12,7 % χαμηλότερη…»
The figure is the median of the daily deviations, over days with at least 20 hours (script lines 93–96).
Suggested: «Στη μέση ημέρα θα έβγαινε 12,7 % χαμηλότερη…».

**3.6 — Degree-days.** «όλη η διαφορά προέρχεται από 99 ώρες»
It is 96.1 of 97.6 degree-days (F 2.6). On hours with samples the difference is +0.07 %. F adds that the gaps fall in the hottest hours, so part of the credit is real heat.
Suggested: «σχεδόν όλη».

### Not in the notes

- Figure 11 caption: «ένα συνηθισμένο μεσημέρι το VPD είναι 1 έως 2 kPa». No source found — NOT VERIFIABLE.
- Section 7 does not carry two limits that the notes establish: the open-field counts change with the minute of the run (F 2.2), and substrate validity for the salinity rows (F 2.11).
