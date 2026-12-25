# Stage 1 — adversarial verification of the kernel mapping

Target: `analysis/runPerTich.js` (v50.204, working tree 2026-12-25). Compared against
`analysis/ΕΛΕΓΧΟΣ/stage1_2026-12-25/B_kernel.md` and the kernel statements of
`reports/ΧΑΡΤΟΓΡΑΦΗΣΗ_ΔΕΔΟΜΕΝΩΝ_ΣΤΑΔΙΟ_1_2026-12-25.md`.
Read-only. Nothing in the repository was changed, no external service was called.
Line numbers are those of the file as read. UNDETERMINED = could not be settled from this file.

Overall: the central claim of the mapping (hourly indicators use one instantaneous sample, not an
hourly mean) survives. 7 of 16 claims are fully correct, 9 are partly correct (the core is right, a
detail or a scope statement is not). No claim is flatly wrong. The mapping has real omissions
(section Part 2 / Part 3), three of which change what Stage 2 should ask.

---

## PART 1 — verdicts on the 16 claims

| # | Verdict | Lines read | Reason |
|---|---|---|---|
| 1 | CORRECT (one caveat under 16) | 13467–13502, 13313–13455, 6229–6366, 8914–9392, 12874–13296, 12265–12535, 19203–19308, 17966, 18125 | VPD, pest GDD, crop GDD, infection hours, IPSI air inputs and the EC chain all read `[0].value` of the `last_item` key. No code assigns to `data.air_temperature / temperature / air_humidity / humidity`; the two hourly-mean readers (`_sagShadowRead`, `_sagHourPacket`) are date-expired and never wrote into measurement keys anyway. The only hourly statistic that replaces a last sample is the leaf median. |
| 2 | CORRECT | 13313–13455 | `const gdd_hour = diff > 0 ? diff * _sagTickHours() / 24 : 0;` with `T_effective = Math.min(Number(airTemp), T_upper)`. |
| 3 | PARTLY | 18164–18187, 8982–8987, 9082, 9111–9114 | Statistic is right (65 min, qty 10, `med = vals[Math.ceil(n/2) − 1]` on a descending sort; hour judged by the median, else last sample). But `leaf_moisture_hour_max` IS consumed: `_weNow = max(last sample, hour max)` feeds `leaf_moisture_prev_hour`, the wetting-event test (prev ≤ 15 and now ≥ 30, covered fields) and the evening-wetting state of `leaf_band_shadow`. B_kernel says "consumer not found" and attributes the wetting event to the last sample. |
| 4 | PARTLY | 9555, 18654–18830, 18850, 18945–19060, 19102–19170, 18554–18615, 19298, 20341–20380 | Window is rolling `[now − 24 h, now]`, correct. "Recomputed on every hourly tick" is imprecise: the `avg/max/min/sum` fetches for air T, RH, wind, light sum and soil channels are **not gated by any tick** — they run on every invocation. Tick-gated are: light ring raw read and rain (hourly or daily tick), leaf 65-min read (hourly tick), diagnostic raw series + RH/leaf daily `max` (daily tick, or stats missing, or older than 26 h). How often the analysis is invoked is UNDETERMINED from this file; if it is invoked hourly the two statements coincide. |
| 5 | CORRECT (item left open by the mapping is now closed) | 15994–16011, 18790–18821, 19102–19170, 16369–16379 | Gate n ≥ 6 and span ≥ 6 h, unknown coverage passes (`return cov ? cov.ok : true;`). Gated: air T avg **and max and min** (same statistic of `air_temperature`), canopy T avg/max/min, RH avg, soil moisture and soil temperature avg per channel. Not gated: `wind_speed_kmh_avg`, `light_intensity_sum`, rain. Wind and light cannot be gated at all: they have no diagnostic series (`_SAG_DIAG_VARS` holds only air T/RH, soil moisture/temperature, leaf moisture, pipe ADC). |
| 6 | CORRECT | 11431–11569, 11361, 18824–18828 | Still live. Order: `light_intensity_sum` (truthiness test) → last sample of `light_intensity` → estimate (`_sagBpiLightEstimate`). `totalPAR = lux_to_par(sum of raw lux samples)`; `P_base = totalPAR × LUE`; BPI = `P_base × f_Temp × f_Soil × f_IPSI`. The light ring (DLI, Rs) is not used by BPI. The estimate reads the forecast record (see Part 2, omission). |
| 7 | PARTLY | 7925–8098, 6836–6936 | Inputs confirmed: rolling 24 h `air_temperature_avg/max/min` (no fallback to last sample — ET0 becomes null if the gate refuses them), RH avg else last sample, wind avg else last sample `/3.6`, `Rs = rs_mj_m2_day` from the light ring. Pressure: `P_atm = 101.3 * Math.pow((293 - 0.0065 * elev) / 293, 5.26);` with `elev = parameters.elevation` (default 100) — the barometer is not used; this is now verified, not inferred. No wind height conversion (u2 passed straight in). Day of year from `new Date(now.getFullYear(), 0, 0)` = runtime local time. What the mapping misses: ET0 does **not** enter the litres. See claim text under "dose" in Part 2: ETc only moves the start threshold through `_sagFao56P` and the split-advice text. |
| 8 | PARTLY | 8719, 9069–9071, 10815–10819, 10934–10935, 7989–7991 | `_sagRhEff` has exactly one call site (9070, infection hours). So it is absent from VPD and ET0 (correct) — but it is also absent from the rest of the disease chain: fire blight wet condition (`_fbRH >= 95`, 10935), pest phenology RH, the hybrid soil-canopy model. "Only in the disease chain" should read "only in the infection-hours function". An instrument with a ceiling below 95 can never satisfy the fire blight RH condition. |
| 9 | PARTLY | 10593–10603, 10773–10783, 10985–10987, 10846–10870 | W(T): `air_temperature_avg` (rolling 24 h, gated) else last sample — correct, but only for pathogens that have a row in `_SAG_WET_HOURS_BY_T`; the others use the fixed `requiredDurationHrs` with a different risk scale (1.0 / 0.5 × ratio). `const _hsForModel = 1;` — correct for the multiplier. But IPSI still enters FIR for soilborne models: `_ipsiNorm = ipsiAvg / 10` is passed to `_computeSoilborneER`. "Host stress fixed at 1" is true only for the multiplier. |
| 10 | CORRECT | 18945–19060, 9497–9550, 20589–20599 | Order counter → `rain_height` sum × step factor (cap 200) → `rain_gauge` mean × 24; a counter that exists but is invalid leaves the value unknown. Covered fields: every `rain_height*` key set to `[{value: 0}]` before any calculation. Hourly fallbacks use `moment().subtract(1, "hours")` (19028, 19051). |
| 11 | CORRECT | 15791–15900, 15717–15760 | Rolling arithmetic mean `(a*k + b)/(k+1)` per key across devices; declared `soil_ref_device` replaces the mean only if fresh ≤ 360 min, shares a depth and is not kill-flagged. Note: station `air_temperature` and canopy `temperature` are different keys and are never averaged together. |
| 12 | PARTLY | 14693–14816, 14853–14889, 20355–20361, 5595–5612, 8914–9392, 20940 | TTL 12 h / 50 h, tick clamp [0.5, 2], GDD gap fill ≤ 48 h: correct. Infection-hour counters get no gap fill: confirmed (no use of `_sagTickGapHours` in that function), no longer an inference. Incomplete: (a) TTL patterns are tested **before** state patterns, so a state-like key that matches a TTL regex is mortal — `ipsi_running_avg/_count` expire at 12 h; (b) `soilcal_state` is in **no** state pattern → default 50 h, while it is re-emitted only on the daily tick. A gap of more than ~50 h between daily ticks drops the learned soil limits. Same for `leaf_moisture_prev_hour`, `leaf_band_shadow`, `soilsat_last_*` (50 h default). |
| 13 | PARTLY | 13343, 7937–7939, 5289, 5516, 5685–5712, 6092–6095, 10094, 14034, 6941, 13865–13870, 20699, 20851, 10183 | The three bases exist as stated. The list of runtime-local-time uses is too short: besides the pest GDD year and the ET0 day of year, runtime local time also drives the crop season key and season start date, the month used for climate normals, the olive chill season, the olive Kc by day of year, the nematode season month. `calculate_PEI` uses `Date.now()` rather than the run clock. Which zone the runtime uses is UNDETERMINED from the file. |
| 14 | CORRECT | 224–300, 19874–19917, 16168–16191, grep of whole file | `uv_index` and `barometric_pressure_hpa` appear only in the type map and the range table; `wind_direction_sensor`, `wind_chill`, `heat_index`, `thw_indexc` only in the type map. No `water_meter`, `pulse`, `valve` string anywhere. (A range rejection of UV or pressure still counts in the sensor-quality counter.) |
| 15 | PARTLY | 13045, 13071, 13154, 13201, 12941–12956, 21612–21616 | `const f_T_diff = 1.0;` and `ipsi_avg` = current hourly IPSI: both correct. But leaf temperature is not unused in IPSI: `T_diff` gates entry into the waterlogging branch (`!_hasLeafSensor || T_diff > 1.0`) and the cold-soil branch (`> 0.5`), and it sets the confidence level and the "unshaded sensor" state. B_kernel 1d says "leaf_temperature — not used". |
| 16 | PARTLY | 12000–12002, 12069–12080, 12119–12160, 19956–20016, 15944–15983 | Last sample is preferred, but the key lists end with the 24 h means: `'soil_moisture', 'soil_moisture1', 'soil_moisture_avg', 'soil_moisture1_avg'` and `'soil_moisture2', 'soil_moisture2_avg'`. `_sagNumFrom` skips an emptied key, and the range gate tests each key separately, so when the last sample is rejected (for example below 0.5) and the 24 h mean is in range, IPSI and the dose silently run on the **24 h mean**. Range [0.5, 60] (100 on substrate): correct. The 360-min rule is visibility plus the decision-sensor test; it does not stop IPSI or the dose from using an older last sample. |

---

## PART 2 — parts the mapping did not read

### 2.1 Fetch inventory (every `getData` site)

| Line | Device | Variables | Query / window / qty | When |
|---|---|---|---|---|
| 15592 | field | `field_bundle` | qty 1 | every run |
| 20630 | field | `forecast` | qty 1 | every run |
| 19224 | every typed instrument | all variables of its type (+ bare names for single-depth probes) | `last_item`, start = now − 24 h | every run |
| 18661–18681 | em300_th / em320_th | `temperature` avg, max, min; `humidity` avg | server aggregate, rolling 24 h | every run (not tick-gated) |
| 18751–18783 | s2120 | `air_temperature` avg, max, min; `light_intensity` sum; `air_humidity` avg; `wind_speed_kmh` avg | server aggregate, rolling 24 h | every run (not tick-gated) |
| 19102 | se0x / lse02 | `soil_moisture1/2`, `soil_temperature1/2` | `avg`, start = now − 24 h, no `end_date` | every run |
| 19139–19170 | lse01 | `soil_moisture`; `temp_soil` (else `soil_temperature`) | `avg`, same window | every run |
| 18850 | s2120 | `light_intensity` | raw since last ring hour (or 24 h reseed), qty 10000 | hourly or daily tick |
| 18168 | lms01_ls | `leaf_moisture` | raw, last 65 min, qty 10 | hourly tick |
| 9498 | s2120 | `rain_height_acc` | qty 1 at or before a given time (window start and end, 24 h and 1 h) | hourly or daily tick |
| 9535 | s2120 | `rain_height_acc` | raw series start→end, qty 2000, only when end − start is negative (counter reset) | same |
| 9511 | s2120 | `rain_height` | last 13 points (step estimate) | same, only without a counter |
| 18961 / 18980 | s2120 | `rain_height` sum 24 h; `rain_gauge` avg 24 h | server aggregate | same, only without a counter |
| 19025 / 19048 | s2120 | `rain_height` sum 1 h; `rain_gauge` avg 1 h | start = `moment()` − 1 h | same |
| 18554 | every typed instrument | diagnostic variables of its type + battery names | raw, rolling 24 h, qty 400 | daily tick, or no stored stats, or stats older than 26 h |
| 18585 | s2120 / em300 / em320 | RH | `max` 24 h; backfill 20 daily maxima when ring < 7 days | inside the diagnostic branch |
| 18604 | lms01_ls | `leaf_moisture` | `max` 24 h; backfill 9 days when ring < 5 | inside the diagnostic branch |
| 15776 | field | `soil_sensors` | qty 1 | hourly if same-depth candidates exist, else daily |
| 21053 | field | `spray_declaration`, `inspection_declaration`, `action_log`, `declaration_undo`, `case_seed` | qty 25 since last processed | per field (gating not read: UNDETERMINED) |
| 18438 | field | `location` | qty 1 | position fallback only |
| 19677 / 19681 | field | `zonecard_shadow` qty 1; seed: `field_bundle` qty 1000, 40 days | — | hourly tick, covered fields, not substrate |
| 19798 / 19806 | field | `dryair_shadow` qty 1; `field_bundle` qty 200 (or 500, 10 days when seeding) | — | hourly tick, covered fields, 19:00–22:59 Athens, once per day |
| 17966, 18125 | probes / all | hourly raw reads of the two expired shadow experiments | — | inert since 2026-11-08 and 2026-11-16 |

Not in the mapping: single-depth probe types `lse01_shallow` / `lse01_deep` get **no** `_avg` fetch at all
(only the se0x/lse02 and lse01 branches exist), so their waterlogging-persistence and "rain still
arriving" tests run without a 24 h mean.

### 2.2 `_sagDetectFaults` / `_sagSensorFaults` (16434–16965)

| Input | Statistic | Rule | Effect |
|---|---|---|---|
| diagnostic series per variable | n, distinct values (4 decimals), min, max, range, span in hours | — | stored as `diag_stats__<device>` (never expires) |
| last-sample age per instrument | freshest own channel | nothing present and age > 24 h → "silent" | **kill** |
| channel validity | — | communicates but every channel invalid | **kill** |
| age vs type limit | 180 min (station, air, leaf), 720 min (soil, pH, pipe) | stale | warning |
| distinct = 1 | rail value 0/100: n ≥ 24 and span ≥ 6 h; otherwise n ≥ 48 and span ≥ 18 h | all temperature channels frozen → **kill**; only moisture frozen → warning | |
| soil temperature range | > 18 °C with n ≥ 12, span ≥ 12 h, and moisture < 5 or EC < 20 | probe out of soil | warning only |
| air temperature | max ≥ 50 or range > 28 | overheating sensor | warning |
| shallow moisture range vs rain | rain 24 h ≥ 25 mm and range < 0.5 | probe outside wetting zone | warning |

Kill = the instrument's channels (including its `_avg/_max/_min/_sum` keys, `_SAG_DEV_CHANNELS`) are set
to `[]` where it is the only contributor. So the diagnostic series does change agronomic values.
Information lost: the series itself (kept only as six numbers per variable). No diagnostic series
exists for EC, wind, light, rain, dew point, leaf temperature — those channels cannot be found frozen.

### 2.3 Forecast (17160–17536, 11361, 5914)

| Use | Input | Statistic | Rule |
|---|---|---|---|
| validity | `run_at`, base date, UTC offset | — | refused if older than 12 h, expired, or < 6 future hours |
| frost | hourly temperature, next 48 h | minimum | ≤ 2 warning, ≤ 0 alert |
| heat | same | maximum and count of hours ≥ crop optimal max (+3 severe) | per crop |
| rain ahead | hourly precipitation | sum over 48 h ≥ 3 mm | not on covered fields |
| infection ahead | T, RH, precipitation | longest run of consecutive hours with T in range, RH ≥ pathogen minimum, wet proxy (rain > 0 or RH ≥ 90) | wetness pathogens only, not covered, skipped when a measured card already exists |
| **BPI light estimate** | `radiation.shortwave_radiation_sum` for yesterday's local date | one daily value; else 0.16·√(Tmax − Tmin)·Ra | used when the lux sum and last sample are missing |
| **elevation** | `forecast.elevation` | — | preferred over the form for GDD seeding, GDD gap fill and the season anomaly; ET0 uses the form elevation instead |

The two bold rows are missing from the mapping, which says the forecast feeds alerts only.

### 2.4 `computeSoilMoistureLimits` and SOILCAL learning (12588–12772, 20838–20949)

- Limits: wilting point, field capacity, saturation from the soil-texture table (default loam);
  lower/upper = WP + band % × (FC − WP), band per crop stage.
- SOILCAL replaces the table when the state has ≥ 3 events and FC between 3 and 55 **and** the learned
  values contradict the table (learned FC below the table refill point, or learned floor more than 3
  points below table WP). WP is scaled from the nearest texture class; lowered to floor − 0.5 if needed.
- Learning runs once per day on the daily tick. Inputs: current root-zone sample (same key lists, so
  possibly the 24 h mean) and **the min and max of the 24 h diagnostic series** read from
  `diag_stats__*` (`_scRange`, 20864–20886). Wet day = range ≥ 5 or rise ≥ 4 since the previous day.
  FC = 0.75 × old + 0.25 × current on the day after a wet day; floor follows the daily minimum.
- Consequence for the mapping: B_kernel 1e says the diagnostic series is "not used for any agronomic
  value". It feeds the learned soil limits, which feed IPSI and the dose.
- `_scRange` takes the min/max over the statistics of **all** instruments of the field, not of the
  decision sensor.
- State `soilcal_state` lives 50 h (see claim 12).

### 2.5 Dose — `calculate_IrrigationVolume` (7780–8588)

Runs on the hourly tick, from instantaneous root-zone moisture.

| Element | Source | Statistic |
|---|---|---|
| vetoes | `ipsi_stress_type` of the same tick | dormancy, cold, waterlogging |
| moisture now | `_sagRootZoneMoisture` | last sample (24 h mean as silent fallback), two depths weighted 0.40/0.30/0.20/0.10 |
| due? | `_mSoilNow <= _startAt` | start threshold = FAO-56 RAW point bounded by the crop band |
| litres | `wettingDepth_mm * _area * _fw * _fineEarth * _deficitPct / 100` | deficit = upper limit − moisture now, capped at TAW |
| ET0 / ETc | rolling 24 h inputs (claim 7) × Kc (stage, or olive by day of year) | enters only `p` (`base + 0.04 * (5 - ETc)`), i.e. the start threshold, and the "split over days" text. **Not added to the litres.** |
| rain | `rain_height_daily` (rolling 24 h) × 0.8 (< 75 mm) or 0.6 | inhibits only if effective ≥ 5 mm **and** still arriving (1 h rain ≥ 1 mm, or moisture now > 24 h mean + 0.5, or no 24 h mean) |
| leaching | `ecw / (5 * ece_max - ecw)`, capped at 1 | ECw from the form or water class; `ece_max` = crop tolerance from the crop table. **The soil EC sensor is not used.** |
| gross | `irrigationTargetLiters * (1 + leachingRequirement) / efficiency_factor` | efficiency from the form (0.30–1.00) or system profile |
| duration | gross mm / application rate | sanity gates on rate and spacing; litres unaffected |

Code observations (not mapping errors): when `rain_height_daily` is 0 the code falls through to
`rain_height.reduce(...)`, i.e. one 5-minute amount stands in for the 24 h rain; the RH read
`air_humidity_avg ?? humidity_avg` does not fall through when the station key was emptied to `[]`.

### 2.6 Zones, zone shadow, dry-air shadow, leaf band, PEI

- `_sagZonesForCrop` (19528): for each zone, soil keys replaced by the **arithmetic mean of the last
  samples of the zone's probes** (including their `_avg` keys), then the same dose function. Result
  goes to `field_bundle_2`; trimmed to 9000 characters by dropping zones from the end.
- Zone shadow (19588–19694): one sample per 6 h UTC slot = the already-packed `soil_moisture_rootzone`
  and start threshold of the first crop; stale or fault-flagged samples skipped; day min/max kept;
  learned band = 10th percentile of daily minima − 1 and 90th percentile of daily maxima + 1 over
  ≥ 8 wet days in 14. Only crop index 0.
- Dry-air shadow (19711–19824): reads back the field's own hourly bundles; per Athens hour 08–18 the
  **last** bundle's VPD (itself one instantaneous sample); `dry6` = mean of the six highest hours,
  needs ≥ 8 hours. It is a statistic of hourly spot values, not of the hour.
- `leaf_band_shadow`: built inside infection hours from the hour median (or last sample) and
  `max(last, hour max)`; covered fields only; internal.
- `calculate_PEI` (10159–10215): inputs are form values (product, spray date), `Date.now()`,
  exponential decay to 10 % at `residualDays`, minus `washoffFactor ×` (wash-off accumulator, else
  rolling 24 h rain), minus `uvDegradationFactor × days` (constant; the UV sensor is not used).

### 2.7 `packCalculatedIndicators` and fleet writer (14924–15585, 22123–22294, 18378)

- Dropped always: every numeric `fir_<pathogen>` and `pei_<pathogen>` (`_bundleDeadWeight`); only
  `fir_message_*` cards are stored. The numeric risk is therefore not in the hourly record.
- Carry-forward of any key not produced this run, with TTL; ≥ 1 h old is marked stale.
- Size cap 9200 base64 characters. Order of loss: texts of stale carried entries → texts of fresh
  entries by priority (pathogen cards and action cards last) → whole stale keys → inventory texts.
  Keys with infinite TTL are never touched.
- Rounding happens at the producers, not in the packer (IPSI 2 decimals, GDD 1–3, EC 2, moisture 2).
- Eight EC values are also written as separate series rows.
- Fleet writer: one `fleet_field` row per field (JSON trimmed in steps to 8000 characters) and one
  `fleet_summary`. No measurement data.

---

## PART 3 — logical errors and internal contradictions

1. **"Not used for any agronomic value" (B 1e row 3, B §4 row 3; Greek summary "μόνο για διαγνωστικά οργάνου")
   contradicts the code and B's own row 4.** The diagnostic series (a) feeds SOILCAL through its min/max,
   (b) decides whether a 24 h mean is accepted, (c) can withdraw an instrument's channels.
2. **"The only exception is leaf moisture" (Greek summary, finding 2, and "για κάθε μέγεθος πλην φύλλου")
   contradicts the summary's own table.** Light route (α) reads every raw sample into hourly
   time-weighted means; rain uses a counter difference or a server sum. The statement holds for air
   T, RH, soil, EC, wind — not "every quantity".
3. **Soil conductivity row of the Greek summary lists "κλάσμα έκπλυσης στη δόση" as a use of the
   sensor.** The leaching fraction uses the crop tolerance constant and the form's water EC only.
4. **"ET0 → irrigation dose" (B 1m) overstates.** ET0 moves the trigger threshold, not the litres.
5. **"Recomputed on every hourly tick / κάθε ώρα"** — the aggregates are fetched on every invocation;
   only some reads are tick-gated (claim 4).
6. **B 1d and B §4 disagree with the code on the hour maximum** (claim 3); the Greek summary carries
   it as ΥΠΟ ΕΛΕΓΧΟ, which is now resolved.
7. **B 1d "leaf_temperature — not used" in IPSI** contradicts the branch gates at 13154 and 13201.
8. **B 1e "prefers the raw last sample over `_avg`" hides a behaviour**: the fallback is silent and is
   triggered by the range gate itself. The Greek summary states "τελευταίο δείγμα" without the fallback.
9. **"RH-ceiling correction only in the disease chain"** is wider than the code: one call site.
10. **B §3 never-expire list** omits that TTL patterns win over state patterns and that
    `soilcal_state` is mortal at 50 h.
11. **B 1l forecast row** ("alerts") omits the BPI light estimate and the elevation use; as a result
    two different elevation sources (forecast for GDD, form for ET0) go unnoticed.
12. **"Rain is the only quantity with a full coverage rule" (Greek summary, finding 4)** — inside the
    kernel the light ring also has coverage % and a daylight-complete rule.
13. **B §2 "refused → consumers fall back to the last sample"** is true for BPI and W(T), not for
    ET0, which gets no temperature at all and returns null.
14. Items B left as INFERRED that are now verified true: max/min pass the avg gate; ET0 pressure
    from elevation; infection counters get no gap fill.

Left UNDETERMINED: invocation cadence of the analysis; time zone of the runtime; which pathogens
have a W(T) row; gating of the declarations fetch (21053); the bodies of the soilborne / nematode
soil readers were not re-read (B's description of them was not tested).
