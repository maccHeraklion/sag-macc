# Stage 1 — C: data lineage outside the kernel and the payload parsers

Scope: every place other than `analysis/runPerTich.js` and `payload_parsers/` where sensor data is aggregated, transformed, stored, exported or shown. Read-only mapping of the repository working tree on 2026-12-25. Nothing was run against TagoIO; live scripts may differ from git (not checked here).

Conventions
- `file:line` refers to the repo file. For the minified widget bundle (10 physical lines) references are `line N, offset ~X` (character offset in the file) plus a searchable string.
- INFERRED = a conclusion I drew from the code, not something the code states.
- "not found" = searched, nothing in the repo.
- Schedules (cron) of analyses are generally NOT in the code; where a header comment states one, it is quoted as "header says".

---

## 1. Analyses

### 1.1 `analysis/calculate_old_rainHeightSums.js` — unified rain calculation v34.6

| Item | What the code does | file:line |
|---|---|---|
| Devices | All devices with tag `type = s2120` (up to 200) | 530-533 |
| Inputs | `rain_height_acc` (cumulative counter, mm) if the station has ever written one; otherwise `rain_height` (rate-derived 5-minute amount). Also its own previous outputs. | 351-357 |
| Method choice | Per station, once per run: counter exists → `counter`; else → `rate_sum` (flagged `status: estimate`) | 353-354 |
| Outputs | `rain_height_hourly/_daily/_weekly/_monthly/_yearly` (closed periods) and `current_rain_height_daily/_weekly/_monthly/_yearly` (period to date), unit mm, rounded to 0.001 | 40-41, 329-340 |
| Statistic | Sum. Hour and day from raw data; week and month = sum of daily records; year = sum of monthly records | 388-465 |
| Counter rule | end value − start value. Start point = last counter value at or before window start; allowed lead gap: 30 min for hours, 180 min for days and "today". Negative difference → series is read and positive steps summed; after a reset the new value counts. Step > 450 mm/h × dt + 0.254 mm is dropped. Total > 450 mm/h × span → window invalid | 98-128, 393, 415, 474 |
| Silence rule | Last counter value older than 180 min before window end → "silent station", not zero | 71, 103 |
| Partial coverage | If the full window fails for silence/gap reasons, the series inside the window is summed and `coverage` = covered time / window. `coverage < 0.02` → unknown (nothing written). `coverage < 0.995` → `partial: true` | 57-58, 181-211 |
| Rate rule (no counter) | TagoIO server-side `query: sum` of `rain_height` over the window × step factor. Coverage is taken from the edges only (first sample − 15 min to last sample, or to window end if the last sample is within 180 min). Gaps in the middle of the window do NOT reduce coverage | 214-232 |
| Step correction (from 10/12/2026) | Factor = median of the last 12 sampling intervals (rounded to whole minutes) / 5. Fewer than 3 intervals or step outside 1–30 min → factor 1. Computed once per run from the 13 most recent samples and applied to every window recomputed in that run (INFERRED: a window recomputed for a past period uses today's step, not the step at that time). Lost packets are not filled | 79-97, 357, 222-223 |
| Time reference | Hours: always UTC clock hours. Day/week/month/year: UTC up to 4/10/2026 (v33), Europe/Athens from 5/10/2026 00:00 local, UTC again from 1/12/2026 00:00 UTC. The periods containing each switch are "bridges" of non-standard length (e.g. day 1/12 = 26 h, 30/11 22:00Z → 2/12 00:00Z) | 51-52, 237-273 |
| Record timestamp | Closed periods are stamped at the MIDDLE of the period; period bounds are in `metadata.period_start_utc/period_end_utc`. Period-to-date records are stamped "now" | 330-336, 508-509 |
| Late data | Periods with coverage < 99.5 % are recomputed for 24 hours back (hours) / 15 days back (days) / 2 weeks / 2 months / 1 year, and a NEW record is written only if coverage improved by more than 0.01. Old records are never deleted, so several records can exist per period; consumers must pick the best | 54-56, 390-397, 411-420 |
| Incremental mode (27/11) | Full cycle once a day; other runs re-check only the last 3 closed hours and "today"; closed parts of week/month/year are carried in `metadata.inc`. Late data older than 3 h waits for the next full cycle | 61-67, 370-386 |
| Heartbeat | Period-to-date totals are rewritten when changed or at least every 150 min | 59, 498-511 |
| Reading old v33 records | v33 values are re-interpreted: zero of a silent station → coverage reduced or 0; v33 fallback sums after the counter existed → treated as unknown | 278-302 |
| Lost / unused | (a) `rain_gauge` (instantaneous intensity) is not used. (b) Intra-window gaps in rate mode are invisible. (c) In counter mode rain that fell during a gap is attributed to the window where the next sample arrives (INFERRED from "end − start"). (d) Week/month coverage is time-weighted from daily coverage, but mm of a partial day is added as-is (a lower bound, shown as "≥"). (e) Records before 10/12 for 10-minute stations remain half (stated in header line 35) | 32-35, 316-326 |

### 1.2 `analysis/kbdi.js` — Keetch-Byram Drought Index v2.1

| Item | What the code does | file:line |
|---|---|---|
| Devices | Tag `topalidouType = weatherStation` | 225-226 |
| Schedule | Header says cron 23:59 Europe/Athens (action, not in code) | 3 |
| Inputs | `air_temperature`, `air_humidity` (S2120), `rain_height_daily` written by 1.1, device tag `kbdi_annual_rain_mm` | 184-188, 168 |
| Tmax | TagoIO `aggregate`, `interval: hour`, `function: max` on `air_temperature`; daily Tmax = max of those hourly maxima inside the day. No minimum number of hours: one hour of data is enough (`temp_hours` is stored in metadata but does not gate anything). No temperature at all → drying factor 0 for that day (index unchanged) | 135-148, 193-201, 89 |
| Daily "VPD" (`vpd1`) | For each hour: es(hourly max T) × (1 − hourly min RH/100); day value = max over hours. The max T and min RH of an hour are not simultaneous, so this is an upper estimate of the true hourly maximum deficit (INFERRED) | 185, 197, 211 |
| Rain | Best `rain_height_daily` record per period start (v34 over v33, then coverage, then newest). Partial days are used as-is (`rain_partial` flag stored). A day with no rain record: wait up to 2 days, then rain = unknown → no subtraction and the wet-spell accumulator is left untouched | 150-164, 192, 78-88 |
| Net rain | First 5.1 mm of each consecutive wet spell is not counted; spell resets on a day with known zero rain | 42, 78-88 |
| Formula | Metric KBDI, Q max 203.2 mm, annual rain R = tag or default 700 mm (comment marks the default as "under review") | 41-43, 72-76, 168 |
| Day definition | Same boundaries as rain 1.1 (UTC ≤ 4/10, Athens 5/10–30/11, UTC from 1/12 with a 26-hour bridge day) | 38-39, 49-68 |
| Start state | Q = 0 on 1/5/2026 (comment: assumption, under review) | 40, 177 |
| Outputs | `kbdi1` (mm), `soil_moisture_condition1` (wet/drying/droughty/severe drought at 40/100/160), `vpd1` (kPa), `stress_level1` (bins 0.5/1.2/2/2.5 kPa), stamped day end − 10 s, `metadata.alg = kbdi-v2` | 94-106, 203-213 |
| Lost / unused | Humidity is used only for `vpd1`, not for KBDI. Hourly aggregation keyed by UTC hour. `stress_level1` thresholds are fixed, not crop-specific; source of thresholds not found in the file. Variable name `soil_moisture_condition1` is a drought class, not a soil measurement | 93-106 |

### 1.3 `analysis/stationHealth.js` — behaviour checks v1.3 (shadow)

Window: the last 24 complete UTC clock hours, once a day (header says 09:30 Greek time). All sensor reads are TagoIO hourly aggregates (`function: avg`) — one value per hour; presence of an hour = at least one sample in that hour. `metadata.shadow = true` (not shown to the farmer). file:line 10-20, 64-70, 85-96.

| Check | Input | Statistic / threshold | Time ref | file:line |
|---|---|---|---|---|
| H2 silent | `air_temperature` hourly presence | no temperature in the last 3 complete hours, unless the last value was at/after 15:00 Greek time and all silent hours fall in 17:00–09:59 Greek time | Athens for the night rule | 26, 100-110 |
| H1 / H1b gaps | same | ≥ 4 hours present and ≥ 3 missing; if ≥ 70 % of missing hours are in 18:00–07:59 Greek time → "switches off at night", else "interruptions" | Athens | 112-118 |
| H3 pressure range | `barometric_pressure_hpa` hourly mean | any hourly mean < 850 or > 1085 hPa → fault | UTC hours | 33, 120-122 |
| H3s pressure step | same | first pair of consecutive hours with |Δ| > 6 hPa; the pair around 2026-12-10T10:16Z (offset removal) is skipped | UTC | 36, 149-157 |
| H4 lost variable | pressure, `wind_direction_sensor`, any of `rain_height`/`rain_height_acc`/`rain_gauge` | temperature in ≥ 6 hours but zero hours of the other variable | — | 39, 128-134 |
| H6 rain not computed | `rain_height_hourly` | temperature in ≥ 12 hours and no hourly rain record in the window | — | 136 |
| H7 impossible | `rain_height_hourly` > 450 mm; `kbdi1` outside 0–203.2 | — | — | 138-140 |
| H10 blocked gauge | best `rain_height_daily` of the last 3 closed days | own sum < 0.5 mm while a station within 15 km has ≥ 10 mm. Requires exactly 3 daily records and coordinates from the field's `coordinates` tag | — | 38, 143-144, 207-216 |

Other: "known issue" = finding lasting ≥ 3 days (25, 164-168). Output: `station_health` on the station, `station_tasks` on the oversight device (230-239).
Not checked at all (lost): temperature/humidity plausibility, stuck values, wind speed, light/UV, sampling interval, counter resets. The 850 hPa lower bound is a station-level pressure of roughly 1,450 m altitude — a higher station would be flagged (INFERRED; station altitudes not in this file). Numbers H5, H8, H9 do not exist in the code.

### 1.4 `analysis/forecast.js` — field forecast (Open-Meteo), v10

| Item | What the code does | file:line |
|---|---|---|
| Source | Open-Meteo `/v1/forecast`, 3 days, hourly: temperature_2m, apparent_temperature, relative_humidity_2m, precipitation, precipitation_probability, rain, showers, wind_speed_10m (m/s), wind_gusts_10m, weather_code, cape | 31-47, 105-117 |
| Second call | Daily `shortwave_radiation_sum` (MJ/m²) and `sunshine_duration` for yesterday + today, `timezone = Europe/Athens` (so "day" = Greek local day) | 130-150 |
| Position | Configuration form latitude/longitude first, else tag `coordinates` (decimal or DMS) | 88-103 |
| Time | Open-Meteo local ISO strings converted to true epoch seconds using `utc_offset_seconds` (fix of 6/9/2026) | 243-252 |
| Storage | ONE record per field per run: variable `forecast`, value 1, everything in metadata (`hourly_epoch`, `hourly.*`, `hourly_units`, `radiation`, `elevation`, `coord_source`). No `time` given → ingestion time | 261-299 |
| Aggregation | None; model output stored as received | — |
| Lost / unused | No forecast history is built by this file beyond what the device retains; model elevation is stored but no altitude correction is done here. Which hourly fields are actually consumed is decided by the kernel and the widget (outside this file) | — |

### 1.5 `analysis/accuweatherForecast.js` — city forecast (Open-Meteo since 28/11/2026), v3

| Item | What the code does | file:line |
|---|---|---|
| Devices | Tag `device_type = city_forecast`; position from tags `latitude`/`longitude` | 137-144 |
| Current values | Open-Meteo `current` model values written as `temperature`, `wind_speed` (km/h), `wind_direction` (16-point compass text), `pressure` (pressure_msl, unit "mb"), `visibility` (km), `humidity`, `feel_temperature`, `precipitation` (previous hour), `cloud` (text). These are model values, flagged `kind: current_model` | 98-109 |
| Days 1–5 | Greek local date. min/max temperature over all hours of the date; "day" = 07:00–19:00, "night" = 19:00–07:00 next day (Greek time) | 20-21, 60-92 |
| Day statistics | weather text/icon = highest WMO code of the window, but hours with code ≥ 51 and precipitation probability < 30 % count as "cloudy"; `precipitation_dayN/nightN` = MAX hourly probability; `wind_speedN` = MAX hourly mean wind of the day window (not gust); `wind_directionN` = Open-Meteo daily dominant direction (24 h); `humidity_min/max` over the DAY window only | 36-38, 79-88, 124-127 |
| Rounding | 0.1 | 41 |
| Lost | Gusts, precipitation amounts per day, night humidity are not stored | — |

### 1.6 `analysis/publicStationSnapshot.js` — public JSON for one station

| Item | What the code does | file:line |
|---|---|---|
| Schedule | Header says every 15 min | 4 |
| Inputs | `query=last_value` of air_temperature, air_humidity, dew_point, barometric_pressure_hpa, wind_speed_kmh, peak_wind_gust_kmh, wind_direction_sensor, uv_index, light_intensity, rain_gauge, rain_height_acc, and `current_rain_height_daily/monthly/yearly` | 29-31, 83 |
| Rain today/month/year | base = latest period-to-date record of analysis 1.1 IF its `period_key` equals the key this file computes for the current period, plus positive counter steps after that record's `period_end_utc`. Otherwise base = 0 from the period start. Reset and 450 mm/h rules as in 1.1; step that fails the rule is set to 0 | 62-77, 88-112 |
| Period definition here | Day/month/year start at GREEK local midnight | 44-60 |
| Rain rate | `rain_gauge × 12` (5-minute bucket → mm/h) | 123 |
| Silence | Counter older than 180 min → "today" = null (month/year still shown) | 102, 107 |
| Other values | Last value, rounded to 0.001, with its own timestamp; pressure is the raw station-level value | 79, 113-122 |
| Output | Public file `public/<slug>/latest.json`, read by `custom_html_files/public/station.html` | 173 |
| Mismatch | The header says the base belongs to the Greek day (line 14-15), but analysis 1.1 uses UTC days from 1/12/2026. See the final list, item 1 | 14-15 |

### 1.7 `analysis/hotelDiamoniAggregator.js`

Despite the name it computes NO statistics. On each data arrival from a device of the project it copies selected records (valve states, `soil_moisture`, `soil_temperature`, `temp_soil`, `conduct_soil`, battery, rules; weather variables incl. rain totals; `forecast`, `field_bundle`, `configuration`) unchanged into one aggregator device, with `group` = zone / "weather" / "field" and source device added to metadata. Value, unit and original time are preserved (time falls back to "now" if missing). `valve_N` is additionally mirrored to `valve_N_status`. file:line 26-61, 125-139, 187-218.
Lost: variables not in the three lists are not forwarded (e.g. `soil_moisture1/2`, `conduct_soil1/2`, leaf variables, `peak_wind_gust_kmh`) — lines 26-54.

### 1.8 `analysis/gatewayLiveness.js` (data statistics only)

- Reads the last 5 values of `lrrid`, `lrrlat`, `lrrlon`, `lrrrssi`, `lrrsnr` per known sensor (line 919). Gateway state = age of the newest uplink heard: < 2 h alive, < 24 h suspect, else dead (44-45, 986-987).
- RSSI/SNR: the LAST value only is stored on the gateway card; no mean, no distribution (932-933, 1016-1017).
- Instrument silence: > 48 h (137); "site silence": several devices silent > 6 h whose last uplinks fall within a 20-minute window (138-139, 237-253).
- ThingPark device list: carries ThingPark's own `avgRSSI` and last battery level as received (736).
- Lost: packet-loss rate, spreading factor, per-gateway RSSI history are not computed.

### 1.9 `analysis/consumptionDaily.js` and `analysis/readGuard.js` (brief)

- consumptionDaily: per device `query=count` of records in the last 24 h and last 7 days (mean/day = c7/7), stored record count, retention setting (`chunk_retention`/`chunk_period`), last input; per field time of last `field_bundle`. Writes only to the oversight device. No sensor values are read. file:line 8-12, 100, 144, 161-162.
- readGuard: hourly account usage counters; last-hour and 24-hour read rates, linear projection to month end (UTC month), thresholds 60k/150k per hour, 0.5M/1.5M per day, 90 %/100 % projection, 95 %/98 % storage. No sensor data. file:line 11, 18-54.

### 1.10 `analysis/fieldExportData.js` — CSV export by email

| Item | What the code does | file:line |
|---|---|---|
| Format | CSV only (UTF-8 with BOM), split into parts under 4.5 MB. No XLSX in this file | 99-100, 220 |
| Variables per sensor type | s2120: air_temperature, air_humidity, dew_point, barometric_pressure_hpa, wind_speed_kmh, wind_direction_sensor, uv_index, light_intensity, rain_height, rain_gauge, rain_height_acc. lse01: soil_moisture, temp_soil, conduct_soil. lse02/se0x: soil_moisture1/2, soil_temperature1/2, conduct_soil1/2. sph01: soil_ph, temp_soil. em320/em300: temperature, humidity (+dew_point for em300). lms01_ls: leaf_temperature, leaf_moisture | 265-308 |
| Raw or aggregated | RAW: every stored point in the period, paged 10,000 at a time, duplicates removed by id. No resampling, no averaging, no rounding, no outlier filter. Values are written exactly as stored | 987-1034, 205-209 |
| Extra blocks (own clock) | `rain_height_hourly` (one record per hour: v34 over v33, then coverage, then newest) with period start/end, coverage %, quality text; `current_rain_height_*`; `kbdi1`, `soil_moisture_condition1`, `vpd1`, `stress_level1` (only `alg = kbdi-v2`) | 326-345, 390-431, 1380-1399 |
| Computed by the export | `rain_height_acc_increment`: counter difference to the previous reading, only across gaps ≤ 30 min, reset → new value, impossible step left empty | 360-379 |
| Time reference | All timestamps UTC ISO 8601 since 27/11/2026; default layout adds a Greek-time column with offset; disease risk grouped by UTC day; file names use UTC dates. Before 27/11 the export wrote Greek local time without an offset | 38-46, 149-150, 781 |
| Row alignment | Default mode: one row per distinct timestamp of the block (union); values at different instants are not interpolated | 1046-1060 |
| Disease block (opt-in) | From hourly `field_bundle`: per UTC day × crop × pathogen the MAX risk level, the number of distinct UTC hours at level ≥ 3, and the card text at the peak; only levels ≥ 2 exported | 687-693, 768-812 |
| Budget | Estimate = `query=count` per sensor in 28-day windows; limit 1,500,000 reads per field per rolling 24 h; identical request within 60 min refused. The limit only became effective on 9/12/2026 (count parsing bug before) | 108-142, 1247-1281 |
| Default period | Last month if the form gives none | 1174-1181 |
| NOT exported (lost for the recipient) | `peak_wind_gust_kmh`, `rain_height_daily/weekly/monthly/yearly` closed totals, battery, `heat_index`/`wind_chill`/`thw_indexc`, derived soil variables (`soil_ec_pore`, `soil_ece*`, `soil_ec_raw*`), gateway signal, kernel indicators other than disease cards (VPD, stress index, irrigation dose, GDD). Record metadata is dropped except for hourly rain. | 265-345 |

### 1.11 Brief items

- `analysis/setFieldParametersFromDeviceData.js`: no sensor data. Turns the configuration form record into the field's `configuration` tag (a projection limited to ~1900 characters), validates dates, writes latitude/longitude to tag `coordinates` with 6 decimals (v19). Relevant to lineage only because position, soil type, declared decision probe (`soil_ref_device`), depth count/port and zones reach the kernel through this tag. file:line 85-93, 323-380, 846.
- `analysis/copy_fertility_index.js`: one-off copy of `test_fertility_index1/2` → `fertility_index1/2` on `type = se0x` devices from a start date (default 2026-04-30T12:30Z), same time/value/unit/metadata, idempotent. The header writes the names with an underscore (`_1`), the code uses none (lines 121-122). No statistics.
- `analysis/KEKFlood.js`: event logic only. On `water_leak_status` rising edge 0→1 (previous state kept in analysis tags) sends an SMS. No aggregation, no debounce, no minimum duration. file:line 73-93.
- `analysis/sag_declared_soil_check_readonly.js`: read-only diagnostic for one hard-coded field; inflates the latest `field_bundle` and prints keys matching EC/irrigation. Writes nothing.
- `analysis/uc511_downlink.js` (not in the requested list but part of the chart lineage): branch `history_request` reads up to 10,000 raw points of one variable for the requested range and DECIMATES by stride to at most `max_points` (default 500, range 50–1000), always keeping the last point; writes `history_data` on the field device with `truncated = true` when the 10,000 cap was hit. Stride decimation keeps every n-th sample: no averaging, and peaks between kept samples are dropped. file:line 24-97.

---

## 2. Presentation layer

### 2.1 Live widget bundle `_dist-sagMain/index-7cbd9a4e.js`

| Topic | What the code does | Where |
|---|---|---|
| Data source | Only what TagoIO pushes: `onStart` (initial data of the widget's configured variables) and `onRealtime`. The bundle contains no `getData`, `qty`, `start_date` or `aggregate` strings: any period/quantity/aggregation is set in the TagoIO widget configuration, which is NOT in git (not found in repo, except backups under `deploy/backup/dashboard-widgets/`) | line 10, offset ~169350 (`n.onStart(`, `n.onRealtime(`) |
| History store | Per device and variable, raw points `{t, v}`; sorted, de-duplicated by identical timestamp (for rain the record with the higher quality rank wins), capped to the most recent 10,000 points | line 10, function `kt(` (`B=1e4`) |
| `rain_gauge` renamed | A record of variable `rain_gauge` is stored under the key `rain_height`; every `rain_height` point also creates `rain_height_rate = value × 12` (mm/h) | line 10, `d.trim()==="rain_gauge"?"rain_height"` |
| Closed rain totals | `rain_height_hourly/daily/weekly/monthly/yearly` points are placed at the middle of `period_start_utc..period_end_utc`; quality rank v34 = 2 + coverage, v33 = 1 | line 10, `sagRainT`, `sagRainH` |
| Rain flags on cards | v34 `partial` → "≥", `estimate` → "≈ … (εκτίμηση)"; `current_rain_height_*` older than 4 h → "—"; `rain_height`/`rain_height_rate` older than 30 min → "—" | line 10, `sagRainFlag` |
| Hidden rain series | `current_rain_height_weekly` and all closed totals are hidden from the measurement cards | line 10, `sagRainHide` |
| "Current value" cards | Last point of the stored series (not a mean). Number format: ≥100 → 0 decimals, ≥10 → 1, ≥1 → 2, else 3; categorical variables show the bin label | line 2, offsets ~115700 and ~124200 |
| Chart | ECharts time series of the stored raw points after unit conversion. For soil moisture/conductivity variables points equal to 0 are removed from the chart; a visual break is inserted where consecutive points are more than 6 h apart | line 1, offset ~9722 (`W-CHART-GAP-01`, `216e5`) |
| Period statistics | Over the points inside the visible/selected range: arithmetic mean ("Μέσος περιόδου"), sum, max, min, last. Unweighted by time; computed on CONVERTED values. Display with up to 3 decimals (el-GR) | line 1, offset ~16630 (`Re=(g,I)=>`), `ne=` |
| Which statistics per variable | temperature, %, voltage, pressure, conductivity, salinity, pH, wind speed: mean/max/min. light, UV, wind direction: none. `rain_height` base: sum/max/min, but the bundle overrides `rain_height` ("rain of the last 5 minutes"), `current_rain_height_daily/yearly` with `showSum: false`; `rain_height_rate`: mean/max/min | line 1, offset ~1118 (`const H=`) and `St=` |
| Soil moisture charts | For `soil_moisture*` with ≥ 6 points the mean/max/min badges are replaced by a custom soil verdict block (`_sagChk7`) | line 1, offset ~12226 |
| On-demand range ("Φόρτωση") | Sends `history_request` with `max_points: 500`; shows the returned `history_data` and the note "sampled data" only when `truncated` is true (i.e. only when the 10,000 cap was hit, not whenever decimation happened) | line 10, offset ~182800 (`history_request`), line 1 offset ~22232 |
| CSV from the chart | Exports the currently loaded points with LOCAL browser time `YYYY-MM-DD HH:mm:ss`, no zone | line 1, `Ie=g=>` and `Ee=()=>` |
| Time display | Browser locale via `Intl.DateTimeFormat("el-GR")` / `toLocaleString()` — the viewer's time zone, not a fixed zone | line 1, `te=g=>` |

Unit conversions in the bundle (line 1, `const H=`):
- Wind speed (stored km/h): default unit Beaufort, bins on m/s: <0.3→0, <1.6→1, <3.4→2, <5.5→3, <8→4, <10.8→5, <13.9→6, <17.2→7, <20.8→8, <24.5→9, <28.5→10, <32.7→11, else 12. Also m/s, km/h.
- Wind direction: 16 sectors, index = floor(((deg+11.25) mod 360)/22.5), Greek labels.
- Temperature °C/°F/K. Pressure hPa/kPa/bar. Soil conductivity stored µS/cm → default mS/cm (÷1000). Salinity dS/m.
- Pipe pressure from ADC mV: bar = (V − 0.483) × 4, kPa = (V − 0.483) × 400.
- Water meter: pulses ÷ PPL (default 1000) → L, m³.

`src/` (reference only, may differ from the live bundle): same structures — `src/config/variablesConfig.ts:139-162` (Beaufort), `:189-200` (direction), `:230-236` (rain base `showSum: true`); `src/MeasurementModal.tsx:186-227` (period statistics, same unweighted mean), `:164` (3 decimals); `src/Dashboard.tsx:611` (`MAX_POINTS = 10000`), `:1805-1812` (history request, 500 points). The `rain_gauge → rain_height` mapping, `rain_height_rate`, the rain flags and the zero-removal for soil charts were not found in `src/` (they exist only in the hand-patched bundle).

### 2.2 `custom_html_files/weatherStation/weather-dashboard.js` (weather-station page)

| Topic | What the code does | file:line |
|---|---|---|
| History | 24 h: raw points bucketed to 5 min (mean inside bucket). 7 d: TagoIO hourly `avg` per variable. 30 d: hourly `avg`, then mean of the hourly means in 6-hour buckets (not weighted by sample count). Variables: air_temperature, air_humidity, barometric_pressure_hpa, wind_speed_kmh, uv_index, light_intensity. Row caps 420/260/220 | 132-141, 1015-1097 |
| Wind direction | Raw values loaded and averaged as a circular (vector) mean per bucket | 142-145, 297-302, 1089 |
| Bucket alignment | `floor(t / bucketMs)` → UTC-aligned buckets (6-hour buckets start at 00/06/12/18 UTC) | 1073 |
| Rain | Never from `rain_gauge`. Day/week/month live from the counter `rain_height_acc` with the 1.1 rules, periods at GREEK local midnight; "hour" = rolling last 60 minutes; lead 180 min (30 min for hour). Chart: 24 hourly bars aligned to UTC clock hours, or 7/30 daily bars at Greek midnight. Year = `current_rain_height_yearly` of analysis 1.1 (hidden if older than 4 h). Rate = last `rain_gauge` (or `rain_height`) × 12; hidden if older than 30 min | 102-113, 175-257, 660-702, 735-743 |
| Pressure | Subtracts 5.5 hPa from values time-stamped before 2026-12-10T10:16Z, then reduces to mean sea level with the ICAO standard-atmosphere formula using a hard-coded altitude per station or widget parameter `altitude_m`; without altitude shows station-level pressure | 263-291, 625-638 |
| Wind chill | Shown only when T ≤ 10 °C and wind > 4.8 km/h | 293-295, 609 |
| Staleness | Values older than 6 h → "—" | 284 |
| Rounding | Per metric 0–2 decimals, el-GR | 96-110, 127-131 |

### 2.3 Other pages

- `custom_html_files/public/station.html`: displays `latest.json` of 1.6 only; "≥" when `at_least`, 1-decimal formatting, 16-point direction, times in Europe/Athens (lines 56-98). Computes nothing from raw data.
- `custom_html_files/field_bundle_history.html`: no statistics found by search (one size sum at line 172); shows stored kernel bundles. Not analysed further.
- `custom_html_files/sag-fleet.html`, `sag-map.html`, `gateway-board.html`, `system-map.html`, `consumption-board.html`: ages in hours/days, distances (haversine), worst-status maxima; no statistics on measurements found (e.g. sag-fleet.html:385-499, sag-map.html:264-628).
- `custom_html_files/configuration.html`, `warehouse-board.html`, `subscriptions-board.html`, `costing_list_editor.html`, `offer_maker.html`, `sag-changelog.html`: no sensor statistics (not analysed in depth).
- A directory named `html_files/` does not exist in the repo; `html_files/…` is the deploy target path of `custom_html_files/` in TagoIO Files.

---

## 3. Retention and storage statements in the repo

| Statement | Where |
|---|---|
| New field device: immutable, `chunk_period: "month"`, `chunk_retention: 12` | `analysis/createField.js:831-832` |
| New sensor device: `chunk_retention = 6` | `analysis/addDevice.js:248, 290-291` |
| New gateway device: `chunk_retention = 6` | `analysis/addGateway.js:121, 155-156` |
| 31 sensors moved from 12 to 6 months on 22/12, suspended 23/12 08:30, final 23/12 16:25 UTC; older records are deleted by TagoIO at the monthly chunk rotation | changelog SC-0039, SC-0040, SC-0045 |
| Retention actually set per device is only reported (not enforced) by `consumptionDaily` | `analysis/consumptionDaily.js:100, 144` |
| Rain: old records are never deleted or rewritten; improved values are added as new records | `analysis/calculate_old_rainHeightSums.js:37, 18-19` |
| Parser-side storage reduction from 28/11: network technical fields dropped; `heat_index`, `wind_chill`, `thw_indexc` stored only for packets in the first 10 minutes of each UTC hour | changelog SC-0016 |
| Widget memory cap 10,000 points per variable; history reply decimated to 500 points | bundle `kt(`; `analysis/uc511_downlink.js:37, 66-72` |
| Per-VARIABLE retention | not found (TagoIO retention is per device) |

Consequence for any re-computation (INFERRED): with 6-month device retention, yearly rain can only be kept through the chain of monthly records; KBDI cannot be recomputed further back than the retained raw data; the start state Q = 0 on 1/5/2026 will fall outside retention.

---

## 4. `changelog/system_changelog.json` — entries that changed sampling, aggregation, time reference or corrections

| Id | Effective (UTC) | Gist |
|---|---|---|
| SC-0001 | 2026-01-19 08:28 | Automatic rain totals start (hour/day/week/month); "day" cut at UTC midnight |
| SC-0002 | 2026-09-17 | Export time stamps were in Greek local time without zone (state before SC-0007) |
| SC-0003 | 2026-10-04 21:00 | Rain totals: from UTC day to Greek day (v34) |
| SC-0004 | 2026-10-25 01:00 | End of summer time: Greek time UTC+3 → UTC+2 (affects every Greek-day quantity) |
| SC-0005 | declared 2026-11-27 | Known error: KBDI and daily VPD v1 invalid |
| SC-0006 | declared 2026-11-27 | Decision: UTC reference time everywhere |
| SC-0007 | 2026-11-27 11:30 | Export in UTC (format UTC-1) with description attached |
| SC-0008 | 2026-11-27 15:08 | Rain: incremental calculation (same results, fewer reads) |
| SC-0009 | 2026-11-27 15:40 | Instrument diagnostics back to once a day (kernel) |
| SC-0010 | 2026-11-27 21:25 | Rain: 1,888 hourly and 93 daily values back-filled for one station (May–Aug 2026), estimate from rate |
| SC-0011 | 2026-11-27 22:02 | Export format UTC-2: counter, intensity, hourly-rain period/coverage/quality columns |
| SC-0012 | 2026-11-27 22:26 | KBDI and daily VPD corrected and recomputed from 1/5/2026 (kbdi-v2) |
| SC-0013 | 2026-11-27 23:00 | Daily station behaviour check (shadow) |
| SC-0015 | 2026-11-28 08:56 | Export: per-field read limit and duplicate protection |
| SC-0016 | 2026-11-28 09:25 | Fewer stored fields per measurement; heat index / wind chill / THW stored once an hour |
| SC-0017 | 2026-11-29 22:00 (bridge start; UTC days from 1/12) | Rain totals and KBDI back to UTC day |
| SC-0018 | 2026-11-28 18:04 | City 5-day forecast: AccuWeather → Open-Meteo |
| SC-0020 | 2026-06-10 09:15 | One station relocated: series starts as a new station; altitude/position corrected 1/12 |
| SC-0021 | 2026-12-09 21:30 | Export read limit actually enforced |
| SC-0022 | 2026-12-09 21:54 | Station health: night silence separated from fault; "known issue" |
| SC-0023 | 2026-12-10 09:00 | Rain of stations without counter: corrected for the real sending step (10-minute stations gave half) |
| SC-0024 | 2026-12-10 10:16 | S2120 pressure: +5.5 hPa of the decoder removed |
| SC-0039 / 0040 / 0045 | 2026-12-22 22:58 / 12-23 08:30 / 12-23 16:25 | Retention 6 months on 31 sensors: applied, suspended, final |
| SC-0041 | 2026-12-23 11:44 | 11 sensors from 10-minute to 20-minute sending |
| SC-0042 | 2026-12-23 14:37 | Three instruments moved to the unified parser rule (no value changes) |
| SC-0043 | 2026-12-23 14:45 | Two weather stations from 10-minute to 5-minute sending |
| SC-0036, 0048, 0056, 0057 | 12-20 … 12-25 | Kernel-side changes (dormancy, shadow indicators) — listed for completeness, covered by the kernel mapping |

The remaining entries (SC-0014, 0019, 0025–0035, 0037, 0038, 0044, 0046, 0047, 0049–0055) concern ERP, subscriptions, dashboards, tags or wording, not measurement rules.

---

## 5. Same quantity computed in more than one place with different rules

1. **"Rain today / this month / this year".**
   - Rain analysis (1.1): UTC day/month/year since 1/12/2026.
   - Public snapshot (1.6): Greek local midnight periods, and it accepts the analysis record as base only when the keys match. INFERRED consequence: between 00:00 and 02:00 Greek time (winter) the keys differ, so it shows rain since Greek midnight; from 02:00 Greek time the keys match and the base becomes "since 00:00 UTC", so rain that fell between Greek midnight and 02:00 drops out of "today". Same pattern at month and year change. `analysis/publicStationSnapshot.js:52-60, 88-94` vs `analysis/calculate_old_rainHeightSums.js:237-255`.
   - Weather-station page (2.2): day/week/month live from the counter at Greek midnight; year from the analysis (UTC year). `weather-dashboard.js:190-198, 660-702`.
   - sagMain widget: shows the analysis records as they are.
2. **Hourly rain.** Analysis: UTC clock hour, 30-minute lead, coverage rule, silence rule. Weather page chart: UTC-hour buckets from the counter with no lead/coverage rule (`rainBuckets`, 245-257); its "hour" metric is a rolling 60 minutes. Export: its own per-reading increments with a 30-minute gap limit (`fieldExportData.js:360-379`). The sum of export increments over an hour need not equal `rain_height_hourly`.
3. **Selection of the "best" rain record per period** is re-implemented five times: rain analysis `indexRecords` (303-314, with v33 re-interpretation), KBDI `bestDailyRain` (150-164), station health `bestDaily` (71-82, no "newest" tie-break), export `bestHourlyPerPeriod` (397-408), widget (`sagRainH` rank + same-timestamp de-duplication). KBDI and station health give v33 records coverage 1, whereas the rain analysis treats some v33 zeros as unknown.
4. **Rain rate (mm/h).** Widget, public snapshot and weather page all use "5-minute amount × 12". The rain analysis applies a step factor (step/5) to sums for stations without counter; the presentation layer applies no step logic and labels `rain_height` "rain of the last 5 minutes" regardless of the station's step.
5. **Daily VPD.** KBDI `vpd1` = max over hours of es(hourly Tmax) × (1 − hourly RHmin) (`kbdi.js:197`). The kernel computes its own VPD (other mapping). Different definition, different day boundary, different stress thresholds (`kbdi.js:100-106`).
6. **Barometric pressure.** Stored station-level value carried +5.5 hPa until 2026-12-10 10:16 UTC. Weather page removes the offset by timestamp and converts to sea level; station health only skips the hour pair around the change; sagMain widget and the CSV export show stored values unchanged (a 5.5 hPa step in the series). For hourly-averaged history on the weather page the offset is decided by the bucket time, so the hour containing the change is a mixture (INFERRED).
7. **Mean wind direction.** Weather page: circular mean. City forecast: provider's dominant direction. sagMain widget: no mean shown. TagoIO server `avg` on angles is avoided only on the weather page.
8. **Mean wind speed.** sagMain widget default unit is Beaufort and the period mean is taken over converted values, i.e. the mean of Beaufort classes; the weather page averages km/h.
9. **Period means in general.** sagMain widget: unweighted mean of whatever points are loaded (up to 10,000 most recent, or a 500-point stride sample after "Φόρτωση"); stations sending every 5 min and sensors every 20 min (and gaps) are not time-weighted. Weather page: server hourly means, then a mean of hourly means. Station health: server hourly means. KBDI: server hourly max/min.
10. **"Night" and "day".** Station health H1: night 18:00–07:59; H2: 17:00–09:59 (Greek time). City forecast: day 07:00–19:00 Greek time.
11. **"Silent / stale" thresholds.** Rain counter 180 min (analysis, snapshot, weather page); widget rain cards 30 min and 4 h; weather page other values 6 h; station health 3 hours without temperature; gateway liveness 2 h / 24 h, instruments 48 h, site silence 6 h.
12. **Hourly statistics via TagoIO `aggregate`** (KBDI, station health, weather page) are keyed to UTC clock hours and say nothing about how many samples the hour contained; an hour with one sample is treated like a full hour.
13. **Chart CSV vs e-mail export.** The widget's chart CSV writes browser-local time without zone and converted units; the e-mail export writes UTC and stored units.

---

## 6. Not verified in this mapping

- Live TagoIO scripts and widget configurations (data period, quantity, any server-side aggregation per widget) — not in git.
- Analysis schedules, except where a file header states one.
- `custom_html_files/field_bundle_history.html` and the management boards were only searched for statistics, not read in full.
- `analysis/calculate_old_rainHeightSums.repo_draft_DO_NOT_DEPLOY.js`, `runPerTichLegacy.js`, `warehouseSnapshot.js`, `erpRegistry.js`, `subscription*.js`, `dashboard_config_audit.js` were not analysed (outside the requested list).
