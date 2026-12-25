# O — Variable and data handling sweep of the kernel (v50.204)

Read-only audit of `analysis/runPerTich.js` (22,580 lines). Nothing in the repository, in TagoIO or in any external
service was changed. Line numbers refer to the working copy of 25/12/2026. Scratch scripts are in
`...\scratchpad\part_b\owork\` (`ttl.js`, `t1.js`, `t2.js`); they extract functions from the kernel by text and run them
with node on synthetic inputs.

Scope: how the kernel manages variables and data, not the agronomic formulas. Items already in
`P1_prior_findings.md` (A1–A20), `P2`, `P3`, `G_final_verification_code.md` are not repeated; where a finding touches a
known item, the difference is stated.

Confidence scale: CERTAIN = read in code and reproduced with node, or pure arithmetic on code constants.
LIKELY = read in code, the trigger depends on platform behaviour or on a field configuration I did not read live.
SUSPECTED = code path exists, I could not show that any field meets the trigger.

"Not checked" at the end lists what this sweep did not verify.

---

## Summary table (most severe first)

| # | Finding | Area | Confidence |
|---|---|---|---|
| O1 | Diagnostic 24-h read capped at 400 rows: a 5-minute station is seen for 16.6 h (11.1 h with a battery variable) | 2 | CERTAIN (arithmetic + node); LIKELY on platform cap semantics |
| O2 | A failed read of the previous bundle is indistinguishable from "no previous bundle": all accumulators restart from zero and the zeroed state is written | 5 | CERTAIN (node) for the return value; LIKELY for frequency |
| O3 | State is keyed by crop slot, not by crop: a crop change in the same slot inherits degree-days, BPI totals, running stress mean and spray/case memory | 5, 6 | CERTAIN in code |
| O4 | Hour length and gap fill come from the global analysis tag, not from the field's own previous bundle: a field that missed runs resumes counters as contiguous and loses degree-day hours | 5 | CERTAIN in code |
| O5 | Nematode model compares raw bulk EC (µS/cm ÷ 1000) with a threshold expressed for soil solution/extract | 3 | CERTAIN in code; consequence LIKELY |
| O6 | Soil temperature is read through five different name orders; BPI picks the first *existing* key even if emptied | 1 | CERTAIN (node) |
| O7 | ET0 humidity reader uses `??` on series: a rejected (emptied) station channel blocks the fallback to the indoor sensor | 1, 4 | CERTAIN (node) for the reader; LIKELY for field occurrence |
| O8 | Depth copies re-published to the sensor device carry kernel write time; an old value is re-written as new every 6 h | 7 | CERTAIN in code |
| O9 | Litres and duration outlive the irrigation message (50 h vs 12 h TTL) | 5, 7 | CERTAIN for the classifier (node); LIKELY for visibility |
| O10 | Injection of the previous bundle has no age check and takes shared before crop | 5 | CERTAIN (node) |
| O11 | DLI and light coverage are re-emitted from injected values and receive a fresh stamp | 7 | LIKELY, narrow trigger |
| O12 | `lse01_shallow` / `lse01_deep` probes get no 24-h averages | 2 | CERTAIN in code |
| O13 | Hourly rain from the rate (counter-less stations) uses a window shorter than 60 min for fields processed late in the run | 2 | CERTAIN in code |
| O14 | Unknown 24-h rain is turned into 0 in six consumers, with different names read in each | 4 | CERTAIN in code |
| O15 | Devices are merged by device *name*: two instruments with the same name collapse into one source | 6 | SUSPECTED |
| O16 | `Number(null) === 0` on three form values (water EC, measured efficiency, latitude) — latent, protected only by the sync step | 3 | CERTAIN (node), latent |
| O17 | Minor: dead fallback at 19168; `parseInt` on numbers at 8416; "previous hour" leaf value kept 50 h | 2, 3, 5 | CERTAIN, low impact |

---

## O1 — Diagnostic read is truncated at 400 rows

**Where.** 18537–18641 (read), 16369 (`_SAG_DIAG_VARS`), 16200 (`_SAG_BAT_VARS`), 16434 (`_sagSeriesStats`),
16003 (`_sagAvgGate`), 16556–16562 (frozen-value rule).

**What happens.** For each instrument the kernel reads the raw samples of the last 24 h with one call:
`variables: diagnostic variables + 4 battery names, start_date: 24 h ago, end_date: now, qty: 400`. `qty` limits the
total number of rows of the call across all variables, and the default order is newest first. The statistics
(`n`, `spanH`, `min`, `max`, `range`) are computed from whatever came back.

**Trigger and result (node, `t1.js`, real `_sagSeriesStats` and `_sagAvgGate`).**

| Instrument | Real 24 h | What the kernel sees | Frozen-value rule reachable (needs n ≥ 48 and span ≥ 18 h) |
|---|---|---|---|
| Station, 5 min, T + RH | n = 288, span 23.9 h, range 16.0 °C | n = 200, span 16.6 h | no |
| Station, 5 min, T + RH + one battery variable per uplink | n = 288, span 23.9 h, range 16.0 °C | n = 134, span 11.1 h, range 12.2 °C | no |
| Station, 10 min, T + RH | n = 144, span 23.8 h | same | yes |
| Soil probe, 20 min, 4 variables + battery | n = 72, span 23.7 h | same | yes |
| Soil probe, 10 min, 4 variables + battery | n = 144, span 23.8 h | n = 80, span 13.2 h | no |

Since 23/12 the fleet standard for stations is 5 minutes, so the first row is the normal case, not an exception.

**Consequences.**
1. A station whose temperature or humidity is frozen at a non-rail value can never be flagged: the rule needs a span
   of at least 18 h and the kernel can see at most 16.6 h. The check exists in code and is silently disabled for
   exactly the instruments that were moved to 5 minutes.
2. The coverage gate for 24-h averages (`n ≥ 6`, `span ≥ 6 h`) and the status text "full 24 h" are judged on 16.6 h.
   A station silent for the first 7 hours of the window passes as complete.
3. The daily temperature range used by diagnostics is taken from the last 11–17 h. At a morning run the afternoon
   maximum of the previous day is outside the window; in the third row above the range is 12.2 instead of 16.0 °C.

**Consumer.** Health card (instrument fault lines), `avg_window_status`, the gate that decides whether the 24-h mean
or the instantaneous value feeds ET0, BPI and the disease chain.

**Confidence.** CERTAIN on the arithmetic and on the kernel functions. LIKELY on the platform detail that `qty` caps
the total across variables; this is how every other multi-variable read in the kernel is sized (the light ring read
asks for 10,000), and it can be confirmed with one read of one station (count rows returned).

**Minimal correction.** Size the cap from the cadence: `qty = variables × 24 h × 60 / step + margin`, for a 5-minute
station 2 × 288 + battery ≈ 900; or read the battery names in a separate `qty: 1` call so they do not consume the
budget. Touches: Data Output (about +500 rows per station per daily diagnostic; the diagnostic runs once a day since
v50.196, so about 500 × number of stations per day), and the frozen-value rule will start firing where it could not
before — a fleet comparison before/after is needed because new fault lines will appear.

---

## O2 — Failed read of the previous bundle resets all state

**Where.** 15590–15622 (`fetchLastFieldBundle`), 18461–18468 and 20621–20623 (callers), 15624–15646 (injection),
22123 (write).

**What happens.** On any exception in `getData` the function returns `{ time: undefined, shared: {}, cropsById: {} }`.
If the record is compressed and decompression fails, it returns the real `time` with empty `shared` and `cropsById`.
Both objects are truthy, so the second caller (`measurements.prevBundle ? ... : await fetch...`) does not retry, and no
caller tests whether the read failed. The run continues as for a brand-new field and writes a new bundle.

**Trigger and result (node, `t2.js`).**
- `getData` throws (rate limit, Data Output limit reached, network): result `{"shared":{},"cropsById":{}}`, truthy.
- Record present but payload corrupt: result `{"time":"…","shared":{},"cropsById":{}}`.

With an empty previous state, `getVal(…, 0)` gives 0 for every accumulator: crop degree-days, pest degree-days,
infection-hour counters, BPI totals, running stress mean, spray memory, case state, soil calibration ring, light ring,
wash-off accumulator. The new bundle with these zeros becomes the "previous bundle" of the next run, so the loss is
permanent, not for one hour. The keys with unlimited TTL (`gdd_*`, counters, `last_*`, `case_*`, rings) are the ones
that cannot be rebuilt.

**Consumer.** Crop stage (from degree-days) → Kc → litres; pest risk cards; fungal counters; "protected until" after a
spray; soil thresholds learned from the ring.

**Why it matters now.** The Data Output budget has been near its limit (readGuard was introduced for it). The moment
the limit is hit is exactly when this read throws.

**Confidence.** CERTAIN for the behaviour of the function (reproduced). LIKELY for occurrence: I did not find a guard
anywhere (`grep` for a read-failure flag returned nothing), but I did not search the console history for an actual
event.

**Minimal correction.** Return a distinguishable result (`{ failed: true }`) and, when the read failed, skip the
field for this run (no write) and add it to `fieldsWithErrors`. A field that genuinely has no bundle returns an empty
array without exception and is not affected. Touches: on a platform outage the field keeps its last bundle one more
hour instead of receiving a zeroed one; the 12-h/50-h TTL logic already handles an older bundle.

---

## O3 — State belongs to the crop slot, not to the crop

**Where.** 6532 and 7016 (crop id = form id, else `general:type:index`), 5685 (`gdd_season_key` = year + MMDD of the
declared start only), 21384–21425 (per-slot injection), 14997–15040 (host gate at pack time).

**What happens.** The previous state of a crop is looked up by slot id. The season key that decides whether
`gdd_crop_accumulated` restarts contains the declared start date but not the crop. The host gate removes only
pathogen-family keys of pathogens that do not attack the new crop, and only when packing.

**Trigger and result.** Greenhouse changeover: slot 1 changes from cucumber to tomato in the form and the start date
is left as it was (or left empty). The tomato inherits:
- `gdd_crop_accumulated` accumulated with the cucumber base temperature → stage by degree-days, FAO stage and Kc of a
  mature crop on the first day of the transplant → litres of a full canopy for seedlings;
- `bpi_total_*` and `ipsi_running_avg/count` of the previous crop;
- `last_spray_*`, `case_*` and infection counters for every pathogen shared by the two hosts (e.g. botrytis, powdery
  mildew) → "protected by spray" or an open case that belongs to the removed crop.

When the form supplies no id, the id contains the index, so swapping the order of two crops in the form swaps their
states.

**Consumer.** Crop stage card, irrigation litres, BPI card, disease cards. The two engaged producers are greenhouses
with changeovers (memory note of 25/12 on instruments out of position during changeover).

**Confidence.** CERTAIN in code. Not reproduced with a full kernel run.

**Minimal correction.** Put `cultivation_type_general:cultivation_type` into the season key and into the slot
signature stored in the bundle; when the signature of the slot differs from the stored one, do not inject the crop
scope for that slot (shared scope stays). Touches: one-time reset risk at upgrade if the stored signature is absent —
treat "absent" as "same" on the first run.

---

## O4 — Hour length is global, gaps are per field

**Where.** 5595–5597, 9486, 20344–20365 (`_SAG_TICK_H`, `_SAG_TICK_GAP_H` from the analysis tag `lastHourTich`),
9321–9328 (counters `prev + _sagTickHours()`), 21422 (`_prevBundleTime`, used only for same-day tests).

**What happens.** The number of hours added per run is computed once per execution from the time since the previous
execution of the *analysis*. It is applied to every field. A field that was skipped in previous runs (exception inside
its `try`, token failure, quarantine of its only instrument, missing `devices` tag) has an older bundle, but receives
the same +1 h.

**Trigger and result.** Field fails 5 consecutive hourly runs, then succeeds. Its bundle is 6 h old.
- Wet-hour counter: previous 7 h + 1 = 8 h, presented as 8 contiguous wet hours although 5 hours are unobserved.
  A threshold of 8 h is crossed on unobserved time.
- Degree-days: 1 h of thermal time is added instead of 6; the gap fill from climate normals runs only when the whole
  analysis was down. Loss is small per event but never recovered.

Difference from known A8 (global tick flags): A8 is about which fields compute on a tick; this is about the *amount*
of time each field is credited.

**Consumer.** Fungal risk cards (counter thresholds), pest cards and crop stage (degree-days).

**Confidence.** CERTAIN in code.

**Minimal correction.** Compute the field's own elapsed time from `prevBundle.time`; if it exceeds 90 minutes, reset
the contiguous counters (the same rule the kernel already applies when the air sensor is silent, 8964–8975) and use
the per-field gap for the degree-day fill. Touches: counters reset more often on unreliable fields — fewer alerts
there, which is the conservative direction.

---

## O5 — Nematode suppression compares bulk EC with a solution threshold

**Where.** 10046–10047 (reads `conduct_soil2 → conduct_soil1 → conduct_soil`, divides by 1000, compares with
`suppression_above_dSm`, default 3.0); 12253 onward (`_sagEcChain`, which already derives pore-water EC and ECe).

**What happens.** The sensor value is bulk EC in µS/cm. Dividing by 1000 gives bulk EC in dS/m. The threshold is a
salinity of the soil solution. Bulk EC is several times lower than pore-water EC at the same salinity (the kernel's own
chain applies that conversion for the salinity card). The deep channel is preferred, without regard to the declared
single depth or to which port is in the root zone.

**Trigger and result.** Bulk reading 900 µS/cm at 25 % moisture: the model sees 0.9 dS/m < 3.0 → no suppression. The
kernel's own chain gives a pore-water value above 3 dS/m for the same reading in most textures. Result: the
suppression factor is effectively never applied; risk is not reduced where the model says it should be.

**Consumer.** Nematode risk card (`nematode_*`), one direction only: over-estimation.

**Confidence.** CERTAIN that raw bulk EC is used. LIKELY on which quantity the threshold was written for (the profile
names it in dS/m without saying extract or pore water).

**Minimal correction.** Read the value the EC chain already computed (pore-water or ECe, whichever the profile
threshold means) instead of the raw channel. Decision for the agronomist: which of the two the 3.0 refers to.
Touches: nematode card only.

---

## O6 — Five readers of soil temperature, five orders

**Where.** BPI 11475–11489; IPSI cold-soil 12961–12968; soil-borne `_sagSoilTempRead` 9663; substrate EC history 5200;
card 17577.

| Reader | Order |
|---|---|
| BPI | unnumbered avg → channel 1 avg → unnumbered instant → channel 1 instant → channel 2 avg → channel 2 instant |
| IPSI cold-soil | unnumbered instant → channel 1 instant → avgs → channel 2 |
| Soil-borne diseases | channel 2 avg → channel 2 instant → channel 1 avg → channel 1 instant → unnumbered |
| Substrate EC history | channel 1 only |
| Card | channel 2 → channel 1 → unnumbered, instant only |

**What happens.** On a two-depth probe with a 6 °C difference between 20 and 50 cm on a spring afternoon, BPI works
with the shallow 24-h mean, the cold-soil rule with the shallow instantaneous value, the soil-borne model with the
deep mean, and the card shows the deep instantaneous value. Four numbers for "soil temperature" in the same hour.

In addition BPI selects by existence: `if (measurements?.data?.[key])`. A channel emptied by the plausibility gate is
`[]`, which is truthy.

**Trigger and result (node, `t2.js`).** `soil_temperature1_avg: []` (rejected), `soil_temperature2_avg: 17.3` →
BPI picks `soil_temperature1_avg`, value NaN → "no soil temperature sensor" and BPI unavailable, although a valid
reading exists. With a declared single depth on port 2 (the depth mask empties port 1) this is the normal state of
that field, unless the mask deletes rather than empties — the mask at 5145 deletes, the plausibility gate at
19971/20003 empties; so the trigger is a rejected value, not the mask.

**Consumer.** BPI card (grey, wrong cause named), cold-soil message, soil-borne disease cards.

**Confidence.** CERTAIN (code + node for the truthiness path).

**Minimal correction.** One function `soilTemp(measurements, purpose)` that honours the declared depth/port and skips
empty or non-finite series, used by all five. Touches: BPI values change on two-depth fields if the chosen depth
changes — keep each reader's current first choice as the default of its `purpose` so that only the broken cases move.

---

## O7 — ET0 humidity reader cannot fall through an emptied series

**Where.** 7989–7990: `readVal(data.air_humidity_avg ?? data.humidity_avg)` and the same for the instantaneous pair.
All other humidity readers (8922, 9882, 10815–10817, 10934, 13489) use nested `getVal`, which falls through.

**Trigger and result (node, `t2.js`).** Station humidity rejected by the plausibility gate → `air_humidity_avg: []`,
`air_humidity: []`; indoor sensor gives `humidity_avg: 71.5`, `humidity: 68`. ET0 path: NaN and NaN (the `??` stops at
the empty array because it is not null). Disease path in the same run: 71.5.

**Consumer.** ET0 → ETc → threshold and litres. With RH missing, ET0 takes its documented fallback
(`et0_inputs_basis` says so), so the farmer sees a dose computed without humidity while the disease cards on the same
screen use a valid humidity.

**Confidence.** CERTAIN for the reader. LIKELY for occurrence: needs a field with both a station and an indoor sensor
and a rejected station value (stations with RH stuck at the ceiling are a known case).

**Minimal correction.** Replace the two lines with the nested `getVal` form used everywhere else. Touches: nothing
else.

---

## O8 — Re-published depth copies carry the kernel's clock

**Where.** 19203–19308, write at 19275.

**What happens.** For `lse01_shallow` / `lse01_deep` the kernel copies the bare variables to the suffixed names on the
sensor device with `sendData` and no `time`, so each copy is stamped with the run time. Identical values are skipped
for 6 h, then written again. The "same time" test compares against the previous copy (a kernel stamp), so it never
matches.

**Trigger and result.** Probe stops transmitting at 02:00 with moisture 24.1 %. The bare value is still within the
24-h acceptance window. At 08:00, 14:00, 20:00 the kernel writes `soil_moisture1 = 24.1` with the current time. On the
dashboard chart and in the export the probe has fresh points for up to 24 h after it died; the diagnostic statistics
of the suffixed name are computed on the kernel's copies, not on measurements.

**Consumer.** Sensor chart and "last update" on the dashboard, export file, frozen-value and silence diagnostics for
these probes.

**Confidence.** CERTAIN in code. Not checked live how many instruments use these two types today (the unified
parser of 23/12 may have made the re-publication unnecessary).

**Minimal correction.** Send the copy with `time` equal to the source sample time and skip when a copy with that time
exists; never re-write an unchanged old sample. Touches: one-off — existing copies keep their kernel stamps (immutable
history).

---

## O9 — Litres outlive the message

**Where.** 14693–14889 (TTL classifier and carry-forward). Classification of all emitted names reproduced with
`ttl.js`: 71 names at 12 h, 90 at 50 h, 31 unlimited.

**What happens.** `irrigation_message` and `irrigation_*` expire at 12 h. `grossIrrigationLiters`,
`irrigationDurationHours`, `etc_mm_day`, `effective_rainfall_mm` do not match that pattern and fall to the 50-h
default.

**Trigger and result.** Soil probe silent from 10:00. By 22:00 the message has expired; the litres and duration of
10:00 remain in the bundle until 12:00 two days later. The card can show "1,850 L" with no message or with an
"unavailable" message next to it. The code comment at the TTL table describes this exact contradiction for BPI and
fixed it there.

**Consumer.** Irrigation card; any zone/valve logic that reads litres from the bundle.

**Confidence.** CERTAIN for the classification. LIKELY for what the widget shows when the message is absent (widget
bundle not read in this sweep).

**Minimal correction.** Add the four names to the 12-h pattern. Touches: nothing else; they are recomputed hourly.

Related, minor: `leaf_moisture_prev_hour` is in the 50-h class, while the card text built from it (9113–9130) says
"within one hour". Move it to 12 h or compare stamps before using the wording.

---

## O10 — Injection without age, shared before crop

**Where.** 15624–15646, call at 21425.

**What happens.** Every key of the previous bundle that the sensors did not supply is injected into the working
measurements as `[{ value }]` — no time, no stamp, no age test. TTL is applied only later, at pack time, to decide
whether to carry the key forward; the calculations of the current run have already used it. Shared scope is injected
first and existing keys are never overwritten.

**Trigger and result (node, `t2.js`).** Key present in both scopes (shared 111, crop 999) → the crop calculation
reads 111. Injected `dli_mol_m2_day` → `[{"value":31.2}]`, no time, indistinguishable from a fresh value.
First run after a 3-day outage: every intermediate of 3 days ago (stress index, 24-h rain, leaf wet hour, VPD class)
is available to the calculations as if current; only afterwards is it dropped.

**Consumer.** Any calculation that reads an intermediate through `getVal` without checking a stamp. The 50-h state TTL
(known item) limits carry-forward, not this read.

**Confidence.** CERTAIN for the mechanism. I did not enumerate which calculations are actually changed by a stale
injected intermediate; each needs the previous-bundle age as an input to decide.

**Minimal correction.** Apply the same TTL function at injection time using the stored `_t` and the bundle time
(skip keys older than their class), and give crop scope precedence for keys that exist in both. Touches: after long
outages some cards show "unavailable" for one run instead of a value from the stale state.

---

## O11 — DLI is re-emitted from injected values with a fresh stamp

**Where.** 11749–11822.

**What happens.** `calculate_BPI` reads `dli_mol_m2_day`, `light_coverage_pct`, `light_daylight_complete` from the
per-crop measurements (which include injected previous values) and emits them again; the pack step stamps them now.

**Trigger.** Daily tick on which the light ring read fails but `light_intensity_sum` exists. Yesterday's DLI is
written as today's, and the same on following days while the condition lasts; the 50-h TTL never fires because the
stamp is renewed.

**Consumer.** DLI line on the BPI card, "comparable" flag.

**Confidence.** LIKELY; narrow trigger, not reproduced.

**Minimal correction.** Emit these three only when computed in this run.

---

## O12 — No 24-h averages for the two single-depth probe types

**Where.** 19135–19197: the averages branch tests `typeName === "lse01"` only.

**What happens.** `lse01_shallow` and `lse01_deep` instruments get the instantaneous values (generic branch) but none
of `*_avg`. Consumers that prefer the mean (soil-borne temperature, BPI soil temperature, root-zone 24-h mean for the
waterlogging persistence test at 12031–12060) silently use the instantaneous value or, for the persistence test,
return "persists = true" (12060–12064: `avg === null → true`).

**Trigger and result.** Field with such a probe is irrigated; moisture peaks above the waterlogging threshold for
2 hours. With the mean available the kernel would say "transient"; without it the rule falls back to the old
behaviour and shows "do not irrigate — check drainage" during normal drainage, which is the false alarm
T-DRAIN-TRANSIENT-01 was written to remove.

**Confidence.** CERTAIN in code. Not checked how many instruments carry these type values today.

**Minimal correction.** Extend the branch to the two types with the suffixed names. Touches: +3 aggregate reads per
such probe per hour (aggregates count ≈ 1 each).

---

## O13 — Hourly rain window shrinks through the run

**Where.** 19028 and 19051: `start_date: moment().subtract(1, "hours")` with `end_date: now`, where `now` is the run
clock frozen at the start of the execution (9459–9475).

**What happens.** For a field processed 4 minutes into the run the window is [start + 4 min − 60 min, start], i.e.
56 minutes. With 5-minute samples one sample in twelve is lost for fields late in the list; with 10-minute samples
one in six, when the boundary falls on it.

**Scope.** Only stations without the rain counter (older firmware); the counter path is not affected.

**Consumer.** `rain_height_hourly` → wash-off accumulator, rain-based disease triggers.

**Confidence.** CERTAIN in code.

**Minimal correction.** Use `moment(now).subtract(1, "hours")`. Touches: nothing else.

---

## O14 — "Rain unknown" becomes "no rain" in six places, each with its own name list

**Where.** 8255–8263 (irrigation: `rainfall_24h_irr` default 0, then sums the last-sample array of `rain_height`),
9062–9066 and 9304–9307 (one 5-minute sample used as the hour), 9803–9805 and 10206–10208 (`rain24 = 0` when not
finite), 10200–10203 (wash-off fallback reads only `rain_height_daily`, with `|| 0`), 12156–12158
(`rain_height >= 2` on a single sample as "recent water"), 13004–13014 (`weather_condition = DRY`).

**What happens.** A field without a rain gauge, or with the gauge silent, is treated as a field where it did not rain.
Only the bacterial card (10896–10904) distinguishes the two and says "unavailable without rain gauge". Names differ:
some readers try `rain_height_daily` then `current_rain_height_daily`, the wash-off fallback tries only the first.

**Trigger and result.**
- Open-field crop, station silent during a 20-mm rain: `ipsi_weather_condition = DRY`, no rain credit in the
  irrigation balance, pesticide protection not reduced, wound-entry factor 0 for the canker model → card "low risk".
- Station that writes only `current_rain_height_daily`: the wash-off fallback (first tick after upgrade or when the
  accumulator is absent) sees 0.

**Consumer.** Irrigation message and litres, spray protection "valid until", fungal/bacterial cards.

**Confidence.** CERTAIN in code. The semantic rule "unknown ≠ 0" was adopted for the rain analysis (v34); the kernel
readers were not converted.

**Minimal correction.** One reader `rain24(measurements)` returning `{ value, known }`; consumers that currently
default to 0 keep 0 for the arithmetic but add the "rain not measured" qualifier the bacterial card already uses.
Touches: card texts only, no dose change — a safe first step.

---

## O15 — Sources keyed by device name (SUSPECTED)

**Where.** 15791–15900 (`_sagMergeDeviceData`), 15717–15755 (`_sagApplySoilRef`), 9555–9575 and the cache wrapper
(cache key = device name + JSON of the query).

**What happens.** Per-device sources and the per-device soil table are indexed by `info?.name || value`. Two
instruments with the same name in one field would be treated as one: the second replaces the first in the table, and a
cached read of the first would be returned for the second when the query text is identical.

**Trigger.** Duplicate device names. The registration check of 11/11 found 10 duplicate *field* names; I did not
check instrument names.

**Minimal correction.** Key by device id. Verify first with a read-only list of instrument names per field.

---

## O16 — `Number(null) === 0` on form values (latent)

**Where.** 8379 (`water_ecw_dsm`), 8412 (`irrig_efficiency_measured`), 6499 (latitude).

**Reproduced (node, `t1.js`).** `water_ecw_dsm = null` or `""` → 0 → classified as an invalid measurement → card
`irrigation_dose_basis` orange "your measurement 0 dS/m was ignored". `undefined` → NaN → silent, correct.
`Number.isFinite(Number(null))` is true, so a null latitude is accepted as 0° (equator) for day length and radiation.

**Why latent.** The form saves null for blank fields, and `setFieldParametersFromDeviceData.js` (≈ 609–617) removes
blank keys from the tag the kernel reads. Its comment says the kernel does not distinguish null from absent anywhere;
at these three lines it does. Any other writer of the tag (manual edit, `_sagRepairConfig`, a future form) reintroduces
the fault.

**Minimal correction.** Use `_sagNum` (already null-safe, line 22) at the three lines.

---

## O17 — Minor

- 19168: `if (!temp_soil_avg)` fallback to `soil_temperature` never runs; an empty result is `[]`, which is truthy.
  A probe that writes only `soil_temperature` gets no mean. Test `.length` instead.
- 8416: `parseInt(number)` truncates instead of rounding and converts through a string; `parseInt(0.0000004)` is 4
  (reproduced). Values that small do not occur for litres; replace with `Math.round` for clarity.
- `getVal` (6616) has an implicit default of 0. All sensor reads pass an explicit NaN/null; the remaining implicit or
  explicit zeros are on accumulators (6374 `gdd_crop_accumulated`, 10803, running count), where 0 is the correct
  start — but this is also the mechanism by which O2 turns "read failed" into "start from zero".

---

## Areas examined and what was found clean

1. **Variable names.** Air temperature (`air_temperature → temperature`) and humidity (`air_humidity → humidity`,
   avg pair) are read in the same order at every consumer except the ET0 reader (O7). pH has a single reader.
   Soil moisture for the root zone goes through one function. Not clean: soil temperature (O6), EC for the nematode
   model (O5), rain (O14). Device-type maps of the four files: differences are already listed in
   `G_final_verification_code.md` (Π10); I re-read the four maps and found nothing beyond that list, with one
   addition — the pH probe parser emits `temp_soil`, the same name as the single-depth soil probe, so on a field with
   both, the merge averages the pH probe's temperature into soil temperature (kernel merges by key name). SUSPECTED;
   depends on whether the kernel map includes the pH probe type for that variable (the kernel map at 224–300 was read;
   I did not confirm this entry).
2. **Fetch layer.** Clean: aggregate reads use the frozen run clock consistently; the per-run cache cannot return a
   wrong result for instruments shared between fields (queries with real-time `moment()` simply never hit);
   `field_bundle` read is `qty 1` newest. Not clean: O1, O12, O13, O17.
3. **Units and types.** Clean: plausibility ranges are in the units the parsers emit (%, °C, µS/cm); wind is converted
   km/h → m/s once (7995); lux → PAR in one function; null sensor values are rejected before `Number()`. Not clean:
   O5, O16.
4. **Missing data.** Clean: sensor reads default to NaN/null explicitly. Not clean: O14 (rain), O2 (state), O7.
   Not tabulated: every default constant (cover transmissivity 0.65, sensor depths 20/50 cm, plant age 4 years when
   the planting year is invalid — 5288–5296, latitude) with its consumer; I read them but did not build the full
   table.
5. **State.** Clean: the running stress mean and its count expire together; `field_bundle_2` has two writers that
   do not overwrite each other; module-level per-field variables are reset at the top of the field loop
   (20513–20517), except `_SAG_COVERED_ACTIVE`, which is set only after the two early `continue` paths — it is not
   read before being set for a processed field, so no carry-over. Not clean: O2, O3, O4, O9, O10.
6. **Multi-crop / multi-device.** Clean: fresh VPD is placed in the measurements before the crop loop; the host gate
   works per slot. Not clean: O3, O15; pest degree-days are accumulated per crop slot, so the same pest on two crops
   of one field has two accumulators (by design, noted only).
7. **Output.** Clean: bundle write and the daily method card. Not clean: O8, O9, O11.

## Not checked

- No live read of any device or bundle; every "occurrence" statement above is from code, not from fleet data.
- O1: the platform semantics of `qty` across several variables was not confirmed with a live read.
- O3, O4, O8, O10, O11, O12, O13, O14: read in code, not reproduced by running the whole kernel.
- The widget bundle was not read, so "what the farmer sees" for O9 and O11 is inferred from the bundle content.
- The full table of default constants (area 4) was not built.
