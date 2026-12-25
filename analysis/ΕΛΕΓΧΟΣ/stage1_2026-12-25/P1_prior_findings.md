# P1 — Consolidated prior findings: what the kernel calculates wrongly, without support, or against measurement

Compiled 2026-12-25, read-only. Kernel checked: `analysis/runPerTich.js`, header `v50.204 · 2026-12-25` (line 8), 22,580 lines.
Sources: the notes directory (index + every calculation note), `reports/*.md`, `analysis/ΕΛΕΓΧΟΣ/*.md` (incl. `stage1_2026-12-25/` appendices F and G), `deploy/DEPLOY_LOG.md`, git log.
Excluded on purpose: organisation, dashboards cosmetics, billing, valves, customers, costs, storage quotas.

## How to read this file

**Status** (kernel v50.204):
- **FIXED (vX)** — the wrong behaviour is gone from the code.
- **PARTLY FIXED** — fixed for some cases; the rest is listed.
- **SHADOW ONLY** — a shadow indicator records an alternative, the farmer card still uses the old rule.
- **STILL PRESENT** — the behaviour is in the code today.
- **CANNOT TELL** — cannot be decided from the repo (live parser, instrument, field truth).

**How the status was verified** (marker after the line numbers):
- **✔** = I opened these lines in this session.
- **(G)** = line numbers come from the independent code check of 25/12 (appendix G, same file version); I did not re-open them.
- **n.r.** = not re-verified in code in this session; status is what the audit reported, at the kernel version of that audit. Treat as "probably still present" unless a later version note says otherwise.

**Strength of evidence**: MEASURED (on our data) · READ (in code, incl. local execution of kernel code on synthetic input) · LITERATURE · SUSPECTED.

**Field labels** (no names): TG = tomato greenhouse · CG = cucumber greenhouse · OF-A = open field A (olive + orange, the third engaged grower; the field record no longer exists on the platform since 24/12) · OF-B = open field with a probe that sits out of the soil · "chestnut fields", "mountain stations" = groups.
Owner rule of 23/12: comparisons of prediction against practice count as evidence only in TG, CG and OF-A.

---

## 0. The short list — STILL PRESENT and best supported

| Rank | Finding | Why it ranks here |
|---|---|---|
| 1 | Irrigation card disagrees with the practice of the engaged growers; in greenhouses it says "not needed" before most irrigations (B1, B2) | MEASURED on 3 fields, months of data; only a shadow indicator exists |
| 2 | The self-learned soil limits (SOILCAL) put the limits further from practice in 3 of 3 fields, engage one-sidedly, and lose their state (B3, B4) | MEASURED + READ; no fix |
| 3 | Insect/mite cards: 0 of 16 clean inspections coincided with "Low"; in greenhouses aphid "High" 45 of 46 days (D1) | MEASURED; windows fixed only the open field |
| 4 | Stress index is zero with wet soil whatever the air dryness (C1) | MEASURED (71 h and 376 h with VPD > 2 kPa and index 0); shadow only |
| 5 | BPI: triangular temperature factors without optimum plateau, multiplied (E1–E4) | READ + executed: 44–64 % "season use" for 8 healthy crops; untouched since 25/9 |
| 6 | Required wet hours W(T) take the rolling 24-h mean temperature, 2.2–2.5 °C warmer than the wet period (D4) | MEASURED on 3 exports, reproduced by second check |
| 7 | Wet-hour counter zeroes on the first unfavourable hour; no multi-day accumulation, no incubation (D5, D6) | READ; stricter than every published rule |
| 8 | Winter irrigation advice on evergreen trees with the probe pinned near the declared wilting point (~190,000 L/day for weeks) (B5) | MEASURED; dormancy rule covers only deciduous crops |
| 9 | Leaf-sensor "disagrees" flag stays on all winter in both greenhouses, sensor is then ignored even when it reads wet; wet threshold 15 % has no support (D8, D9) | MEASURED live (842 of 999 hours) + replay; shadow only |
| 10 | Daily-only state lives 50 h and tick flags are global: soil learning and BPI season totals restart silently (A6, A7) | READ; 27/11 loss observed in all 8 learning fields |
| 11 | 24-h means accepted with 6 samples in 6 h, judged on yesterday's coverage, pass when coverage unknown; VPD and degree-days accept a sample up to 24 h old (A2, A3) | READ + LITERATURE; much looser than any published rule |
| 12 | Water salinity (ECw) is guessed from a quality class in 42 of 43 configured fields and drives the dose through (1 + LR) (B8, B9) | MEASURED (fleet probe 23/9) + READ |

---

## A. Data collection, sampling, aggregation, data gates

| # | What the kernel does → what it affects | Evidence | Status in v50.204 | Strength | Pending decision |
|---|---|---|---|---|---|
| A1 | Hourly indicators use the **last sample** of each variable (24-h `last_item`), not an hourly mean. Exceptions: leaf wetness (hour upper median), light ring, rain. → VPD, favourable-hour test, stress, dose | Mapping 25/12 + measurement on 3 exports (≈4,900 h each): no bias (+0.001 kPa VPD); noise 0.07–0.10 kPa in crop (first reported 0.10–0.15, corrected after removing crop-changeover weeks); 1.5–5 % of hours change side of a threshold. Earlier fleet probe 7/11: RH last−mean median 0.6, p95 4.5; RH ≥ 90 verdict changes in 5 % of hours | STILL PRESENT — VPD 13476–13500 ✔; favourable hour 9289 ✔. Shadow hour packets existed 7–16/11 (`sag_hour_packet`, expired) and the comparison phase ("Phase Γ") was never reported | MEASURED | Proposal Π7 (shadow hourly mean) — owner. The owner believed hourly means of 3 readings were in use (31/10, 7/11) |
| A2 | **No completeness/age rule for VPD and pest degree-days**: a sample up to 24 h old is used as "now". Infection hours do freeze after 90 min | 25/12: 0–1.8 % of hours had an air sample older than 90 min. Age is computed and published each tick (`measurement_age`, `stale_measurement_groups`) but nothing is blocked and no history is kept | STILL PRESENT — VPD no age gate 13467–13501 (G), GDD 13327–13331 (G); age published 15956–16058 (G) | READ + LITERATURE (QARTOD) | Π4 — first measure in the fleet |
| A3 | **24-h mean accepted with n ≥ 6 and span ≥ 6 h**; the coverage it judges is yesterday's diagnostic (up to 26 h old); unknown coverage → accepted; wind mean and light sum have no gate → ET0, BPI, W(T) temperature, soil-borne models | Guideline: daily mean with at most 4 h missing. Off-system test: a strict 24-h rule would reject 0.4–4.5 % of ticks | STILL PRESENT — 15994–15995, `return cov ? cov.ok : true` 16010 ✔; light sum ungated 18823–18828 ✔ | READ + LITERATURE | Π4 |
| A4 | "Daily" quantities are a **rolling 24 h** at tick time, not a calendar day; three "day" definitions coexist for rain (rolling in kernel, UTC in rain analysis, local midnight on station page); year and day-of-year on server local time while day counters use the field time zone | Timezone audit 27/11; appendix G | STILL PRESENT — rolling 24 h 18939 ✔; server time 7938 ✔, 13343 ✔ | READ | "UTC everywhere", step 3 (kernel) deferred by owner ("later"); Π9α server time-zone read check |
| A5 | Multi-instrument fields: same-depth soil probes are **averaged** unless a decision sensor is declared in the form; the merged value keeps the first instrument's timestamp, so an instrument silent for up to 24 h can weigh 50 % → dose, stress | Owner rule 29/10: "the mean of probes never makes sense". Automatic "driest probe" (v50.164) failed the same day: in OF-B it chose a probe out of the soil (θ 8.6–9.2 % flat, EC 19–38 µS/cm) → advice 226,589 L where the previous day said "not needed"; rolled back. Timestamp issue: evaluation 25/9 (Σ7, executed) | PARTLY FIXED — v50.165: declared sensor wins, else average (15712–15759 (G)). Averaging and timestamp merge otherwise STILL PRESENT (merge block 15649 ff. ✔ exists; Σ7 n.r.) | MEASURED (failure) + READ | Any automatic choice needs a per-device health gate first; none designed |
| A6 | **Learned/accumulated state lives 50 h** and is re-emitted only on the daily tick: `soilcal_state`, `bpi_total_*`, `tech_state`, `leaf_disagree_ring`, `soilsat_last_*`. Two consecutive daily ticks without emission → state gone; BPI season restarts at day 1 | Learning (f/n) was lost 24/11–1/12 in all 8 learning fields (measured 23/12). Three candidate causes, none proven: TTL, soil-source flip, the 27/11 change to the diagnostic state | STILL PRESENT — default TTL 14695 ✔; daily-only block 20839 ✔; BPI totals 11701–11719, 11835–11838 (G) | READ; the loss itself MEASURED | Π1 "diagnose first" |
| A7 | **Soil-source change wipes soil learning**: when the declared probe is silent/stale/faulty at the daily tick the source label is empty → learning restarts, and restarts again when the probe returns | Appendix G (A2) | STILL PRESENT — 20846–20850 ✔ | READ | Part of Π1 |
| A8 | **Tick flags are written before fields are processed and are global**: a field that fails on the daily run loses BPI, salinity reference, soil learning, nematodes until next day | Kernel's own note calls it open; position is deliberate (protects accumulators from manual re-runs) | STILL PRESENT — 20397–20406 ✔ | READ | Π21: per-field completion state, not moving the line |
| A9 | Station parser copy returns **negative temperature as text** and dew point `"NaN"`; in the kernel `airTemp + 237.3` then concatenates → VPD NaN with no error; the range gate tests `Number(raw)` but does not convert | Executed 25/9 and again 25/12 on a −5.3 °C frame. Dew point "NaN" also removes the dew rule on frost nights | Kernel side STILL PRESENT — 13477, 13498 ✔; parser `'-' + …` line 450 ✔. Whether the live connector does it: CANNOT TELL (live ≠ repo) | READ (executed) | Π3 read check — first in the owner's queue; winter, mountain stations |
| A10 | Truncated frames are written as zeros or empty values; the instrument fault code is dropped | Executed 25/12: 2-byte soil frame → moisture 0, temperature 0, EC 0. Two stations send a sensor-error frame instead of pressure/wind direction (27/11) | STILL PRESENT in parsers (G). Kernel range gates reject the zeros; export and charts take raw values | READ | Π11 (parsers are shared work; decision pending) |
| A11 | Stuck-value check covers air, soil moisture/temperature, leaf moisture, battery; **not** wind, light, EC, dew point, leaf temperature | Stage 2 row 25, corrected by appendix G | STILL PRESENT — 16369–16380, 16553–16566 (G) | READ | none recorded |
| A12 | Dew point is taken **only from the instrument**; no calculation from T/RH except inside the RH-ceiling correction. Two Magnus formulas exist. Station and canopy dew points are averaged when both exist | Evaluation 25/9 (Σ4 executed: T 10, RH 87 → station "dry", mixed "wet"; Σ13) | STILL PRESENT — `dew_point` read 8988 ✔; `_sagDewPointC` only at 9071 ✔. Σ4 averaging n.r. | READ | Π23 (single definitions) |
| A13 | Covered crop with an **outdoor** station uses outdoor air for VPD, stress, infection hours, degree-days, ET0, and the source card stays green | Evaluation 25/9 (Σ5). Related measurement: the CG air sensor read 10–20 °C above the leaf sensor in July–August → VPD unreliable there | STILL PRESENT for the outdoor-station case — source text 17679–17688 ✔ (green when source is station). Which fields: not established | READ; air-sensor bias MEASURED | none recorded |
| A14 | RH instruments of one model stop at 87–95 % and never show saturation; RH thresholds near saturation were unreachable | Downy mildew had 0 hours in 50 days in TG and CG with 443/591 wet hours (4/11); 420 of 420 hours "Low" while leaf was wet 12–20 h/day (9/11) | FIXED for diseases (v50.176 measured wet leaf overrides RH; v50.177 RH cap 90; v50.190 ceiling correction) — 9296–9297 ✔, 8712–8727 ✔. Correction applied in **one** call site only; VPD, stress, ET0, pest RH use raw RH | MEASURED | Π8: decide ceiling correction together with the leaf threshold |
| A15 | Soil moisture plausibility ceiling 60 % rejected substrates/saturated clay; mineral-soil formulas (Topp, Hilhorst ε0 = 4.1, ECe, FAO-56 limits) applied to coir | Dragino note: coir reads ~25 % where reference is 50 %; EC 261 µS/cm in a 2.5 dS/m solution. Hand meters 4/11: Hilhorst 1.9–4.7× above portable meters | PARTLY FIXED — v50.162 masks moisture/EC in declared substrate and widens the gate; no dose, no ECe, no stress there. Conversion for coir: none | MEASURED (small sample) | Coir numbers (A1 of that plan) and more measurement rounds — owner |
| A16 | Rain: stations with a counter were read as intensity → kernel saw 0 during rain; stations without counter: intensity × 5 min regardless of step (10-min stations = half) | 3/10: bundles inside rain said "dry". Validation against an independent station 2 km away: counter 0.87 of reference, sum of rate ×2.36, old kernel ~0.18. 10/12: two 10-min stations had half the rain | FIXED — counter first (v50.158) 18943–18946 ✔; step factor (v50.197) 18948 ✔. Stations without counter remain an **estimate**; history before 10/12 not rewritten | MEASURED | Π13: inventory of stations without counter; firmware upgrade |
| A17 | Rain "silence = 0": stations that never had a rain source get a weekly total of 0.000 | Rain analysis check 5–7/10 (4 stations) | STILL PRESENT in the rain analysis (not the kernel); fix not ordered | MEASURED | owner order pending since 5/10 |
| A18 | Pressure offset +5.5 hPa in the station parser | Against a reanalysis reference: +4.7 hPa before, −0.8 after | FIXED 10/12 in the live connector (parser line 47–49 ✔). Pressure is not used by VPD or dose | MEASURED | — |
| A19 | Widget period mean = simple mean of up to 500 points; wind averaged as Beaufort classes | Appendix G (widget bundle) | STILL PRESENT (widget, not kernel) | READ | Π12 |
| A20 | Crop-changeover weeks (instruments out of the crop, probe at 0 %, air > 45 °C) are processed as normal data and entered our own statistics | TG 18/6–30/7, CG 11/7–10/9 (+ one probe to 28/9). Two candidate rules (night leaf−air > 3 °C for 3 nights; leaf range < 1/3 of air) gave 0 false alarms on 3 fields | Kernel has "probe out of soil" (16401 ✔), stuck dry, disagreement; **no** "changeover / instruments out of place" state | MEASURED | owner decision pending |

---

## B. Irrigation: start threshold, dose, soil limits

| # | What the kernel does → what it affects | Evidence | Status in v50.204 | Strength | Pending decision |
|---|---|---|---|---|---|
| B1 | Start threshold = FAO-56 RAW point from **table** field capacity / wilting point of the declared texture, compared each hour with the **instantaneous** probe value in absolute % | Diary/probe comparison 23/12: threshold sits −8 to +9 units from where growers irrigate. No published source drives irrigation from an hourly absolute reading with capacitance probes (Thompson 2003) | STILL PRESENT — 8151–8182 ✔ | MEASURED (3 fields) + LITERATURE | Π18 "no change now, judge in the shadow comparisons of January"; reference-reading rule (05:00–07:00) approved 7/11 only as shadow, never reported |
| B2 | Greenhouses irrigated almost daily: card says "not needed" most of the time | TG: card "required" on 4 of 85 irrigation days; CG: 9 of 57, and "not needed" on all 38 irrigation days Nov–Dec; fleet diary: "not needed" before 127 of 149 irrigations. Candidate rule (p75 of last 8 starts): 67/85 and 25/57 | SHADOW ONLY — `zonecard_shadow` since v50.201 (19578–19589 ✔); card unchanged | MEASURED | Comparison due ~6/1/2027, then owner decision |
| B3 | SOILCAL replaces table limits with learned ones **only** when the drained plateau is below the table refill point (one-sided gate) | When it engaged, the threshold fell 5–9 units below practice; TG from 5/12: 23.4 instead of 35.7; CG 20/10–11/11; OF-A 17–23/9 → a missed irrigation on 22/9. "Worse in 3 of 3". Evaluation 25/9 predicted it for CG (Ν8) | STILL PRESENT — 12684–12712 ✔ | MEASURED | Proposal Π2 of 23/12 (fix SOILCAL) "strengthened", not approved |
| B4 | SOILCAL takes daily min/max from **all** probes and compares with the merged value; state loss — see A6/A7 | Evaluation 25/9 (Σ12); loss 24/11–1/12 | STILL PRESENT (Σ12 n.r.; state loss ✔) | READ + MEASURED | Π1 |
| B5 | Evergreen trees in winter: probe just under the declared wilting point pins the advice at the deficit cap | OF-A December: "required" 23 of 23 days (43 of 49 over the winter window), ~180–195 thousand L/day; probe flat at 19.6–19.7 %; it responded to irrigation but not to the rain of 10–12/12; after irrigation it holds ~30–33, so the declared texture is not supported by the data. In season the card was right 6 of 7 | STILL PRESENT — dormancy rule v50.198 lists only deciduous crops, open field (7539–7547 ✔) | MEASURED | Question to the grower was pending; the field record has since been deleted. General winter rule for evergreens (Π4 of 23/12): not approved |
| B6 | Deciduous trees without leaves received daily irrigation alerts in December (stage from degree-days that reset on 1/1) | 39 alerts on chestnut (median ~45,900 L), 29 on olive (olive not covered by the fix) | FIXED for deciduous (v50.198) ✔; olive part → B5 | MEASURED | — |
| B7 | ET0 (rolling 24 h, mean RH, no wind-height conversion, default elevation 100 m) moves the start point: p = base + 0.04·(5 − ETc); size of dose does not use ET0 | Stage 2 said "not in the litres" — corrected: 1 mm/day of ETc moves the trigger by 4 % of available water | STILL PRESENT — 7416–7420 ✔; inputs 7925–7995 (G) | READ + LITERATURE | Π16: no change now; use as comparison quantity |
| B8 | Gross dose = net × **(1 + LR)** / efficiency, LR = ECw/(5·ECe_max − ECw) capped at 1, one formula for every irrigation system (FAO form is ÷(1 − LR)) | 1.15 vs 1.18 at LR 0.15; 1.5 vs 2.0 at LR 0.5 | STILL PRESENT — 8384, 8396, 8413 ✔ | READ; literature check not done | Π20: literature check only |
| B9 | **ECw comes from a declared quality class** when the form has no measured value; missing class → no dose at all even with a valid measured ECw | Fleet probe 23/9: ECw measured in 1 field, assumed in 42, 22 not configured. Sensitive crop with "marginal" class: +79 % dose from the assumption | STILL PRESENT — 8366–8372, 8379–8382 ✔ | MEASURED | Water analyses per field — owner |
| B10 | Soil-sensor EC never enters the dose; lab soil ECe could not change dose either | Note 23/9 | By design; STILL TRUE | READ | — |
| B11 | Root-zone moisture is weighted by **biological** root depth (0.40/0.30/0.20/0.10) while the refill volume uses **wetting** depth | Executed 25/9 (olive, shallow 29 / deep 34 → 0 L while the wetted zone is 93 % depleted) | STILL PRESENT — weights 12003 ✔; interaction n.r. | READ (executed) | agronomist decision, open since 25/9 |
| B12 | Typing error in row spacing pushes fw to its floor 0.05 while the card says "litres not affected" | Executed 25/9: 2,864 L instead of 17,186 L. Form errors found 4/10 (20/50 m instead of cm in 4 fields) | Floor present 7772, 7891 ✔; message n.r. | READ (executed) | form correction — owner |
| B13 | Mixed-crop fields: duration uses the flow of the whole field | Executed 25/9: 0.62 h instead of ~12 h | n.r. (zones phase 1, v50.170, adds per-zone litres in a second bundle; field advice unchanged) | READ | — |
| B14 | The kernel does not read what water was actually applied (controller, meter); "I irrigated" button only records | Evaluation 25/9 (Δ1); 20/12 | STILL PRESENT by design (v50.199 records only) | READ | — |
| B15 | `ks_mm_hr` of the soil profile is declared and never read; texture changes only FC/WP | Note 23/9 | STILL PRESENT — defined 4690 ff. ✔, no reader found | READ | — |

---

## C. Stress index (IPSI), VPD

| # | What the kernel does → what it affects | Evidence | Status in v50.204 | Strength | Pending decision |
|---|---|---|---|---|---|
| C1 | Index = f_M·5·(1 + VPD/2.5)·f_T, with f_M = 0 above the crop lower bound → **wet soil gives 0 whatever the air**, except the heat floor (T > crop max and VPD > 1.8) | 1/9–24/12: TG 71 hours on 23 September days with VPD > 2 and index 0; spring: TG ~70 h, CG 376 h (April–June) | SHADOW ONLY — `dryair_shadow` (v50.203, covered crops) 19699–19711 ✔; formula 13225–13237 ✔, floor 13085–13091 ✔ | MEASURED | Comparison after ≥ 4 warm weeks, then owner decision |
| C2 | Cause label "atmospheric — the air, not the soil" when f_M ≤ 0.5 and VPD > 2.5, although without soil deficit the index is 0 | Executed 25/9 on CG: index 5.31, f_M 0.47 → "the air", while irrigation asked 16,860 L | STILL PRESENT — 13263 ✔, text 11210 ✔ | READ (executed) | open since 25/9 |
| C3 | Index thresholds are inconsistent with the kernel's own FAO Ks: "at the limit, not stressed yet" down to Ks 0.42–0.52; red only at 89–96 % depletion. Ks is computed and unused | Executed 25/9 on 3 crops | STILL PRESENT — Ks computed 7443–7448 ✔, no consumer found by grep | READ (executed) | agronomist decision (index → FAO Ks), open |
| C4 | Heat floor gives index 3–6 with wet soil → "schedule irrigation" while the irrigation card says "not needed"; coherence guard covers only index ≥ 6 | Executed 25/9 (cucumber 33.4 %, 36 °C → 3.44) | Floor present ✔; a coherence rule for wet soil exists at 14441–14450 ✔ — whether it closes the 3–6 band: CANNOT TELL without execution | READ | — |
| C5 | Constants without source: exponent 1.5, 1 + VPD/2.5, cold-soil multipliers | Stage 2 row 30 | STILL PRESENT ✔ | SUSPECTED (own constructions, never validated) | "needs experiment" |
| C6 | Hourly VPD from one instantaneous pair — see A1 | | | | |

---

## D. Diseases and pests

| # | What the kernel does → what it affects | Evidence | Status in v50.204 | Strength | Pending decision |
|---|---|---|---|---|---|
| D1 | Insects/mites: degree-days from 1 January with climatological seed; after the last milestone "full activity of generations" whenever temperature fits; no generation counter, no host stage | 6/11: 93 of 110 "High" cards were insects. After calendar windows (v50.184): 93 → 31; open-field olive enemies 0 days. Diary check 23/12: **0 of 16** clean inspections fell on "Low"; greenhouses: aphid "High" 45 of 46 days | PARTLY FIXED — windows for 22 pests 13814 ✔; six greenhouse pests are **exempt** from the window in covered crops 13854–13858 ✔, so the greenhouse behaviour is unchanged; phenology function 10427 ff. ✔ | MEASURED | Proposals of 23/12 (Π5–Π7 range) not approved; trap counts not used |
| D2 | A clean inspection does not lower the level (by design, v50.49) | 15 of 22 clean inspections were back at High/Severe within 3 days; one clean olive inspection followed two weeks of daily severe alerts | STILL PRESENT — 20993, 21431 ✔ | MEASURED | owner decision pending |
| D3 | Olive-fly targets used with hourly accumulation and horizontal cut-off; biofix 1 January; year on server time; no fruit-receptivity gate | Source of the targets never read in full; station siting bias 0.4 °C ≈ 72 degree-days in 180 days | Summer heat arrest > 31 °C added (v50.184) 13856 ✔; method question STILL OPEN — 13369–13414 ✔ | LITERATURE / SUSPECTED | Π14 read the source |
| D4 | Required wet hours W(T) use the **rolling 24-h mean air temperature at evaluation time** (falls back silently to the instantaneous value); only 5 pathogens have a table, the rest a fixed duration over the whole temperature range | 24-h mean is 2.2–2.5 °C (median) warmer than the wet period, p95 4.5–6.0 °C, on all 3 exports; opposite sign in 5–21 % of periods. Effect is targeted: grey mould in CG "Severe" 30 → 19 periods; late blight in TG 62 → 66 (more). Models require wet-period temperature (Magarey 2005) | STILL PRESENT — 10773–10774 ✔; table 10586–10592 ✔; fixed duration with jump 0.5 → 1.0 for the others 10780–10782 ✔ | MEASURED + LITERATURE | Π5 (shadow first) |
| D5 | Wet-hour counter is zeroed by **one** unfavourable hour (also by temperature out of band); a daily maximum keeps the episode until the daily tick | Stricter than any published dry-interruption limit (1 h to 24 h). 6/11: tolerance of one dry hour changes only 0–3 nights in 15; 25/12: 1-hour merge neutral in greenhouses; open-field result not robust (1 → 2 events, tick-minute dependent) | STILL PRESENT — 9334–9337 ✔ | READ + LITERATURE; effect measured small | Π6 (shadow counter with one-hour tolerance) |
| D6 | No multi-day accumulator, no incubation period; powdery mildews have no index of the Gubler–Thomas type and count any hour with T and RH in band | 25/9 executed: a normal July day gives powdery "Severe", 7 of 7 days. After v50.175/v50.184 powdery and grey mould mentions in alerts fell to 0 in December (winter) | PARTLY FIXED — graded classes and "High — inspect" for 5 downy mildews, grey mould, powdery; structure (no accumulator/incubation) STILL PRESENT. Summer behaviour of powdery not re-measured | READ; winter drop MEASURED | steps 5–6 of the 6/11 plan (TOMCAST / Gubler–Thomas, verification loop) not started |
| D7 | Susceptibility multiplier from the stress index (up to ×3.95) applied to all leaf fungi | 6/11: with index 5 only 56 % of the hours were enough for "Severe"; literature says stress reduces biotrophs | FIXED (v50.184) — `_hsForModel = 1` 10985 ✔ | READ + LITERATURE | — |
| D8 | Leaf wet threshold: sensor > 15 % = wet, ≥ 50 % = high, same for every crop and site | 25/12: reading distribution has no gap at 15. Nights with ≥ 6 wet hours at 5/10/15/20 %: TG 108/90/75/70, CG 81/58/40/23. In the open field 5–15 % readings already coincide with air within 0.4 °C of dew point; in CG the literature dew-point depression of 2.3–2.5 °C corresponds to 8–13 %. Replay through the kernel: no difference in the open field; CG downy "Severe" nights 56 → 62 → 80 at 15/10/5. No ground truth (nobody observed the leaf); 0 "found disease" records | SHADOW ONLY — `leaf_band_shadow` (v50.204) 8629–8640 ✔; decision rule 8885–8888 ✔ | MEASURED (sensitivity), no validation | owner decision; candidate 10 % for greenhouses |
| D9 | When `leaf_sensor_disagrees` or stuck-dry is active the sensor is passed as **null**: its dry reading no longer vetoes, but its wet reading is ignored too | Live check CG 13/11–25/12: flag active 842 of 999 hours (continuously from 1/12); only 7 hours with a wet reading (15.1–17.4 %) were judged dry, the other 80 were caught by the air estimate. 95 % of the disagreement hours come from RH below the ceiling: the ceiling correction makes raw RH ≥ ceiling − 5.3 count as ≥ 90. In CG the sensor looks healthy (median 11 % in those hours) | STILL PRESENT — 9081–9083 ✔; ceiling map 8719–8727 ✔. Shadow ring (reading > 10 % not counted as dry) inside v50.204 | MEASURED | owner decision |
| D10 | Dew rule from measured leaf temperature (leaf ≤ dew point + 0.5) precedes the dry-sensor branch; its sensitivity depends on the hygrometer model | 6/11: with full-range hygrometers the rule fired 114–164 h in 14 days and the leaf sensor agreed in 15–35 % of them; nights ≥ 6 h: 1 by sensor vs 13 with dew (one open field), 2 vs 9 (another). With ceiling-limited hygrometers it never fired before v50.190 | STILL PRESENT — branch order 8890–8898 ✔ | MEASURED | part of the leaf-threshold decision |
| D11 | Wet hour was decided by one sample (v50.181), then "any sample" (v50.189, +23 % wet hours, against the decision of 7/11), now by the upper median = at least half the samples | Stage 2: equals the most documented practice. With packet loss it degrades to "one sample decides": 8.7 % of CG wet hours | FIXED (v50.194) — 18181–18184 ✔; residual Π22 | MEASURED | Π22 (count single-sample hours in the shadow indicator) |
| D12 | Three wet-hour definitions in one system (hour upper median for the verdict; last sample > 15 for a diagnostic day counter; hour maximum for "wetting event"); `leaf_wetness_weight` is written and never read | Appendix G; 25/12 | STILL PRESENT — 9238 ✔ (only listed again at 11232) | READ | Π8 |
| D13 | RH minimum was AND-ed with measured leaf wetness; an hour of rain with RH < 90 zeroed the counter | 4/11, 6/11 (Ν3) | FIXED (v50.176, v50.182) — 9297 ✔ | MEASURED | — |
| D14 | Spray protection: "spray again" at 53 % of the declared protection (day 3.7 of 7) | 25/9 executed; 6/11 | FIXED (v50.184) — 13924–13929 ✔. Residual: spray age uses `Date.now()` (10377, 10391 ✔), which only matters in replays | READ | — |
| D15 | Root/bark diseases ran in the leaf engine with "Severe — spray" (7 pathogens, 12 chestnut fields); seasonal diseases without calendar | 4/11 | FIXED (v50.178–v50.180). Remaining: 9 seasonal diseases still without calendar window (note of 4–6/11) — n.r. | MEASURED | calendar for the remaining seasonal diseases |
| D16 | Literature values off: early blight Tmin 24 (lit. 13), powdery max RH never read as a gate, grey-mould host list without cucumber | 4–6/11 | FIXED (v50.179, v50.181). `optimalHumidity.max` is still not read anywhere (grep: 0 uses ✔) — by decision ("not a gate") | LITERATURE | — |
| D17 | Risk push alert rewritten whenever the set of severe pathogens changed (up to 7 a day) | 20/12: 1,678 alerts in 70 days, none delivered to a farmer | FIXED (v50.198, once per episode); delivery is outside this list | MEASURED | — |
| D18 | Soil-borne models read the **24-h mean** soil moisture first, the live value second (the reverse of dose/stress) → mixed time bases | Appendix G | STILL PRESENT — 9672–9680 (G) | READ | — |
| D19 | Sclerotinia canopy term is an instantaneous RH ≥ 85, not a duration | 25/9 (under check); 20/12: 37 alerts in CG with no farmer action | n.r. | SUSPECTED + one MEASURED count | — |
| D20 | Nematode card never reaches the main card (no level metadata); bacterial model treats every frost as a wound for 180 days | 25/9 (Π3, Π16) | n.r. | READ | — |
| D21 | Without a leaf sensor in a greenhouse, RH ≥ 90 counts as wet leaf every night; pest degree-days are seeded from outdoor climate normals | 25/9 (Π7). Literature 25/12: air as substitute is wrong about 1 hour in 3 in a greenhouse; our ROC: CG AUC 0.78 (best raw threshold 86.5 %), TG 0.66 | STILL PRESENT — RH branch 8902 ✔; seed 13403 ✔ | READ + MEASURED (ROC) | — |

---

## E. BPI (productivity index)

| # | What the kernel does | Evidence | Status in v50.204 | Strength | Pending decision |
|---|---|---|---|---|---|
| E1 | Air-temperature factor is a **triangle** (min → peak → max) with 0.01 at both ends; `optimal_temp_range` min/max are limits of the optimum but are used as zero-growth limits of the daily mean; three factors are multiplied | Executed 25/9 with perfect water and normal local weather: season use 44 % olive, 45 % orange, 48 % tomato, 61 % cucumber, 64 % vine → all get "Significant deviation… check irrigation and nutrition" | STILL PRESENT — 6687–6694 ✔, 11584 ✔, product 11603 ✔, message 14125–14126 ✔ | READ (executed) | agronomist: trapezoids with plateau — open since 25/9 |
| E2 | Soil-temperature factor is also a triangle with Topt = peak − 3 | CG soil 27.3 °C → 0.69 "warm soil"; literature plateau for cucumber ~20–27 °C | STILL PRESENT — 11596–11599 ✔ | READ + LITERATURE | owner: "I do not know what is right" (24/9) — needs documentation |
| E3 | Direction of the text: everything between the midpoint (min+peak)/2 and max is called "slightly high temperature", including temperatures below the optimum | 25/9: vine at 18 °C → "near upper limit"; olive 20 °C → "slightly high" | STILL PRESENT — 11651–11678 ✔ | READ (executed) | — |
| E4 | "Check nutrition" although no nutrition model exists (`nutrient_demand_curves` unread) | 25/9 | STILL PRESENT — 359 ✔ (kernel's own comment), 14126 ✔ | READ | "remove the nutrition sentence" — open |
| E5 | Light = sum of raw lux samples of 24 h (depends on reporting rate); fallback chain can feed three different magnitudes into one season total; the time-weighted DLI exists in the kernel and is not used here | Known since 18/9 (K17). Rate change on 23/12 (two stations 10 → 5 min). Corrected reading: it does **not** change the daily efficiency %, it changes the raw BPI number and the weight of days in the season ratio | STILL PRESENT — 11457–11470 ✔, 11526 ✔, 11569 ✔, sum read 18823–18828 ✔ | READ (never measured on our data) | Π2 read check on the two stations |
| E6 | Season totals expire after 50 h → season restarts at day 1 after two non-computable days | see A6 | STILL PRESENT | READ | Π1 |
| E7 | Climate table for the southern zone is 0.9–2.8 °C colder than the national normals of the nearest city → seeds under-estimate, a normal year looks ~35 days "ahead" from 1/1/2027 | 25/9 executed (annual GDD10 2,603 vs 3,220) | Table unchanged — 5486–5489 ✔; comparison with normals n.r. | READ; size in fleet not measured | decision was wanted "before 1/1/2027" |
| E8 | Forecast heat alert compares the **hourly** forecast maximum with the crop's optimum maximum | 25/9: red "heatwave" at 33 °C for two crops | STILL PRESENT — 17304 ✔ | READ | — |

---

## F. Salinity / EC

| # | What the kernel does | Evidence | Status in v50.204 | Strength | Pending decision |
|---|---|---|---|---|---|
| F1 | Pore-water EC by Hilhorst with ε0 = 4.1 for every soil; valid above 15 % moisture (literature 20–25 % or half of field capacity); no validation on these probes | Review 23/10: uncertainty of ECe ±25–40 % at θ ≈ 0.30, ±55–85 % at θ ≈ 0.15; no manufacturer lights red from an uncalibrated sensor against a crop limit. Hand meters 4/11 disagree with each other (5.5 vs 3.2) | STILL PRESENT — 12188, 12195 ✔ | LITERATURE + small MEASURED | Parked by the owner 23/10 ("keep for later"); Π24 off-system test of 20 % / 22 % |
| F2 | Daily salinity verdict = the **driest** hourly-tick sample of the day (the least reliable region of the formula), worst depth | Alternative reference tested 25/12: not more stable (open field p90 7.5 % vs 23.1 %) — only stability was tested, not accuracy | STILL PRESENT — 12265–12311 (G), worst depth 20733 ✔ | LITERATURE vs MEASURED (stability) | Π17 no change; do not re-propose the alternative |
| F3 | Temperature compensation 2 %/°C applied to every probe; possible double compensation if the probe already compensates | 25/9 executed: same EC → ECe 3.13 at 10 °C, 2.04 at 25 °C. Statistical classification failed: reproducible in 1 of 47 channels | CANNOT TELL — kernel unchanged (12186 ✔); needs bucket test or Modbus read | SUSPECTED | bucket test (deadline "before soil < 20 °C" has passed) |
| F4 | Red "salt accumulation" is practically unreachable: the plausibility guard (0.7× to 2× of declarations) catches first | 23/10 "confirmed" | Structure still there — guard branch 12382–12386 ✔ before ratio ≥ 2 → red 12396 ✔ | READ | parked with F1 |
| F5 | ×2.5 fallback for ECe when the chain gave null (always for sands) | 25/9 (Ν9) | FIXED (v50.174, 4/11) — 20731 ✔, 12379 ✔ | READ | — |
| F6 | Crop tolerance limits outside Maas–Hoffman for some crops; olive corrected 4.7 → 2.7 (v50.140), olive 2.7 vs 4 and orange 1.7 vs 1.3 still for decision | 25/9 (Ν13), 23/10 | olive 2.7 at 371 ✔; others n.r. | LITERATURE | agronomist |
| F7 | Substrate trend check reads port 1 only and a 24-h mean; raw EC25 moves > 10 % from moisture alone | 4/11: index EC25/θ² ranged 2–10 % in calm periods vs 7–22 % for raw EC25 (22 hours, one episode) | n.r. | MEASURED (one episode) | more measurement rounds; exponent is a new constant |
| F8 | Salinity below ~2,000 µS/cm is probably inside instrument error (EC accuracy 2 % FS) | Instrument registry 9/11 | no code change | SUSPECTED | agronomic decision |

---

## G. Contradictions between notes — which one holds

| Topic | Earlier statement | What holds (latest) |
|---|---|---|
| Wet-hour rule | 7/11 approved "≥ half the samples"; v50.189 (9/11) switched on "any sample" | v50.194: upper median = at least half (code ✔). |
| Leaf threshold in greenhouses | 25/12 morning: "only the sensor decides", "0 wet nights in TG" | Wrong for the live kernel: ceiling correction + disagreement flag make the air decide (raw RH ≥ ~85–87 %). Corrected the same day. |
| CG leaf sensor after 3/11 | 6/11 morning: sensor under suspicion | Not a fault: earlier wettings were abrupt events at RH 75–81 % (water that fell), nights after 5/11 really dry. |
| Disease audit 6/11 | "alerts never expire", "fraction of wet samples", greenhouse rule 2.7 °C as constant, HS reduced for biotrophs | Verification of the same day supersedes: cases close 7 days after last "High" (13525 ✔); majority rule; 2.7 °C withdrawn; HS neutral for all. |
| Soil-learning loss | Stage 3: "an outage > 50 h erases the learning" | Two missed daily ticks for that field, **or** a soil-source change; real cause of 27/11 undetermined. |
| BPI light | Stage 2: "clear error of magnitude, sum doubled" | Affects raw BPI and day-weighting of the season ratio, not the efficiency %; never measured. |
| ET0 and litres | Stage 2/3: "ET0 does not enter the litres" | It moves the start point, not the size of the dose. |
| Last-sample noise | 0.10–0.15 kPa | 0.07–0.10 kPa once changeover weeks are excluded. |
| W(T) temperature | Stage 2: "most important disease deviation, all fungi" | Targeted: one material effect (grey mould in CG), one opposite (late blight in TG); 5 pathogens only. |
| Hourly rain of the old version | 27/11: "= 0, invalid in stations without counter" | Wrong; 15 of 16 stations matched the raw sums. |
| Rain rate "×6 per 10 min" | hypothesis | Rejected; the counter is the truth (0.87 of an independent station). |
| Irrigation diagnosis 24/9 in CG | "water does not reach the root" | Plants were fine; the shallow probe stopped seeing irrigation; the pulse register is not a water meter. |
| Stress index input | 24/9 inventory: 24-h mean of the deep probe | Live value first, 24-h mean only as fallback (stress/dose); soil-borne models the reverse. |
| "Unknown" instead of "Low" without soil data | proposed 23/12 | Closed without change: the card already says "not available". |
| Probes | Owner rule: never average | Code averages unless a sensor is declared (A5): rule only partly implemented. |
| Chestnut fields | "no soil sensor" (owner, 4/11) | 10 of 11 have soil temperature; the soil-borne model runs. |

---

## H. Limits of this compilation

- Items marked **n.r.** were not re-opened in the code; most come from the 25/9 evaluation (kernel v50.156) and may have changed without a note.
- The 2 MB agronomic specification (`reports/…SAG_2026-10-26.md`) and the 119 KB sampling literature report were not read in full; they are specification and literature, not audits of the kernel.
- I ran no kernel code and read nothing from the live platform; "FIXED" means the code path is gone from the repo file, which the notes say is the deployed v50.204 (sha recorded in the deploy log), not that I saw live output.
- Live parsers are not in the repo in their running form; every parser status is for the repo copy.
- Counts quoted from audits were not recomputed here, except where appendix F states they were reproduced (Stage 2/3 numbers: all reproduced).
