# Stage 1 / B — Kernel data lineage (`analysis/runPerTich.js`)

Source read: `analysis/runPerTich.js`, version string `v50.204 · 2026-12-25` (line 8), 22,580 lines. Read-only mapping, no judgement.
All line numbers refer to that file as it is in the working tree on 2026-12-25.

Conventions used below

- "last sample" = TagoIO `query:'last_item'` with `start_date = now − 24 h` (generic read, lines 19203–19308). It is one instantaneous reading, whatever its age inside the last 24 h.
- "24 h avg/max/min/sum" = TagoIO server-side aggregate over a **rolling** window `[now − 24 h, now]` (one clock per run, `_sagRunClock`, 9555). Not a calendar day.
- "tick hours" = hours since the previous hourly run, clamped to 0.5–2 h (`_SAG_TICK_H_MIN/MAX`, 9487; set at 20356).
- INFERRED = my conclusion from reading code paths, not a statement in the code. "not found" = searched, no occurrence. "not read" = code exists but I did not read it in detail.
- A-then-C = aggregate first, then compute the formula. C-then-A = compute per sample, then aggregate. "single sample" = formula applied to one instantaneous reading, no aggregation on either side.

## 0. How a run is structured

| Item | What the code does | Lines |
|---|---|---|
| Hourly tick | `hourTich` true when ≥ 55 min since tag `lastHourTich` (true on first run) | 20341–20369 |
| Daily tick | `dailyTich` true only on an hourly tick and when > 1435 min since tag `lastHDailytTich`; first time: when `hourTichCount` > 23 | 20370–20380 |
| Tick length | `_SAG_TICK_H` = minutes since last hourly tick / 60, clamped to [0.5, 2]; the excess goes to `_SAG_TICK_GAP_H` | 20355–20361, 9486–9487 |
| Gap fill limit | `_SAG_TICK_GAP_MAX_H = 48` (climatological fill of GDD for missed hours) | 5597 |
| Field list | devices with tag `isField = yes`, de-duplicated by id | 20420–20467 |
| Per field order | `getMeasurements` → (covered field: every `rain_height*` key set to 0) → `calculate_VPD` → forecast read → wash-off accumulator → EC reference → per crop: crop GDD → stage → IPSI → running IPSI mean → root zone → moisture limits → irrigation volume → zones → BPI → pest GDD → infection hours → FIR | 20583–20700, 21446–21715 |
| Covered fields | all `rain_height*` values overwritten with 0 before any calculation | 20589–20599 |

## 1. Main table — one row per input variable × use

### 1a. Air temperature (`air_temperature` from s2120; `temperature` from em300_th / em320_th)

| variable | fetch (query/window) | statistic used | quality/freshness rules | corrections | consumed by | A-then-C or C-then-A | information lost | line refs |
|---|---|---|---|---|---|---|---|---|
| air_temperature / temperature | generic `last_item`, last 24 h | last sample | plausibility [−25, 50] °C (upper 65 on covered fields); age limit 90 min is visibility only for VPD | none | VPD (`calculate_VPD`) | single sample (nonlinear es(T) on one reading) | all other samples of the hour (3–12 per hour depending on 5 or 20 min rate) | 13467–13502, 19203–19308, 19874–20026, 15944–15983 |
| same | same | last sample | if age > 90 min the last value is still used and status becomes "estimate" | upper cut-off `min(T, T_upper)`; T_upper = `activityTempRange.max` or 35 | pest GDD (`calculate_GDD`): `(min(T,Tup) − Tbase) × tickHours/24` | single sample scaled by tick hours (not a mean of the hour, not (Tmax+Tmin)/2) | within-hour variation; diurnal shape only through hourly sampling | 13313–13455 |
| same | same | last sample | same | T_base = crop `optimal_temp_range.min`, T_upper = `.max` or 35 | crop GDD (`calculate_CropGDD`) → stage by GDD, FAO stage, thermal anomaly | single sample × tick hours | same | 6229–6366, 21446–21517 |
| same | same | last sample | air age > 90 min → infection counters frozen (kept, not zeroed); if station silent and leaf sensor fresh, leaf temperature is used instead | canopy cooling −1.5 °C in dew rule (`_SAG_CANOPY_COOLING`) | infection hours (`calculate_InfectionHours`): tempOk = last T inside `optimalTempRange`; fire blight degree-hours base 18.3 × tickHours | single sample decides the whole hour | within-hour samples | 8914–9392, 8683–8692 |
| same | same | last sample | — | — | IPSI heat term: T > crop optimal max (default 36) and VPD > 1.8 → `min(10, excess×0.35 + (VPD−1.8)×1.2)` | single sample | — | 12874–13296 |
| same | same | last sample | — | — | FIR: availability gate; wound/bacterial models temperature factor (triangular on `T_optimal_C`); GDD-pest fallback rate; heat-only stress when IPSI missing | single sample | — | 10668–10674, 9793–9800, 9829–9835, 10807 |
| air_temperature (s2120) | `avg`, `max`, `min` over rolling 24 h | `air_temperature_avg/max/min` | avg accepted only if daily diagnostic shows n ≥ 6 and span ≥ 6 h (`_SAG_AVG_MIN_N`, `_SAG_AVG_MIN_SPAN_H`); unknown coverage → accepted; max/min: gate not found for max/min specifically (INFERRED: same gate helper, not verified) | none | ET0 (Penman-Monteith: es = mean of es(Tmax), es(Tmin); else Hargreaves) | A-then-C, as in FAO-56 daily method, but on a rolling 24 h window | hour-by-hour course; window is not a calendar day | 18741–18820, 7925–7927, 6836–6866, 15994–16011 |
| same | same | `air_temperature_avg` | same | — | BPI temperature factor (daily tick); night temperature from `air_temperature_min`; PTQ ring = Rs / (Tavg − Tbase) | A-then-C (trapezoid factor on the 24 h mean) | distribution of temperature within the day | 11431–11830 |
| same | same | `air_temperature_avg`, `air_temperature_max` | fallback to last sample if avg absent | — | FIR: wet-hours-required table `_sagWetHoursReq(T)` uses 24 h mean T; pest phenology temperature; summer arrest if day max > 31 °C (`_SAG_HEAT_ARREST_MAX_C`, olive fly only); fire blight mean-T threshold 15.6 | A-then-C | temperature during the actual wet period (the 24 h mean is used, not the mean of wet hours) | 10773–10775, 10810–10828, 10930–10931, 13856 |
| temperature (em300/em320) | `avg`, `max`, `min` over rolling 24 h | `canopy_temperature_avg/max/min` | same avg gate | copied to `air_temperature_avg/max/min` only when the station does not supply them (never averaged with the station) | same consumers as above when no station | A-then-C | — | 18654–18736, 19310–19382 |

### 1b. Air humidity (`air_humidity` s2120; `humidity` em300/em320)

| variable | fetch | statistic used | quality/freshness rules | corrections | consumed by | A-then-C or C-then-A | information lost | line refs |
|---|---|---|---|---|---|---|---|---|
| air_humidity / humidity | generic `last_item`, 24 h | last sample | plausibility [1, 100] %; no age check in VPD | none (the RH-ceiling correction is **not** applied here) | VPD: `es − RH/100·es` | single sample | other samples of the hour | 13467–13502 |
| same | same | last sample | air age > 90 min → counters frozen | RH-ceiling correction `_sagRhEff`: if the instrument's 21-day ring of daily maxima shows a ceiling (≥ 7 days, tolerance 1.0, ≥ 5 hits, ceiling between 85 and 96), readings ≥ ceiling − 0.5 become 100 and the 8 points below are stretched linearly; cancelled if any air instrument of the field reaches ≥ 96 | infection hours: RH gate `RH ≥ min(optimalHumidity.min, 90)`; wetness rule RH ≥ 90 (weight 0.6); recomputed Magnus dew point (a = 17.62, b = 243.12) | single sample decides the hour | within-hour samples | 8704–8730, 8869–8908, 8914–9392 |
| same | `max` over 24 h, once per day; backfill 20 days when ring has < 7 days | daily maximum ring (21 days) | — | — | RH-ceiling detection only | — | — | 18576–18596 |
| air_humidity (s2120) | `avg` over rolling 24 h | `air_humidity_avg` | avg coverage gate | none | ET0 (ea = RHmean × es); pest phenology RH (`_phRh`) | A-then-C (FAO-56 allows RHmean form) | RHmax/RHmin are not fetched | 18741–18820, 7780–7930, 10815–10819 |
| humidity (em300/em320) | `avg` over rolling 24 h | `humidity_avg` | avg coverage gate | none | same as above when no station | A-then-C | — | 18654–18736 |
| air_humidity / humidity | generic `last_item` | last sample | — | none | FIR fire blight wet condition RH ≥ 95; hybrid soil-canopy model canopy RH threshold | single sample | — | 10934–10935, 9882–9884 |

### 1c. Dew point (`dew_point`, sent by s2120 and em300/em320)

| variable | fetch | statistic used | quality/freshness rules | corrections | consumed by | A-then-C or C-then-A | information lost | line refs |
|---|---|---|---|---|---|---|---|---|
| dew_point | generic `last_item`, 24 h | last sample (instrument-computed value) | plausibility [−40, 45] °C; age limit 90 min | replaced by kernel's own Magnus dew point from corrected RH when the RH-ceiling correction is active | leaf-wetness estimate in infection hours: leaf temperature ≤ dew + 0.5 (shaded sensor), or (T − 1.5) ≤ dew (weight 0.8) | single sample | within-hour samples | 8869–8908, 8719–8730, 19874–20026 |

### 1d. Leaf sensor (`leaf_moisture`, `leaf_temperature`, lms01_ls)

| variable | fetch | statistic used | quality/freshness rules | corrections | consumed by | A-then-C or C-then-A | information lost | line refs |
|---|---|---|---|---|---|---|---|---|
| leaf_moisture | raw read, last 65 min, qty 10, on hourly tick (`_sagLeafHourRead`) | `leaf_moisture_hour_med` = "upper median" (element ceil(n/2) of the descending list); `leaf_moisture_hour_max`; n and count of samples > 15 in metadata | values outside 0–100 dropped; leaf age > 90 min → counters frozen for pathogens that need wetness when the source is the sensor | none | hour wetness judgement in infection hours (median preferred, else last sample) | C-then-A is not what happens: samples are first reduced to one median, then one wet/dry decision per hour (A-then-C) | fraction of the hour that was wet (kept only as n and wet count in metadata) | 18164–18200, 8914–9392 |
| leaf_moisture | generic `last_item` | last sample | plausibility [0, 100] | none | fallback for the hour judgement; `leaf_moisture_hours_gt15_today` (uses the last sample > 15, not the median); wetting event (prev ≤ 15 and now ≥ 30, covered fields); `leaf_moisture_max_today` | single sample | — | 8914–9392 |
| leaf_moisture | `max` over 24 h, once per day | 10-day ring of daily maxima | — | — | "stuck dry" check: ≥ 5 days and max ≤ 5 % (`_SAG_LST_*`); sensor disagreement check (10 nights, ≥ 3 h, need 2) | — | — | 18598–18615, 8734, 8756 |
| leaf_moisture thresholds | — | — | — | — | wet > 15 (`_SAG_LWS_WET`), high ≥ 50 (`_SAG_LWS_HIGH`); weight between: (lm − 10)/40 | — | — | 8624–8625 |
| leaf_moisture | from the same values | shadow band 10–15 % | covered fields only | — | internal indicator `leaf_band_shadow` only (`_SAG_LB`: LO 10, EW_RISE 10, EW_H0 17, EW_END0 2, EW_END1 11, EW_DT 2, EW_MAX_H 18) | — | — | 8640 |
| leaf_temperature | generic `last_item` | last sample | plausibility [−25, 60]; age 90 min | none | dew rule on the leaf (leafTemp ≤ dew + 0.5 when shaded: `_SAG_LWS_SHADE_DT` 5, `_SAG_LWS_COLD_DT` 3); replaces air T when the station is silent; daily max of leaf–air difference (`leaf_sensor_dt_max_today/yday`) | single sample | within-hour samples | 8683–8692, 8914–9392 |
| leaf_temperature | — | not used | — | — | IPSI: leaf–air term is a constant (`f_T_diff = 1.0`) | — | the leaf–air temperature difference is not used in stress | 13071 |

### 1e. Soil moisture (`soil_moisture1/2` se0x/lse02; `soil_moisture` lse01)

| variable | fetch | statistic used | quality/freshness rules | corrections | consumed by | A-then-C or C-then-A | information lost | line refs |
|---|---|---|---|---|---|---|---|---|
| soil_moisture* | generic `last_item`, 24 h | last sample per channel | plausibility [0.5, 60] % (upper bound raised for substrate); "all channels 0" → disconnected; age limit 360 min; rejected values are emptied, not substituted | lse01_shallow/deep remapped to channel 1/2; single-depth port selection (T-DEPTH1) | root-zone moisture `_sagRootZoneMoisture`: prefers the raw last sample over `_avg`; two depths weighted by FAO-56 extraction pattern 0.40/0.30/0.20/0.10 (default depths 20/50 cm) → IPSI `f_M_base = min(1, ((lower − M)/(lower − WP))^1.5)`, irrigation dose (deficit to upper limit), zones | single sample (nonlinear exponent 1.5 on one reading) | within-hour and within-day course | 12000, 12119–12160, 12874–13296, 7780–8588 |
| soil_moisture* | `avg` over rolling 24 h per channel (se0x/lse02: no `end_date`) | `<channel>_avg` | avg coverage gate (n ≥ 6, span ≥ 6 h from the daily diagnostic) | none | waterlogging persistence (`_sagRootZone24h`: threshold min(FC×1.1, SAT×0.95) must also hold on the 24 h mean); "rain still arriving" test (now > 24 h avg + 0.5); soilborne and nematode models via `_sagSoilMoistRead` (prefers deep `_avg`) and `_sagSoilMoistAwcPct` | A-then-C | daily min/max of soil moisture are not fetched | 19079–19197, 12032, 9672–9700, 9723–9780, 10028 |
| soil_moisture* | diagnostic raw read, 24 h, qty 400, once per day | n, span and series statistics (`_sagSeriesStats`) | — | — | fault detection and avg coverage gate only | — | the raw series is not used for any agronomic value | 16369–16376, 16434–16750 (16464+ not read in detail) |
| soil moisture limits | — | table by soil texture (default loamy) or learned `soilcal_state` (≥ 3 wetting events, FC between 3 and 55) | — | SOILCAL replaces table FC when the gates pass | lower/upper limits used by IPSI, dose, zones | — | — | 12588–12774 (12672+ not read in detail) |
| multiple probes | — | arithmetic mean across devices for the same key, unless a declared decision sensor (`soil_ref_device`) is fresh (≤ 360 min), shares a depth and is not fault-flagged | divergence flag when probes differ by ≥ 8 points | — | all soil consumers | A-then-C (mean of probes, then formula) | per-probe values kept only in `_sagSoilDev` | 15717–15760, 15791–15900, 15868 |
| substrate (coir) | — | soil moisture and EC keys are deleted from the crop models (`_sagSubstrateMask`) | — | — | no IPSI, no dose, no ECe on substrate; learning state only (10 days, spread ≤ 3) | — | — | 5112–5225 |

### 1f. Soil temperature (`soil_temperature1/2`, `temp_soil`)

| variable | fetch | statistic used | quality/freshness rules | corrections | consumed by | A-then-C or C-then-A | information lost | line refs |
|---|---|---|---|---|---|---|---|---|
| soil_temperature* / temp_soil | generic `last_item` | last sample | plausibility [−5, 45] °C; age 360 min | none | IPSI cold-soil rule (threshold = crop min clamped to [8, 12] ± 2 °C, wet > 0.6 FC); EC temperature compensation (`EC25 = EC/(1 + 0.02(T − 25))`, default 25 when missing) | single sample | — | 12874–13296, 12219–12246 |
| same | `avg` over rolling 24 h | `<channel>_avg` | avg coverage gate | none | BPI soil temperature factor (daily, preferred); soilborne/hybrid models via `_sagSoilTempRead` (deep `_avg` first); nematode degree-days: Baskerville-Emin with (T − 2, T + 2) around the daily value, T_base default 11.2, T_max 35, 14-day history ≥ 7 values | A-then-C; nematode model reconstructs a daily range of ± 2 °C around the mean (the measured daily min/max are not fetched) | measured daily soil min/max | 9652–9670, 9723–9735, 9954–10100, 11431–11600 |

### 1g. Soil electrical conductivity (`conduct_soil1/2`, `conduct_soil`)

| variable | fetch | statistic used | quality/freshness rules | corrections | consumed by | A-then-C or C-then-A | information lost | line refs |
|---|---|---|---|---|---|---|---|---|
| conduct_soil* | generic `last_item` | last sample (µS/cm) | plausibility [0, 20000]; "dead instrument" when < 30 µS/cm at moisture > 15 % (`_SAG_EC_DEAD_US`, `_SAG_EC_MIN_VWC` 0.15) | chain `_sagEcChain`: /1000 → EC25 (2 %/°C) → pore water by Hilhorst with Topp permittivity (offset 4.1) → ECe = pore × θ/θsat; valid only when θ > 0.15 | instantaneous cards `soil_ec_raw`, `soil_ec_pore`, `soil_ece` (no verdict colour) | C per sample (hourly last sample) | within-hour samples | 12195–12246, 12426–12535 |
| same | from the hourly last samples | the sample taken at the driest θ inside the daily-tick window (`_sagEcRefIndicators`) | — | same chain | daily `soil_ec_ref1/2`, zones at ratio 0.7 / 1.5 / 2.0; daily verdict `soil_ec_status` | C-then-A (compute per hourly sample, keep one per day) | all other hourly values of the day | 12265–12323, 20686 |
| same | last sample on the daily tick | one value per day into `ec_hist` | — | — | EC/pH history (daily tick, day key in field time zone, default Europe/Athens) | — | — | 20688–20700 |
| same | last sample | conduct_soil2 → 1 → bare, /1000 | — | none (no temperature compensation here) | nematode risk EC modifier | single sample | — | 10046–10047 |
| same (substrate) | `conduct_soil*_avg` else last sample | one EC25 value per day, 8-day window, trend ± 10 % vs mean of previous 7 days | dead-instrument rule; gap > 3 days restarts | 2 %/°C to 25 °C | substrate EC trend card only | A-then-C | — | 5187–5225 |
| multiple probes | — | mean across devices; divergence flag at ratio ≥ 2.5 and ≥ 200 µS/cm | — | — | — | — | — | 16972–16973 |
| water ECw | not a sensor; from the form / `WATER_PROFILE` classes 0.5 / 1.2 / 2.2 / 3.5 dS/m | — | — | — | leaching fraction `ECw/(5·ECe − ECw)` in the dose | — | — | 5228–5253, 7780–8588 |

### 1h. Light (`light_intensity`, lux, s2120)

| variable | fetch | statistic used | quality/freshness rules | corrections | consumed by | A-then-C or C-then-A | information lost | line refs |
|---|---|---|---|---|---|---|---|---|
| light_intensity | raw read since the last ring hour, qty 10000, on hourly or daily tick | per epoch-hour mean lux × covered minutes (`_sagRingBucket`; a single sample counts as 60 min), merged into a 24-slot ring keyed by UTC epoch hour (`_sagRingMerge`) | plausibility [0, 250000] lux; coverage %; "daylight complete" rule (night arc, edge ≤ 20 % of peak) | lux → PPFD × 0.0185; lux → W/m² × 0.0079 | `_sagRingTotals`: DLI (mol/m²/day), `rs_mj_m2_day` → ET0 radiation (ignored when daylight incomplete and coverage < 75 %; capped at clear-sky Rso; covered fields × transmissivity default 0.65), DLI indicator (≥ 30 green, ≥ 15 yellow), PTQ ring | A-then-C per hour (hourly mean, then linear conversion; conversion is linear so order does not matter) | sub-hourly peaks; spectral differences (one fixed factor) | 7103, 7154–7260, 18741–18900, 6866 |
| light_intensity | `sum` over rolling 24 h | `light_intensity_sum` (sum of raw lux samples; depends on the number of samples sent) | `_sum` keys are exempt from the range check | × 0.0185 via `lux_to_par` | BPI: `P_base = PAR × LUE` (daily tick) | A-then-C; the sum is not time-weighted | the quantity scales with the reporting rate (5 vs 10 vs 20 min) | 11455–11569, 7103 |
| light_intensity | generic `last_item` | last sample | age 90 min | — | BPI fallback when the sum is missing; otherwise estimate from forecast/temperature (T-BPI-LIGHTEST-01) | single sample | — | 11455–11530 |
| multiple stations | — | mean across devices; for daily light keys a zero contributor is ignored | — | — | — | — | — | 15791–15900 |

### 1i. UV index, barometric pressure, wind direction, comfort indices

| variable | fetch | statistic used | quality rules | consumed by | information lost | line refs |
|---|---|---|---|---|---|---|
| uv_index | generic `last_item` | last sample | plausibility [0, 16] | no calculation consumer found (name appears only in the type map and the plausibility table). Pesticide decay uses a fixed `uvDegradationFactor` (default 0.03 per day), not the sensor | everything except presence | 224–300, 19874–20026, 10212 |
| barometric_pressure_hpa | generic `last_item` | last sample | plausibility [850, 1085] | no calculation consumer found; ET0 uses pressure from elevation (default 100 m) INFERRED from the ET0 inputs read | everything except presence | 224–300, 7780–7930 |
| wind_direction_sensor | generic `last_item` | last sample | — | no calculation consumer found | — | 224–300 |
| wind_chill, heat_index, thw_indexc | generic `last_item` | last sample | — | no calculation consumer found | — | 224–300 |

### 1j. Wind speed (`wind_speed_kmh`)

| variable | fetch | statistic used | quality/freshness rules | corrections | consumed by | A-then-C or C-then-A | information lost | line refs |
|---|---|---|---|---|---|---|---|---|
| wind_speed_kmh | `avg` over rolling 24 h | 24 h mean | **no** coverage gate on this average (18820) | ÷ 3.6 to m/s; covered fields capped at 0.5 m/s; measurement height conversion to 2 m: not found | ET0 Penman-Monteith u2 | A-then-C (FAO-56 daily) | gusts, diurnal course | 18820, 7780–7930, 6866 |
| same | generic `last_item` | last sample | plausibility [0, 200]; age 90 min | none | ET0 fallback when the 24 h mean is missing; bacterial model wind factor 1.3 when > 30 km/h | single sample | — | 9849–9850 |

### 1k. Rain (`rain_height`, `rain_gauge`, `rain_height_acc`)

| variable | fetch | statistic used | quality/freshness rules | corrections | consumed by | A-then-C or C-then-A | information lost | line refs |
|---|---|---|---|---|---|---|---|---|
| rain_height_acc (counter) | point at or before window start and end (`_sagAccPointAtOrBefore`) | end − start over rolling 24 h → `rain_height_daily`; over 1 h → `rain_height_hourly` | end must be fresh ≤ 180 min; start lead ≤ 180 min (24 h) or ≤ 30 min (1 h); counter reset handled; steps above 450 mm/h × dt + 0.254 dropped; if a counter exists but is invalid the value is left unknown (no key) | none | see consumers below | difference of a cumulative counter (exact total) | intensity inside the window | 9497–9550, 18900–19074 |
| rain_height (per-interval rate) | `sum` over rolling 24 h / 1 h, only when no counter exists | sum × step factor (`_sagRateStepFactor`: median of the last 12 intervals / 5, valid 1–30 min, else × 1) | cap 200 mm / 24 h, 60 mm / 1 h; plausibility rain_height [0, 300], rain_height_daily [0, 500] | step factor | same | A (sum) then scale | — | 9509–9521, 18900–19074 |
| rain_gauge (mm/h) | `avg` over 24 h / 1 h, only when the two above are empty | mean rate × 24 (or × 1) | same caps | none | same | A-then-C | — | 18980–19074 |
| note | the hourly fallback paths use `moment()` instead of the run clock | — | — | — | — | — | — | 19028, 19051 |
| rain_height_hourly | derived | 1 h total | — | — | infection hours: wetness when > 0.2 mm (`_SAG_LWS_RAIN_MM`), rain inhibition (default 2.5 mm/h); irrigation "rain still arriving" (≥ 1 mm); pesticide wash-off accumulator (`pesticide_washoff_mm` += rain 1 h since the declared spray; > 20 mm = washed off) | — | — | 9062, 9304, 8276, 20651–20682 |
| rain_height (last sample) | generic `last_item` | last sample | — | — | infection hours fallback for 1 h rain when `rain_height_hourly` is missing | single sample (a 5-min amount used as the hour's rain) | — | 8914–9392 |
| rain_height_daily | derived | rolling 24 h total | — | effective rain 0.8 × (< 75 mm) or 0.6 × | IPSI RAIN flag (> 0.1 mm); irrigation rain inhibition (effective ≥ 5 mm and still arriving); FIR wound-canker (≥ `rain_event_min_mm`, default 1), bacterial (default 5), fire blight (≥ 0.25 mm); PEI wash-off fallback | — | timing of rain within the 24 h | 13004, 8256, 9803–9811, 9822–9825, 10900, 10932, 10203–10208 |
| covered fields | — | every `rain_height*` key forced to 0 | — | — | all rain consumers | — | the outdoor rain measurement | 20589–20599 |

### 1l. Other instruments

| variable | fetch | statistic used | rules | consumed by | line refs |
|---|---|---|---|---|---|
| pressure_adc_mv (aglwpp01) | generic `last_item` | last sample → `pipe_pressure_bar` (`_sagPipeBar`) | plausibility ADC [100, 5000] mV, bar [0, 20] | agronomic consumer: not found (published value only, INFERRED) | 19283–19290, 19862 |
| pH (sph01 names) | generic `last_item` | last sample | plausibility [3, 10] | daily EC/pH history; nematode pH modifier | 20696, 10040–10045 |
| battery | part of the daily diagnostic raw read | series statistics | — | instrument health only | 18530–18570 |
| water meter / valve (uc511) | not read by the kernel: uc511 has an empty variable list and is excluded from the type map | — | — | none. No `water_meter`, `pulse_count`, `valve_*` or flow variable found. Irrigation events are inferred from soil moisture rises (≥ 1 point between consecutive 6 h UTC slots) and from the form (spray date, wounds) | 16144, 16190, 19207, 19588–19622 |
| forecast | `getData({variables:['forecast'], qty:1})` on the field device | latest forecast record | — | frost (0 / 2 °C), heat (crop critical + 3 °C), rain-ahead, infection-ahead alerts (functions 17257, 17303, 17367: not read in detail) | 20629–20637, 17186–17190 |

### 1m. Derived values that feed other calculations

| derived value | built from | statistic | consumed by | order of operations | line refs |
|---|---|---|---|---|---|
| VPD | last-sample T and RH | instantaneous kPa, once per hourly tick | IPSI (`f_VPD = 1 + VPD/2.5`, heat term > 1.8, ATMOSPHERIC flag > 2.5), FIR heat-only stress, dry-air shadow | formula on one sample; no hourly or daily mean of VPD exists in the main path | 13467–13502, 12874–13296 |
| IPSI | root-zone moisture (last sample), VPD, last T, soil T | hourly value; `base = f_M_base × 5 × f_VPD` | `ipsi_avg` injected = the **current** hourly value (not a mean) → FIR host-stress term (the multiplier is fixed at 1 since `_hsForModel = 1`); running mean between daily ticks (`_sagIpsiRunning`) → `ipsi_daily_avg` used by BPI only when ≥ 6 hours counted; missing hours are skipped, not counted as 0 | C-then-A for BPI (hourly index averaged over the day); single value elsewhere | 11410–11428, 21609–21626, 10689–10713, 10985 |
| infection hours counter | hourly wet/temperature decisions | counter += tickHours when conditions hold, else reset to 0; `infection_hours_counter_max_*` keeps the peak until FIR writes it on the daily tick | FIR `Infection_Triangle`: ratio = hours / required hours at the 24 h mean T; er = 0.75 (≥ 1.5), 0.5 (≥ 1), 0.35 × ratio below | C-then-A (hourly decision, then accumulate) | 8914–9392, 10756–10797 |
| pest GDD | hourly last T | accumulated since 1 Jan (calendar year from JS local time), seeded from climate normals with elevation; `gdd_daily_*` resets on Europe/Athens day | pest phenology (FIR GDD_Pest), season window and summer arrest | C-then-A (hourly contributions summed) | 13313–13455, 10799–10844 |
| ET0 | rolling 24 h Tavg/Tmax/Tmin, RH avg, wind avg, Rs from light ring | one daily-equivalent value recomputed every hour; day-of-year from JS local time; latitude default 35, elevation default 100 | irrigation dose | A-then-C | 7780–7930, 6836–6866 |
| FIR | er × 1 × (1 − PEI) | hourly and daily | cards `fir_*`, `fir_message_*` | — | 10605–10995 |

## 2. Daily aggregation and time zone

| Topic | What the code does | Lines |
|---|---|---|
| "Day" for sensor aggregates | rolling 24 h ending at run time (`start24 = now − 24 h`), recomputed on every hourly tick; not midnight-to-midnight | 9555, 18654–19197 |
| "Day" for the daily tick | ≈ 24 h since the previous daily tick (tag on the analysis), so the daily boundary is whatever clock time the daily tick last fired; INFERRED: it drifts later after any outage because the tag is set to the run time | 20370–20380 |
| Minimum data for a 24 h mean | n ≥ 6 samples and span ≥ 6 h, judged from the once-a-day diagnostic statistics, which can be up to 26 h old (`_SAG_DIAG_MAX_AGE_H`); unknown coverage → mean accepted; refused → consumers fall back to the last sample. Wind mean has no gate | 15994–16011, 7264, 18820 |
| Minimum data for daily IPSI mean | ≥ 6 hourly values; otherwise the current running value | 11424–11428 |
| Light day | 24 UTC epoch-hour slots; coverage % and "daylight complete" test | 7154–7260 |
| Counters ending in `_today` | reset by `isSameLocalDay` in Europe/Athens (default) | 6941, 8914–9392 |
| Pest GDD yearly reset | calendar year from JavaScript local time of the runtime (`getFullYear`) | 13313–13455 |
| Season / month-day windows | `_sagMomentNow(measurements)` (field time zone) | 13865–13870 |
| Zone shadow and dry-air shadow | 6 h UTC slots (`SLOT_MS` 21,600,000 ms), UTC day for the learned zone; dry-air day = Europe/Athens 08:00–18:59, run between 19:00 and 22:59 Athens time | 19588–19622, 19697–19712 |
| EC/pH history day key | field time zone, default Europe/Athens | 20699 |
| Missed hourly ticks | tick hours clamped to 2 h; the rest is `_SAG_TICK_GAP_H`, filled for GDD from climate normals up to 48 h; infection counters receive at most the clamped tick hours (INFERRED from the shared tick variable) | 20355–20361, 5597, 13313–13455 |
| Manual run protection | without the analysis tags the run stops, to avoid double accumulation | 20322–20335 |
| Silent device | no reads at all after 7 days of silence (`_SAG_QUARANTINE_H`) | 17887, 18514–18525 |

## 3. State carried between runs

| State | Where it lives | Lifetime | Lines |
|---|---|---|---|
| Previous `field_bundle` (last record, qty 1) | field device; decompressed (`deflate-raw-base64`) and injected into `measurements.data` for any key the sensors did not supply | per key TTL | 15590–15646 |
| TTL of carried values | hourly-derived 12 h (`_SAG_TTL_HOURLY_H`): ipsi, vpd, fir_, pathogen_, irrigation_, leaf_wetness_, sensor_, messages/status; daily-derived 50 h (`_SAG_TTL_DAILY_H`): bpi, et0_, pei_, soil_moisture_/soil_profile_, soil_ec_ref, salinity_; default 50 h | value older than TTL is dropped; value ≥ 1 h old is marked stale (`_s = 1`) and its text gets an age suffix | 14693–14764, 14807–14889 |
| State keys that never expire | `infection_hours_counter_*`, `*_today`, `*_counter*`, `last_*`, `gdd` accumulators (pattern list), `dh_accumulated_*`, `nematode_*`, `pesticide_washoff_mm`, `pesticide_spray_ref`, `ec_hist`, `ec_ref_state`, `ec_ref_hist`, `ptq_ring`, `light_ring__*`, `diag_stats__*`, `field_journal`, `case_*` | infinite | 14768–14805 |
| Running IPSI mean | `ipsi_running_avg`, `ipsi_running_count` in the bundle; count reset on the daily tick | one day | 11413–11428 |
| Rings | RH daily maxima (21 days), leaf moisture daily maxima (10 days), light (24 h), PTQ, nematode soil-T (14 days), substrate EC (8 days) | as stated | 18576–18615, 7154–7260, 9978–9988, 5187–5205 |
| Tick tags | `lastHourTich`, `lastHDailytTich`, `hourTichCount` on the analysis itself | — | 20336–20408 |
| Shadow variables | `sag_shadow_hourly` (expired 2026-11-08, inert), hour packet (expired 2026-11-16, inert), zone shadow variable, `dryair_shadow`, `leaf_band_shadow` | own variables on the field device, not read by cards | 17952, 18006, 19666–19694, 19711, 8640 |

## 4. Fetched but unused, or reduced to one number

| Data | What happens to it | Lines |
|---|---|---|
| uv_index, barometric_pressure_hpa, wind_direction_sensor, wind_chill, heat_index, thw_indexc | read every run (last sample), range-checked, no calculation consumer found | 224–300 |
| All air T / RH samples within the hour (3–12 per hour) | only the last one reaches VPD, GDD, infection hours, IPSI, EC | 19203–19308 |
| 24 h diagnostic raw series (air T, RH, soil moisture, soil T, battery; qty 400) | reduced to n / span / fault statistics; not used for any mean, median or index | 16369–16376, 18530–18570 |
| leaf_moisture samples of the hour | reduced to one median and one maximum; `leaf_moisture_hour_max` consumer in the hour judgement: not found in the parts read (memory of v50.189 says it was wired; not verified here) | 18164–18200 |
| Daily RH max / leaf max | used only for instrument checks (ceiling, stuck dry), not for any disease or ET formula | 18576–18615 |
| RHmax / RHmin, soil moisture min/max, soil temperature min/max, wind max | not fetched | — |
| leaf_temperature in IPSI | not used (constant factor 1.0) | 13071 |
| dew_point sent by the instrument | used only in the wetness estimate; VPD does not use it | 8869–8908 |
| pipe_pressure_bar | computed and published; no agronomic consumer found | 19283–19290 |
| Rain on covered fields | measured value overwritten with 0 | 20589–20599 |
| Water meter / valve data | never read by the kernel | 19207 |

## 5. Hard-coded thresholds (names and values only)

| Name / place | Value | Line |
|---|---|---|
| hourly tick minimum gap | 55 min | 20351 |
| daily tick minimum gap | 1435 min | 20373 |
| `_SAG_TICK_H_MIN`, `_SAG_TICK_H_MAX` | 0.5 h, 2 h | 9487 |
| `_SAG_TICK_GAP_MAX_H` | 48 h | 5597 |
| `_SAG_QUARANTINE_H` | 168 h | 17887 |
| `_SAG_DIAG_MAX_AGE_H` | 26 h | 7264 |
| `_SAG_AVG_MIN_N`, `_SAG_AVG_MIN_SPAN_H` | 6 samples, 6 h | 15994–15995 |
| `_SAG_AGE_LIMITS` | air 90 min, leaf 90 min, soil 360 min | 15944–15983 |
| `_SAG_TTL_HOURLY_H`, `_SAG_TTL_DAILY_H`, `_SAG_TTL_DEFAULT_H` | 12 h, 50 h, 50 h | 14693–14695 |
| plausibility ranges | soil moisture 0.5–60; soil T −5–45; EC 0–20000 µS/cm; air T −25–50 (65 covered); RH 1–100; leaf T −25–60; leaf moisture 0–100; pressure 850–1085 hPa; wind 0–200 km/h; light 0–250000 lux; dew point −40–45; UV 0–16; rain_height 0–300; rain_height_daily 0–500; pH 3–10; ADC 100–5000 mV; pipe 0–20 bar | 19874–20026 |
| soil probe divergence | 8 points | 15868 |
| EC probe divergence | ratio 2.5 and 200 µS/cm | 16972–16973 |
| `_SAG_LWS_WET`, `_SAG_LWS_HIGH` | 15, 50 | 8624–8625 |
| `_SAG_LWS_RAIN_MM`, `_SAG_CANOPY_COOLING`, `_SAG_LWS_SHADE_DT`, `_SAG_LWS_COLD_DT`, `_SAG_WET_RH_CAP` | 0.2 mm, 1.5 °C, 5, 3, 90 % | 8683–8692 |
| wetness weights | sensor ≥ 50: 1; 15–50: (lm − 10)/40; dew rule: 0.8; RH rule: 0.6 | 8869–8908 |
| RH ceiling (`_SAG_RHC_*`) | 21 days, min 7 days, tolerance 1.0, hits 5, low 85, high 96, span 8 | 8704 |
| leaf stuck dry (`_SAG_LST_*`) | 10 days, min 5, max 5 % | 8734 |
| leaf disagreement | 10 nights, ≥ 3 h, need 2 | 8756 |
| `_SAG_LB` | LO 10, EW_RISE 10, EW_H0 17, EW_END0 2, EW_END1 11, EW_DT 2, EW_MAX_H 18 | 8640 |
| leaf hour read | 65 min window, qty 10 | 18164 |
| rain counter freshness | end ≤ 180 min; start ≤ 180 min (24 h) / ≤ 30 min (1 h); step limit 450 mm/h × dt + 0.254 | 9497–9550 |
| rain step factor | median of 12 intervals / 5; valid 1–30 min | 9509 |
| rain caps | 200 mm / 24 h, 60 mm / 1 h | 18900–19074 |
| rain inhibition of infection | 2.5 mm/h default | 8914–9392 |
| wash-off | > 20 mm | 20668 |
| effective rain | 0.8 below 75 mm, else 0.6; inhibit at ≥ 5 mm; still arriving ≥ 1 mm/h or soil > 24 h avg + 0.5 | 7780–8588 |
| VPD formula constants | 0.6108, 17.27, 237.3 | 13467–13502 |
| Magnus dew point constants | 17.62, 243.12 | 8719–8730 |
| IPSI | heat VPD 1.8; slopes 0.35 and 1.2; `f_VPD = 1 + VPD/2.5`; exponent 1.5; base × 5; ATMOSPHERIC 2.5; RAIN 0.1 mm; default critical T 36; waterlogging min(FC × 1.1, SAT × 0.95); cold soil clamp 8–12 ± 2; wet 0.6 FC | 12874–13296 |
| root extraction weights | 0.40 / 0.30 / 0.20 / 0.10; default depths 20 / 50 cm | 12119–12160 |
| GDD upper cut-off default | 35 °C | 13313–13455 |
| fire blight | degree-hour base 18.3; threshold 110; mean T 15.6; rain 0.25 mm; RH 95; logistic k 0.03 | 10918–10939 |
| FIR er steps | 0.75 / 0.5 / 0.35 × ratio | 10778 |
| host stress logistic | 1 + 3/(1 + exp(−8(ipsi/10 − 0.5))); multiplier applied = 1 | 10713, 10985 |
| `_SAG_HEAT_ARREST_MAX_C` | olive fly 31 °C | 13856 |
| bacterial wind factor | > 30 km/h → 1.3 | 9850 |
| nematode | T_base 11.2, T_max 35, ± 2 °C range, 14-day mean needs ≥ 7 values | 9988–10004 |
| lux conversions | PPFD 0.0185; W/m² 0.0079 | 7103, 7192 |
| light ring | edge ≤ 20 % of peak; coverage < 75 % → Rs ignored | 7192–7260 |
| DLI indicator | ≥ 30 green, ≥ 15 yellow | 11800–11830 |
| ET0 defaults | latitude 35; elevation 100 m; covered wind cap 0.5 m/s; transmissivity 0.65; kRs 0.16 | 6836–6866, 7780–7930 |
| dose sanity logs | > 500 L/plant, > 40 mm | 7780–8588 |
| EC chain | 2 %/°C; Hilhorst offset 4.1; `_SAG_EC_MIN_VWC` 0.15; `_SAG_EC_DEAD_US` 30; ratio zones 0.7 / 1.5 / 2.0; warning at 0.8 × tolerance | 12195–12323, 12496 |
| leaching | ECw/(5·ECe − ECw); water classes 0.5 / 1.2 / 2.2 / 3.5 dS/m | 5228–5253 |
| SOILCAL gates | ≥ 3 events; FC 3–55 | 12648–12649 |
| substrate | learn 10 days, spread ≤ 3; EC 7 days, trend 10 % | 5132–5137 |
| `_SAG_ZONE` | WIN 14, MINWET 8, MARGIN 1.0, HOLD 14, MAXAGE 60, RISE 1.0, SLOT 6 h | 19588 |
| `_SAG_DRYAIR` | hours 8–18, min 8 h, top 6, classes 1.6 / 2.2, window 10, min wet 2, run 19–22; tomato ok 1.5 (opt 1.07 / 1.43), cucumber ok 1.5 (opt 1.10) | 19711–19716 |
| forecast alerts | frost 0 °C, warning 2 °C, heat margin 3 °C | 17186–17190 |

## 6. Not read in detail (so not mapped)

- `_sagDetectFaults` and `_sagSensorFaults` bodies (16464–17000): only their role is recorded.
- Forecast alert functions (17257–17530) and `_sagFcOf`.
- `computeSoilMoistureLimits` after line 12672 and `buildSoilMoistureLimitIndicators`.
- `_sagZonesForCrop` (irrigation zones, phase 1) and `calculate_PEI` beyond the rain lines.
- `_sagDryAirShadow` body after line 19791.
- `packCalculatedIndicators` and the fleet summary writer.
- Whether `air_temperature_max/min` pass through `_sagAvgGate` individually (marked INFERRED above).
