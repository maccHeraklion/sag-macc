# A. Ingest layer: radio packet -> stored TagoIO variable

Scope: what the code in the repo does between the LoRaWAN uplink and the stored device variable. Read-only review, 2026-12-25.
Paths are relative to the repo root. `PP/` = `payload_parsers/`. Evidence marked "(run)" was reproduced by executing the repo parser file on synthetic frames in a scratch folder (no repo file changed, no platform call).

## 0. How ingest is layered (applies to every device)

1. **Network**: Actility ThingPark. It delivers the frame plus network fields (`payload`, `fport`, `time`, `lrrid`, `lrrrssi`, ...).
2. **Connector payload parser** (one per device model, shared by all devices of that model, stored in TagoIO, edited in the console). This is where the bytes are decoded. Connector ids are listed in `analysis/addDevice.js:9-19`.
3. **Device payload parser** (per device, runs after the connector parser). On field sensors this is the "slim filter v2" (`PP/device_slim_filter_v2_2026-11-28.js`). It only removes records; it does not change values.
4. **Storage**: device type "immutable", monthly chunks, retention 6 chunks = 6 months for devices created by `analysis/addDevice.js:247-249,290-291`. Changelog SC-0045 (`changelog/system_changelog.json`) says all sensors are at 6 months since 2026-12-23; field records keep 12 months.

**Timestamp**: every repo parser copies `time` from the network `payload` record onto the decoded records (`time: x.time || time`, e.g. `PP/sensecap_s210_parser.js:102-106`, `PP/dragino_se0x_parser.js:47,55`). That is the network time of the uplink, not a device clock. `changelog/data_dictionary.json` (`time_reference_el`) states the same: UTC as given by the LoRaWAN network at packet arrival. No parser reads a device-side timestamp. The Dragino datalog helper that would decode device timestamps exists but is never called (`PP/dragino_lse01_parser.js:108-117,126-142`).

**Which repo files are live? (important uncertainty)**
- `deploy/manifest.json:74-76` says parsers are assigned per device/connector by hand and are not deployed from the manifest. The repo holds copies.
- Only the S2120 connector was ever compared with the repo, and it was found NOT identical: the live code has an extra line emitting `wind_speed_kmh2` (`deploy/DEPLOY_LOG.md:191`, text "the git is not a full copy of the live parser ... under check how many differences"). The +5.5 hPa removal was made by editing one line in the console (`deploy/DEPLOY_LOG.md:181`) and mirrored in the repo copy (commit d4be461).
- Connectors for LMS01, EM300-TH, EM320-TH, UC511, LSE01, LSE02, SPH01, Makerfabs and the hotel devices: decoder source was never compared with the repo; for LMS01, EM300/EM320, UC511 and Makerfabs there is no decoder source in the repo at all.
- `PP/uc511_parser.js` is misnamed: it is a downlink-building Analysis, not an uplink decoder (`PP/uc511_parser.js:1-9,54`).

## 1. SenseCAP S2120 weather station (type tag `s2120`)

File that looks current: `PP/sensecap_s210_parser.js` (last change 2026-12-10, commit d4be461, described as "parser copy without +550"). Live connector `67adaf5b...` differs at least by the `wind_speed_kmh2` line. The files `PP/sensecap_s2120_<id>_*.js` are device-level parsers of ONE station (history of a hard-coded pressure and a gateway-id trial), not the decoder.

Declared send interval: 5 min for all stations since 2026-12-23 (SC-0043); before that some stations sent every 10 min (SC-0023). Not enforced by any code; the interval lives in the instrument.

Frame types handled: `4A`/`4B`/`4C` and legacy `01`/`02` (same layout), plus `03` battery, `04` versions, `05` interval, `06` error, `10` status (`PP/sensecap_s210_parser.js:132-212`).

| Stored variable | Quantity, unit | Raw encoding | Parser transformation / checks | Instantaneous / average / counter | Dropped or not stored | Timestamp | Firmware dependence | Evidence |
|---|---|---|---|---|---|---|---|---|
| `air_temperature` | air temperature, degC | int16 /10 (0.1 degC) | none. No range check. **Negative values are returned as a STRING** ("-5.3"), positive as number (run) | not stated in code (one value per packet) | - | network time | - | `:235,241,385,391`; sign handling `:437-453` |
| `air_humidity` | RH, % | uint8, 1 % | none, no clamp | not stated | - | network | - | `:236,243` |
| `light_intensity` | illuminance, lux | uint32, 1 lux | none | not stated | - | network | - | `:237,245` |
| `uv_index` | UV index | uint8 /10 | none | not stated | - | network | - | `:238,247` |
| `wind_speed_kmh` | wind speed, km/h | uint16 /10 m/s | x3.6 (float product, not rounded) | not stated in code (manual question) | m/s value not kept | network | - | `:239,249,51-52` |
| `wind_speed_kmh2` | duplicate wind speed | - | exists only in the LIVE connector, not in repo; removed by slim filter v2 | - | always dropped since 2026-11-28 | - | - | `deploy/DEPLOY_LOG.md:191`; `PP/device_slim_filter_v2_2026-11-28.js:10` |
| `wind_direction_sensor` | wind direction, deg | uint16, 1 deg | none | not stated | - | network | - | `:253,257,403,407` |
| `barometric_pressure_hpa` | station-level pressure, hPa | uint16, unit 10 Pa (divisor 0.1 -> Pa) | /100 -> hPa (0.1 hPa resolution). The former `+550` Pa is gone from the repo copy; live connector changed 2026-12-10 10:16 UTC. Older stored values are +5.5 hPa (history not rewritten). No range check in parser (spec floor 540 hPa is enforced later, not here) | not stated | - | network | - | `:46-49,255,262`; `deploy/DEPLOY_LOG.md:181`; SC-0024 |
| `rain_height` (stations WITHOUT counter frame `4C`) | "rain per reading", mm | uint32 /1000 = rain **intensity** in mm/h | value = intensity x 5/60. The factor 5 min is hard-coded, whatever the real send interval. Then renamed `rain_gauge` -> `rain_height` | derived from an instantaneous rate; NOT a measured amount | the mm/h intensity itself is not stored | network | only frames without `4C` (repo docs: firmware 1.13) | `:43-45,65-73,254,259`; SC-0023; data_dictionary `rain_height` |
| `rain_gauge` (stations WITH `4C`) | same quantity as above, mm per assumed 5 min | same | same x5/60; keeps the name `rain_gauge`. **No `rain_height` is written for these stations** (the code comment says otherwise, the code renames to `rain_height_acc`) | derived from rate | - | network | frames with `4C` (firmware 2.x per repo docs) | `:65-73` (run) |
| `rain_height_acc` | cumulative rain counter, mm | uint32 /1000 | renamed from `rain_accumulation`; no reset/rollover handling at ingest | **cumulative counter** (kernel comment: step 0.254 mm) | - | network | only with `4C` | `:415-422,65-68`; `analysis/runPerTich.js:9491` |
| `peak_wind_gust_kmh` | gust, km/h | uint16 /10 m/s | x3.6 | peak over device interval (not stated in code) | not listed in `DEVICE_TYPE_VARIABLES.s2120` of kernel or createField, so not read by kernel | network | only with `4C` | `:54-55,416,419` |
| `dew_point` | dew point, degC | - | computed in parser, Magnus a=17.27 b=237.7, from the same packet's T and RH. Stored as a **string** (`toFixed(2)`). **For negative air temperature the result is the string "NaN"** because T is a string and `b + T` concatenates (run) | derived per packet | - | network | - | `:79-80,596-610` |
| `heat_index` | heat index, degC | - | Rothfusz polynomial applied at every T/RH with no validity gate (run: T=-5.3, RH=90 -> 103 degC) | derived per packet | since 2026-11-28 stored only when the server clock minute (UTC) is < 10; other packets dropped | network | - | `:81,556-585`; slim v2 `:12,14,19` |
| `thw_indexC` (kernel list spells `thw_indexc`) | THW index, degC | - | heat_index - 1.072 x wind(km/h); needs wind | derived | same hourly thinning | network | - | `:83,587-589`; `analysis/runPerTich.js:228` |
| `wind_chill` | wind chill, degC | - | JAG/TI formula applied at every T and wind, no validity gate (run: 21.5 degC, 9 km/h -> 22.4) | derived | same hourly thinning | network | - | `:84,591-593` |
| `battery` | battery, % | uint8 (frames `03`, `04`) | none | status | repo docs note it shows only 0 or 100 | network | - | `:265-271,279`; report 2026-11-07 section 1b |
| `hardware_version`, `firmware_version`, `measure_interval` | device info | frames `04`, `05` | interval x60 (seconds); GPS interval decoded then discarded | status, sent rarely | not read by kernel | network | - | `:272-294` |
| `sensor_error_event` | sensor error | frame `06`, 1 byte code | record pushed with `value: undefined`; **the error code and its text are discarded** (run). Whether TagoIO stores a record with no value: not verifiable from repo | event | error code lost; the measurement frame replaced by the error is simply absent (no flag on the missing variable) | network | - | `:295-375,57-58` |
| (frame `10`) | channel status | - | pushed with `variable: undefined` | - | effectively lost | - | - | `:376-383` |

Other S2120 ingest behaviour:
- Unknown frame id: decoding stops silently and the rest of the packet is discarded (`:209-215`) (run: empty result).
- Connector `ignore_vars` removes `payload`, `time`, `fport`, `rssi`, `snr`, `lrrid`, `lrrrssi`, `lrrsnr`, `lrrlat`, `lrrlon`, `batterylevel`, ... (`:111-114`). So the repo copy drops the gateway id for stations (confirmed by report 2026-11-07 section 1b: "stations do not send lrrid").
- Any exception returns a single `parse_error` record (`:92-96`).
- A second connector (`69a829d9`) serves 2 station devices (`deploy/DEPLOY_LOG.md:187`); its code is not in the repo.

## 2. Dragino soil probes

Four connector families exist in `analysis/addDevice.js:14-18` (LSE01, LSE02, SE0x, SPH01). Repo files and which looks current:
- `PP/dragino_se0x_parser.js` (2026-10-19): SE0X connector; the storage audit calls it "our own parser" (`analysis/ΕΛΕΓΧΟΣ/ΧΩΡΟΣ_ΕΓΓΡΑΦΩΝ_TAGOIO_2026-10-31.md:24`). Most likely live, not byte-compared.
- `PP/dragino_lse01_parser.js` (baseline 2026-09-16, has the 2026-07-02 sign fix) and `PP/dragino_se01_parser.js` (2026-10-19, gateway-position patch, but WITHOUT the sign fix). Two repo files for the same single-probe frame; which one each live connector runs is not verifiable from repo.
- `PP/dragino_lse01_shallow_parser.js` / `_deep_parser.js`: identical decode plus a rename to `*1` / `*2`. `analysis/createField.js:113-118` says the device must run these; `analysis/runPerTich.js:16194` says the devices emit bare names with the default parser and the kernel remaps. Contradiction; live assignment unknown.
- `PP/dragino_lse02_parser.js`: two-probe frame (17 bytes).
- `PP/dragino_se02_parser.js` (dated 2026-09-03 in header): variant for one experimental device; adds shadow variables.

Declared send interval: 20 min for all since 2026-12-23 (SC-0041). Not enforced in code.

### 2a. SE0X (type `se0x`, up to 4 probes; kernel uses ports 1 and 2) - `PP/dragino_se0x_parser.js`

| Stored variable | Quantity, unit | Raw encoding | Parser transformation / checks | Inst./avg/counter | Dropped / not stored | Timestamp | Firmware / mode dependence | Evidence |
|---|---|---|---|---|---|---|---|---|
| `soil_moisture{1..4}` | volumetric water content, % | uint16 /100 (0.01 %) | `toFixed(2)`; no range check. Suffix = probe port from the bit mask in byte 4 | one reading per packet (averaging on device not stated) | - | network | only when `mod`=0 | `:70-74,82,88,93` |
| `soil_temperature{1..4}` | soil temperature, degC | int16 /100 | negative values use `raw - 0xFFFF` instead of `- 0x10000`: **+0.01 degC error below zero** (run: -1.00 -> -0.99) | reading | - | network | mod 0 | `:83,87,92` |
| `conduct_soil{1..4}` | bulk EC as sent by probe, uS/cm | uint16, 1 uS/cm | none; no clamp to the 0-20000 spec; header says the former in-parser pore-EC ("fertility_index") block was removed on 2026-09-08 | reading | `fertility_index*` no longer produced, yet still listed in `analysis/createField.js:105-110` | network | mod 0 | `:84,89,94,1-5,96-120` |
| `battery` | battery, V | 14 bits /1000 | none, no range check | status | - | network | - | `:54-55` |
| `ds18b20` | external probe temperature, degC | int16 /10 | none | reading | **removed by slim filter v2** | network | - | `:58-60`; slim v2 `:11` |
| `mod`, `i_flag` | mode, interrupt flag | bits of byte 4 | none | status | removed by slim filter v2 | network | - | `:63-68` |
| `raw_dielectric_N`, `raw_water_N`, `raw_conduct_N` | raw mode values | uint16 | dielectric /10 as string | reading | in raw mode NO moisture/temperature/EC is produced | network | only when `mod`=1 | `:122-131` |

Behaviour: decodes only when `fport === 2` strictly as a number; with fport as the string "2" nothing is decoded and no error is raised (run). A truncated frame yields zeros that look like a normal dry reading, with no error (`undefined` bytes -> 0) (run). `lrrid` is kept and carries the gateway position; `lrrrssi`, `lrrsnr`, `lrrlat`, `lrrlon` are removed (`:16-30`).

### 2b. LSE01 / SE01 single probe (types `lse01`, `lse01_shallow`, `lse01_deep`) - `PP/dragino_lse01_parser.js`, `PP/dragino_se01_parser.js`

| Stored variable | Quantity, unit | Raw encoding | Parser transformation / checks | Inst./avg/counter | Dropped / not stored | Evidence |
|---|---|---|---|---|---|---|
| `soil_moisture` (or `soil_moisture1`/`2` in depth variants) | VWC, % | uint16 /100 | none, no range check | reading | - | lse01 `:48-49` |
| `temp_soil` (or `soil_temperature1`/`2`) | soil temperature, degC | int16 /100 | lse01 file: correct sign. se01 file: `- 0xFFFF`, +0.01 degC below zero (run) | reading | - | lse01 `:39-46`; se01 `:39-46` |
| `conduct_soil` (or `conduct_soil1`/`2`) | bulk EC, uS/cm | uint16 | none. Unit string differs between files: Greek mu "μS/cm" here, micro sign "µS/cm" in lse02/se0x | reading | - | lse01 `:50-51`; lse02 `:49` |
| (battery) | V | 14 bits /1000 | **decoded, never stored** | - | lost | lse01 `:31` |
| (DS18B20) | degC | int16 /10 | decoded, never stored | - | lost | lse01 `:33-36` |
| (raw mode: dielectric, raw water, raw EC) | - | - | decoded, never stored; in raw mode the packet yields no measurement | - | lost | lse01 `:53-58` |
| (`s_flag`, `i_flag`, `Mod`) | flags | - | decoded, never stored | - | lost | lse01 `:59-61` |

Behaviour: a frame on any port other than 2 makes the parser throw outside its try/catch (`parsePayload(...)` returns undefined, then `.map`) (run). What TagoIO stores when a connector parser throws is not verifiable from repo. A short frame is published as moisture 0, temperature 0, EC 0 with no error (run). The lse01 file removes `lrrid` (`:86`); the se01 file keeps it with the gateway position (`:86-94`).

### 2c. LSE02 two probes (type `lse02`) - `PP/dragino_lse02_parser.js`

Same decode as 2b for two probes: `soil_moisture1/2` (uint16 /100), `soil_temperature1/2` (int16 /100, correct sign), `conduct_soil1/2` (uint16, uS/cm; label was "mS/m" before 2026-07-02, stored number unchanged) (`:36-64`). Battery, DS18B20, flags and raw-mode values decoded and discarded (`:29-34,66-78`). Throws on a non-2 port; short frame gives six zeros (run). Removes `lrrid` (`:103`).

### 2d. SE02 experimental variant - `PP/dragino_se02_parser.js`

Same six variables but the EC unit label is still "mS/m" (`:141,155`) and the sign error `- 0xFFFF` is present (`:134,147`). Adds: length check (< 17 bytes -> `parse_error`, `:107`); `battery` only if 2.0-3.9 V (`:116-117`); `ds18b20` only if -55..125 (`:126-127`); raw-mode values stored (`:186-191`); flags `s_flag`, `i_flag`, `sensor_mode` (`:197-199`); shadow `pore_water_ec1/2` and `salt_diff_depth` computed in the parser with Topp + Hilhorst (offset 4.1, water permittivity fixed 78.45, only if moisture > 15 % and EC 0-20000) (`:40-86,162-171`). The header says nothing reads the shadow variables. This is the only repo parser with range checks.

### 2e. SPH01 soil pH (type `sph01`) - `PP/dragino_sph01_parser.js`

| Stored variable | Quantity, unit | Raw encoding | Transformation / checks | Dropped | Evidence |
|---|---|---|---|---|---|
| `soil_ph` | pH | uint16 /100 | none, no 3-10 range check | - | `:36-37` |
| `temp_soil` | soil temperature, degC | int16 /10 | correct sign | - | `:40-45` |
| `temp_DS18B20` | external temperature, degC | int16 /10 | none | not in any `DEVICE_TYPE_VARIABLES` list | `:30-33` |
| (battery, flags) | - | - | decoded, never stored | lost | `:27,47-48` |

Note: `temp_soil` is the same variable name the LSE01 uses, at 0.1 instead of 0.01 degC resolution. The kernel list for `sph01` (`analysis/runPerTich.js:259-261`) contains nine name spellings and not `temp_soil`; createField lists `soil_ph`, `temp_soil` (`analysis/createField.js:84`). Throws on a non-2 port (run).

## 3. Dragino LMS01 leaf sensor (type `lms01_ls`)

Connector `614afaa5...` ("Dragino LLMS01", `analysis/addDevice.js:13`). **No decoder source in repo.** Byte layout, scaling and any range handling: not found in repo.

| Stored variable | Quantity, unit | What the repo shows | Evidence |
|---|---|---|---|
| `leaf_moisture` | leaf wetness, % (maker: share of surface with droplets) | stored as delivered by connector; encoding not found in repo | `analysis/runPerTich.js:248`; `analysis/ΕΛΕΓΧΟΣ/ΠΡΟΔΙΑΓΡΑΦΕΣ_ΟΡΓΑΝΩΝ_2026-11-09.md` (LMS01 table) |
| `leaf_temperature` | leaf surface temperature, degC | same | same |
| `bat` | battery | kept; kernel reads `bat` as battery | `analysis/runPerTich.js:16200` |
| `tempc_ds18b20`, `message_type`, `interrupt_flag` | external temperature, frame flags | observed live on 2026-11-04, **removed by slim filter v2** | `deploy/DEPLOY_LOG.md:417`; slim v2 `:10` |

Whether a reading is instantaneous or averaged on the device: not found in repo. Interval 20 min (SC-0041).

## 4. Milesight EM300-TH / EM320-TH (types `em300_th`, `em320_th`, `em320`)

Connectors `655dd4ec...` (EM300) and `69a84538...` (EM320) (`analysis/addDevice.js:10-11`). **No decoder source in repo.**

| Stored variable | Quantity, unit | What the repo shows | Evidence |
|---|---|---|---|
| `temperature` | air temperature, degC | encoding not found in repo | `analysis/runPerTich.js:262-263` |
| `humidity` | RH, % | encoding not found in repo; no clamp known. Repo spec registry: EM320 fleet maxima 87-95 %, operating limit <= 95 % | `analysis/ΕΛΕΓΧΟΣ/ΠΡΟΔΙΑΓΡΑΦΕΣ_ΟΡΓΑΝΩΝ_2026-11-09.md` section 1 |
| `dew_point` | dew point, degC | kernel lists it for both types; createField lists it only for `em300_th`. Whether the EM320 connector computes it: not found in repo | `analysis/runPerTich.js:262-263`; `analysis/createField.js:81-83` |
| battery | % | name not confirmed in repo for this model (kernel accepts `battery`, `batterypct`, `battery_level`, `bat`) | `analysis/runPerTich.js:16200` |

Interval: 20 min since 2026-12-23, 10 min before on most units (SC-0041).

## 5. Milesight AM107

One office device, not a field sensor; type is in no `DEVICE_TYPE_VARIABLES` list, so the kernel does not read it. Decoder = platform connector, not in repo. The device parser `PP/milesight_am107_<id>_ORIGINAL_2026-09-19.js:18-33` only attaches a fixed location to `co2`, `temperature`, `humidity`; no value change. The `_LRRPROBE_` file is a failed one-off experiment and must not be treated as live (`PP/README_ΠΑΓΙΔΑ_payload_decoder.md`). Other variables seen live: `activity`, `tvoc` (`analysis/ΕΛΕΓΧΟΣ/ΑΧΡΗΣΤΑ_ΠΕΔΙΑ_PARSERS_2026-10-19.md`).

## 6. Milesight UC511 valve controller and water metering (type `uc511`)

Connectors `68e2531b...` (v4) and `6544c9f1...` (`analysis/addDevice.js:9`; audit scripts). **No uplink decoder in repo** (`PP/uc511_parser.js` builds downlinks). Slim filter is never applied to valves (`deploy/probes/apply_parser_slim02_2026-11-28.js:4,26`).

| Stored variable | Meaning | What the repo shows | Evidence |
|---|---|---|---|
| `valve_N` | relay state | status sample; repo inventory says about every 6 h; duration cannot be derived from it | `deploy/INVENTORY_TIME_QUANTITIES_2026-09-24.md:75` |
| `valve_N_pulse` | pulse register of the controller input (the only "water meter") | **cumulative counter**, sampled about every 6 h; widget shows /1000 as m3; constant when no meter is wired | `deploy/INVENTORY_TIME_QUANTITIES_2026-09-24.md:74` |
| `valve_N_command`, `_time_command`, `_command_feedback`, `rule*`/`plan*`, `rules_enabled_mask` | commands and echoes | platform/controller records, family depends on hardware generation (v4 rules, legacy plans) | `analysis/createField.js:11-33` |
| `batterypct`, `hw_version`, `hw_generation` | battery %, hardware version | used to pick the downlink format | `analysis/createField.js:28`; `PP/uc511_parser.js:219-262` |

No separate water-meter device type exists in `DEVICE_TYPE_VARIABLES` (kernel or createField).

## 7. Makerfabs pipe pressure (type `aglwpp01`)

Listed in the kernel (`analysis/runPerTich.js:249-253`): `pressure_adc_mv` (raw millivolts, converted to bar later in the kernel, not at ingest) and `battery`. Connector code not in repo. Debug fields `raw_type_0`, `raw_type_1`, `tail_raw`, `tx_interval` are stored (`analysis/ΕΛΕΓΧΟΣ/ΑΧΡΗΣΤΑ_ΠΕΔΙΑ_PARSERS_2026-10-19.md`).

## 8. Device-level filters (all field sensors except hotel and valves)

`PP/device_slim_filter_v2_2026-11-28.js` (live since 2026-11-28, SC-0016; replaces `PP/device_slim_filter_2026-11-04.js`). Applied to types s2120, lms01_ls, se0x, lse01 (+shallow/deep), lse02, se01, se02_lb, em320_th, em300_th, sph01; never to devices tagged as hotel or to uc511 (`deploy/probes/apply_parser_slim02_2026-11-28.js:7,20,26`). Since 2026-12-23 the three devices that still had older private code in front of it run the filter alone (`deploy/DEPLOY_LOG.md:121`, SC-0042).

- Always removed (`:7-11`): network fields (`adrbit`, `fcntup`, `fcntdn`, `frequency`, `spfact`, `subband`, `txpower`, `lrralt`, `lrruuid`, `mic_hex`, ...), plus `wind_speed_kmh2`, `message_type`, `interrupt_flag`, `tempc_ds18b20`, `payload`, `late`, `channel`, `time`, `fport`, `deveui`, `i_flag`, `mod`, `ds18b20`, `payloaddecodederror`.
- Removed conditionally (`:12,14,19`): `wind_chill`, `thw_indexc`, `heat_index` unless `new Date().getUTCMinutes() < 10`. The test uses the **server clock at parse time**, not the packet time.
- Kept: measurements, battery, `lrrid`, `lrrrssi`, `lrrsnr`, `lrrlat`, `lrrlon` (if the connector parser has not already removed them).
- `PP/device_lrrs_block_2026-11-07.js` (adds the list of hearing gateways to the `lrrid` record): marked "ready, not live" in `deploy/DEPLOY_LOG.md:331`.

## Data lost or degraded at ingest

1. **Negative air temperature on S2120 becomes a string, and its dew point becomes "NaN"** (`PP/sensecap_s210_parser.js:437-453,596-610`) (run). Affects every station reading below 0 degC. Whether the platform coerces the string is unverified.
2. **S2120 rain without counter is an estimate, not a measurement**: instantaneous intensity x a fixed 5 min (`:44`). Rain between samples is not seen; stations sending at another interval need a correction downstream (SC-0023 does this in the sums, not in the stored value). Stations with a counter store `rain_gauge` and `rain_height_acc` and no `rain_height` (`:65-73`).
3. **S2120 sensor error frames (`06`) lose their error code** (`:295-375,57-58`). A failed sensor shows only as a missing variable.
4. **Comfort indices computed outside their validity range** (heat index at any temperature, wind chill at any temperature/wind) (`:79-85,556-593`) and since 2026-11-28 stored only 1-2 times per hour, chosen by server clock.
5. **Pressure series has a 5.5 hPa step at 2026-12-10 10:16 UTC**; stored history is not corrected (SC-0024). No range check at ingest.
6. **No plausibility or range check in any connector-level repo parser** except the SE02 variant. Truncated Dragino frames are stored as zeros (moisture 0, EC 0, temperature 0) (run).
7. **Dragino single- and dual-probe parsers discard battery, DS18B20, flags and all raw-mode data** (`PP/dragino_lse01_parser.js:31-36,53-61`; `PP/dragino_lse02_parser.js:29-34,66-78`). In raw mode a packet yields no measurement at all.
8. **Sign error of +0.01 degC for negative soil temperature** in `PP/dragino_se0x_parser.js:87`, `PP/dragino_se01_parser.js:44`, `PP/dragino_se02_parser.js:134,147` (fixed in lse01/lse02 files). Negligible in size, shows the files are not kept in step.
9. **Non-measurement uplinks (port other than 2) make four Dragino parsers throw** (lse01, se01, lse02, sph01) (run); SE0X silently skips them, and skips ALL decoding if fport arrives as text.
10. **Slim filter v2 removes real sensor channels**: `ds18b20` (SE0X), `tempc_ds18b20` (LMS01), `wind_speed_kmh2` (S2120), and status flags `mod`, `i_flag`, `message_type`, `interrupt_flag` (`PP/device_slim_filter_v2_2026-11-28.js:10-11`).
11. **Gateway id / signal are removed by some connector parsers** before the device filter can keep them: S2120 (`PP/sensecap_s210_parser.js:111`), lse01, lse02, sph01. RSSI/SNR are removed by all repo connector parsers.
12. **Same quantity, different names, units and resolution across models**: `temp_soil` vs `soil_temperature1`; `temperature`/`humidity` vs `air_temperature`/`air_humidity`; `battery` (V) vs `battery` (%) vs `bat` vs `batterypct`; EC unit label spelled with two different characters and "mS/m" in one file; `thw_indexC` vs `thw_indexc`.
13. **`dew_point` on S2120 is always stored as text** (`toFixed(2)`, `:610`).
14. **Device time is never used**; all records carry network arrival time. Retransmitted or datalog frames would be stamped with arrival time (no handling in repo).
15. **Retention 6 months** on sensors: raw history older than that is deleted permanently (SC-0045).

## Unverifiable from repo (needs live check)

1. Full diff of the live S2120 connector against `PP/sensecap_s210_parser.js` (known difference: `wind_speed_kmh2`; number of other differences unknown). In particular whether the live code also returns negative temperatures as strings.
2. Whether TagoIO stores a numeric-looking string ("-5.3") as number or text, and what it does with `value: undefined` and with the string "NaN".
3. Decoder source and behaviour of the LMS01, EM300-TH, EM320-TH, UC511 (both), LSE01, LSE02, SPH01, Makerfabs, hotel and second S2120 connectors; which repo Dragino file (if any) each matches.
4. Which parser runs on `lse01_shallow` / `lse01_deep` devices (renaming parser vs kernel remap).
5. What TagoIO does when a connector parser throws (non-2 port on Dragino probes): whole uplink lost or raw fields stored.
6. Whether fport arrives as number or text from the network on SE0X devices.
7. Actual send interval per device today (5 / 20 min are decisions recorded in the changelog, not enforced by code) and actual retention per device.
8. On-device behaviour not described in code: whether S2120 wind, light, temperature and LMS01/Dragino readings are instantaneous or averaged over the interval; the window used for S2120 rain intensity (repo spec note says 10 min x 6, DEPLOY_LOG says not officially documented); counter step and reset behaviour of `rain_height_acc`.
9. Which S2120 stations send frame `4C` (counter) and which do not; firmware version per station.
10. Whether the device slim filter is present on every in-scope device today (last fleet-wide verification recorded 2026-11-28 / 2026-12-23).
11. UC511 uplink cadence and the meaning/scale of `valve_N_pulse` per installed meter.
