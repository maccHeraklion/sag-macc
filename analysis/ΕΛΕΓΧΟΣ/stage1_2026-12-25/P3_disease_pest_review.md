# P3 — Plant-protection side of the kernel: correctness review

File: `analysis/runPerTich.js`, v50.204 (line numbers of that version). Read-only; nothing in the repo or in TagoIO was touched.
Numeric demonstrations: functions sliced by line number out of the kernel and run with node in
(πρόχειρος φάκελος εργασίας, εκτός αποθετηρίου) (output: `demo_out.txt` in the same folder).

Confidence: **CERTAIN** = shown by reading or running the code · **LIKELY** · **SUSPECTED**.
Severity = effect on what the farmer decides.
I had no access to live data: where an issue depends on how a field is configured, that is stated.

---

## A. Issues, most severe first

### A1. Olive knot model is zero outside 20–25 °C — it cannot alert in the rainy season · CERTAIN · high
- **Where:** `_computeBacterialER`, 9818–9863 (temperature factor 9831–9837).
- **What the code does:** takes `T_optimal_C: [20, 25]` as hard limits with a triangle peaking at 22,5 °C; `f_T < 0.05 → return 0`. The profile also defines `T_min_C: 0` and `T_max_C: 32`, which are never read (no reference outside the profile block).
- **Why wrong:** the profile itself says the bacterium is active 0–32 °C. Infections of olive knot happen through harvest, pruning, hail and frost wounds during autumn–spring rain, at air temperatures well below 20 °C (biology from memory, no document checked).
- **Effect (run):** rain 25 mm, pruning 2 days ago, hail yesterday, heavy knots declared → ER 0 «Χαμηλός κίνδυνος» at 8, 12, 16, 19,9, 20, 25 and 26 °C; ER 1 «Σοβαρός» only at 22,5 °C. It also uses the last air sample, so the card flips within a day.
- Also unread in this model: `baseline_endemic_no_wound`, `wind_gust_amplifier_kmh` (30 is hard-coded), `photo_inactivation_required`, the `frost: 14` window (180 hard-coded at 9844).

### A2. Greenhouse pests: degree-days reset on 1 January → «Δεν ξεκίνησε» for weeks · CERTAIN (logic) · high, due in 7 days
- **Where:** `calculate_GDD` 13341–13394 (`_rolled → prevAcc = 0`); `_pestPhenology` 10542 and 10555–10558; covered exemption 13854–13858.
- **What the code does:** every pest accumulator restarts at 0 when the calendar year changes. The card is «Δεν ξεκίνησε — Νωρίς στη σεζόν» until the sum reaches half of the first milestone. In covered crops Tuta, whitefly, spider mite, thrips, green peach aphid and leafhopper are exempt from the season window («σε θερμοκήπιο όλο τον χρόνο»), so they are judged on this sum alone.
- **Why wrong:** a continuous greenhouse population has no 1 January biofix. The same code that says "all year" declares the season not started.
- **Effect:** on 31/12 Tuta reads «Υψηλός κίνδυνος — πλήρης δραστηριότητα γενεών»; on 1/1 «Δεν ξεκίνησε» (run: sum 0,4 → that label). At a greenhouse mean of 14–15 °C: Tuta (base 10, needs 75) about 15–19 days, spider mite (base 12, needs 75) about 25–37 days, whitefly (base 12, needs 150) about 50–75 days of a green card.
- Related: a new or re-anchored field seeds the sum from **outdoor** climate normals since 1 January (13395–13405, `_sagClimateGddSinceJan1` 5509) even when the crop is covered.

### A3. Pest «risk» class is today's weather, not phenology · CERTAIN · high
- **Where:** `_pestPhenology` 10427–10576.
- **What the code does:** once the sum passes 0,5 × first milestone, the class depends only on `tempFit × humidity` of the 24-h means: inside the activity range → «Υψηλός κίνδυνος — ελέγξτε παγίδες… προγραμματίστε αντιμετώπιση». `criticalGddValues` change only the text.
- **Why wrong:** a degree-day model predicts timing of a generation. Here no milestone raises or lowers the class, and after the last milestone the card is «πλήρης δραστηριότητα γενεών» to the end of the window. The 0,5 factor has no source.
- **Effect (run):** Tuta at 20 °C / 70 %: sum 80, 160, 300 and 3000 all give «Υψηλός κίνδυνος». The farmer gets the same red card for months; it cannot tell him when to act.
- The season windows of v50.184 limit the months, not the mechanism.

### A4. Covered field that lists both a weather station and an indoor T/RH sensor: diseases are judged on the station · CERTAIN in code, impact depends on device lists · high where it applies
- **Where:** `calculate_InfectionHours` 8920–8923 (`air_temperature` first, `temperature` only as fallback); `calculate_FIR` 10669–10674 and 10773; 24-h aggregates 19345–19359 (station before canopy); `_sagMergeDeviceData` 15861–15881; `_sagFieldRhCeiling` 8712–8718.
- **What the code does:** the station writes `air_temperature`/`air_humidity`, the indoor sensor `temperature`/`humidity`. Every disease function prefers the station keys. `dew_point` has the same name on both types, so it is **averaged** across the two instruments. The W(T) reference `air_temperature_avg` is the station's. If the station reaches ≥ 96 % RH, the ceiling correction for the indoor sensor is switched off.
- **Why wrong:** the rain of the station is deliberately zeroed for covered crops (20589–20595) because it is outside; its temperature and humidity are used anyway. The leaf sensor's shade test compares indoor leaf temperature with outdoor air (9031–9038), so a correct sensor can be flagged «χτυπιέται από τον ήλιο» and its "dry" reading stops overriding the estimate.
- **Effect:** on a winter night with outdoor RH ≥ 90 % and a dry greenhouse the counters run; on a dry outdoor night with a wet greenhouse and no working leaf sensor they stay at 0.
- **To check:** which covered fields have an `s2120` in their `devices` tag.

### A5. Class scale differs between pathogens with a W(T) table and all others · CERTAIN · high (over-alarm, spray instruction)
- **Where:** `calculate_FIR` 10773–10783; classes 13992–14001; grace period 13785–13793.
- **What the code does:** five table pathogens: hours ≥ W(T) → ER 0,5 «Υψηλός», ≥ 1,5 × W(T) → 0,75 «Σοβαρός». All other leaf pathogens: ER 1,0 the moment hours ≥ `requiredDurationHrs`, with `0,5 × hours/required` below it.
- **Effect (run, no spray):**

| wet hours | P. cubensis 20 °C | P. infestans 15 °C | Botrytis 15 °C | Alternaria solani (6 h) | Monilinia (12 h) |
|---|---|---|---|---|---|
| 2 | Υψηλός | Χαμηλός | Χαμηλός | Χαμηλός | Χαμηλός |
| 3 | Σοβαρός | Μέτριος | Χαμηλός | Μέτριος | Χαμηλός |
| 6 | Σοβαρός | Σοβαρός | Μέτριος | Σοβαρός | Μέτριος |
| 12 | Σοβαρός | Σοβαρός | Σοβαρός | Σοβαρός | Σοβαρός |

- Non-table pathogens show «Μέτριος» at 40 % and «Υψηλός» at 80 % of the requirement, then jump to «Σοβαρός — Ψεκάστε το συντομότερο»; they never rest at «Υψηλός» once the requirement is met.
- Cucurbit downy mildew reaches «Σοβαρός» after three wet hourly ticks at 20 °C. No inoculum, sporulation or incubation term exists.
- Consequence for cases: after «επιθεώρησα, καθαρό» the 48-h grace holds only below «Σοβαρός» (13787). For non-table pathogens the first night that meets the requirement is already «Σοβαρός», so the grace never applies.

### A6. RH-ceiling correction: detected on accurate sensors, and stretches 86–87,5 % to "≥ 90 %" · CERTAIN (arithmetic) / LIKELY (false detection) · medium-high
- **Where:** `_sagRhCeiling` 8705–8711, `_sagRhEff` 8719–8727, use at 9069–9071 and 9297.
- **What the code does:** "ceiling" = 21-day maximum of daily maxima if it lies in 85–96 % and ≥ 5 days come within 1 point of it. Then readings from (ceiling − 8) upward are mapped linearly to 100.
- **Why unsupported:** (a) the fingerprint is also that of an accurate sensor at a site whose nights level off below saturation; (b) an instrument that clips at 92,5 % is not shown to compress the 8 points below it — if it is accurate until it clips, a true 87,5 % is counted as 90,7 %.
- **Effect (run):** ceiling 92,5 → raw 87,5 becomes 90,7 (wet by the RH rule), raw 90 becomes 95,9. Ceiling 89,5 → raw 86 becomes 92,6. Synthetic accurate sensor with nightly maxima 87–88,3 on 14 of 21 days → `clip: true`; a reading of 88,0 becomes 100 and 83 becomes 87,4.
- For a field without a usable leaf sensor this decides every wet hour.

### A7. Spray protection decays twice; card text contradicts itself · CERTAIN · medium
- **Where:** `calculate_PEI` 10183–10214; `_sagDeclaredSprayInfo` 10377–10392; `_whyFor` 13908–13912; `_protFor` 13919–13931; push 21973–21983.
- **What the code does:** exponential decay to 10 % at `residualDays`, then a further linear «UV» loss of 0,03 per day (default) is subtracted. The "protected until" date uses the full `residualDays`.
- **Why wrong:** the label interval already includes degradation; the linear term counts it again.
- **Effect (run, 14-day product, no rain):** PEI 0,52 on day 3, 0,29 on day 5, 0,03 on day 8, 0 from day 9. With ER 1 the card is «Υψηλός» on day 3 and «Σοβαρός» from day 5, while the text says «Προστασία έως … — μην ψεκάσετε ξανά». From day 8 the same card reads «…υγρά φύλλα · χωρίς προστασία. Προστασία έως D/M — μην ψεκάσετε ξανά». A 7-day declared product: PEI 0,28 on day 3.
- The push alert selects every card whose value starts with «Σοβαρ» (21973–21977), so it sends «Σοβαρός κίνδυνος … δείτε το ταμπλό για το παράθυρο ψεκασμού» for a crop the card says must not be sprayed.

### A8. A silent secondary air sensor pauses the whole infection model · CERTAIN · medium
- **Where:** 8965–8975.
- **What the code does:** `_ihOldest('air_temperature','temperature')` returns the **larger** age when both keys exist; the model freezes if it exceeds 90 min. The value actually used is `air_temperature` (the station).
- **Effect:** station fresh, indoor/canopy sensor silent for 2 hours → «Σε παύση — παλιά μέτρηση», all counters frozen, although the input in use is 5 minutes old. Lasts until the silent sensor's last value leaves the 24-h read window.

### A9. «Days to next milestone» uses the running total of the current day · CERTAIN · medium
- **Where:** `gdd_daily_*` 13419–13425 (reset at local midnight, then accumulated); consumer 10808–10809; 10505–10508.
- **Effect (run, true rate 10 per day, 80 to go):** 01:00–06:00 no day count (the estimate exceeds 30 days and is hidden), 12:00 «~16 ημέρες», 18:00 «~11 ημέρες», 23:00 «~9 ημέρες». The same card gives a different date at each hour; only the late-evening value is right.

### A10. Sclerotinia: one humid hour gives «Υψηλός»/«Σοβαρός» · CERTAIN · medium
- **Where:** `_computeHybridER` 9867–9898.
- **What the code does:** soil 15–22 °C and moist → 0,8; last RH sample ≥ 85 % → ×0,7, in flowering ×1,0. `canopy_LWD_min_hrs: 16` and `days_moist_for_apothecia: 10` are in the profile and never read.
- **Effect:** moist soil at 18 °C plus a single reading of 86 % RH → 0,56 «Υψηλός»; in flowering 0,8 «Σοβαρός» (run with unknown soil moisture: 0,28 and 0,40). At 84 % it is 0. RH is the raw station/first key, last sample.

### A11. Soil-borne models: the «optimal» range is used as the absolute limit · CERTAIN · medium
- **Where:** `_computeSoilborneER` 9728–9735.
- **What the code does:** triangle over `soil_T_optimal_C`, zero at both ends, 1 only at the midpoint. `soil_T_min_C`/`soil_T_max_C` (Verticillium 10/32, P. capsici 12/35) are never read. Also unread: `saturation_kill_threshold_pct`, `saturation_required_for_zoospore_release`, `saturation_threshold_pct`, `consecutive_saturation_days_threshold`, `stage_modifiers`.
- **Effect:** P. capsici (optimal 24–29) in saturated soil at 23,9 °C → 0 «Χαμηλός»; Verticillium at exactly 20 °C or 28 °C, the edges of its own optimum → 0. Risk is at most half of its value at 2 °C from either edge.
- Same pattern in `_computeWoundCankerER` 9795–9801 (chestnut canker 15–28 °C, last air sample: zero every cool night).

### A12. Nematodes: top class unreachable, most fields always read «καμία ένδειξη» · CERTAIN · medium
- **Where:** `calculate_NematodeRisk` 9954–10113; gate 9931–9935; confidence 10088–10092.
- **What the code does:** confidence is only `low` or `medium`. The policy allows `low` → informational only, `medium` → up to «πάρτε δείγμα εδάφους». «Άμεση ενέργεια» can never be shown. `medium` needs the deep soil-temperature channel plus a declared history item (or channel 1 plus all three items).
- **Effect:** a field with a single-channel soil probe is always `low`: declared infestation and score 100 still give «Νηματώδεις: καμία ένδειξη». The profile's `suppression_note_el` («Πιθανός αυξημένος κίνδυνος — εγκαταστήστε αισθητήρα εδάφους») is never emitted, so the text does not follow from the computed state.
- Also: (a) the day's degree-days come from one soil-temperature sample at the moment of the daily tick (`soilT ± 2`, 10004), and the tick time drifts (A14); a missed daily tick loses the day. (b) The only reset is winter dormancy (14-day soil mean < 11,2 °C). In a greenhouse that never happens: the generation index climbs to 5, the multiplier to 17, and the score stays at 100 across new plantings and solarisation. `dd_reset_triggers` and `start_event_cascade` of the profile are not implemented (LIKELY in effect).

### A13. Leafless deciduous crops still get leaf-disease alerts · CERTAIN · medium
- **Where:** `_SAG_DORMANCY_WINDOWS`/`_sagDormantNow` 7539–7565 are read only by irrigation (7796). The disease loop 9271–9355 has no such gate; only the pathogens in `_SAG_SEASON_WINDOWS` (13814–13852) and the Dec–15 Feb silence of grape downy/powdery mildew (13882) are stopped.
- **Effect:** December–February on dormant vines: Botrytis «Υψηλός κίνδυνος — επιθεωρήστε το φύλλωμα» and an open case; dormant peach: Monilinia «Σοβαρός — Ψεκάστε το συντομότερο» after 12 wet hours; similarly apple scab, pistachio Septoria, fig rust.

### A14. Risk is held until a daily tick whose clock time drifts · CERTAIN (mechanism) · medium
- **Where:** max counter 9344–9348; consumed only on the daily tick 10795–10797; daily tick = first hourly tick more than 1435 min after the previous one 20370–20376.
- **What the code does:** within a "day" the card cannot fall. The day ends at a moving time: whenever an hourly tick lands at ≤ 1435 min the daily tick slips one hour later and never moves back.
- **Effect:** the same 3-hour night episode stays on the card for 1 hour or for 23 hours, depending on where the daily tick happens to sit. The 48-hour escalation of downy mildews to «Σοβαρός — ψεκάστε προληπτικά» (13753–13769) depends on this hold bridging separate nights.

### A15. W(T) is read at the 24-h mean temperature, not at the temperature of the wet hours · CERTAIN · medium
- **Where:** 10773–10775.
- **Effect (run):** cucurbit downy mildew, warm season: mean 26 °C → 3,6 h required; the wet hours at 19 °C need 2,2 h. Under-warning by a factor 1,6. In the cool season the bias reverses (mean above night temperature on the cold side of the table → requirement too short).

### A16. Forecast card «infection ahead» does not use the measured engine's criteria · CERTAIN · medium-low
- **Where:** `_sagInfectionAheadIndicators` 17432–17470; caller 21722–21727.
- **What the code does:** requires forecast RH ≥ the uncapped profile minimum (95 % for cucurbit, onion and brassica downy mildews, Phomopsis, apple scab…) for the fixed `requiredDurationHrs`. The measured engine caps at 90 % (9296) and uses W(T).
- **Effect:** outdoors the measured card turns «Υψηλός» after 2 wet hours at 20 °C, but the forecast needs 6 consecutive forecast hours at ≥ 95 % — the advance warning almost never fires for those pathogens. The comment calls the criterion «αυτούσιο»; it is not.
- The `already` set is built from `fir_message_*` in the output of `calculate_FIR`, which contains such entries only for pests and "unavailable" cards; leaf pathogens are never in it, so the "do not repeat what the measurement already says" rule is dead.

### A17. Powdery mildews are handled in two incompatible ways; some thresholds are almost always met · CERTAIN (logic) / SUSPECTED (parameters) · medium-low
- **Where:** `_SAG_MILDEW_INSPECT` 13874, `_sagMildewPhase` 13878–13885, 13985–13990.
- **What the code does:** grape, cucurbit and solanaceous powdery mildew stop at «Υψηλός — επιθεωρήστε». Strawberry, cereal, carob, gooseberry and `oidium_farinosum` mildews, and pistachio Botryosphaeria (no wetness required), follow the generic path: ER 1 → «Σοβαρός — Ψεκάστε το συντομότερο».
- **Effect:** carob mildew needs 12 continuous hours at 10–35 °C with RH ≥ 40 %; pistachio Botryosphaeria 12 hours at 15–40 °C with RH ≥ 65 %. In Crete these hold on most days of the warm season, so the red spray card is close to permanent.
- Grape powdery mildew in April–June («critical») also takes the generic path: 6 continuous hours at 15–32 °C and RH ≥ 60 % → «Σοβαρός».

### A18. Olive fly «θερινή παύση» on one day's maximum above 31 °C · SUSPECTED (biology from memory) · medium
- **Where:** 10823–10833, `_SAG_HEAT_ARREST_MAX_C` 13856.
- **What the code does:** 24-h maximum > 31 °C → `fir 0`, «Χαμηλός κίνδυνος … ο πληθυσμός καταστέλλεται από τη ζέστη».
- **Why doubtful:** a single day above 31 °C is the normal July–August day in Crete; the published limits I remember are about 35 °C for egg and larva mortality and reduced egg-laying above about 30–32 °C over sustained periods. The profile's own note says activity drops «πάνω από 33 °C».
- **Effect:** green card through most of the summer, flipping to red on any cooler day.

### A19. Smaller points · CERTAIN unless marked · low
- **Dead humidity threshold for wetness pathogens** (9296–9298): the minimum is capped at 90 and wetness itself implies RH ≥ 90 or a wet sensor, so `optimalHumidity.min` (90, 92, 95) never decides anything; apple scab at "95" behaves as "90".
- **Dew rule is the RH rule** (8899–8903): with dew point derived from the same T and RH, `T − 1,5 ≤ dew point` equals RH ≳ 91 %; it only changes the label and weight. `leaf_wetness_weight` (0,15–1) is displayed but no counter uses it: a sensor at 16 % counts a full hour.
- **Status text out of date** (10712–10728 vs 10985): `_hsForModel = 1` for every model, yet without a soil sensor the field shows «Ενεργή — χωρίς έδαφος … Ο πραγματικός κίνδυνος μπορεί να είναι ΥΨΗΛΟΤΕΡΟΣ. Ελέγξτε τον αισθητήρα εδάφους» and «Ευπάθεια φυτού (HS …)». Soil no longer enters any leaf-disease risk.
- **Averaging across instruments** (15861–15881): two leaf sensors or two air sensors on a field are averaged (wet 40 % + dry 2 % = 21 % "wet"); the age of the average is the first instrument's, so a value up to 24 h old from a silent instrument is mixed in without being seen by the 90-min rule.
- **Continuity** (9334–9337): one unfavourable tick resets the counter (no tolerance for a short dry break); temperature and RH are the last sample of the hour, leaf wetness the hour's upper median. After a kernel gap the counter continues from its old value and adds at most 2 h (20356), as if the gap had been favourable.
- **Fire blight** (10918–10939, 9367–9383; apple only): wetness test uses the last raw RH ≥ 95 % (no ceiling correction); degree-hours accumulate over the whole bloom without the flower-age limit of Maryblyt (from memory).
- **Case auto-close** (13746–13748): a tick with an unknown level («Μη διαθέσιμο») restarts the 7-day clock.

---

## B. Parameters that look implausible (from memory — no document was opened)

| Item | Value in profile | Remark |
|---|---|---|
| Olive knot | optimum 20–25 °C used as limits | see A1 |
| Olive fly milestones | 900 / 1837 / 2046 / 2750 above 9 °C from 1/1 | not multiples of a generation (~380–400 degree-days as I recall); cosmetic today because the class ignores them (A3) |
| Tuta absoluta | base 10 °C, «πρώτη γενιά» 150 | literature base ≈ 8 °C and ≈ 450 degree-days per generation |
| Lobesia botrana | base 7 °C, flights 120 / 500 / 950 | usual lower threshold 10 °C |
| Cydia pomonella | first flight 250, second 850 from 1/1 | standard model counts from first trap catch, not from 1 January |
| Palpita unionalis | base 15 °C | high for a moth active from spring |
| Grape powdery mildew | 15–32 °C, RH ≥ 60 %, 6 h | the Gubler–Thomas index uses 21–30 °C for ≥ 6 h on 3 consecutive days and no RH limit; the RH ≥ 60 % condition breaks the count on dry warm days that favour the disease |
| Apple scab | fixed 9 h at 6–26 °C | Mills: about 9 h at 17 °C but about 20 h at 6 °C |
| Pistachio Botryosphaeria | no wetness, RH ≥ 65 % | infection needs rain or long wetness at high temperature |
| Carob powdery mildew | RH ≥ 40 % | not a constraint |

---

## C. Reviewed and found correct

- **Leaf-wetness decision order** (`_sagLeafWetness` 8869–8908): rain → wet sensor → dew from measured leaf temperature → verified-shaded dry sensor → estimate from air. Matches the stated policy; thresholds are applied to the right quantities. Dew-point formula (Magnus) correct.
- **Hourly leaf judgement** (`_sagLeafHourRead` 18164–18186): the upper median exceeds 15 only if at least half of the hour's samples do — verified for n = 2, 3, 4.
- **Stale data** (8957–8975, 9143–9156, 9330–9337): old air or leaf readings neither add nor reset hours; only pathogens that need wetness freeze on a stale leaf sensor; leaf-sensor fallback when the station is silent is consistent. (Exception: A8.)
- **Run-frequency independence**: counters and degree-days add real elapsed hours, clamped 0,5–2 h; a manual run inside 55 min adds nothing (20351–20361). Counters are string-safe.
- **Pest degree-day arithmetic** (13373–13378, 13414): `(min(T, upper) − base) × hours / 24`, horizontal cut-off, gap filled from climate normals with elevation correction; fresh sums are passed to the same tick's risk (21696–21698).
- **Covered crops**: station rain is zeroed before any consumer — leaf wetness, wash-off, bacterial and canker models (20589–20595); the forecast card is off (17415).
- **Plausibility gate** (19874–20016): ranges sensible, rejected channels emptied and treated as missing, per-device screening before averaging.
- **Season windows** (13857–13864): single, multiple and year-wrapping ranges correct; applied consistently in counters, risk, cases and forecast. Suspended root/bark diseases are excluded consistently (9275, 10747, 13574, 17428).
- **Risk composition** (10962–10989): protection = max of the two sources (not a sum), target matching, `no_chemical_control`, clamp 0–1, NaN guard. HS = 1 is a deliberate decision, not a defect (only its leftover text, A19).
- **W(T) interpolation** (`_sagWetHoursReq` 10593–10603): correct, clamps at table ends; `_sagRhEff` is monotonic and continuous.
- **Cases and push** (13626–13802, 7584–7602): open at «Υψηλός», close on spray, inspection, out-of-window or 7 days; pests and soil-borne excluded; one push per episode with a 7-day gap.
- **Pest cards are not overwritten** by the disease message builder (13954–13957).

## D. Not reviewed

Host gating per position and stale-host dropping (14617–14690), rain counter arithmetic (`_sagRainFromCounter`), values inside `PESTICIDE_PROFILE`, the declaration intake loop (T-DECL-01), crop (not pest) degree-days, shadow indicators (`leaf_band_shadow`, hour packet), widget rendering.
