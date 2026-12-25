# V2 — Adversarial check of code claims (Stage 2 judgement table, Stage 3 proposals Π1–Π19)

Date 2026-12-25. Read-only. Nothing modified, committed or uploaded; TagoIO not touched.
Kernel = `analysis/runPerTich.js` (v50.204, 22,580 lines). Widget = `_dist-sagMain/index-7cbd9a4e.js`. PP = `payload_parsers/`.
Verdicts: CORRECT / PARTLY / WRONG / UNDETERMINED. "(run)" = I executed the repo code locally on synthetic input (scratch dir, copies only).
All line numbers were found independently in the code, not taken from the reports or appendices.

---

## A. The corrections that matter most (read these first)

| # | Report statement | What the code actually does | Correction needed |
|---|---|---|---|
| A1 | Π1: "an outage longer than 50 hours erases what the system learned about the soil" | TTL 50 h and daily-only re-emission are true. But the learning block reads the **raw previous bundle** (`fetchLastFieldBundle`, qty 1, no age filter: 15590–15621; used at 20842), and the first run after any outage longer than 1435 min is by construction a daily tick (20373). So after a whole-kernel outage the state is read and re-emitted fresh — it is **not** lost. It is lost only when a bundle is packed for that field while the state is older than 50 h, i.e. when the daily emission was skipped on two consecutive daily ticks for that field (exception in the block, block not reached, field skipped on the daily run) | Reword the mechanism. "Outage > 50 h" is not the trigger; "two consecutive daily ticks without emission for that field" is |
| A2 | Π1: the 27/11 loss "fits" the TTL (under check) | There is a second, explicit reset in the same block that no report mentions: if the soil source label changes, learning restarts from zero (20846–20850). The label is empty whenever the declared decision probe is silent, stale (> 6 h), flagged faulty or not on a common depth (`_sagApplySoilRef`, 15729–15747: on "miss" `_sagSoilRef` is not set). So a declared probe that is silent at one daily tick wipes the learning, and wipes it again when it returns. Also on 27/11 kernel v50.196 changed the diagnostic state that the learning reads for daily min/max (git log) | Add as a competing cause of the 27/11 loss. Making the state immortal (Π1) would **not** fix this path |
| A3 | Π1: only `soilcal_state` named | Other accumulating states have the same finite TTL (computed with the kernel's own `_sagKeyTtlHours`, run): `bpi_total_actual`, `bpi_total_potential`, `bpi_total_days`, `bpi_total_since`, `bpi_total_days_floor` (50 h; written only when BPI is actually computable on the daily tick, 11835–11838; previous values are injected raw from the previous bundle, 21380 and 21425, read at 11701–11719. So the mechanism is the same as A1, but far easier to reach: two consecutive days on which BPI cannot be computed — missing soil temperature, light or stress index — drop the totals, and the next computable day restarts the season at day 1 with "since = today", 11712–11717); `tech_state` (fault-days counter, 50 h, daily); `leaf_disagree_ring` (10-night ring, 50 h); `soilsat_last_*` (50 h); `leaf_sensor_dt_max_yday` (50 h); `ipsi_running_avg/count` (12 h) | Π1 should list these; `bpi_total_*` is the clearest twin |
| A4 | Π2 / Stage 2 row 14: BPI light "clear error of magnitude", priority 1; "sum doubled on 23/12" | Sum of raw samples confirmed (18766–18770 `query:"sum"`, 18823–18828, used at 11457–11458, 11526). But the kernel itself documents (11333–11336, measured 18/9) that light does **not** enter the daily efficiency (`f_Temp × f_Soil × f_IPSI`); it is only the night gate and the weight `P_base = PAR × LUE` (11569) in the season cumulative. The season figure shown is a ratio `total_actual / total_potential` (11725–11727), so the rate change does not double it; it makes days after the change weigh double. The kernel already flags `bpi_comparability = "only as trend"` (11825) and already describes the dependence on step (11170–11172) | Downgrade wording: affects the raw `bpi` number, the absolute `bpi_total_*` and the day-weighting of the season ratio, not the efficiency % |
| A5 | Π16 / Stage 2 row 11: "ET0 does not enter the litres", so deviations have small consequence | ET0 → ETc (8138) → depletion fraction `p = base + 0.04 × (5 − ETc)` (7416–7420) → start threshold `_startAt` (8151–8181) → `_due` (8182) → litres are zero unless due (8193–8195). The size of the dose does not use ET0, but **whether and when** a dose appears does: 1 mm/day of ETc moves the trigger by 4 % of available water. Appendix D of Stage 1 says this; Stage 2 and 3 dropped it | Replace by "ET0 does not change the size of the dose; it moves the start point" |
| A6 | Stage 2 row 23 / Π19: leaching fraction "agrees with FAO-29" | The requirement `LR = ECw / (5·ECe_max − ECw)` (8384–8396) is the FAO-29 surface-irrigation form, capped at 1.0, same for every irrigation system (no separate drip form). It is applied as `× (1 + LR)` (8413), not as `÷ (1 − LR)`. ECw = form value if 0.05–15 dS/m, else the class value of the declared water quality; ECe_max = crop tolerance from the crop profile | "Agrees" holds only for the LR formula. The application differs (1.15 vs 1.18 at LR 0.15; 1.5 vs 2.0 at LR 0.5) — literature check needed before it stays in the "no change" row |
| A7 | Π4: "values from incomplete data pass without any flag"; proposal = kernel writes age and coverage | Both flags already exist: sample age per group computed every run (`_sagComputeAges`, 15956–15983) and published as `measurement_age` / `stale_measurement_groups` (16040–16058); average coverage published as `avg_window_status` with n and hours per quantity (16012–16034). Phase 1 of T-MEASUREMENT-AGE-01 is exactly "measure and show, do not block" (15918–15943) | Π4 as written duplicates existing indicators. What is missing is only: history of those flags (they are overwritten each tick) and thresholds |
| A8 | Π3: negative temperature as text, dew point "NaN" | Confirmed (run), and one consequence is not in any report: the kernel takes the raw value in `calculate_VPD` (13479, 13498) and `airTemp + 237.3` concatenates if the value is text → VPD = NaN is emitted with no error. The range gate accepts the text because it tests `Number(raw)` and does not convert in place (19990–19996). GDD is safe (`Number(airTemp)`, 13372) | Add to Π3: if the live connector does the same and the platform stores text, VPD (and what depends on it) silently breaks below 0 °C. Whether it does: UNDETERMINED from the repo |

---

## B. Stage 3 proposals Π1–Π19 — "what we do today"

### Π1 — learned soil-limit state lives 50 h, rewritten only on the daily tick — PARTLY
- TTL: `soilcal_state` matches no pattern in `_SAG_TTL_PATTERNS` (14707–14765) and none in `_SAG_STATE_PATTERNS` (14768–14805) → `_SAG_TTL_DEFAULT_H = 50` (14695, 14815). Verified by executing the kernel's own function on all 179 literal variable names (run).
- Re-emission: only inside `if (dailyTich)` (20839) and only when the stored day differs (20852); pushed at 20940–20944. The stamp `_t` is set only when computed (14837–14849) and not refreshed on carry (14853–14889), so age is real.
- Expiry happens only in the carry-forward of the packer (15013–15018 → 14867–14875); the learning block itself reads the raw previous bundle (20842). See A1 for the consequence.
- States exempt from expiry and how: first-match list. Anything matching `_SAG_STATE_PATTERNS` returns `Infinity`: `gdd_*`, `infection_hours_counter_*`, `case_*`, `*_today`, `*_counter*`, `last_*`, `field_journal`, `pesticide_washoff_mm`, `pesticide_spray_ref`, `ec_hist`, `ec_ref_state`, `ec_ref_hist`, `dh_accumulated_*`, `nematode_*`, `ptq_ring`, `light_ring__*`, `diag_stats__*`. Trap: the TTL list is tested **first**, so a state key that also matches a TTL pattern (e.g. anything starting `soil_moisture_`, `irrigation_`, `sensor_`, or ending `_status`) would expire even if added to the state list — a new entry must not collide.
- Other states at risk: see A3.
- Extra reset path not in the reports: see A2.
- Report correction: mechanism (A1), second cause (A2), list of sibling states (A3).

### Π2 — BPI light = sum of raw samples, depends on reporting rate — PARTLY (fact correct, impact overstated)
- Evidence above (A4). Fallback chain: `light_intensity_sum` → instantaneous `light_intensity` → estimate from forecast radiation or temperature range as mean daily PPFD (11456–11470, 11526). Three different magnitudes can feed the same season total of one field.
- Time-weighted value already in the kernel: yes. `_sagRingTotals` (7241–7242) integrates lux over time into `dli_mol_m2_day` (×0.0185) and `rs_mj_m2_day` (×0.0079), with `light_coverage_pct` and `light_daylight_complete`; written at 18868–18875; used by ET0 (7998) and shown beside BPI (11749–11811). The kernel comment at 11175–11176 already names it as the correct quantity.
- Note: the sum is taken only when truthy (18826), no coverage gate.
- Report correction: A4.

### Π3 — station parser copy: negative T as text, dew point "NaN" — CORRECT (run), incomplete
- `PP/sensecap_s210_parser.js` `loraWANV2DataFormat` returns `'-' + n` for negative values (≈437–453); `calculateDewPoint` (596–610) returns `toFixed(2)` text always.
- Run, frame with −5.3 °C: `air_temperature = "-5.3"` (string), `dew_point = "NaN"` (string), `heat_index = 105.97`, `thw_indexC = 94.39`. Frame with +15.3 °C: numeric temperature, `dew_point = "11.87"` (string). At exactly 0.0 °C: numeric.
- Missing consequence: A8. Also the kernel reads `dew_point` for the leaf-wetness estimate (8988, 9071), so a "NaN" dew point removes the dew rule on frost nights.
- Live connector behaviour: UNDETERMINED from the repo (the repo copy is known not to be identical to the live one).

### Π4 — last sample up to 24 h; 24-h mean with 6 samples in 6 h; wind mean ungated; silent soil fallback — PARTLY
- Last sample up to 24 h: every generic read is `last_item` in a 24-h window (19200–19226; stated at 15924–15925). VPD (13467–13501) and pest GDD (13327–13331) have no age gate. CORRECT. GDD does publish the age in `gdd_pest_status` (13431–13440).
- Gate n ≥ 6 and span ≥ 6 h: 15994–16000. CORRECT, with three additions: (a) coverage comes from the daily diagnostic state, up to 26 h old, not from the window being averaged (15990–15991); (b) unknown coverage → mean accepted (`return cov ? cov.ok : true`, 16010); (c) applied to air T avg/max/min, air RH, canopy T/RH and soil channels only (18720–18721, 18790–18791, 19115, 19154, 19186).
- Wind mean without gate: 18817–18819. CORRECT. The light sum is also ungated (18823–18828).
- Soil fallback to `_avg`: for stress/dose the candidate list puts live names first and `_avg` last (12000–12002), so the mean is taken silently only when the live sample is absent or rejected. CORRECT. But for the soilborne-disease models the order is reversed: `_sagSoilMoistRead` takes `soil_moisture2_avg` first, then the live value (9672–9680) — the 24-h mean is the **primary** input there, not a fallback.
- "No flag": WRONG, see A7.

### Π5 — required wet hours use the 24-h mean temperature — PARTLY
- `_tRefWt = air_temperature_avg`, else current air temperature (10772); table lookup `_sagWetHoursReq` (10586–10603).
- Additions: (a) only five pathogens have a table (cucurbit downy mildew, grape downy mildew, late blight, grey mould, olive leaf spot); all others use the fixed `requiredDurationHrs` (10774); (b) in fields with only a canopy sensor, `air_temperature_avg` is the canopy sensor's 24-h mean (19348–19356); (c) if the coverage gate refuses the mean, the **instantaneous** temperature is used silently; (d) the hours compared are `max(counter, max since last daily consumption)` (10762), so the temperature is the 24-h mean at evaluation time, which can be many hours after the wet period — the off-system test compared the mean at the wet period itself.

### Π6 — counter zeroes at the first dry hour — CORRECT
- 9334–9337: `conditionsOk ? prev + tick : 0`. It also zeroes on temperature out of range, rain inhibition, out-of-season window and "wet leaf inhibits" (9316). Frozen (kept) when air is older than 90 min or the leaf sensor is stale (9330, 9335). A separate daily maximum is kept for the risk calculation (9344–9348).

### Π7 — hourly VPD and "favourable hour" from one instantaneous sample — CORRECT
- VPD 13479–13501; favourable hour 9289–9298 (last T and RH; wet leaf uses the hour upper median when available).

### Π8 — two wet-hour definitions; ceiling correction in one place — PARTLY
- Judgement: upper median of the last 65 min, up to 10 samples (`_sagLeafHourRead`, 18164–18190: sorted descending, element `ceil(n/2) − 1`), consumed at 8986–8987.
- `leaf_moisture_hours_gt15_today`: last sample > 15 (9199–9210). CORRECT.
- Missing: there are two day counters. `leaf_wet_hours_today` (9233–9237) already follows the judgement (`leafIsWet`). Only the diagnostic `leaf_moisture_hours_gt15_today` uses the last sample, and neither name appears in the widget bundle (0 matches). So the inconsistency is internal/diagnostic, not farmer-facing.
- A third definition exists: wetting event from the hour maximum (8978–8985).
- Ceiling correction: `_sagFieldRhCeiling` has one call site (9069), inside `calculate_InfectionHours`; corrected RH feeds the wetness estimate and `humidityOk` (9086, 9297). VPD, stress, ET0 and the pest-phenology RH mean (10809–10815) use raw RH. CORRECT.

### Π9 — three "day" definitions for rain; yearly reset and day-of-year on server time — CORRECT
- Kernel: rolling 24 h (18939, 18946). Rain analysis: Greek time from 5/10, UTC periods from 2026-12-01 (`analysis/calculate_old_rainHeightSums.js:12, 52–53, 238–246`). Station page: Europe/Athens (`analysis/publicStationSnapshot.js:45`).
- Server-time dependence: pest GDD season key `new Date(...).getFullYear()` (13342–13344); ET0 day of year `new Date(now.getFullYear(), 0, 0)` (7937–7939). Also, not listed in the report: season-window and chill helpers at 5289, 5516, 5711, 6081–6095, 10094, 14034 use server local time, while the day counters use the field time zone (`isSameLocalDay`, e.g. 8999). Two conventions coexist inside the kernel.

### Π10 — four device-type → variables maps that disagree — CORRECT (there are more than four)
- Maps: kernel 224; `analysis/createField.js:80`; `analysis/addSensorsToField.js:100`; `analysis/fieldExportData.js:266`. Compared programmatically (run):
  - station type: kernel has `wind_chill`, `thw_indexc`, `heat_index`; createField/addSensors add `rain_height_hourly`, `current_rain_height_daily/weekly/monthly/yearly`, `rain_gauge`; export adds `rain_gauge`, `rain_height_acc`.
  - `em320_th`: kernel has `dew_point`, the other three do not. Bare type `em320` exists in the other three, not in the kernel.
  - `se0x`, `lse02`: createField adds `fertility_index1/2`; addSensors does not — the two provisioning tools disagree with each other.
  - pH probe type: kernel lists 9 names, the others 2, one of which (`temp_soil`) is not in the kernel list.
  - pipe-pressure type: kernel and addSensors only. Valve controller: createField and addSensors only.
- Additional lists inside the kernel that also key on type: diagnostics (16369–16380), age/inventory (16098–16187), hour packet (18012–18021). A fifth copy sits in the undeployed legacy engine.

### Π11 — truncated frames written as zeros, fault code lost — PARTLY
- Single-probe soil parser (run): 2-byte frame → moisture 0, temperature 0, EC 0; 6-byte frame → moisture correct, temperature 0, EC 0. CORRECT.
- Station parser (run): mixed, not only zeros. Cut after humidity → light, UV, wind = NaN (JSON null); cut mid-light → light **0**, UV and wind NaN; cut after rain field → rain **0**, pressure NaN; cut after direction → rain and pressure NaN. Report should say "zeros or empty values, depending on where the frame is cut".
- Fault frame (run): emitted as `sensor_error_event` with value `undefined`; the code is lost. If the fault frame carries more than one data byte, the rest of the packet is misread (only the error record comes out).

### Π12 — widget period mean = simple mean of points; wind = mean of Beaufort classes — CORRECT
- Series built with converted values `m(g.v)`; mean = `sum / count` over the visible window (function `Re` in the bundle: `avg:L/U`). Wind default unit Bft with a step conversion and `showAverage:true`. Request `max_points:500`. Zero values of soil channels are dropped from the series before averaging (W-CHART-GAP-01).

### Π13 — rain from instantaneous intensity where there is no counter — CORRECT
- Parser: `rain_gauge × 5/60` (PP station parser, line ~44), renamed to `rain_height` when no counter frame (65–73). Kernel: counter first, rate path only without counter, with step correction (18943–18948).

### Π14 — olive-fly targets with hourly accumulation — CORRECT
- Hourly accumulation `diff × tickHours / 24`, horizontal cut-off at the upper limit, calendar biofix 1 January with climatological seed (13369–13414).

### Π15 — last sample held through gaps up to 24 h — PARTLY
- True for gaps of the **sensor** (24-h `last_item`). Gaps of the **kernel tick** are different: tick clamped to 0.5–2 h (9486–9488, 20355–20357) and the remainder filled from climate norms (13405–13409). Infection hours get no gap fill. The report should separate the two.

### Π16 — ET0 on rolling 24 h, mean RH, no wind-height conversion; "not in the litres" — PARTLY
- Inputs confirmed: 7925–7927 (rolling avg/max/min), 7989–7995 (RH mean else last; wind mean else last, `/3.6`, no height conversion), day of year on server time (7937–7939), latitude default 35.0 (7936), elevation default 100 m (8091).
- "Not in the litres": see A5.

### Π17 — daily salinity reference = sample at lowest moisture — PARTLY
- 12265–12311. Precisely: the driest among the **hourly-tick last samples** (at most ~24 candidates per day), window = daily tick to daily tick (mobile clock time, about 00:20 UTC), not calendar day; θ, pore EC and T of the same sample. If the off-system test E used all samples, it tested a slightly different rule.

### Π18 — stress and dose from instantaneous soil moisture each hour — CORRECT
- `_mSoilNow` against absolute limits (8152–8195); live name first, `_avg` last (12000–12002).

### Π19 — "no change" bundle — PARTLY
- Leaf wet hour with upper median: CORRECT (18181–18184).
- Counters freeze when air is silent: CORRECT (8964–8975, 9330–9335); limit 90 min.
- Rain from counter: CORRECT (9523–9585, 18946).
- Salinity per sample: CORRECT (12285).
- Leaching fraction: PARTLY — see A6.

---

## C. Stage 2 judgement table — rows not already covered above

| Row | Verdict | Evidence / correction |
|---|---|---|
| 1 hourly VPD from one pair | CORRECT | 13479–13501 |
| 2 GDD = last sample × tick hours / 24 | CORRECT | 13369–13375; add tick clamp and climatological fill (see Π15) |
| 3 hourly accumulation, horizontal cut-off | CORRECT | 13370–13373 |
| 4 favourable hour from instantaneous T, RH | CORRECT | 9289–9298 |
| 5 wet hour = upper median | CORRECT | 18181–18184, 8986–8987 |
| 6 two definitions | PARTLY | see Π8: three definitions, two day counters |
| 7 W(T) with 24-h mean | PARTLY | see Π5 (five pathogens only; silent fallback to instantaneous; evaluated later than the wet period) |
| 8 counter zeroes on one dry hour | CORRECT | 9334–9337 |
| 9 counters freeze when air is silent | CORRECT | 8975, 9330–9335 |
| 10 RH ≥ 90 estimate; ceiling in one place | CORRECT | cap 90 at 8692, 9296; single call 9069 |
| 11 ET0 inputs; "small consequence, not in litres" | PARTLY | A5 |
| 12 6 samples in 6 h; wind ungated | PARTLY | gate uses day-old coverage and accepts unknown coverage (15990–16010) |
| 13 no hour-completeness rule; last sample up to 24 h | PARTLY | age is measured and published (A7); the 90-min freeze for infection hours is confirmed |
| 14 BPI light | PARTLY | A4 |
| 15 0.0185 and 0.0079 | CORRECT | 7103, 7241–7242 |
| 16 rain from counter | CORRECT | 9523–9585 |
| 17 rain = intensity × 5 min | CORRECT | PP station parser ~44; kernel step factor 18948 |
| 18 three "day" definitions | CORRECT | see Π9 |
| 19 stress and dose from instantaneous moisture | CORRECT | 8152–8195 |
| 20 silent fall to 24-h mean | PARTLY | true for stress/dose; for soilborne models the mean is primary (9672–9680) |
| 21 probes: mean or declared; weights 0.4/0.3/0.2/0.1 | CORRECT | 12003, 12119–12135, 15712–15759 |
| 22 pore EC per sample, valid above 15 %, daily = driest | PARTLY | 12188, 12195, 12265–12311; "driest" = driest hourly-tick sample (Π17) |
| 23 leaching fraction | PARTLY | A6 |
| 24 parsers | PARTLY | zeros **or** empty values (Π11) |
| 25 stuck-value check "only air, soil moisture, battery" | PARTLY | `_SAG_DIAG_VARS` (16369–16380) also covers soil temperature, leaf moisture and pipe-pressure signal; check at 16553–16566. Missing ones as the report says: wind, light, EC, dew point, leaf temperature |
| 26 widget mean | CORRECT | see Π12 |
| 27 drought index "VPD" = max hourly es(Tmax)·(1−RHmin) | CORRECT | `analysis/kbdi.js:22–23, 184–212`; hours counted and stored, no minimum |
| 28, 29 sampling, timestamps | UNDETERMINED from code | device behaviour / live connectors not in repo |
| 30 constants (exponent 1.5; 1 + VPD/2.5; ±2 °C; 4.1) | CORRECT | 13234, 13237, 13202, 13183, 12188 |

---

## D. Omissions — things in the code that none of the three reports discuss

1. **Soil-source change wipes the learning** (20846–20850 with 15729–15747). See A2.
2. **Season BPI totals expire at 50 h** and restart silently after two days without a computable BPI (11701–11719, 11835–11838, default TTL). See A3.
3. **Text temperature → NaN VPD inside the kernel** (13479–13498, 19990–19996). See A8.
4. **Leaching applied as (1 + LR)** and one LR formula for all irrigation systems (8396, 8413). See A6.
5. **Tick flags are written before the fields are processed and are global to the analysis** (20337–20408; the kernel's own note at 20397–20406 calls it open). A field that fails or is not reached on the daily run loses that day's daily-only work (BPI, salinity reference, soil learning, nematodes) with no retry until the next day. This is the mechanism that makes A1/A3 reachable.
6. **Coverage gate judges yesterday's coverage and passes when coverage is unknown** (15990–16010).
7. **Three light magnitudes can enter one season total** (sum of samples, instantaneous, estimated mean PPFD: 11456–11470).
8. **Mixed time conventions inside the kernel**: field time zone for day counters, server local time for year, day of year and several season windows (list under Π9).
9. **Derived comfort indices in the station parser are wrong at ordinary temperatures** (run: heat index 23.2 at 15.3 °C / 80 %; 73.2 at 0 °C; 106 at −5.3 °C). Stage 1 appendix A notes the missing validity gate; no proposal covers it. No kernel calculation consumes them, but they are stored and wired to dashboards.
10. **`deploy/manifest.json` lists 8 analyses; `analysis/` holds 39 scripts.** Stage 1 states which were not analysed; the final report should repeat that list as a scope limit.

---

## E. What I could not determine from the repo

- Whether the live station connector returns negative temperatures as text, and how the platform stores and aggregates a text value.
- The real cause of the 27/11 learning loss (three candidates: TTL after two missed daily emissions; soil-source flip; the same-day change to the diagnostic state).
- Real length of the station fault frame.
- Whether the off-system tests of Stage 3 (E, and the wet-period tests) reproduced the hourly-tick sampling the kernel actually uses.
