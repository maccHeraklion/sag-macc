# B — Setup parameters: form → sync → kernel (read-only audit, 2026-12-25)

Files read (working tree, not live TagoIO):
- `custom_html_files/configuration.html` (3,292 lines) — the form. Payload built in `buildPayload()` L2308–2400, per-crop part in `readCropsFromUI()` L1992–2052.
- `analysis/setFieldParametersFromDeviceData.js` (920 lines, header says v19) — "sync".
- `analysis/runPerTich.js` (22,630 lines, `SAG_KERNEL_VERSION = 'v50.205 · 2026-12-25'`, L8) — kernel.

Labels: **[V]** = verified by reading the quoted code. **[I]** = inferred (reason given). Line numbers are of the working-tree files.
Not checked: the live TagoIO copies, the widget bundle, other analyses that might read the `configuration` *variable* (not the tag).

---

## 1. The sync analysis (whitelist, transforms, output, limits, errors)

### 1.1 Input and output
- Input: the `configuration` row of the triggering event (`scope`), else `device.getData({variables:['configuration'], qty:1})` (L400–427) [V].
- Output: **device tag `configuration`** = JSON string of the projection (L839, L855) [V]. Also tag `irrigation_zones` (L826–840) and tag `coordinates` (L843–854). Result message goes to variable **`validation`** on the field device (L874–885), colour green / orange / red.
- The kernel reads ONLY the tags (`getFieldParameters`, kernel L6391–6424) [V]. The full `configuration` variable is never read by the kernel.

### 1.2 Root whitelist `ROOT_KEYS` (L93–176) [V]
`version, latitude, longitude, elevation, elevation_m, area, soil_type, soil_texture_class, irrigation_system, water_quality, irrig_fw_fraction, drip_fw_fraction, irrig_application_rate_mm_h, plantation_year, cultivation_type_general, cultivation_type, last_pesticide_key, last_pesticide_date, stone_fraction_pct, stone_fraction, soil_profile, soil, latitude_deg, sensorShallow_depth_cm, sensor_deep_depth_cm, cover_transmissivity, cover_light_sensor_inside, transplantation_period, vegetative_growth_period, flowering_period, harvest_period, dormant_period, fruit_set_period, ripening_period, hist_verticillium, hist_phytophthora, hist_sclerotinia, hist_rhizoctonia, susceptible_years_5yr, nem_found_3yr, nem_solarization_12mo, nem_resistant_cultivar, wound_pruning_date, wound_hail_date, wound_frost_date, knot_observations, irrig_emitter_spacing_m, irrig_row_spacing_m, irrig_emitter_lph, irrig_efficiency_measured, water_ecw_dsm, water_ecw_measured_on, fert_ecw_dsm, fert_ecw_measured_on, total_plants, covered_cultivation, soil_ref_device, soil_depth_count, soil_depth_port`.

Copy rule (L602–620) [V]: base = previous tag filtered to ROOT_KEYS; then each key present in the form payload overwrites. **A blank value deletes the key** (`if (isBlank(packed[k]) && packed[k] !== false) { delete tag[k]; continue; }`, L617), except the ten `PROTECTED_KEYS` (L180–187: latitude, longitude, elevation, area, soil_type, irrigation_system, water_quality, irrig_fw_fraction, drip_fw_fraction, irrig_application_rate_mm_h) where a blank keeps the previous value (L609).

### 1.3 Per-crop projection `projectCrop` (L353–387) [V]
Kept per crop: `id`, `cultivation_type_general`, `cultivation_type`, `periods` (only periods with at least one date, L361–365), `plantation_year`, and — only if a positive number — `plants, area_m2, irrig_emitter_spacing_m, irrig_row_spacing_m, irrig_emitter_lph` (L376–381), plus `cultivation_variety` (≤ 40 chars, L382–385). Duplicate ids get a `:2` suffix (L589–593).

### 1.4 Transforms [V]
- `soil_type` outside `["sandy","loamy","clay_loamy","calcareous_clay","coir"]` (L89): previous valid value kept, else left as is with a warning that limits come from "the crop profile" (L654–662).
- Root `cultivation_type_general` / `cultivation_type` = those of the first crop (L665–669); deleted when the form sends `crops: []` (L674–677).
- Spray: the per-crop `last_pesticide_key/date` with the **most recent valid date** is hoisted to root; half-filled or future-dated declarations are skipped with a warning; none left → root keys deleted (L690–734).
- Legacy root `*_period` strings pruned when every crop has its own periods (L742–748).
- `irrigation_zones` → compacted (max 20 zones, names ≤ 40 chars, sensor ids `^[0-9a-f]{24}(:2)?$`, L326–343) into its own tag.
- `coordinates` tag rewritten from the form position only if inside 33.5–42.5 N, 19–30.5 E (L843–854).

### 1.5 Form keys that the sync drops [V unless marked]
- `has_water_meter` (form L2343) — not in ROOT_KEYS; no reference in the kernel.
- Per-crop `wound_pruning_date`, `last_pesticide_key`, `last_pesticide_date` (form L2030–2049) — not emitted by `projectCrop`. The kernel has a per-crop whitelist that expects them (`_SAG_CROP_STR_KEYS`, kernel L7051–7052) but through the tag they never arrive; only the root copies exist.
- Anything else carried over by the form from the previous `configuration` variable (`Object.assign({}, prevConf, …)`, form L2331), e.g. `automatic_irrigation`, `manual_low/high_threshold` named in the form comment L2318–2321.
- `observation_only` / `no_crop` and `field_purpose` are **not written by the form at all** (0 matches in configuration.html) and not in ROOT_KEYS — see section 4.

### 1.6 Size limits [V]
- `TAG_SAFE_LIMIT = 1900` characters (L85). The comment (L82–84) states the real TagoIO limit is not confirmed.
- Over the limit: first the per-crop extras (plants, area, geometry, variety) are stripped with an orange warning (L754–763); if still over, **nothing is written** and a red message is returned (L764–818).
- Zones tag over 1900 → zones not saved, warning only (L830–834).

### 1.7 Error behaviour [V]
- Fatal cases (nothing written, red `validation`): missing token (L394), no device id (L409), unreadable configuration (L425, L434), unexpected `devices.info` shape (L474–477), old cached form sending the bare "olive/koroneiki" default over real crops (L504–510), no crop found on the legacy path (L532), tag too large (L808).
- Any exception → red message "Οι προηγούμενες ρυθμίσεις δεν άλλαξαν" (L911–917).
- Known gap written in the file itself (L860–866): if the failure happens before the device token is obtained, the message goes only to the analysis console; the form never opens its confirmation window.
- **The sync does not require any field.** There is no check for area, soil, irrigation system, water quality, position, planting date or crop. Warnings are issued only for date inconsistencies (`validatePeriodsForCrop`, L273–318), unknown soil, half spray declarations, and size.

---

## 2. Parameter table

Status codes: **STOPS** = STOPS-AND-ASKS (no result, message names the missing item) · **WARNS** = WARNS-BUT-COMPUTES (computes with a default and says so on a card the grower can see) · **SILENT** = SILENT-DEFAULT (computes with a default; nothing on the grower's cards; at most a console log or the office fleet panel).

| # | Parameter | Form → sync | Kernel reader (line) | When missing / implausible (code) | Told to the grower? | Outputs affected | Status |
|---|---|---|---|---|---|---|---|
| 1 | Whole configuration (no tag / bad JSON) | tag `configuration` | `getFieldParameters` L6394–6410 | `return undefined` → main loop `continue` (L20599–20617) | No card. Fleet panel row `nc:1`, gap text 'ρύθμιση αγρού από τη φόρμα (καμία)' only for purpose agronomy (L20614) | Everything (no bundle) | SILENT for the grower (office sees it) |
| 2 | Crop (`crops[]`, `cultivation_type_general` + `cultivation_type`) | per crop, L366–370 | `_sagObservationOnly` L6981–6992, `normalizeFieldCrops` L6994–7045 | No crops array and no valid pair → `return []` → field treated as observation station, no crop pipeline. Half-filled crop rows are filtered out (L7015). Crop not in `CROP_PROFILE` → limits `ok:false` 'δεν υπάρχει αγρονομικό προφίλ…' (L12592–12601), GDD 'Μη διαθέσιμο' (L6235–6248) | Yes for unknown/half crop (`soil_moisture_limits_status`, `irrigation_config_error` L7847, `gdd_crop_status`). For "no crop at all": no card; fleet gap 'καμία καλλιέργεια' (L21943) | Irrigation, stress, BPI, all disease/pest models | STOPS (unknown crop) · SILENT (no crop → station mode) |
| 3 | Planting / season-opening date (`periods.<opener>.start`) | per crop `periods` | `_sagSeasonKey` L5686–5714; `calculate_CropGDD` L6301–6331; `_sagPestPlantKey` L13888–13896; `resolveStageForCrop` L5365 | Category default: `{ key: null, mo: 1, day: 1 }` (L5689) — 1 January for everything except cereals (1 Oct), garlic (15 Oct), faba bean (20 Oct) (L5650–5678). Degree-days are then seeded from that date with climate norms (L6321–6323) | Only as a sentence appended to the green `crop_stage` card: 'Δηλώστε την ημερομηνία έναρξης της καλλιεργητικής περιόδου…' (L21640–21641). For six ambiguous vegetables only a console log (L5702–5710) | Growth stage → Kc, root depth, moisture band (litres, stress); BPI stage; greenhouse pest degree-day restart (v50.205) | WARNS (weak: green card) — effectively SILENT |
| 4 | Stage (not a form field; derived) | — | main loop L21533–21543 | see section 3 | `crop_stage` card (L21630) | see section 3 | — |
| 5 | `covered_cultivation` | root key; device tag of same name overrides (L6430–6433) | L6431–6433, flag `_SAG_COVERED_ACTIVE` L20628 | Anything not in `['true','ναι','θερμοκήπιο','θερμοκηπιο','greenhouse','1']` → `false` (outdoor) | No | Rain zeroing (L20639), ET0 wind/radiation correction (L8060–8083), dormancy (L7560), thermal anomaly (L21516), greenhouse pest windows and degree-day carry (L13877–13886), leaf-band and dry-air shadows, spray-window text | SILENT |
| 6 | `cover_transmissivity` | root | L8071–8072, L11398–11399 | `: 0.65` (`_SAG_COVER_TRANS_DEFAULT`, L11356) | Console log only (L8080) | ET0 radiation under cover → litres; BPI light | SILENT |
| 7 | `cover_light_sensor_inside` | root | L8073–8074 | not `true` → sensor assumed outside, radiation × transmissivity | No | ET0 under cover | SILENT |
| 8 | `irrigation_system` | root (protected) | L7875 (wetting depth), L7886 (wetted fraction), L8399–8407 | Wetting depth `|| 500` mm (L7875–7876); wetted fraction falls to `1.0` 'χωρίς στοιχεία — ΟΛΗ η έκταση' (L7897). Hard stop only later: `if (!_isp) … 'Δεν έχει δηλωθεί σύστημα άρδευσης'` (L8399–8407) — reached **only when a dose is needed** (after the `netVolumeLiters <= 0` return at L8204) | Yes when a dose is due (`irrigation_config_error`); fleet gap 'σύστημα άρδευσης' (L21939) | Litres, duration | STOPS (late: only on a watering day) |
| 9 | `water_quality` | root (protected) | L8367–8375 | `if (!_wp || !Number.isFinite(ece_max))` → 'Δεν έχει δηλωθεί ποιότητα νερού'. Same late position as #8. Not in the fleet gap list | Yes, only when a dose is due | Leaching fraction → litres | STOPS (late) |
| 10 | `water_ecw_dsm` (measured ECw) | root | L8380–8383; daily EC verdict L20828 | `const ecw = _ecwOk ? _ecwM : _wp.waterECw;` — class value 0.5 / 1.2 / 2.2 / 3.5 dS/m (L5599–5621) | Yes: `irrigation_dose_basis` 'ECw τυπική' with text (L8537–8549), grey | Leaching → litres; "unsuitable water" stop (L8386) | WARNS |
| 11 | `fert_ecw_dsm` | root | L20828 only | passed through `_numInE(…, 0.05, 15)`; absent → no fertigation term [I: did not read `_sagEcDailyVerdict`] | Not checked | Daily soil-EC verdict only | not established |
| 12 | `area` | root (protected); per crop `area_m2` | L7906–7912; per crop L21442–21443 | `if (!Number.isFinite(_area) || _area <= 0)` → 'Δεν έχει δηλωθεί έκταση' (L7907–7912), evaluated before the dose. `< 100 m²` → orange warning but computes (L8471–8474). Mixed field without crop areas: each crop dosed on the whole field, orange 'ΜΗΝ ΤΙΣ ΠΡΟΣΘΕΣΕΤΕ' (L21708–21720) | Yes | Litres, duration | STOPS |
| 13 | Soil type / texture (`soil_texture_class`, `soil_type`) | root (`soil_type` protected) | `_sagSoilKeyOf` L5104–5111; `computeSoilMoistureLimits` L12604–12624; bulb model L7726 | `const _defaultSoil = SOIL_PROFILE?.loamy; const _usedSoil = soil || _defaultSoil;` (L12619–12620); source `"DEFAULT_LOAM"` (L12761) | Yes: `soil_profile_status` 'Άγνωστος τύπος εδάφους' orange (L12820–12823), `soil_moisture_limits_status` 'Χωρίς τύπο εδάφους' (L12854–12858); fleet gap 'τύπος εδάφους' (L21941) | Wilting point, field capacity, irrigation threshold, litres, stress index | WARNS |
| 14 | Field capacity / wilting point | not form fields | table `SOIL_PROFILE[soil].hydraulics` (L12622–12624); may be replaced by the learned `soilcal_state` (L12642–12718) | invalid numbers → `ok:false` 'μη έγκυρα υδραυλικά εδάφους' (L12626–12632) | Yes ('Βαθμονομημένο από τον αγρό', L12808–12819) | as #13 | STOPS / WARNS |
| 15 | Root depth | not a form field | `CROP_PROFILE…root_depth_curve[stage]` L7857–7863, L12086–12092 | `rdCurve[rdKey] || rdCurve.full_canopy || rdCurve.initial || 200` (L7863) | No | Wetting depth → litres; weighting of the two soil depths | SILENT (depends on stage) |
| 16 | Stone fraction (`stone_fraction_pct`) | root | L8141–8149 | `let _stoneFrac = 0;` | Card only when > 0 (L8553) | Litres | SILENT (dose not reduced) |
| 17 | Wetted fraction (`irrig_fw_fraction` / `drip_fw_fraction`) | root (protected) | L7885–7897 | chain: declared → geometry → `'γενικό προφίλ συστήματος'` → `1.0` | Console log only (L8319–8325); warning text only if > 500 L/plant or > 40 mm (L8333–8363, console) | Litres | SILENT |
| 18 | Drip geometry (`irrig_emitter_spacing_m`, `irrig_row_spacing_m`) | root + per crop | `_sagFwFromGeometry` L7713–7760 | `return null` → profile fraction | Fleet gap 'γεωμετρία στάγδην' (L21929–21937); no grower card | Litres | SILENT |
| 19 | Emitter flow (`irrig_emitter_lph`) | root + per crop | L7744–7746 | `: 1` (scale factor) | No | Bulb size → litres | SILENT |
| 20 | Application rate (`irrig_application_rate_mm_h`, computed by the form) | root (protected) | L8430–8432 | `? _rateField : _isp.application_rate` | Metadata `rate_source: 'προεπιλογή'` (L8560); duration suppressed if default implies > 80 L/h per plant (L8449–8453) or declared rate outside 0.3–60 mm/h / spacing > 12 m (L8489–8501, orange 'Λάθος παροχή ή αποστάσεις άρδευσης') | Duration (hours) only, not litres | WARNS (partly) |
| 21 | `irrig_efficiency_measured` | root | L8413–8416 | `_effOk ? _effM : _isp.efficiency_factor` | Yes: `irrigation_dose_basis` 'απόδοση τυπική' | Litres | WARNS |
| 22 | Plants (`plants` per crop, `total_plants`) | per crop / root | L8313, L8447, L6705, L21450; `total_plants` only in the gap check L21901 | no per-plant figure; `total_plants` is never used in a calculation | Fleet gap 'πλήθος φυτών' | Litres per plant text; duration sanity | SILENT (cosmetic) |
| 23 | Latitude / longitude | root (protected) | L6500–6519 (fallback to tag `coordinates`), L20583–20598 (fallback to variable `location`), ET0 L7936–7937, BPI radiation L11379, GDD seeding L6320, L13417 | `const latitude_deg = Number.isFinite(_latRaw) ? _latRaw : 35.0; // default ~Crete` (L7937); climate zone: `if (!Number.isFinite(lat)) return _SAG_CLIMATE_ZONES[0];` (L5506) | Console log only 'T-LATFALLBACK-01' (L7960–7972). Fleet row has `y/x = null` | ET0 → litres (up to +29 % in December per the comment L7948–7951); degree-day seeding for crop stage and pests; forecast position (separate analysis `analysis/forecast.js` L10, L87–102, L201) | SILENT |
| 24 | Elevation (`elevation`) | root (protected); `elevation_m` also copied but the kernel reads only `elevation` | ET0 L8091–8092; `_sagFieldElevation` L5915–5926 (forecast elevation first) | `const elev_irr = Number.isFinite(_elevRaw) ? _elevRaw : 100;` (L8092); for degree-day seeding `null` → no lapse correction | No | ET0 (small), degree-day seeding in the hills | SILENT |
| 25 | Soil sensor depths (`sensorShallow_depth_cm`, `sensor_deep_depth_cm`) | root | `_sagSensorDepthCm` L12094–12118 | `return which === 2 ? 50 : 20;   // τυπικές προεπιλογές εγκατάστασης` (L12117); one depth: `return 20;` (L12111) | Not seen in the code read (basis text L12149 not inspected for a "default" note) | Root-zone weighting → stress and litres | SILENT [I for the card text] |
| 26 | `soil_depth_count`, `soil_depth_port` | root | L19467, L19486 | port `: 1`; count ≠ 1 → two depths | No | Which channel is "the soil" | SILENT (form always writes them, L2377–2378) |
| 27 | `soil_ref_device` (decision probe) | root | `_sagApplySoilRef` L15767–15800 | empty → average of all probes (L15781–15782); declared probe stale/faulty → average, flag `_sagSoilRefMiss` (L15790–15796) | Not verified whether `_sagSoilRefMiss` reaches a card | Soil moisture used for stress and litres | SILENT without declaration (by decision of 29/10, per comment L15758) |
| 28 | Substrate (`soil_type = 'coir'`) | root | `_sagSubstrateOf` L5126–5130, L20629 | when coir: no FAO-56 dose (L7828), soil models masked (L21480) | Yes (substrate message) | Litres (none), EC card | STOPS by design |
| 29 | Zones (`irrigation_zones`) | own tag | `_sagZonesParse` L19539–19556, `_sagZonesForCrop` L19579–19602 | zone crop without area and crop in >1 zone → row text 'Δηλώστε τα m² της καλλιέργειας μέσα σε αυτή τη ζώνη.' (L19592–19597) | Yes (zone row in `field_bundle_2`) | Per-zone litres only | STOPS per zone |
| 30 | Spray record (`last_pesticide_key/date`) | hoisted to root | `calculate_PEI` L10160–10173; wash-off L20703; cases L21825 | `if (!lastKey || !lastDate) return 0;` — no protection; unknown product `return 0` | No (absence = no protection, which is the safe direction) | Disease risk reduction | SILENT (safe side) |
| 31 | Soil-borne history (`hist_*`, `susceptible_years_5yr`) | root | L6436–6459, L9751, L9894, L10887 | blank/unknown → no `field_history` entry; predecessor factor `1.0` | Per sync comment L130–134 low completeness keeps confidence "low" [I: gate at old line 3618 not re-read] | Soil-borne disease cards | SILENT |
| 32 | Wounds (`wound_*_date`, `knot_observations`) | root | L6461–6477, L9807, L9827 | older than 400 days or unparsable → undefined | Card text asks to declare after pruning/hail/frost (L10906–10908) | Bacterial models | WARNS |
| 33 | Nematodes (`nem_*`) | root | L6478–6488, L10055 | missing → not set | not checked | Nematode card | SILENT |
| 34 | `plantation_year` | root + per crop | `getPlantAge` L5289–5299 → `configuration.plant_age` L6554/L6604 | `return 4;` with a console log (L5294). **`plant_age` has no reader**: the only matches in the file are the assignments at L6524, L6554, L6557, L6604, L6607 | No | None found | DEAD parameter [V by grep] |
| 35 | `cultivation_variety` | per crop | only named in the whitelist L7051 | — | — | None found (1 match in the kernel) | carried, unused [V by grep] |
| 36 | `water_ecw_measured_on`, `fert_ecw_measured_on`, `elevation_m`, `has_water_meter` | first three copied, last dropped | no reader in the kernel | — | — | None | unused in kernel [V by grep] |
| 37 | Target pathogens | not a setup field | hosts come from the crop; `target_pathogens` exists only in spray declarations from the dashboard (L21188) | — | — | — | not a setup parameter |
| 38 | `field_purpose` | **device tag only**, not the form | `_sagFieldPurpose` L18259–18263 | `: 'agronomy'` | — | Only the fleet-panel gap list (L20610, L21896) | see section 4 |
| 39 | `irrigation_notification` | device tag only | L6416–6422 | `false` | — | Irrigation notifications | SILENT default off |

---

## 3. Growth stage — how the kernel decides it

### 3.1 Order of decision [V]
1. `getFieldParameters` computes a **calendar stage** per crop: `resolveStageForCrop({ ...c, periods }, configuration)` (L6535).
2. In the hourly loop, crop degree-days are accumulated: `calculate_CropGDD` (L6230–6366).
3. Then (L21531–21543):
```js
let _calStage = null;
try { _calStage = resolveStageForCrop(crop, fieldConfig, _anomDays || 0); } catch (_eCs) {}
const gddStage = resolveStageByGDD(cropParams, measurementsForCrop);
if (gddStage) { cropParams.stage = gddStage; cropParams.stage_source = "GDD"; }
else { if (_calStage) cropParams.stage = _calStage; cropParams.stage_source = "calendar"; }
```
So **degree-days always win** when the crop has `stage_gdd_thresholds` and the accumulator is > 0 (`resolveStageByGDD` L6371–6388). The calendar is used only for crops without thresholds or with a zero accumulator.

### 3.2 Calendar path [V]
- `isNowInPeriod` (L5321–5345) compares **month-day only** (`_sagMMDD`, L5313–5319), with wrap over New Year and a shift of at most ±21 days from the thermal anomaly. The year of the declared date is ignored, so a date from a past year keeps matching every year.
- Every family ends in `return "vegetative";` when no declared period contains today (L5385, L5394, L5405, L5413, L5420, L5428, L5435); unknown family → `legacyRoot?.stage || crop?.stage || "vegetative"` (L5438).
- The current form asks for **one date only** (the season opener) and fabricates the end as start + 14 days (`_SAG_OPENER_SPAN_DAYS = 14`, form L942–949, L2010–2012). So on the calendar path the stage is "transplant" (or the family's first stage) for 14 days and "vegetative" for the rest of the year. [V in the form code; the consequence is inferred from the two code paths.]
- The sync still validates multi-period chains (L256–318), which the present form no longer produces.

### 3.3 Degree-day path [V]
- Season key: `_sagSeasonKey` (L5686–5714). Opener per family (L5650–5663) or per crop (L5675–5678); the grower's own `periods[def.key].start` overrides the month/day (L5692–5700); regex `^(?:\d{4}-)?(\d{2})-(\d{2})` — **year ignored**. Key = year in which that month-day last occurred.
- Reset: `if (_seasonRolled) prevAccum = 0;` (L6312) when the stored `gdd_season_key` differs. That is, every year on the anniversary of the declared date, or on 1 January when nothing is declared.
- New or re-anchored accumulator: seeded with **climate norms** from the season start to today (L6313–6331), zone chosen by latitude (L5504–5509; no latitude → Crete zone).
- Base/upper temperature = `optimal_temp_range.min/max` (L6294–6295).
- Stage = highest threshold reached (L6379–6386).
- Olive is special for Kc: `oliveKcByDayOfYear(dayOfYear)` replaces the stage Kc (L8134–8137).

### 3.4 Missing, old, or replaced crop
- **No date declared** [V]: season opens 1 January (L5689). For a greenhouse tomato planted in September, the accumulator is reset on 1 January in mid-crop and the stage restarts from the first threshold. The kernel knows this risk only for six open-field vegetables (`_SAG_SEASON_AMBIGUOUS`, L5681–5684) and only logs it.
- **Date from a past year** [V]: treated as the same month-day this year; the accumulator restarts on each anniversary without anyone confirming that a new crop was planted on that day.
- **Crop replaced by a different crop** [V + I]: the crop id is `general:type:n` (sync L367, kernel L6533), previous state is looked up by id (`prevBundle.cropsById[crop.id]`, L21473). A new id has no previous accumulator → "virgin" → seeded from the season start by climate norms (L6313). If the planting date was not updated, the seed starts from the old date or from 1 January. [I: I did not read `_sagPrunePrevState` to confirm what happens to the old crop's state.]
- **Same crop replanted, date not updated** [V]: nothing changes; the accumulator continues to the next anniversary. The kernel has no way to know. For greenhouse pests the v50.205 rule is explicit: "Χωρίς δηλωμένη ημερομηνία το δεύτερο μέρος μένει κενό — τότε ΔΕΝ γίνεται ποτέ μηδενισμός από ημερομηνία" (L13886–13887).

### 3.5 Does anything ask the grower to re-confirm the stage?
- **No mechanism found.** Search for `stage_confirm`, `confirm_stage`, `declared_stage`, `stage_declared` returns nothing. Dashboard declarations handled in T-DECL-01 (L21038 onward) are spray, inspection, "found", "irrigated" (comment L10331) — no stage declaration [V for the absence of the names; the declaration block was read only in part].
- What exists: the `crop_stage` card turns orange only when a declared period contains today and degree-days disagree (L21613–21617, text L21636–21639), and when nothing is declared it stays **green** with the sentence asking for the date (L21640–21641). The card itself states that real flowering, fruit set and harvest "ΔΕΝ υπολογίζονται" (L21585–21587).

### 3.6 What uses the stage [V]
- Kc: `_sagKcForStage(kcCurve, parameters.stage)` (L8132, L6808–6819) → ETc → maintenance dose and FAO-56 depletion fraction (L8152).
- Root depth: `_sagRootDepthKey(stageKey)` (L7859–7863, L12090) → wetting depth, sensor weighting.
- Optimal moisture band per stage: `_omr.stages[_stageKey]` (L12721–12729) → irrigation threshold and stress index.
- BPI light-use efficiency per stage (L11084–11152, L11566) and the photothermal quotient window (L11920–11921).
- Sclerotinia canopy factor: `if (stage && /bloom|flowering|anthesis/.test(String(stage))) P_canopy = 1.0;` (L9887–9888).
- Dry-air shadow indicator (L21552), zone card (L19861).
- Not driven by the stage: dormancy for irrigation (fixed calendar windows per crop, `_SAG_DORMANCY_WINDOWS` L7540–7549), disease season windows (`_SAG_SEASON_WINDOWS` L13839), pest degree-days (1 January, or planting date under cover).

---

## 4. Existing "completeness", "no crop" and "monitoring only" states

| Mechanism | Lines | What it gates | Reaches the grower? |
|---|---|---|---|
| No configuration tag | L6396–6399, L20599–20617 | Field skipped entirely | No. Fleet panel row `nc:1` |
| `_sagObservationOnly` (explicit `observation_only` / `no_crop`, or no crop pair) | L6981–6992 | `normalizeFieldCrops` returns `[]` → no crop pipeline | No card. The explicit flag cannot arrive from the form: not written by the form and not in `ROOT_KEYS` [V] |
| `_sagFieldPurpose` — tag `field_purpose` ∈ agronomy / weather / automation / monitoring, default agronomy | L18257–18263 | **Only** which gaps are listed in the fleet panel (L20610–20615, L21896–21945). It does not switch any calculation on or off [V: two call sites] | No |
| Fleet gap list `_gapF` → `g` | L21885–21945, L21981 | Lists: έκταση, πλήθος φυτών, γεωμετρία στάγδην, σύστημα άρδευσης, τύπος εδάφους, υπόστρωμα σε ακάλυπτο αγρό, καμία καλλιέργεια | Office only (comment L21883: "διορθώνονται ΑΠΟ ΤΟ ΓΡΑΦΕΙΟ") |
| `irrigation_config_error` | L7847, L7909, L8370, L8402, L8472, L8509 | Stops or flags the irrigation dose | Yes (irrigation card) |
| `soil_profile_status`, `soil_moisture_limits_status` | L12776–12859 | Flags default soil | Yes |
| `gdd_crop_status` | L6233–6248 | Degree-days not computed | Yes |
| `irrigation_dose_basis`, `et0_inputs_basis` | L8537–8552 | Says whether ECw / efficiency / ET0 inputs are measured or typical | Yes |
| Maintenance tools `_sagRepairConfig` (L17775–17862) and the diagnostic listing (L20236–20275) | — | Console reports. The diagnostic names five "ΥΠΟΧΡΕΩΤΙΚΑ ΠΕΔΙΑ": area, soil_type, irrigation_system, water_quality, latitude (L20254–20261) | No (console) |

**Not in any completeness list:** planting date, covered/outdoor, water quality (missing from `_gapF`), measured ECw, position/latitude (only in the console tools), elevation, sensor depths, decision probe.
There is no single state "setup incomplete — nothing is computed until X, Y, Z are filled".

---

## 5. Most dangerous silent defaults (change litres or disease alerts)

1. **Season opens 1 January when no planting date is declared** — drives the stage, hence Kc, root depth and moisture band; under cover it also decides when greenhouse pest degree-days restart.
   `const def = _SAG_CROP_SEASON_OPENER[_ck] || _SAG_SEASON_OPENER[gen] || { key: null, mo: 1, day: 1 };` (L5689); `vegetableCrops: { key: 'transplantation', mo: 1, day: 1 }` (L5652). Grower sees a green card.
2. **Calendar stage falls back to "vegetative"** — `return "vegetative";` (L5385 and each family). With the one-date form this is the result for ~351 days a year whenever degree-days are not available.
3. **Covered or outdoor defaults to outdoor** — `: _coveredVals.includes(String(configuration.covered_cultivation ?? '').trim().toLowerCase());` (L6433). A greenhouse left undeclared gets outside rain, outside ET0, winter dormancy and outdoor pest windows.
4. **Latitude 35.0° when the position is missing** — `const latitude_deg = Number.isFinite(_latRaw) ? _latRaw : 35.0; // default ~Crete` (L7937). Console log only. Mitigated by two fallbacks (tag `coordinates`, variable `location`).
5. **Wetted fraction falls to the whole area** — `: (_fwSource = 'χωρίς στοιχεία — ΟΛΗ η έκταση', 1.0)` (L7897), or to the generic system profile when drip geometry is missing. Directly multiplies litres. Console log only.
6. **Unknown soil → medium loam** — `const _usedSoil = soil || _defaultSoil;` (L12620). This one is announced (orange card), but the dose is still issued.
7. **Typical ECw of the water class instead of a measurement** — `const ecw = _ecwOk ? _ecwM : _wp.waterECw;` (L8383). Announced on a grey card.
8. **Missing `irrigation_system` / `water_quality` are discovered only on a watering day** — the checks at L8366–8407 sit after `if (netVolumeLiters <= 0) { … return …` (L8204–8207) and the rain return (L8286–8295). On all other days the irrigation card says "no watering needed" with a wetting depth of `|| 500` mm (L7876) and nothing shows the gap. `water_quality` is also absent from the fleet gap list.
9. **Sensor depths 20 / 50 cm** — `return which === 2 ? 50 : 20;` (L12117). Changes the root-zone moisture that both stress and litres use.
10. **Cover transmissivity 0.65** — `: 0.65;` (L8072). Under cover, scales radiation in ET0 → litres.
11. **Root depth 200 mm when the stage has no entry** — `rdCurve[rdKey] || rdCurve.full_canopy || rdCurve.initial || 200` (L7863).
12. **Half-filled or unknown crop rows disappear** — `.filter((c) => c && c.cultivation_type_general && c.cultivation_type)` (L6530, L7015). If that was the only crop the field silently becomes an observation station (no advice, no message).

Related structural findings:
- `plantation_year` is asked, synced, and converted to `plant_age`, which nothing reads.
- `field_purpose` (the four site classes) is a device tag with no form field and no effect on calculations; the "observation only" switch has no path from the form.
- The sync never refuses a save for missing essentials; the kernel never refuses to start.
