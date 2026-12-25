# A · Audit of `custom_html_files/configuration.html` (field configuration form)

Read-only audit, 2026-12-25. The whole file was read (3292 lines). Line numbers refer to the working-tree copy.
"VERIFIED" = seen in the code of this file. "INFERRED" = a consequence I deduce but that depends on code outside this file (kernel, sync analysis, createField, dashboard).

Page title: «Παραμετροποίηση Εγκατάστασης» (L6, L284). No `<form>` element, no `required` attribute anywhere (grep: 0 hits), no tabs, no wizard, no progress indicator.

---

## 1. SECTION MAP (on-screen order)

Layout skeleton (VERIFIED): `.wrap` max-width 1120 px (L144) → top bar → banner → `.row` (2 equal columns, L36; 1 column under 920 px, L37) holding two cards → second `.row` holding ONE card.

| # | Title (verbatim) | Lines | Shown when |
|---|---|---|---|
| 0 | Top bar «Παραμετροποίηση Εγκατάστασης» + button «Αρχική» | 283-286 | always |
| 0b | Banner `#banner` (messages) | 288 | only when a message exists; hidden again on every incoming data packet once loaded (L2918) |
| 1 | Card «Τοποθεσία» (map 360 px, «Καθαρισμός σημείου», «Συντεταγμένες») | 291-301 | always; LEFT column |
| 2 | Card «Βασικά στοιχεία καλλιέργειας» — contains EVERYTHING below (2.1–2.12) | 303-624 | always; RIGHT column |
| 2.1 | «Καλλιέργειες στο χωράφι» → crop cards «Καλλιέργεια» + «+ Προσθήκη καλλιέργειας» | 307-313; card template 1392-1466 | always. Inside each card: |
| 2.1a | «Κατηγορία καλλιέργειας», «Είδος Καλλιέργειας» | 1398-1407 | always |
| 2.1b | proxy note (crop the kernel does not know) | 1408, 1482-1492 | only for 11 proxy crops (L847-866) |
| 2.1c | «Έκταση αυτής της καλλιέργειας (m²)», «Δέντρα / φυτά αυτής της καλλιέργειας» | 1410-1421 | always |
| 2.1d | per-crop drip geometry (3 inputs) + note | 1423-1440 | only if field-level «Μέθοδος ποτίσματος» = `dripIrrigation` (L1554-1559) — a field asked LATER on the page |
| 2.1e | «Ημερομηνίες σταδίων της καλλιέργειας» (one date) | 1442-1453, 1587-1678 | if the crop has a season-opener key (all 12 categories do, L906-919) |
| 2.1f | «Έτος φύτευσης», «Τελευταίο κλάδεμα / ράβδισμα» | 1455-1465 | only perennial categories (L1584-1585, L1614) |
| 2.2 | «Ζώνες άρδευσης (προαιρετικό)» + «+ Προσθήκη ζώνης» | 314-322; render 2175-2213 | always; sensor checkboxes appear only after the kernel has written `soil_sensors` (L2189) |
| 2.3 | (hidden legacy selects «Κατηγορία καλλιέργειας (legacy)», «Τύπος / Ποικιλία») | 325-332 | never (display:none) |
| 2.4 | «Τύπος εδάφους» · «Μέθοδος ποτίσματος» · «Ποιότητα νερού» | 335-351 | always |
| 2.5 | «Πέτρες / χαλίκι στο έδαφος (%)» | 355-361 | always |
| 2.6 | «Καλυμμένη καλλιέργεια (θερμοκήπιο)» · «Υδρόμετρο συνδεδεμένο στον ελεγκτή» · «Διαπερατότητα καλύμματος στο φως (%)» · «Ο αισθητήρας φωτός είναι ΜΕΣΑ στο θερμοκήπιο;» | 363-396 | first two always; last two only when covered = Ναι (COVER_GATES L1824-1825) |
| 2.7 | Sub-title «Ιστορικό αγρού & πληγές (προαιρετικό — ακριβέστερες προβλέψεις εδαφογενών ασθενειών)» | 400 | hidden when no host-gated question is visible (L1894-1895) |
| 2.7a | 4 history selects, «Έτη με ευπαθή καλλιέργεια στην 5ετία», «Νηματώδεις (3ετία);», «Ηλιοαπολύμανση τελευταίου 12μήνου;», «Ανθεκτική ποικιλία/υποκείμενο σε νηματώδεις;», «Καρκινώματα στα δέντρα (ελιά);» | 402-478 | each only if a crop on the field is a host (HOST_GATES L1852-1865) |
| 2.7b | «Τελευταίο κλάδεμα / ράβδισμα» (field level) | 481-485 | never (display:none, never re-shown — grep `fld_wound_pruning` only L481) |
| 2.7c | «Πρόσφατο χαλάζι», «Πρόσφατος παγετός» | 486-495 | only when NOT covered (L1814, L1823). NOTE: when the sub-title 2.7 is hidden these two remain, with no heading |
| 2.8 | «Συνολική έκταση αγρού (m²)» · «Σύνολο δέντρων / φυτών» | 498-510 | always |
| 2.9 | mixed-crop depth warning; «Αισθητήρας απόφασης εδάφους»; «Αισθητήρες εδάφους σε»; «Ποια θύρα του αισθητήρα είναι στο έδαφος»; «Βάθος Αισθητήρα (Βαθύ) (cm)»; «Βάθος Αισθητήρα (Ρηχό) (cm)»; «Υψόμετρο (m από τη θάλασσα)» | 512-554 | warning: >1 crop (L1900-1907); decision sensor: ≥2 probes at same depth in kernel list (L2227); port: only «Ένα βάθος» (L2247); deep depth: only «Δύο βάθη» (L2246) |
| 2.10 | Collapsed `<details>` «Αλατότητα νερού — αν έχεις ανάλυση» | 556-582 | closed by default |
| 2.11 | Collapsed `<details>` «Λεπτομέρειες άρδευσης — για ακριβέστερη δόση» | 584-623 | closed by default |
| 3 | Card «Κατάσταση»: «Τελευταία ειδοποίηση» + button «Καταχώριση» | 629-639 | always; alone in a 2-column row (half width) |
| M1 | Modal «Επιβεβαίωση αλλαγών» (Άκυρο / OK) | 645-660 | on every press of «Καταχώριση» that passes the gates |
| M2 | Modal «Αποτέλεσμα» | 662-670 | when a `validation` variable newer than the save arrives (L2904-2906) |

---

## 2. FIELD INVENTORY

Legend "Empty → save?": **BLOCK** = form refuses to save; **WARN** = a line in the confirmation modal, user can still press OK; **—** = nothing.
The only content rule that BLOCKS is the coir/covered consistency (L3013-3017). Every other check is a warning — stated explicitly at L3018-3019 and L3106-3108.

### 2.A Location (card «Τοποθεσία»)
| Stored key | Label | Control | Default | Empty → save? | Bounds | Depends / notes |
|---|---|---|---|---|---|---|
| `latitude`,`longitude` inside `configuration` (L2393-2394) + separate variable `location` (L2458-2465) | «Συντεταγμένες» | text «lat, lng» + map click (L1213) | empty; map centred on Greece zoom 6 (L1190) | **WARN** «Λείπουν οι συντεταγμένες — ο αγρός δεν λαμβάνει σωστά δεδομένα καιρού.» (L3149). If empty, previous `latitude/longitude` kept (L2393-2394) and NO `location` variable sent | none: `parseCoordinates` accepts any two finite numbers (L1168-1173) — no lat/lng range, no swapped-order check, no "inside Greece" check | kernel falls back silently to 35.0° (comment L2391-2392) |

### 2.B Per crop (repeating card; class names, stored inside `configuration.crops[]`)
| Stored key | Label | Control / options | Default | Empty → save? | Bounds | Notes |
|---|---|---|---|---|---|---|
| `cultivation_type_general` | «Κατηγορία καλλιέργειας» | select, 12 values: olive, vineCrops, cerealCrops, vegetableCrops, citrusFruits, stoneFruits, pomeFruits, subTropicalFruits, nutCrops, industrialCrops, specialtyMediterranean, ornamentalCrops (L718-731) | **first option = `olive`** (L1477) — no «— επιλέξτε —» | cannot be empty | — | changing it wipes periods, year, pruning (L1718-1731) |
| `cultivation_type` (+ `cultivation_variety` when mapped, L2023-2025) | «Είδος Καλλιέργειας» | select, 69 types (L732-838); 11 are mapped to a kernel proxy (L847-852) | **first option of the category** (e.g. `koroneiki`) (L1577) | WARN only if empty «δεν έχει είδος — θα αγνοηθεί» (L3095-3099) — practically unreachable | — | drives host gates, density range, opener key |
| `id` | (not shown) | built `gen:type:index` (L1246-1250, L1997) | — | — | — | id changes if crop order changes → zone links by id break (INFERRED from L2161-2166) |
| `area_m2` | «Έκταση αυτής της καλλιέργειας (m²)» | number | empty | — ; WARN if >1 crop and none has area (L3202-3206); WARN if sum ≠ field area ±2 % (L3199-3201) | none enforced | |
| `plants` | «Δέντρα / φυτά αυτής της καλλιέργειας» | number | empty | — ; density WARN outside ½×–2× typical range (L3173-3189) | — | auto-sums into `total_plants` (L1936-1972) |
| `irrig_emitter_spacing_m` | «Απόσταση σταλακτήρων πάνω στο λάστιχο (m)» | text decimal | empty | — | saved only if >0 (L2045); **no unit guard** (the cm→m guard applies only to the field-level ids, L2530-2542) | shown only for drip |
| `irrig_row_spacing_m` | «Απόσταση μεταξύ των λάστιχων (m)» | text decimal | empty | — | >0 | idem |
| `irrig_emitter_lph` | «Παροχή σταλακτήρα (L/h)» | text decimal | empty | — | >0 | idem |
| `periods[<openerKey>].start` (+ `.end` = start+14 d, generated, L942-950, L2010-2012) | row name = opener label («Ημερομηνία σποράς» / «Ημερομηνία μεταφύτευσης» / «Ημερομηνία έναρξης ληθάργου» / «Ημερομηνία έναρξης άνθησης», L931-937), input label «Ημερομηνία» | date | empty | **WARN** «…δεν έχει ημερομηνία έναρξης (φύτευση ή μεταφύτευση)…» (L3122-3135) | none (future date, 5-year-old date all accepted) | see §4 |
| `plantation_year` | «Έτος φύτευσης» | number min 1900 max 2100 (attributes only, not enforced) | empty | — | none enforced (L2018-2019, L2027) | perennials only |
| `wound_pruning_date` (crop) and field-level `wound_pruning_date` = latest of crops (L2369) | «Τελευταίο κλάδεμα / ράβδισμα» | date | empty | — | — | perennials only |
| `last_pesticide_key`, `last_pesticide_date` | (no control exists) | the template has no `.crop_pesticide` element (L1392-1466); code still reads it (L1496-1497, L2036-2037, L2048-2049) | — | — | — | dead code: `PESTICIDES`, `PEST_INFO`, `refreshPestInfo` (L1041-1094, L1680-1707). Comment L2776: spray is declared from the dashboard |

### 2.C Zones (inside `configuration.irrigation_zones[]`, shape `{n, s:[ids], c:[[cropId, m²]]}`, L2160-2167)
| Key | Label | Control | Empty → save? | Bounds |
|---|---|---|---|---|
| `n` | placeholder «Όνομα ζώνης (π.χ. Γκαζόν βόρειο)» | text max 40 | zone without name or without crop is silently NOT saved (L2166) + WARN (L3072-3076) | max 20 zones (L2172) |
| `s` | «Αισθητήρες εδάφους της ζώνης» | checkboxes from kernel variable `soil_sensors` | — (zone falls back to field average, text L2189) | max 10 (L2163) |
| `c` | «Καλλιέργειες της ζώνης και m² μέσα στη ζώνη» | checkbox + text m² per crop | WARN if a crop is in ≥2 zones without m² (L3078-3082) | m² >0 or omitted |

### 2.D Field level (static controls; key = stored key in `configuration`)
| Stored key | Label | Control / options | Default on screen | Empty → save? | Bounds / guards | Notes |
|---|---|---|---|---|---|---|
| `soil_type` (group of 5) + `soil_texture_class` (exact, 14) (L2341-2345) | «Τύπος εδάφους» | select: «— επιλέξτε —» + sand, loamy_sand, sandy_loam, loam, silt_loam, silt, sandy_clay_loam, clay_loam, silty_clay_loam, sandy_clay, silty_clay, clay, calcareous_clay, coir (L1003-1019) | empty | **WARN** (L3137-3140); previous value kept if empty (`_keepPrev`) | **BLOCK** only for `coir` with covered ≠ Ναι (L3013-3017); coir option disabled until covered = Ναι (L1834-1835) | hint shows «ομάδα πυρήνα: …» (L2507) |
| `irrigation_system` | «Μέθοδος ποτίσματος» | select: «— επιλέξτε —», dripIrrigation, microSprayers, centerPivot, stationarySprinklers, floodIrrigation (L1063-1069) | empty | **WARN** (L3141-3144); keepPrev | — | gates per-crop drip fields; default wetted % placeholder |
| `water_quality` | «Ποιότητα νερού» | select: «— επιλέξτε —», excellent, good, marginal, poor (L1070) | empty | **WARN** (L3145-3148); keepPrev | — | no cross-check with measured `water_ecw_dsm` |
| `stone_fraction_pct` | «Πέτρες / χαλίκι στο έδαφος (%)» | number 0–70 | empty (= 0 %) | — ; key deleted if empty (L2425) | silently clamped 0–70 (L2384-2385) | |
| `covered_cultivation` (boolean) | «Καλυμμένη καλλιέργεια (θερμοκήπιο)» | select false/true | **«Όχι — υπαίθρια»** | cannot be empty; ALWAYS written (L2347) | — | gates hail/frost, cover fields, coir |
| `has_water_meter` (boolean) | «Υδρόμετρο συνδεδεμένο στον ελεγκτή» | select false/true | **«Όχι»** | ALWAYS written (L2348) | — | asked even when the field has no controller |
| `cover_transmissivity` (fraction 0.2–1) | «Διαπερατότητα καλύμματος στο φως (%)» | number 20–100 | empty (= 65 %) | — ; deleted if empty (L2426) | silently clamped (L2386-2387) | covered only |
| `cover_light_sensor_inside` (true or absent) | «Ο αισθητήρας φωτός είναι ΜΕΣΑ στο θερμοκήπιο;» | select false/true | «Όχι — έξω» | — (L2427) | — | covered only |
| `hist_verticillium`, `hist_phytophthora`, `hist_sclerotinia`, `hist_rhizoctonia` | «Βερτισιλλίωση (αδρομύκωση) στο παρελθόν;» etc. | select: ''=Άγνωστο, no, 0, 1, 3, 7 (L405-423) | Άγνωστο | — | — | host-gated; key deleted if no host (L2440-2446) |
| `susceptible_years_5yr` | «Έτη με ευπαθή καλλιέργεια στην 5ετία» | select '',0–5 | Άγνωστο | — | — | host-gated |
| `nem_found_3yr` | «Νηματώδεις (3ετία);» | '', yes, no | Άγνωστο | — | — | host-gated |
| `nem_solarization_12mo` | «Ηλιοαπολύμανση τελευταίου 12μήνου;» | '', false, true | Δεν γνωρίζω | — | — | host-gated |
| `nem_resistant_cultivar` | «Ανθεκτική ποικιλία/υποκείμενο σε νηματώδεις;» | '', false, true | Δεν γνωρίζω | — | — | host-gated |
| `knot_observations` | «Καρκινώματα στα δέντρα (ελιά);» | '', scattered, heavy | «Καθόλου / Άγνωστο» (two answers merged) | — | — | koroneiki only |
| `wound_hail_date` | «Πρόσφατο χαλάζι» | date | empty | — | none | open field only |
| `wound_frost_date` | «Πρόσφατος παγετός» | date | empty | — | none | open field only |
| `area` | «Συνολική έκταση αγρού (m²)» | number | empty | **WARN** «Λείπει η συνολική έκταση — χωρίς αυτήν δεν υπολογίζεται καθόλου άρδευση.» (L3034-3038); keepPrev | WARN if <100 (L3194-3196). BUG: a typed `0` or negative is SAVED (numOrNull → 0, `_keepPrev` keeps only null/''; L2258-2263, L2373) while the modal says the old value will be kept (L3035) | |
| `total_plants` | «Σύνολο δέντρων / φυτών» | number; becomes read-only sum when all crops declare plants (L1944-1953) | empty | — ; written null if empty (L2374, not keepPrev) | — | duplicate of per-crop `plants` |
| `soil_ref_device` | «Αισθητήρας απόφασης εδάφους» | select from kernel list | «Δεν έχει δηλωθεί — μέσος όρος όλων» | — | — | visible only with ≥2 probes at same depth |
| `soil_depth_count` (1/2) | «Αισθητήρες εδάφους σε» | select 2 / 1 | **«Δύο βάθη»** | ALWAYS written, default 2 (L2376) | — | |
| `soil_depth_port` (1/2/3) | «Ποια θύρα του αισθητήρα είναι στο έδαφος» | select | Θύρα 1 | ALWAYS written (L2377) | — | only with «Ένα βάθος» |
| `sensor_deep_depth_cm` | «Βάθος Αισθητήρα (Βαθύ) (cm)» | number | empty | — ; null overwrites old value (L2375) | only WARN if deep ≤ shallow (L3086-3092); no range | |
| `sensorShallow_depth_cm` | «Βάθος Αισθητήρα (Ρηχό) (cm)» / «Βάθος αισθητήρα (cm)» | number | empty | — ; null overwrites (L2378) | none | **no warning when both depths are empty** |
| `elevation_m` and duplicate `elevation` | «Υψόμετρο (m από τη θάλασσα)» | number | empty | — **no warning when empty** (only for non-numeric, L3039-3043); keepPrev | none | kernel silently uses 100 m (comment L2391-2392) |
| `water_ecw_dsm` | «EC νερού άρδευσης / έκπλυσης (dS/m) — αυτή μπαίνει στον υπολογισμό έκπλυσης» | text decimal | empty | — | unit guard: 50–15000 → offers ÷1000; <0.05 and 15–50 warn (L2530-2563) | inside collapsed details |
| `water_ecw_measured_on` | «Ημερομηνία μέτρησης» | date | empty | — | — | |
| `fert_ecw_dsm` | «EC μείγματος λίπανσης στον σταλάκτη (dS/m)» | text decimal | empty | — | same guards | |
| `fert_ecw_measured_on` | «Ημερομηνία μέτρησης» | date | empty | — | — | |
| `irrig_emitter_lph` | «Παροχή σταλάκτη (L/h)» | text decimal | empty | WARN only for tree/vine categories when any of the three is missing (L3155-3169) | none | collapsed details |
| `irrig_emitter_spacing_m` | «Απόσταση σταλακτήρων (m)» | text decimal | empty | idem | guard >12 → offers ÷100 (L2537-2539) | |
| `irrig_row_spacing_m` | «Απόσταση γραμμών (m)» | text decimal | empty | idem | guard >12 (L2540-2542) | |
| `irrig_fw_fraction` | «Βρεχόμενο ποσοστό επιφάνειας (%)» | number 1–100 | empty; placeholder «τυπικά 30/60/100» by method (L2499-2503) | — | silently clamped 5–100 % (L2401-2402) | |
| `irrig_efficiency_measured` | «Μετρημένη απόδοση δικτύου (%)» | number 30–100 | empty | — | <30 → not saved + warning (L2403-2404, L2544-2547) | |
| `irrig_application_rate_mm_h` | «Υπολογιζόμενος ρυθμός (mm/h)» | read-only, = L/h ÷ (m × m) (L2484-2490) | — | — | — | computed |

Non-numeric text in any numeric field → WARN «δεν είναι έγκυρος αριθμός — το πεδίο θα αποθηκευτεί ΚΕΝΟ» (L3050-3066).

### Counts (VERIFIED by enumeration)
- Field-level user-fillable inputs: **37** (1 location + 36 in the big card), plus 1 read-only computed, 1 permanently hidden legacy date, 2 hidden legacy selects.
- Per crop: **10** inputs (2 selects, area, plants, 3 drip, 1 date, year, pruning).
- Per zone: name + N sensor checkboxes + (checkbox + m²) per crop.
- A single-crop field without zones therefore exposes up to **47** inputs (fewer when gates hide some).
- Inputs whose emptiness BLOCKS saving: **0**. One consistency BLOCK (coir needs covered). Warn-only "important" items: **7** (coordinates, total area, soil type, irrigation method, water quality, season-opener date per crop, drip data for tree/vine crops).
- Critical items with NO warning at all when empty: elevation, sensor depths, crop area in single-crop fields, plant count, planting year.

---

## 3. SAVE PATH

1. Press «Καταχώριση» (L2967). Gates, in order:
   - corrupt stored JSON → BLOCK (L2971-2974);
   - data loaded but form never hydrated and no crop rows → re-hydrate, BLOCK this press (L2982-2991);
   - not loaded yet → BLOCK «φορτώνονται ακόμη» (L3007-3010); after the 15 s timeout (L2295-2306) a first press arms `confirmNewField` (L3003-3006), a second press seeds an **olive / koroneiki** crop row if none exists and returns (L2993-3002), a third press continues;
   - coir without covered → BLOCK (L3013-3017).
2. All other checks collect `msgs` and are shown as a bulleted list inside the confirmation modal with the closing sentence «Μπορείτε να συνεχίσετε — αλλά συμπληρώστε τα το συντομότερο.» (L3209-3218). **A partially filled — even essentially empty — form can be saved** by pressing OK.
3. OK → `saveNow()` → `buildPayload()` (L2308-2470):
   - `configurationObj = Object.assign({}, prevConf, {...})` (L2331): MERGE over the stored object, **no whitelist** — unknown keys from the previous configuration survive (e.g. `automatic_irrigation`, `manual_low/high_threshold`, `sensor_depths_cm`, L2318-2321).
   - Version marker: `version: 4` (L2336) — the comment says the receiving analysis uses it to reject a bare default olive from older cached forms.
   - Keys written: `version, crops, irrigation_zones, soil_type, soil_texture_class, irrigation_system, covered_cultivation, has_water_meter, hist_verticillium, hist_phytophthora, hist_sclerotinia, hist_rhizoctonia, susceptible_years_5yr, nem_found_3yr, nem_solarization_12mo, nem_resistant_cultivar, knot_observations, wound_pruning_date, wound_hail_date, wound_frost_date, water_quality, area, total_plants, sensor_deep_depth_cm, soil_depth_count, soil_depth_port, sensorShallow_depth_cm, soil_ref_device, stone_fraction_pct, cover_transmissivity, cover_light_sensor_inside, elevation_m, latitude, longitude, elevation, irrig_emitter_lph, irrig_emitter_spacing_m, irrig_row_spacing_m, irrig_fw_fraction, irrig_efficiency_measured, irrig_application_rate_mm_h, water_ecw_dsm, water_ecw_measured_on, fert_ecw_dsm, fert_ecw_measured_on` (L2336-2412).
   - Transformations: soil class → group (L2341); % → fraction for transmissivity, wetted area, efficiency; clamps (see table); `end` = start + 14 days; proxy crop mapping with real choice in `cultivation_variety`; Greek decimal comma accepted (L2475-2479).
   - "Keep previous when empty" applies ONLY to: `soil_type`, `soil_texture_class`, `irrigation_system`, `water_quality`, `area`, `elevation_m`, `elevation`, `latitude/longitude`, and `soil_ref_device` when hidden. Everything else is overwritten with null when the box is empty.
   - Deletions: `stone_fraction_pct`, `cover_transmissivity` when null, `cover_light_sensor_inside` unless true (L2425-2427); dead keys `supply_flow_rate, water_hardness_dh, water_ph, variety_key, plants` (L2433-2434); every host-gated key whose host is no longer on the field (L2440-2446).
   - Safety net: empty `crops` → previous crops kept (L2448-2451).
4. Variables sent (L2453-2469): **`configuration`** (`value` = JSON string) and, only when coordinates parse, **`location`** (`value:'coords'`, `location:{lat,lng}`). Both get `time` = now (ISO, UTC). No device id — relies on TagoIO autofill (L2933-2942). No legacy variables are written any more.
5. After sending: banner «Στάλθηκαν τα δεδομένα ρύθμισης.»; the form waits for a `validation` variable newer than the save and shows it in modal «Αποτέλεσμα» (L2896-2908). If the analysis never answers, the user gets no result and no timeout message (VERIFIED: no timer on `waitingValidationSince`).
6. First open of a NEW field (VERIFIED in this file): banner «Δεν έχει γίνει παραμετροποίηση της εγκατάστασης!» (L2913); **no crop row is shown** (seeding removed, L2279-2286); selects soil/irrigation/water show «— επιλέξτε —»; covered = Όχι, water meter = Όχι, depths = Δύο βάθη by default; the user must wait 15 s and press «Καταχώριση» three times plus OK (step 1). INFERRED: if createField pre-writes a `configuration`, this path is skipped.
7. Data NOT preserved across open → save (VERIFIED):
   - **Per-crop drip geometry is lost.** Hydration passes only `id, cultivation_type_general, cultivation_type, periods, plantation_year, wound_pruning_date, area_m2, plants` to `addCropRow` (L2762-2777); the card reads `crop.irrig_emitter_spacing_m` etc. (L1546-1548) which are therefore undefined → boxes appear empty → next save writes crops without them (crops are rebuilt from the DOM, L1992-2051, not merged).
   - Any other key inside a crop object (e.g. `last_pesticide_key/date` if another component writes them there — INFERRED) is dropped for the same reason.
   - Period keys other than the single opener are dropped on save (only `.p_start` inputs present are read, L2000-2016).
8. No check of the serialized length, although the comment states the sync analysis has a hard 1900-character limit on the `configuration` tag (L2419-2421). INFERRED: several crops + zones can exceed it without the user knowing.

---

## 4. GROWTH STAGE / PERIODS

- The stage is **not typed and not shown**. The form's own comment (L883-899) states the kernel derives the stage from growing degree-days and that the declared periods were ignored except ONE date that opens the season.
- The user therefore declares exactly one date per crop, format `YYYY-MM-DD` from an `<input type="date">` (L1662). Which event it is depends on category (L906-923): cereals → «Ημερομηνία σποράς»; vegetables → «Ημερομηνία μεταφύτευσης» (garlic, faba bean → σποράς); **vines → «Ημερομηνία μεταφύτευσης»**; olive, stone fruits, nuts → «Ημερομηνία έναρξης ληθάργου»; pome, citrus, subtropical, industrial, specialty, ornamental → «Ημερομηνία έναρξης άνθησης».
- Stored as `crops[i].periods[key] = {start, end}` with `end` = start + 14 days generated by the form (L942-950) because the kernel's `isNowInPeriod` needs both (comment L1640-1652).
- Planting: annuals use the opener date; perennials have «Έτος φύτευσης» (`plantation_year`, year only). Seedling age at transplant is not asked (acknowledged gap, L929-930).
- No season/year field, no end-of-crop / harvest / removal date, no "field is empty now" state.
- **No reminder to re-confirm** (VERIFIED: no code compares the date with today). For perennials the opener is an annual event, so the stored date silently becomes last year's; nothing asks for a new one. Future dates are accepted.
- Missing date → warning only (L3122-3135); its text says «(φύτευση ή μεταφύτευση)» even when the field asked is dormancy or flowering.
- Under the date: «Η ημερομηνία αυτή αγκυρώνει τον μετρητή βαθμοημερών. Αν την αφήσεις κενή, το σύστημα χρησιμοποιεί την τυπική ημερομηνία της καλλιέργειας.» (L1449-1452) — tells the user it is optional, while the save warning says the opposite.

---

## 5. UX PROBLEMS (all VERIFIED unless marked)

**Structure and order**
1. One card titled «Βασικά στοιχεία καλλιέργειας» (L304) holds 36 of the 37 field-level inputs: crops, zones, soil, water, greenhouse, disease history, damage dates, area, sensors, elevation, salinity, irrigation network. There are no section headings except «Ιστορικό αγρού & πληγές» (L400).
2. Two equal columns (L36, L290): the left one has a 360 px map, the right one the whole long card. On desktop the left column is empty below the map while every 3-column grid (L67-69) is squeezed into ~520 px, i.e. ~160 px per input with two-line labels.
3. Order does not follow how a person describes a field: crops → zones → soil → irrigation method → water → stones → greenhouse → water meter → history → hail/frost → **total area** → sensors → **elevation** → salinity → irrigation details.
   - Total area and plant count (L498-510) come ~20 questions after the per-crop area and plants (L1410-1421) to which they are tied; the hint says «Ή δηλώστε τα φυτά ανά καλλιέργεια παραπάνω» (L507).
   - Elevation (L549-553) sits in the sensor-depth row, a full page away from the map and coordinates.
   - «Καλυμμένη καλλιέργεια» (L365) is asked after soil type, but it decides whether the soil option «Υπόστρωμα κοκοφοίνικα» can be chosen at all (L1834-1835).
   - «Μέθοδος ποτίσματος» (L342) is asked after the crop cards, but it decides whether three inputs appear inside each crop card above (L1554-1559).
   - Zones (L314-322) are asked second, before soil and irrigation, and need a sensor list that exists only «μετά τον επόμενο ωριαίο υπολογισμό» (L2189) — impossible on first setup.
   - The water meter question (L374-381) sits between two greenhouse questions.
   - Hail and frost dates (L486-495) can appear with no heading when the history sub-title is hidden (L1894-1895).
4. «Καταχώριση» is at the very bottom inside a card called «Κατάσταση» (L630-638); nothing is sticky.

**Duplicated questions**
5. Irrigation network asked twice: per crop (L1425-1434) and per field in a collapsed block (L592-601), with different wording for the same thing («Απόσταση μεταξύ των λάστιχων» vs «Απόσταση γραμμών»; «σταλακτήρα» vs «σταλάκτη»).
6. The warning "tree crop without dripper data" checks only the field-level boxes (L3160-3162); a user who filled the per-crop boxes still gets it.
7. Area and plants: per crop and per field. Water: class «Ποιότητα νερού» (L347) and measured EC in a collapsed block (L568); no consistency check between them.
8. Pruning date exists per crop (L1461) and as a hidden field-level input that is still hydrated and used as fallback (L481, L2369, L2792).

**Silent defaults that look like answers**
9. A new crop row is pre-set to Ελιά / Κορωνέικη (L1477, L1577); the new-field path seeds the same (L2999). Nothing marks it as unconfirmed.
10. `covered_cultivation=false`, `has_water_meter=false`, `soil_depth_count=2`, `soil_depth_port=1` are written on every save even if never touched (L2347-2348, L2376-2377) — the same pattern the form already fixed for solarization (comment L450-452).
11. «Καθόλου / Άγνωστο» is one option for olive knot (L472).

**Guidance, wording, jargon**
12. Heading «Ημερομηνίες σταδίων της καλλιέργειας» (plural, L1446) over a single date whose row name already says "Ημερομηνία…" and whose input label is again «Ημερομηνία» (L1661).
13. Dates the grower cannot know: «Ημερομηνία έναρξης ληθάργου» for olive/stone/nut, «Ημερομηνία έναρξης άνθησης» for citrus; «Ημερομηνία μεταφύτευσης» for an established vineyard (L909).
14. Developer language shown to the user: «ομάδα πυρήνα: …» (L2507); «ο πυρήνας δεν έχει ακόμη καμπύλες Kc…» (L1635); «Ο πυρήνας δεν έχει ακόμη καμπύλες για τα στάδια…» (L1622); «μετρητή βαθμοημερών» (L1450); «Θύρα 1 / Θύρα 2», «Dragino SE0X / LSE02», «LSE01» (L535-539).
15. Things most growers cannot answer without help: cover light transmissivity %, wetted surface %, network efficiency %, EC of fertiliser mix at the dripper, soil texture among 13 USDA classes, stone % by volume, which sensor port is in the soil.
16. The word "ζώνες" is used for two different things: the message «Το άθροισμα των ζωνών είναι … m²» (L3200) refers to crop areas, while «Ζώνες άρδευσης» (L316) are something else.
17. Every save shows «Είστε σίγουρος…; Η λογική που δουλεύει ο αλγόριθμος ενδέχεται να τροποποιηθεί!» (L649-650) — alarming and not informative; the actual missing items are a bulleted list below it.
18. No completeness indicator, no "required" marks, no summary of what is still missing before pressing save; the list of gaps appears only inside the modal and ends with "you can continue".
19. Banners are erased by the next incoming data packet (L2918), including «Μη έγκυρες συντεταγμένες» (L1228) and «Στάλθηκαν τα δεδομένα ρύθμισης.» (L2945).
20. New field: 15 s wait and three presses of the same button with three different banners (L2992-3010).
21. Important inputs hidden inside collapsed `<details>` (L556, L584) although the form itself warns that without dripper data no irrigation duration is shown (L3164-3167).
22. Leftovers: class `pill` has no CSS (L633; grep 0); `toPeriodString` unused (L1163); pesticide code without controls (see 2.B); title says «Εγκατάστασης» but every question assumes a crop field.

**Mobile (from CSS)**
23. Under 920 px everything becomes one column (L37, L70, L134) — a single scroll of ~45 inputs.
24. The per-crop drip grid keeps 3 columns and the year/pruning grid keeps 2 columns on phones: inline `grid-template-columns` (L1423, L1455) and the mobile override names only `.cropZoneGrid, .cropSprayGrid` (L274).
25. Modals are positioned absolutely near the save button (L97-101, L2625-2634) because of the TagoIO iframe; the map is a fixed 360 px (L81), which traps scroll gestures on a phone (INFERRED).

---

## 6. NOT ASKED AT ALL (searched the file; only true absences)

Present, so NOT in this list: emitter flow, emitter spacing, line spacing, measured water EC, planting year (tree age), plant count, stones, elevation, greenhouse yes/no.

- **Type of installation** (crop field / greenhouse is the only distinction; hotel garden, lawn, weather-station-only site have no option — grep for ξενοδοχ/σταθμ/site_type: none). A station-only site still has to carry a crop.
- **Current growth stage as seen by the grower**, or any periodic confirmation of it; end of crop / harvest / removal date; "no crop at the moment" state; seedling age at transplant (L929-930).
- **Plant spacing / tree spacing and row spacing of the PLANTS** (only irrigation-line spacing; density is inferred from area ÷ plants).
- Emitters per plant / number of lines per row; supply flow or pump capacity (`supply_flow_rate` is deliberately deleted, L2433); operating pressure; usual irrigation schedule or shift duration; which valve waters which zone (zones are "phase 1, without valves", L314).
- Water source (borehole, network, reservoir, reclaimed); water pH (`water_ph` deleted, L2433).
- Soil: effective depth / root depth, organic matter, measured field capacity and wilting point, soil-lab salinity, mulch or ground cover.
- Canopy size / ground cover %, training system, rootstock (only inside the nematode-resistance question, L460), organic or conventional management, target yield.
- Slope and aspect.
- Greenhouse details: cover material/type, heating, ventilation, misting/fogging, shading screen; whether the temperature-humidity station is inside the cover (only the light sensor is asked, L389).
- Sensor placement: distance of the soil probe from the dripper, which crop each probe stands in (only indirectly through zones), leaf-wetness sensor position.
- Substrate details for coir (slab volume, target drainage).
- Field name, owner/contact, notification preferences (possibly handled elsewhere — not in this file).
