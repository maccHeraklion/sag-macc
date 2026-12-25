# P2 — Water / soil / plant-growth calculations: correctness review

File reviewed: `analysis/runPerTich.js` (kernel v50.204, 22,580 lines). Read-only. Line numbers refer to that file.

**How this was checked.** Every function in scope was read in full. Numeric examples were produced by loading an unmodified *copy* of the kernel in a scratch directory (requires shimmed, nothing sent anywhere) and calling the real functions (`calculate_IrrigationVolume`, `calculate_IPSI`, `calculate_VPD`, `computeSoilMoistureLimits`, `_sagEcChain`, `_sagEcDailyVerdict`, `calculate_ET0_PM`, …) with synthetic inputs. "CERTAIN" means read and reproduced by running; "LIKELY" means read, effect depends on field configuration or data I could not see; "SUSPECTED" means a plausible problem I could not confirm.

**Sources.** FAO-56, FAO-29, Hilhorst (2000), Topp (1980), Maas-Hoffman values are quoted **from memory**, not from the documents. The one external check I ran is FAO-56 Example 18 (ET0 3.9 mm/d); the kernel returns 3.85.

**Not checked.** Live TagoIO data, the form, the widget, the rain pipeline (analysis 690e…), disease chain, pest GDD (`calculate_GDD`), the Keller & Bliesner bulb table values, per-crop `stage_gdd_thresholds`, `light_use_efficiency_curve` values, substrate (coir) branch.

---

## 1. Findings, most severe first

| # | Issue | Confidence | Severity |
|---|---|---|---|
| 1 | Irrigation dose refills only to the top of the crop "optimal band", and the FAO start point is pushed up toward that top: dose shrinks as demand rises | CERTAIN | high |
| 2 | Cold-soil branch: index jumps 0 → 9.4 at one temperature and vetoes irrigation; its "soil is wet" test is meaningless | CERTAIN | high |
| 3 | SOILCAL: one-sided, one bad low reading moves the wilting point, and with daily irrigation the learned "field capacity" is the farmer's own trough | CERTAIN / LIKELY | high |
| 4 | Water-logging threshold FC × 1.1 is not water-logging (sand: 11 % with saturation 39 %) | CERTAIN | medium-high |
| 5 | A healthy shaded leaf sensor switches OFF the water-logging and cold-soil branches | CERTAIN | medium-high |
| 6 | Covered crops: the outside station outranks the inside sensor for T/RH (VPD, heat, GDD/stage, ET0, BPI) | CERTAIN in code, impact depends on field | medium-high |
| 7 | IPSI is home-made; zero until soil is below the band floor whatever the VPD; the same soil gives different advice by time of day | CERTAIN | medium |
| 8 | Salinity verdict: red "salt accumulation" is unreachable, replaced by "check your declarations" | CERTAIN | medium |
| 9 | Two-depth weighting uses biological root depth (1.5 m) while the dose uses 0.4 m | CERTAIN (weights) / LIKELY (effect) | medium |
| 10 | Leaching: ×(1+LR) instead of ÷(1−LR), stacked on efficiency | CERTAIN (formula) | medium for saline water |
| 11 | Pore-water EC / ECe: very sensitive to moisture error; saturation from table even when SOILCAL says the sensor scale differs; possible double temperature compensation | CERTAIN / LIKELY / SUSPECTED | medium |
| 12 | BPI: light term is a sum of samples; temperature factors are knife-edge triangles applied to 24-h means; totals never reset | CERTAIN / LIKELY | medium-low |
| 13 | Smaller items (kRs label, wind height, Kc at grain filling, salinity slopes, unused computed values) | mixed | low |

---

### 1. Dose = "fill to the top of the crop band", start = FAO RAW point — the two collide

`calculate_IrrigationVolume`, lines 8151–8195; limits from `computeSoilMoistureLimits`, lines 12719–12741.

What the code does:
- `real_lower_limit` / `real_upper_limit` = wilting point + `lower_bound` / `upper_bound` % of TAW (crop profile, e.g. tomato 55–75, olive 22–42).
- Start: `_startAt = max(bandLower, min(RAW point, bandUpper − 0.8))`, RAW point = FC − p·TAW with FAO-56 p adjusted by `0.04·(5 − ETc)`.
- Dose: `wettingDepth × area × fw × fineEarth × (bandUpper − θ)/100`, only when θ ≤ start.

Why it is wrong:
- FAO-56 scheduling refills the depletion **to field capacity** (dose = Dr at the RAW point). Here the refill target is the top of a home-made band that lies at 42–75 % of TAW, far below FC.
- The p-adjustment lowers p when ETc is high, which raises the start point toward the band top. The gap (start → band top) is the dose. So **the higher the demand, the smaller the dose**. When RAW point ≥ band top the gap collapses to the hard-coded 0.8 vol-% hysteresis, i.e. 3.2 mm on the wetted zone for every soil.
- Nothing ties the litres to how long the crop must last until the next irrigation.

Reproduced with the real function (loam, drip, 1,000 m², default fw 0.30, July date mocked, ET0 7.0 mm/d by Penman-Monteith):

| Crop / stage | Start (θ, % of TAW) | Fill to | Gross litres per 1,000 m² | = mm on whole area | ETc mm/d | Dose as days of ETc | FAO-56 refill to FC at RAW (mm on wetted zone) vs kernel |
|---|---|---|---|---|---|---|---|
| tomato / flowering | 22.45 (70 %) | 23.25 | 1,131 | 1.13 | 8.05 | 0.14 | 16.7 vs 3.2 |
| pepper / flowering | 22.45 (70 %) | 23.25 | 1,218 | 1.22 | 7.35 | 0.17 | 12.4 vs 3.2 |
| potato / tuberization | 21.70 (65 %) | 22.50 | 1,206 | 1.21 | 8.05 | 0.15 | 13.7 vs 3.3 |
| watermelon / flowering | 20.95 (60 %) | 21.75 | 1,148 | 1.15 | 7.00 | 0.16 | 19.2 vs 3.2 |
| table grapes / flowering | 20.95 (60 %) | 21.75 | 1,218 | 1.22 | 5.25 | 0.23 | 20.4 vs 3.2 |
| tomato / fruiting | 21.36 (62 %) | 23.25 | 2,668 | 2.67 | 5.60 | 0.48 | 22.6 vs 7.6 |
| cucumber / flowering | 20.70 (58 %) | 23.25 | 3,591 | 3.59 | 7.00 | 0.51 | 25.2 vs 10.3 |
| orange / fruit_dev | 19.23 (48 %) | 21.75 | 3,721 | 3.72 | 4.55 | 0.82 | 31.1 vs 10.1 |
| olive / fruit_dev | 16.14 (28 %) | 18.30 | 3,022 | 3.02 | 3.15 | 0.96 | 43.4 vs 8.7 |

Demand up, dose down (tomato / flowering, loam, same script):

| Tmax / Tmin | ETc mm/d | Start θ | Gross L per 1,000 m² | Dose / one day of ETc |
|---|---|---|---|---|
| 24 / 14 | 5.17 | 21.10 | 3,004 | 0.58 |
| 30 / 19 | 7.22 | 22.33 | 1,299 | 0.18 |
| 34 / 22 | 8.50 | 22.45 | 1,131 | 0.13 |
| 39 / 26 | 9.81 | 22.45 | 1,131 | 0.12 |

Effect for the farmer: in summer a field tomato grower is told to apply about 1,100 L per stremma — one seventh of that day's crop demand — and the card comes back within hours. In winter (low ETc, start falls to the band floor) the dose is the full band width: 3,000–4,500 L per stremma on all three soils tested. The number shown is driven by two table constants, not by the water the crop will use.

Note on ETc: the "days of ETc" column divides by ETc on the whole area, as the kernel's own split advice does (line 8443). ETc itself enters the dose only through p.

Related, same block:
- `_sagFao56Balance` (7425–7451) computes `Ks`, `Dr`, `depletionPct`, `dueByRAW`, `overFC`. None is read anywhere. Only `TAW` and `p` are used. The FAO-56 water-stress coefficient is computed and discarded.
- Wetting depths 400/450/500/550/700 mm per system (7869–7872) carry a citation in the comment but are fixed constants independent of soil and dose. Home-made in effect.

### 2. Cold-soil "physiological drought": a cliff, and a wetness test that is always true

`calculate_IPSI`, lines 13186–13216.

What the code does: threshold `_coldT` = crop `optimal_temp_range.min` clamped to 8–12 °C. Between `_coldT+2` and `_coldT−2` a multiplier 1.0–1.5 is applied to the drought index. At `_coldT−2` and below, if `M_soil > 0.6 × FC`, the function returns `5 × multiplier × (1 + VPD/2.5)` with type `COLD_PHYSIOLOGICAL_DROUGHT`, which also zeroes the irrigation dose (7805).

Why it is wrong:
- The comment claims continuity "at the junction (1.5)". The multiplier is continuous; the **index is not**. Above the junction the multiplier scales the drought term, which is 0 in moist soil. Below it the index is `5 × 1.5 × f_VPD` ≥ 7.5 regardless of moisture.
- `M_soil > 0.6 × FC` is an absolute fraction of FC, not of available water. For clay loam 0.6 × 36 = 21.6 against a wilting point of 20; for clay 25.2 against 28. The condition is true for essentially any living soil, so it filters nothing.
- A soil 0.01 °C colder is reported as near-maximum stress. No source is given for the 5 × 1.5 scale.

Reproduced (orange on loam, soil moisture 22 % inside the band, air 14 °C, RH 60 %):

| Soil temperature | IPSI | Type | Card |
|---|---|---|---|
| 10.01 °C | 0 | COLD | Ιδανικό |
| 10.00 °C | 9.42 | COLD_PHYSIOLOGICAL_DROUGHT | ΜΗΝ ποτίζετε — κρύο έδαφος |
| 8 °C | 10 | same | same |

Same cliff at 8.0 °C for tomato and 6.0 °C for olive (0 → 8.6). Effect: on winter days with soil hovering around the threshold, citrus and covered vegetables alternate hourly between "ideal" and "stress 9–10 / do not irrigate", and the 24-h mean IPSI that feeds BPI is dragged to 7–10.

### 3. SOILCAL (learning soil limits from the sensor)

Estimator lines 20839–20949; application in `computeSoilMoistureLimits`, lines 12640–12716.

a) **One-sided.** Calibration binds only if the learned plateau is *below* the table refill point, or the floor is more than 3 points below the table wilting point (12701–12703). A sensor that reads *high* relative to the table is never calibrated. Reproduced: tomato on declared loam, learned plateau 33 %, floor 26 % → source stays `SOIL_PROFILE`, band 20.3–23.3, water-logging threshold 29.7. That field sits above the water-logging threshold all day and can never reach the start point: permanent "do not irrigate — too much water". CERTAIN.

b) **One bad low reading moves the wilting point.** The floor `w` follows the daily minimum: halfway down in one step, back up at 1 % of the gap per day (20898). In the limits, `floor < projected WP` replaces WP by `floor − 0.5`, and `floor < table WP − 3` is by itself a "mismatch" that activates SOILCAL (12685, 12702). Reproduced: plateau 24 %, floor 17 % → table limits kept (lower limit 20.3). Same plateau with floor 8 % (probe out of the soil for a day) → SOILCAL active, WP 7.5, lower limit **16.6**. The irrigation start drops 3.7 points and stays there for months. CERTAIN for the arithmetic; how often a floor glitch occurs is field data.

c) **With daily irrigation the learned "FC" is the farmer's trough.** On consecutive wet days the sample taken is the reading at the daily tick when it is in the lowest 35 % of the day's range (20912–20916), i.e. the pre-irrigation minimum. That is the moisture at which the grower chooses to irrigate, not the drained upper limit. Thresholds derived from it (start = WP + fraction of that) then necessarily sit below the grower's own practice, so the card says "no irrigation needed" whatever he does. LIKELY (logic read; not run on field data).

d) WP and saturation are projected proportionally from the nearest texture class by FC alone (12681–12682). Unsupported assumption (multiplicative sensor error); no reference.

### 4. Water-logging threshold

`calculate_IPSI` 13131–13169 and the twin test in the irrigation function 8218–8225. Threshold = `min(FC × 1.1, saturation × 0.95)`, declared when the 24-h mean is also above it.

`FC × 1.1` wins in every texture of the table. Values: sand 11.0 (saturation 39), loamy sand 15.4 (40), sandy loam 22.0 (42), loam 29.7 (45), clay loam 39.6 (49), clay 46.2 (51). In sand the "asphyxia" threshold leaves 28 points of air-filled pore space; it is 1 point above FC, inside the ±3 % accuracy of the probes. Home-made, no reference; a relative margin on FC where a margin below saturation (air-filled porosity) is the physical quantity.

Reproduced: tomato on sand at 11.5 % with 24-h mean 11.5 % → type WATERLOGGING, card "ΜΗΝ ποτίζετε — υπερβολικό νερό", dose 0. A probe sitting in a drip bulb that is irrigated daily stays above FC for most of the day in any soil, so the 24-h persistence test does not protect that case.

### 5. Leaf sensor present ⇒ water-logging and cold branches cannot fire

Lines 13154 and 13201: `if (!_hasLeafSensor || T_diff > 1.0)` and `… > 0.5`.

The leaf-temperature term was retired (`f_T_diff = 1.0`, line 13071, with a correct justification that the dummy leaf does not transpire). The two gates were left behind. A healthy, shaded leaf sensor reads ΔT ≈ 0, so the branch is skipped.

Reproduced (tomato, loam, soil 44 % with saturation 45 %, 24-h mean 44 %):
- no leaf sensor → IPSI 10, WATERLOGGING, "ΜΗΝ ποτίζετε — υπερβολικό νερό";
- leaf sensor with ΔT = 0 → IPSI 0, NORMAL, **"Ιδανικό"**.

Same for cold soil (orange, soil 8 °C): with leaf sensor → IPSI 0 "Ιδανικό", no dose veto. The irrigation card has its own water-logging text (8218), so the two cards contradict each other. Fields with leaf sensors are mainly the greenhouses.

### 6. Covered crops: which air temperature and humidity?

Reference selection, lines 19345–19358: station first, canopy sensor only if the station value is missing. `calculate_VPD` (13476–13496), `calculate_IPSI` (12887–12888) and `calculate_CropGDD` (6250–6251) each take `air_temperature` before `temperature`. There is no covered-crop exception. The ET0 block corrects only wind (0.5 m/s) and radiation (× transmissivity), and its own comment says the station is outside (8047). The basis text nevertheless says "καλυμμένη: εσωτερικές συνθήκες" (8089).

Consequence for a greenhouse that has both an outside station and an inside T/RH sensor: VPD, the heat component, crop GDD (hence stage, Kc, root depth, stage band), the T and RH inside Penman-Monteith and the BPI temperature factor are all outside values. Example by hand: winter day, outside mean 12 °C, inside 20 °C, tomato base 10 °C → 2 instead of 10 degree-days per day, so stages advance five times too slowly.

Whether a given greenhouse is affected depends on its device list, which I did not read. Secondary: in `calculate_VPD` temperature and humidity fall back independently, so a station without a humidity channel gives VPD from outside T and inside RH.

### 7. IPSI (plant stress index) — home-made, and what it actually measures

Lines 13223–13248. `IPSI = 5 × f_M × (1 + VPD/2.5)`, `f_M = ((lower − θ)/(lower − WP))^1.5` capped at 1, plus a heat floor `0.35·(T − Tmax) + 1.2·(VPD − 1.8)`.

No reference for the form or any constant (5, 1.5, 2.5, 0.35, 1.2). Bounded 0–10 and monotonic in θ and VPD — acceptable as a heuristic — but:
- It is exactly 0 for any soil moisture at or above the band floor, whatever the air. Reproduced: tomato, soil 23 %, 32 °C / 25 % RH (VPD 3.57 kPa) → IPSI 0, type "ATMOSPHERIC", card "Ιδανικό". The stress type says atmospheric stress while the number says none.
- VPD is the last sample at the tick, so the same soil gives different advice by hour. Reproduced, tomato on loam:

| Soil θ | VPD 0.21 | VPD 1.19 | VPD 2.55 |
|---|---|---|---|
| 16.1 % | 1.93 Ιδανικό | 2.64 Ιδανικό | 3.60 Προγραμμάτισε πότισμα |
| 14.0 % | 3.57 Προγραμμάτισε | 4.87 Προγραμμάτισε | 6.65 Ποτίστε τώρα! |
| 12.0 % (wilting point) | 5.41 Προγραμμάτισε | 7.39 Ποτίστε τώρα! | 10 Ποτίστε τώρα! |

At the wilting point on a humid night the card is only yellow "schedule irrigation"; the red state needs VPD above about 0.5 kPa.
- The index starts at the band floor while irrigation starts at the (higher) FAO point, so "irrigation required" coexists with IPSI 0. The label patch T-STRESS-DUE-01 covers the text only.

### 8. Salinity daily verdict: the red state cannot be reached

`_sagEcDailyVerdict`, lines 12361–12396. Guard: reference pore-water EC outside `[0.7 × min(fert, water), 2 × max(fert, water)]` → "Ελέγξτε τις δηλώσεις EC" (orange). Zones on R = ref / fert: ≥ 2 → "Συσσώρευση αλάτων" (red).

When fertigation EC ≥ water EC (the normal case) the guard fires for every R > 2, so red exists only at R exactly 2.00. Reproduced (fert 2.0, water 1.0 dS/m): ref 3.9 → "Παρακολούθηση"; 4.0 → red; 4.1, 6, 10 → "Ελέγξτε τις δηλώσεις EC", orange.

The guard's premise is also unsupported: pre-irrigation soil solution at 2–3 × the applied water is ordinary under low leaching (FAO-29, from memory: soil water ≈ 3 × ECw at a leaching fraction of 15–20 %). The case the card exists for is reported as a data-entry problem. The only remaining red path is ECe above the crop threshold.

### 9. Two depths: weights from 1.5 m roots, dose for 0.4 m

`_sagRootZoneMoisture`, lines 12119–12160; `_sagRootDepthMm` 12084.

The four root-zone quarters (40/30/20/10) are assigned to the nearest sensor using the **biological** root depth of the stage; the dose uses `min(root depth, wetting depth)` = 400 mm for drip. Reproduced with sensors at 20 and 50 cm: olive (root 150 cm) and orange (100 cm) → 40 % shallow, 60 % deep; tomato → 90 / 10; lettuce → 100 / 0.

For trees the deciding moisture is dominated by a probe at 50 cm, below the 40 cm the dose is sized to wet. If the applied dose does not reach 50 cm the weighted value stays low and the card stays on "irrigate"; if the deep layer is wet from winter rain the dry surface roots are hidden. Effect on real fields is LIKELY, not measured.

The 40-30-20-10 pattern is the classical USDA rule of thumb; I do not recall it in FAO-56 chapter 7, to which the comment attributes it. Mislabel only.

### 10. Leaching requirement

Lines 8384–8396 and 8416. `LR = ECw / (5·ECe − ECw)` is the FAO-29 (Rhoades) form — correct. It is then applied as `net × (1 + LR) / efficiency`.

- FAO-29 gives applied water = ET / (1 − LR). `(1 + LR)` is the first-order approximation and falls short as LR grows. Computed: ECw 1.2 / ECe 2.5 → ×1.106 vs ×1.119 (−1 %); 2.2 / 2.5 → 1.214 vs 1.272 (−5 %); 2.2 / 1.7 → 1.349 vs 1.537 (−12 %); 3.5 / 2.5 → 1.389 vs 1.636 (−15 %); 3.5 / 1.7 → 1.70 vs 3.33 (−49 %).
- Leaching is added on top of the efficiency loss. Common design practice (Keller & Bliesner, from memory) does not add both when deep percolation from inefficiency already covers LR. With drip at 0.95 this is small.
- `Math.min(LR, 1.0)` allows a dose doubling just before the hard stop at ECw ≥ 5·ECe.
- For drip, FAO-29 also gives a different expression (ECw / (2·max ECe)), from memory; not used.

Material only for marginal and poor water classes.

### 11. Bulk EC → pore-water EC → ECe

`_sagEcChain`, lines 12219–12246.

Formula as written matches Hilhorst (σp = εp·σb / (εb − 4.1)), Topp's polynomial, εw = 80.3 − 0.37(T − 20), and dilution ECe = σp·θ/θsat. The 25 °C reduction is applied to bulk EC before the Hilhorst step, which is algebraically the same as applying it after. Formula: CORRECT.

Problems around it:
- **Sensitivity.** Same probe reading 300 µS/cm at 22 °C: θ 15.5 % → pore 7.07 dS/m; 18 % → 5.20; 21 % → 3.84; 25 % → 2.77; 30 % → 1.99. A ±3-point moisture error near 18 % changes pore EC by +36 % / −26 %. The chain is used down to 15 %, where the denominator (εb − 4.1) is 3.35. The comment at 12190 quotes 4.8 at 15 % and 2.0 at 10 %; the function gives 3.35 and 1.24. CERTAIN.
- **Saturation from the texture table** (12430, 20726) even when SOILCAL has established that the probe's scale differs from the table. Example by hand: plateau 19 % on declared loam, SOILCAL saturation 39.9 vs table 45 → ECe differs by 13 %; in a stronger mismatch (plateau 15 % on clay loam) by a factor of about 2.4. LIKELY inconsistency.
- **Possible double temperature compensation** if the probes already report EC at 25 °C: at 12 °C the kernel adds +35 % to pore EC (3.68 vs 2.73 uncorrected, computed). SUSPECTED; depends on the instruments.
- Ks from salinity (20790): slope by tolerance band (14 / 10 / 7 / 4 % per dS/m) instead of the crop's own Maas-Hoffman slope. From memory, strawberry is 33, beans 19, citrus 16, pepper 14 — the kernel uses 14, 14, 10, 10. Understates yield loss for sensitive crops; small next to the ECe uncertainty.

### 12. BPI (productivity index)

`calculate_BPI`, lines 11431–11958. `BPI = PAR × LUE × f_Temp × f_Soil × f_IPSI`. Home-made, no reference for the product form.

- **Light.** With a station, `totalPAR = 0.0185 × light_intensity_sum` (11457–11460, 11526), and the sum is a TagoIO `sum` of sample values over 24 h (18769–18774). It is not an integral: it doubles when a station goes from 10- to 5-minute reporting. Without a station the same variable is a mean PPFD in µmol/m²/s (11400). The two branches differ by about two orders of magnitude. The kernel says so itself ("Μόνο ως τάση") and has the correct quantity (`dli_mol_m2_day`) on the same tick, but still does not use it. Efficiency % is unaffected; `bpi`, the totals and the season performance % are light-weighted, so a change of reporting interval re-weights days. CERTAIN.
- **Temperature factors.** `fTempAsymmetric` (6687–6694) is a triangle, not the trapezoid its comment says: 1.0 only at exactly `peak`. It is fed 24-h means. Air factor alone: tomato (10/22/33) at a 26 °C daily mean → 0.64, 28 °C → 0.45; olive (7/31/35) at 18 °C → 0.46, 26 °C → 0.79, and it reaches 1.0 only at a 31 °C daily mean. Multiplied by a second triangle for soil (peak − 3), the product is below 0.8 on most ordinary days, so a "limitation" is diagnosed almost always. CERTAIN by reading and arithmetic.
- **Double counting of cold soil**: once through `f_Soil`, once through the cold-soil IPSI in `f_IPSI`.
- **Totals never reset.** No code resets `bpi_total_actual / potential / days` on a new season or crop; "season utilisation" accumulates across both. LIKELY (no reset found by search; not traced through the carry-forward expiry rules).

### 13. Smaller items

- `calculate_ET0_PM` 6900: radiation fallback `kRs = 0.16` commented "coastal Mediterranean". FAO-56 gives 0.16 for interior and 0.19 for coastal sites (from memory). For a coastal field without a light sensor: 6.01 vs 6.58 mm/d, −9 %. Low.
- Wind is used as measured (7995), no conversion to 2 m height. Correct only if anemometers are at about 2 m. Low.
- Kc at grain filling: wheat 0.40, barley 0.35, oats 0.35, maize 0.60. These are end-of-season values; grain filling is mostly mid-season (about 1.15). ETc shown is roughly half during that stage; dose effect is small because ETc enters only through p.
- Rain gate (8264–8266): "0.8·P / 0.6·P, USDA SCS" is not the SCS method; home-made. Used only as a ≥ 5 mm switch. Low.
- `SOIL_PROFILE.ks_mm_hr` and `readily_available_fraction`, and the crop-level `M_field_capacity` / `wilting_point`, are read by nothing. The crop-level pair looks like soil hydraulics but is on the %-of-TAW scale; a future reader could misuse it.
- Zones (19528–19562): each zone reuses the **field's** IPSI veto and the field's SOILCAL state with the zone's own probes. A zone can be vetoed for water-logging or cold measured elsewhere. Disclosed in the card text; low.

---

## 2. Crop parameters that look suspicious (only these)

From `CROP_PROFILE`, compared with FAO-29 / FAO-56 values recalled from memory.

| Crop | Parameter | Kernel | Expected | Note |
|---|---|---|---|---|
| almond | `max_tolerance_ECe` | 2.8 | 1.5 | 2.8 is the 75 %-yield value |
| apricot | same | 2.0 | 1.6 | |
| plum | same | 1.9 | 1.5 | |
| eggplant | same | 1.5 | 1.1 | |
| sugar beet | same | 7.7 | 7.0 | 7.7 is cotton's |
| zucchini | same | 2.0 | 4.7 | conservative side |
| wine grapes | same | 1.2 | 1.5 | conservative side |
| olive, carob, mastic, rosemary, bay | `optimal_moisture_range` upper | 35–42 % of TAW | — | refill target far below FC; drives finding 1 |
| strawberry, onion, garlic, almond, pistachio, mint, saffron, thyme | crop `M_field_capacity` < band upper bound | e.g. 65 vs 90 | — | unused field, internally inconsistent |
| olive, vines, maize | `optimal_temp_range.peak` | 31, 29, 30 °C | — | used as optimum of a 24-h mean in BPI; reached only in heat waves |
| wheat, barley, oats, maize | `kc_curve.grain_filling` | 0.35–0.60 | ≈ 1.15 | see 13 |

Soil table (`SOIL_PROFILE`): wilting point / field capacity / saturation are plausible for all 13 classes. `calcareous_clay` (22 / 36 / 52) has no source I can attach.

Root depths, FAO-56 p values (`_SAG_FAO56_P`, 37 entries marked T22) and the olive monthly Kc table look plausible; I did not check p against Table 22 entry by entry.

---

## 3. Inputs that should matter and are ignored

- **Water actually applied.** No flow-meter, valve-event or controller data is read anywhere in the kernel (search for meter / flow / pulse / valve returned nothing in scope). The farmer's "Πότισα" button is only recorded. The dose is never compared with what was applied, and SOILCAL infers wetting events from moisture jumps alone.
- **Forecast rain.** The kernel carries the Open-Meteo forecast (`_sagForecast`) but the irrigation decision uses only rain already fallen.
- **Soil infiltration rate.** `ks_mm_hr` is in the table "to cap the application rate" and is not used; duration is dose ÷ rate with no ponding check.
- **Depletion state.** `Ks`, `Dr`, `depletionPct` are computed and dropped (see 1).
- **DLI.** Correct time-integrated light exists and is not used for BPI (see 12).
- **Inside-greenhouse T/RH** when a station exists (see 6).

---

## 4. Reviewed and found CORRECT

- `calculate_VPD` (13498–13500): Tetens 0.6108·exp(17.27T/(T+237.3)), VPD = es·(1 − RH/100). Correct (instantaneous value, as labelled).
- `calculate_ET0_Hargreaves` (6836–6861): 0.0023·(T+17.8)·√ΔT·Ra with Ra converted by 0.408. Correct.
- `calculate_ET0_PM` (6866–6936): γ, Δ, es as mean of e°(Tmax), e°(Tmin), Ra, Rso, Rns, Rnl, equation 6 with G = 0. Correct; FAO-56 Example 18 → 3.85 (book 3.9; the small gap is from using mean RH). The cap Rs ≤ Rso is sensible.
- ET0 inputs (7925–8098): 24-h means for T, RH and wind, 24-h integral for radiation, fallback order, coverage rule. Correct in principle (rolling 24 h, not a calendar day — acceptable). Covered-crop correction gives 4.09 vs 7.00 mm/d outside (58 %), plausible; the method itself is an adaptation with no reference.
- `_sagFao56P` (7416–7421): p + 0.04·(5 − ETc), limits 0.1–0.8. Correct.
- TAW / RAW arithmetic in `_sagFao56Balance`. Correct (but see 1 on what is used).
- Light ring (7154–7248): lux·minutes → DLI (×0.0185) and MJ/m² (×0.0079), hour bucketing, coverage. Units correct.
- Wetted fraction from emitter geometry (7712–7778): circle and lens-overlap area. Exact for a line of equal circles, including close spacing (checked by inclusion-exclusion by hand). Bulb diameters not verified against the source table.
- Volume arithmetic: mm × m² = litres; stone fraction; duration = gross mm ÷ application rate on the same whole-area basis. Correct.
- Rain is zeroed for covered crops before any consumer (20589–20595). Correct.
- `oliveKcByDayOfYear` interpolation, including the year wrap. Correct.
- `calculate_CropGDD` (6292–6296): hourly (T − Tbase)·h/24 with horizontal upper cut-off. Correct method; see 6 for which temperature it receives.
- Hilhorst / Topp / temperature reduction / dilution formulas in `_sagEcChain`. Correct as formulas (see 11 for use).
- Conversion of the crop band from % of TAW to vol-% (12740–12741). Correct arithmetic.
- `_sagIpsiRunning` daily mean of IPSI. Correct.
