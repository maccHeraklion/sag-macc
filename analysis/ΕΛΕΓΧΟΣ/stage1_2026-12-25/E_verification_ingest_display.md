# V. Adversarial verification of Stage 1 appendices A and C (ingest and display)

Date 2026-12-25. Read-only. No repo file changed, no platform call. Parser files were copied to `scratchpad/stage1/v/` and executed there on synthetic frames ("(run)"). Paths are relative to the repo root. `PP/` = `payload_parsers/`. Bundle = `_dist-sagMain/index-7cbd9a4e.js` (offsets are character offsets).

Legend: CORRECT / PARTLY / WRONG / UNDETERMINED.

---

## PART 1. Claims checked against the code

### A side (payload parsers)

**1. S2120 negative temperature as string; dew point "NaN"; dew point always a string. CORRECT (run).**
Lines read: `PP/sensecap_s210_parser.js:10-115, 437-453, 596-610`.
- `loraWANV2DataFormat` returns `'-' + str2 / divisor` for any value with the top bit set (`:450-451`), i.e. a string. Positive values return a number (`:453`).
- The value goes: `measurementValue` to `data.push({ value: messages[ii].measurementValue })` (`:59`), then `payload.concat(parsePayload(value).map(x => ({ ...x, serie, time })))` (`:106`), then the `ignore_vars` filter (`:114`). There is no `Number()`, `parseFloat` or unary plus anywhere on that path.
- Final emitted record for -5.3 degC: `{ variable: "air_temperature", value: "-5.3", unit: "°C" }`, `typeof value === "string"` (run). Also for -0.1 degC. 0.0 degC is the number 0.
- `calculateDewPoint` (`:596-610`): `b + temperature` is string concatenation ("237.7-5.3"), the division gives NaN, `toFixed(2)` gives the string `"NaN"` (run). For positive T the dew point is the string `"19.79"` (run). So `dew_point` is a string in every case.
- Side effects in the same packet (run, T=-5.3, RH 90, wind 9 km/h): `heat_index` = 103.09 (number), `thw_indexC` = 93.44, `wind_chill` = -9.32 (number, multiplication coerces the string).
- UNDETERMINED: whether the live connector does the same, and whether TagoIO stores "-5.3" as text. Downstream repo code mostly coerces with `Number()` (widget `kt(`: `Number(u.value)`; `uc511_downlink.js:60`; rain analysis), so a string would be read as a number there, but TagoIO server-side `aggregate`/`sum`/`avg` on a text value is not verifiable from the repo.

**2. Rain. CORRECT (run).**
Lines: `:43-45, 65-73, 254-262, 415-422`. `rain_gauge` value = intensity x 5/60, literal `*5/60`. With a `4C` frame: `rain_accumulation` is renamed `rain_height_acc`, `rain_gauge` keeps its name, no `rain_height` record (run). Without `4C`: `rain_gauge` is renamed `rain_height` (run). The code comment at `:67` says the opposite of what the code does (A notes this).

**3. Error frame 06 loses its code; unknown frame id drops the rest. CORRECT (run), with two additions A does not make.**
Lines: `:171-177, 209-215, 295-306`. Record emitted: `sensor_error_event` with `value: undefined`, `unit: undefined` (run). Unknown id sets `dataValue = '9'` and breaks the loop: frames before it are kept, everything after is lost (run: `4A` + unknown + `4B` gives only the `4A` values).
- Addition (a): the splitter assumes frame 06 carries exactly 1 data byte (`:173`). If the real frame is longer, the next byte is read as a frame id and the rest of the packet is lost or misread (run: `06 05 00` + valid `4A` gives only the error record). Real length of the S2120 error frame: UNDETERMINED from the repo.
- Addition (b): frame ids 20, 21, 30, 31, 33, 34, 35-39, 40-45, 32 are consumed by the splitter but produce no record (`:135-200` vs the `switch` at `:230-425`). Silent drop, not mentioned in A.

**4. Heat index / wind chill with no validity gate. CORRECT (run).**
Lines `:79-85, 556-593`. No condition on T, RH or wind. T=0, RH 90 gives heat index 68.6 degC; T=21.5, wind 9 km/h gives wind chill 22.4.

**5. Dragino parsers. PARTLY.**
- Truncated frames become zeros: CORRECT for lse01, se01, lse01_shallow/deep, lse02, sph01 (run: 2-byte frame gives moisture 0, temperature 0, EC 0, pH 0). For SE0X it depends on where the frame is cut (run): cut before byte 5 (probe mask) gives NO soil record at all (only battery, ds18b20, mod, i_flag); cut after the mask gives zeros for the missing probes, and a cut in the middle of a probe gives a mix of real and zero values (e.g. moisture 30, temperature -0.99, EC 0). A's sentence "a truncated frame yields zeros" is therefore only one of three outcomes. SE02 returns `parse_error` (length check), as A says.
- lse01/lse02 discard battery, DS18B20, flags, raw mode: CORRECT (`PP/dragino_lse01_parser.js:31-36,53-61`; `PP/dragino_lse02_parser.js:29-34,66-78`).
- sph01: battery and flags discarded, but DS18B20 IS stored as `temp_DS18B20` (`PP/dragino_sph01_parser.js:30-33`, run), and the slim filter does not remove that name (it removes `ds18b20` and `tempc_ds18b20` only). Appendix A's table 2e is right; the Greek summary (line 114: "battery, external thermometer and flags of LSE01/LSE02/SPH01 are decoded and discarded") is wrong for the SPH01 thermometer.
- Sign error `- 0xFFFF`: exactly `PP/dragino_se0x_parser.js:87`, `PP/dragino_se01_parser.js:44`, `PP/dragino_se02_parser.js:134` and `:147`. Fixed (`- 0x10000`) in lse01, lse01_shallow, lse01_deep, lse02, sph01. A is CORRECT (run: raw FF9C gives -0.99 instead of -1.00).
- Non-2 port: throw confirmed for lse01, se01, lse02, sph01 AND for lse01_shallow, lse01_deep (run). A lists four files; it is six.
- SE0X with fport as the string "2": nothing decoded, no error (run). CORRECT.

**6. Slim filter v2. CORRECT.**
Lines `PP/device_slim_filter_v2_2026-11-28.js:7-21`. Exact always-removed list (38 names, compared in lower case): adrbit, basestationdata, customerdxprofileid, customerrealmid, devlrrcnt, downlinkurl, drivercfg, fcntdn, fcntup, frequency, ismband, lostuplinksas, lrcid, lrralt, lrresp, lrruuid, mic_hex, modelcfg, mtype, nbtrans, payloadencryption, spfact, subband, txpower, wind_speed_kmh2, message_type, interrupt_flag, tempc_ds18b20, payload, late, channel, time, fport, deveui, i_flag, mod, ds18b20, payloaddecodederror. Conditionally removed: wind_chill, thw_indexc, heat_index unless `new Date().getUTCMinutes() < 10` (server clock at parse time, `:14`). A gives an abbreviated list ("...") but nothing in it is wrong.

### C side

**7. Rain analysis. CORRECT.**
Lines `analysis/calculate_old_rainHeightSums.js:79-128, 181-232, 237-273, 346-480`.
- Hour and day from raw (`:388-420`), week and month from daily records (`fromDays`, `:423-441`), year from monthly (`fromMonths`, `:444-461`). Period-to-date: week/month = closed days + today, year = closed months + month to date (`:470-492`).
- Day boundary: UTC before 2026-10-04T21:00Z, Europe/Athens after, UTC again from 2026-12-01T00:00Z; day 1/12 = 30/11 22:00Z to 2/12 00:00Z (26 h). Traced through `periodContaining`.
- Rate mode coverage from first and last sample only (`:227-228`). Middle gaps do not reduce coverage.
- Step factor: `_sagRateStepFactor(device, iso(now))` is called once in `computeForDevice` (`:357`) and the same object is passed to every window of that run.

**8. kbdi.js. CORRECT, one schedule detail WRONG in C.**
Lines `analysis/kbdi.js:36-106, 135-213`. Tmax = max over hourly `function: max` aggregates, `hours` only stored (`:193-197, 207`). `vpd1` = max over hours of es(hourly max T) x (1 - hourly min RH/100) (`:197`). Default annual rain 700 (`:43, 168`). Start state q = 0 at the day containing 2026-05-01T00:00Z (`:40, 176-177`).
- C says "header says cron 23:59 Europe/Athens". `deploy/manifest.json` (kbdi entry) says the action runs at 00:40 UTC. The header is stale; 23:59 Athens (21:59 UTC) would be before the UTC day closes. C quoted the stale value without noticing the conflict.

**9. stationHealth.js. CORRECT.**
Lines `analysis/stationHealth.js:1-45, 64-170`. All sensor reads are hourly `avg` aggregates. Checks present in code: H2, H1, H1b, H3, H3s, H4, H6, H7r, H7k, H10. No H5, H8, H9. Small imprecision in C: the offset-removal skip covers TWO consecutive hour pairs (`:153`, condition `pv[i-1][0] <= t0 < pv[i][0] + H`), not one. Not mentioned in C: stations tagged `storage = yes` are skipped, and stations without a field and without data in 24 h get no record (`:185-206`).

**10. Public snapshot vs rain analysis day. The discrepancy is REAL in the code, but C describes the mechanism imprecisely and omits that the analysis is marked inactive.**
Lines `analysis/publicStationSnapshot.js:44-112`; `analysis/calculate_old_rainHeightSums.js:237-255, 466-509`.
Trace for Greek winter time (UTC+2), rain at 00:30 Greek time on Greek date X (= 22:30 UTC of date X-1):
- The snapshot key for "daily" is the GREEK date X (`:52-58`). The rain analysis writes `current_rain_height_daily` with `period_key` = UTC date and `period_end_utc` = time of the run.
- At 01:00 Greek (23:00 UTC, X-1): the latest analysis record has key X-1, which differs from X. Base = 0, counting starts at Greek midnight (22:00 UTC). The 00:30 rain IS in "today". Shown value = rain since Greek midnight.
- At 03:00 Greek (01:00 UTC, X): the analysis has run after 00:00 UTC (DEPLOY_LOG lines 185 and 241 show hourly cycles at about minute 05) and has written a record with key X (a new record is always written when the period group changes, `:497-507`). Keys match. Base = rain since 00:00 UTC (= 02:00 Greek), plus counter steps after that record's `period_end_utc`. The 00:30 rain is NOT in "today". It was shown between 00:30 and about 02:05 and then disappears.
- So the switch happens at the first rain-analysis run after 00:00 UTC (about 02:05 Greek), not at exactly 02:00.
- Consequence C does not state: for about 22 of 24 hours the public "today" is the UTC-day total of the analysis, not a Greek-midnight total. C section 1.6 "Period definition here: Greek local midnight" and the Greek summary ("public page: Greek midnight") describe the key, not what is displayed.
- Same pattern for month and year keys.
- `deploy/manifest.json` marks `publicStationSnapshot` as "ΑΝΕΝΕΡΓΗ" (inactive). Neither C nor the summary says so. Whether it runs today: UNDETERMINED (needs live check). The same day mismatch exists on the weather-station page (item 14), which is live code.

**11. fieldExportData.js. CORRECT.**
Lines `analysis/fieldExportData.js:265-345, 360-379, 987-1060`. Raw points, backwards paging, de-duplication by id, no resampling. Additional facts: two points of one variable with the same timestamp collapse to the last one in default layout (`Map.set`, `:1052-1055`). Not exported, in addition to C's list: probes 3 and 4 of SE0X (`soil_moisture3/4` etc.), `temp_DS18B20` (SPH01), `pressure_adc_mv` (pipe pressure), all UC511 variables (`valve_N`, `valve_N_pulse`), `rain_height_daily` and above (C has it), `station_health`. Types `se01`, `se02_lb`, `aglwpp01`, `uc511` have no entry in the export map, so a sensor of these types exports nothing.

**12. Widget bundle. CORRECT on all five points; one other statement in C section 2.1 is WRONG.**
- Period mean: the chart series `V` is built as `[g.t, m(g.v)]` where `m` is the conversion of the selected unit (offset ~9700). `Re` computes `avg = sum / count` over `V` inside the visible range (offset ~16630). The default unit of `windSpeed` is `Bft` and its conversion returns an integer class from m/s thresholds (offset ~2250). So with the default unit the "Μέσος περιόδου" for wind IS a mean of Beaufort class numbers, displayed with up to 3 decimals. If the user switches to m/s or km/h the mean is computed on those values. Max/min are likewise classes.
- `rain_gauge` stored under `rain_height`; `rain_height_rate = v * 12` (offset ~161970). Confirmed.
- Zero points removed for `soil_moisture*`, `soil_humidity*`, `water_soil*`, `conduct_soil*` (offset ~9720). Because the statistics use the same `V`, zeros are also excluded from mean/min, not only from the drawing. C says "removed from the chart" only.
- Cap `B=1e4` in `kt(` (offset ~160660). Confirmed.
- WRONG in C ("Water meter: pulses ÷ PPL (default 1000) → L, m³"): `valve_1_pulse` and `valve_2_pulse` are mapped to `H.pulses2` (offset ~3200), whose conversions are `L: t => t` and `m³: t => t/1000`, default unit m³. The `pulses1` entry with `PPL1` exists but is referenced nowhere (`H.pulses1` occurs 0 times). So the widget treats one pulse as one litre, with no pulses-per-litre setting. Appendix A ("widget shows /1000 as m3") is the correct one; A and C contradict each other here.

**13. history_request. CORRECT.**
Lines `analysis/uc511_downlink.js:24-97`. Stride `ceil(n / maxPoints)`, keep every n-th plus the last, no averaging; `truncated: pairs.length >= 10000`. Additional fact: the read has `qty: 10000` and no `ordination`, so when the cap is hit the result is the NEWEST 10,000 points and the OLDER part of the requested range is missing (the code comment says the same). Time is floored to whole seconds.

**14. Weather-station page. CORRECT.**
Lines `custom_html_files/weatherStation/weather-dashboard.js:96-150, 166-302, 1015-1097`. 24 h raw in 5-min buckets; 7 d hourly `avg`; 30 d hourly `avg` then mean of hourly means per 6-hour bucket; `floor(t / bucketMs)` gives UTC-aligned buckets; wind direction raw with vector mean; pressure minus 5.5 hPa before 2026-12-10T10:16Z, then ICAO reduction with hard-coded altitude (4 stations) or `altitude_m`. Rain periods at Greek midnight. Detail: the circular mean is not weighted by wind speed.

---

## PART 2. Omissions (not covered in A or C)

### 2.1 Classification of every file in `analysis/`

| File | Status |
|---|---|
| runPerTich.js | kernel (appendix B) |
| calculate_old_rainHeightSums.js, kbdi.js, stationHealth.js, forecast.js, accuweatherForecast.js, publicStationSnapshot.js, hotelDiamoniAggregator.js, gatewayLiveness.js, consumptionDaily.js, readGuard.js, fieldExportData.js, setFieldParametersFromDeviceData.js, copy_fertility_index.js, KEKFlood.js, sag_declared_soil_check_readonly.js | covered in C |
| uc511_downlink.js | covered for `history_request` only |
| addDevice.js, addGateway.js, createField.js | cited for retention/connectors only; their effect on what the widget receives is NOT covered (see 2.2, 2.3) |
| addSensorsToField.js | NOT covered (see 2.2, 2.3) |
| sag_sensor_downlink.js | NOT covered (see 2.4) |
| uc511_status_check.js | NOT covered (see 2.5) |
| migrateHistoryVars.js, migrateFieldBundle2.js, migrateFieldCalendar.js, migrateControllerRuleVars.js, patchCreateFieldForm.js | irrelevant to measurement values (dashboard subscriptions, one-off) |
| removeSensorFromField.js, createClient.js, createUserForClient.js (+ draft), subscriptionControl.js, subscriptionManage.js, erpRegistry.js, warehouseSnapshot.js, dashboard_config_audit.js | irrelevant to measurements |
| runPerTichLegacy.js | manifest: no deployed analysis; repo only |
| calculate_old_rainHeightSums.repo_draft_DO_NOT_DEPLOY.js | not deployed |

`deploy/manifest.json` lists 36 analyses. None that touches measurements is missing from the repo. Missing from the mapping as "live status": `publicStationSnapshot` is marked inactive; the action of `accuweatherForecast` is marked inactive since 2026-12-24 (stations retired, SC-0051). C describes both as if running. The rain analysis is labelled "utility / one-off" in the manifest although it is the live hourly rain calculation (manifest label is stale).

### 2.2 Widget data window is in the repo: 500 points per variable (NOT covered; C says "not in git")

- Input: every sensor variable wired to the sagMain widget.
- Rule: `analysis/createField.js:779-786` and `analysis/addSensorsToField.js:301` create one widget data entry per variable with `qty: 500`, no period, no aggregation, `timezone: "Europe/Athens"`. Backups under `deploy/backup/dashboard-widgets` and `deploy/dashboards` agree: 120 of 125 data entries have qty 500, two have 10,000, three have 10; none has a period or an aggregate function.
- Window that results: last 500 stored points per variable. That is about 41.7 hours for a 5-minute station variable and about 6.9 days for a 20-minute sensor (3.5 days when the sensor sent every 10 minutes, i.e. before SC-0041).
- Statistic: the widget "Μέσος περιόδου / max / min" of an unzoomed chart is therefore over a different time span for each instrument type, and that span changed on 2026-12-23 when send intervals changed. The 10,000-point memory cap of the bundle is not what limits the first view; 500 is.
- Consumer: farmer-facing charts and badges.
- Lost: anything older than 500 points unless the user presses "Φόρτωση" (stride sample).
- UNDETERMINED: whether TagoIO applies `qty` per variable or per entry (here each entry has one variable, so the question does not arise for entries made by these two analyses), and the live settings of dashboards edited by hand.

### 2.3 `DEVICE_TYPE_VARIABLES`: four maps that disagree (only partly covered)

Maps: kernel `analysis/runPerTich.js:224-300`, `analysis/createField.js:80-121`, `analysis/addSensorsToField.js:100-124`, `analysis/fieldExportData.js:265-308`.

| Type | In kernel map only | In createField only | Notes |
|---|---|---|---|
| s2120 | wind_chill, thw_indexc, heat_index | rain_height_hourly, current_rain_height_daily/weekly/monthly/yearly, rain_gauge | In neither: peak_wind_gust_kmh, rain_height_acc (the kernel reads the counter by separate code), battery. Export map adds rain_gauge and rain_height_acc, omits the three indices |
| se0x, lse02 | - | fertility_index1, fertility_index2 | The parser stopped producing fertility_index on 2026-09-08; addSensorsToField no longer lists it, createField still does. Ports 3 and 4 of SE0X are in no map |
| sph01 | ph1_soil, ph_soil, soil_PH, PH1_SOIL, ph2_soil, PH2_SOIL, temp_soil_ph, soil_temperature_ph | temp_soil | Common: soil_ph only. The parser's `temp_DS18B20` is in no map |
| em320_th | dew_point | - | |
| em320 (no suffix) | type absent from kernel map | temperature, humidity | Present in createField, addSensorsToField, export. Whether the kernel handles this type elsewhere: UNDETERMINED here (appendix B scope) |
| em300_th | - | - | same three variables |
| lse01, lse01_shallow, lse01_deep, lms01_ls | - | - | same |
| aglwpp01 | pressure_adc_mv, battery | type absent from createField | Present in addSensorsToField, absent from export |
| uc511 | type absent from kernel map (empty lists elsewhere in kernel) | batterypct, hw_version, valve_N, commands, rule/plan | `valve_N_pulse` is NOT in the createField/addSensorsToField list, although the widget has a label for it |
| field | GDD and infection-hour variables | - | |
| se01, se02_lb | in no map | in no map | The slim filter is applied to these types (A section 8) and the widget knows `se02_lb`, but no map wires them |

Consequence: a variable shown to the user, exported, and read by the kernel are three different sets for the same instrument. A mentions individual cases (sph01, em320 dew point, fertility_index) but there is no complete comparison, and the fourth map (addSensorsToField) is not mentioned at all.

### 2.4 `analysis/sag_sensor_downlink.js` (NOT covered)

- What: manual tool that sends send-interval downlinks to field sensors (S2120 by firmware, Dragino, Milesight EM300/EM320). Lines 1-30.
- Why it belongs in the lineage: it is the only code that sets the sampling step, on which the rain step factor, the 500-point window and the "x5/60" assumption depend. Milesight has two separate values (collect and report interval, header line 17), so "20 minutes" can mean measured every 20 min or reported every 20 min.
- Lost / not recorded: the interval actually applied is not written anywhere as data; only `measure_interval` from S2120 frame 05 exists, sent rarely.

### 2.5 `analysis/uc511_status_check.js` and the valve part of `uc511_downlink.js` (NOT covered)

- Input: all records of a controller since a time (`getData({ start_date, qty: 5000 })`, line 47): `valve_N`, `valve_N_command`, `valve_N_time_command`, `valve_N_command_feedback`.
- Rule: a command is confirmed only by a later `valve_N` status uplink with the requested state; the feedback echo is not enough (lines 4-8, 181).
- Statistic: none. Consumer: resend logic.
- Relevance: `valve_N` is the only record of when a valve was open; no code turns it into duration or litres. A covers the variable, not this consumer. Safety-flagged area (owner Κώστας); listed for completeness only.

### 2.6 `scripts/retrieveDeviceData.py` (NOT covered)

- Input: any device variable through the TagoIO REST API, raw or server aggregate (`avg`, `sum`, `min`, `max`, `last_item`), optional day/week/month buckets; output to Excel.
- Window: TagoIO aggregates are limited to one month, so longer ranges are split in monthly chunks and merged (`_merge`, lines 136-157).
- Statistic and flaw: for `avg` the merge is the unweighted mean of the monthly means (`sum(nums) / len(nums)`), not weighted by the number of samples or days per chunk. A partial first or last month counts as much as a full one.
- No coverage or silence rule; `sum` of `rain_height` would add 5-minute estimates without the step factor.
- Consumer: whoever runs the script by hand (off-system). Whether it is still used: UNDETERMINED.

### 2.7 Per-device parser that wrote a constant pressure (mentioned in A in half a sentence, consequence not stated)

- `PP/sensecap_s2120_047e_galyfa_ORIGINAL_2026-10-04.js:15-19` pushed `barometric_pressure_hpa = 1017.2` on EVERY uplink of one station until 2026-10-04, in addition to the real value from the connector.
- Consequence: that station's stored history before 2026-10-04 holds two pressure records per uplink (one constant, one real), still inside the 6-month retention until about April 2027. Any mean, chart or export of that period mixes them. Not in A's "data lost or degraded" list.

### 2.8 S2120 truncated frames (A covers truncation only for Dragino)

Run on the repo parser: a `4A` frame cut after humidity gives `light_intensity = 0` (looks like darkness), `uv_index` and `wind_speed_kmh` = NaN (JSON null). A `4B` frame cut after the rain field gives `rain_height = 0` (looks like "no rain") and pressure NaN. No error record. `PP/sensecap_s210_parser.js:150-154, 437-453`.

### 2.9 Configuration form fields that change how measurements are interpreted (partly covered)

C section 1.11 names position, soil type, `soil_ref_device`, depth count/port, zones. `custom_html_files/configuration.html` also has, and C does not name: `cover_light_sensor_inside`, `cover_transmissivity_pct` (how the light reading is used), `covered_cultivation` (rain zeroed), `elevation_m`, `sensorShallow_depth_cm`, `sensor_deep_depth_cm`, `stone_fraction_pct`, `has_water_meter` (read by the widget, bundle `sagMeterSet`), `water_ecw_dsm`, `fert_ecw_dsm`. How the kernel uses them is appendix B's subject; they are missing from the "inputs that are not sensors" side of the map.

### 2.10 Other files checked and found irrelevant or already covered

- `custom_html_files/field_bundle_history.html`: display of stored bundles, no statistics (line 172 is a size count). C is right.
- `custom_html_files/sag-fleet.html`, `sag-map.html`, `system-map.html`, `gateway-board.html`, `consumption-board.html`, `warehouse-board.html`, `subscriptions-board.html`, `costing_list_editor.html`, `offer_maker.html`, `sag-changelog.html`: no computation on measurements.
- No hotel page exists in `custom_html_files/`; the hotel only appears in `hotelDiamoniAggregator.js` (covered) and as a layer in the map pages.
- `custom_html_files/weatherStation/weather-dashboard.ORIGINAL_2026-07-07.js`: old copy, not live.
- `payload_parsers/`: every file is named in A.
- `_dist-sagMain/uc511-feedback-overlay.js`: command feedback only.
- `src/`: reference only, as C says.
- `deploy/probes/`: one-off scripts; the ones that wrote data (rain back-fill SC-0010, retention, parser assignment) are in the changelog table of C.

---

## PART 3. Logical errors and contradictions (non-kernel statements)

1. **Water meter conversion: A and C contradict; C is wrong.** C section 2.1: "pulses ÷ PPL (default 1000) → L, m³". A section 6: "widget shows /1000 as m3". The bundle maps `valve_N_pulse` to `pulses2` (raw = litres, m³ = /1000); `pulses1`/`PPL1` is dead configuration.
2. **`rain_gauge` unit: A and C contradict.** A: "mm per assumed 5 min" (intensity x 5/60). C section 1.1 "Lost" (a): "`rain_gauge` (instantaneous intensity)". C section 1.6 and 2.2 use it correctly as a 5-minute amount (x12 to get mm/h). The stored value is the 5-minute amount.
3. **SPH01 external thermometer.** Summary line 114 says it is decoded and discarded for LSE01/LSE02/SPH01. A table 2e (and the code) say SPH01 stores it as `temp_DS18B20`.
4. **KBDI schedule.** C section 1.2 quotes the file header (23:59 Europe/Athens). The manifest says 00:40 UTC. With UTC days since 1/12 the header value cannot be the live one.
5. **Public snapshot "Greek midnight".** C section 1.6 and the summary's time-base table say the public page uses Greek midnight for day and month. By the code it shows the analysis' UTC-period total for all but the first ~2 hours of each Greek day (Part 1 item 10). C section 5 item 1 describes the effect, so C contradicts its own table. Also the switch is at the first analysis run after 00:00 UTC, not at 02:00.
6. **Inactive analyses described as live.** `publicStationSnapshot` (manifest: inactive) and the city forecast (action inactive since 2026-12-24) are used in C section 5 items 1, 7, 10 and in the summary (items 1 and 9 of "same quantity from several places", time-base table) without that qualification. The summary's "night 19:00-07:00 in the city forecast" describes code that no longer runs.
7. **"Widget settings are not in git" (C section 2.1, section 6; summary "what cannot be verified" item 5)** is too strong: the default `qty: 500` per variable is in `createField.js` and `addSensorsToField.js`, and backups agree. The claim "capped to the most recent 10,000 points" (summary line 126) is true of the bundle but is not the binding limit on first view.
8. **Zero removal scope.** C and the summary say zero soil moisture/EC points are removed "from the charts". The same filtered series feeds the period mean/max/min, so the statistics change too.
9. **Station health pressure skip.** C: "the pair around 2026-12-10T10:16Z is skipped". Code skips two pairs. Minor.
10. **A, "four Dragino parsers throw".** Six do (the shallow and deep variants too). Minor.
11. **A, SE0X truncation** stated as always zeros; three outcomes exist (Part 1 item 5).
12. Dates checked and found consistent: cutover 2026-10-04T21:00Z = Monday 5/10 00:00 Greek; 2026-12-01 is a Tuesday; SC-0017 effective 2026-11-29T22:00Z = start of the bridge week; SC-0004 2026-10-25 01:00 UTC; retention `chunk_retention = 6` at `addDevice.js:247-249, 290-291`. No date error found in A or C.

---

## UNDETERMINED (could not be settled from the repo)

- Whether the live S2120 connector returns negative temperatures as strings, and how TagoIO stores and aggregates a text value.
- Real length and content of the S2120 error frame 06.
- Whether `publicStationSnapshot` is running today.
- Whether TagoIO applies widget `qty` per variable or per entry, and the live per-dashboard settings.
- Whether `em320` (without `_th`), `se01`, `se02_lb` devices exist in the fleet and how the kernel treats them.
- Whether `scripts/retrieveDeviceData.py` is still used by anyone.
