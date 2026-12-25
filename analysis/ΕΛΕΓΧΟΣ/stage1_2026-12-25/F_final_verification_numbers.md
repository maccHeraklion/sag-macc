# V1 — Numbers, script logic and cross-report consistency (Stages 1–3, 25/12/2026)

Read-only verification. Nothing in the repo or in TagoIO was changed. Only aggregates are shown; no names, no raw rows.
Files: G1 = tomato greenhouse (…a67124), G2 = cucumber greenhouse (…afec9f), OF = open field.
Method: (a) both scripts re-run unchanged on the three exports; (b) an independent re-implementation with switches
(`…/scratchpad/final_verify/code/t2.py`) that first reproduced every baseline number and was then used for the tests below;
(c) kernel `analysis/runPerTich.js` read at the relevant lines to check that the scripts copy the kernel rule.

Labels: **CONFIRMED** = reproduced by a test here. **SUSPECTED** = follows from reading, not tested or not testable from the exports.

---

## 1. Reproduction of the reported numbers

**Result: no mismatch.** Every figure in the Stage 2 measurement table (17 rows × 3 sites), the Stage 2 note and in-text
figures, and Stage 3 tables A–E was reproduced by the unchanged scripts, to the rounding shown in the reports.

| Checked | Items | Mismatches |
|---|---|---|
| Stage 2 table "Μετρήσεις στα δεδομένα μας" | 17 rows × 3 sites (about 75 numbers) | 0 |
| Stage 2 in-text figures (rows 1, 2, 4, 5, 6, 7, 11, 13, 20, 27; "+5 έως +32 %", "2 %", "0 έως 1,8 %", "13–19 %", "3 % RH ≈ 0,13 kPa") | 14 | 0 |
| Stage 3 table A (5 rows), B (3), Γ (3, incl. percentages of 4,911 ticks), Δ (3), Ε (3) | about 60 numbers | 0 |
| Stage 3 figures quoted in proposals Π4, Π5, Π6, Π7, Π15 | 7 | 0 |

Kernel copies checked and found identical: W(T) table and end-clamping (`runPerTich.js` 10586–10603), classes ≥1× / ≥1.5×
(10776–10778), leaf rule 65 min / ≤10 samples / upper median / `> 15` (18164–18183, 8624), pore-water chain
(EC25 2 %/°C, Topp, Hilhorst ε0 = 4.1, validity > 15 %, dead-instrument 30 µS/cm; 12186–12243). Timestamps: 0 rows failed
parsing in any block; all blocks sorted; export column is UTC and is parsed as UTC.

Minor presentation differences (not errors):

| # | Finding | Label · severity |
|---|---|---|
| 1.1 | "Full hours" is 82.5 / 39.5 / 74.1 % in Stage 2 and 82.6 / 39.5 / 74.4 % in Stage 3 Δ. Cause: Stage 3 drops the first day and counts ≥ 6 samples, Stage 2 counts exactly 6 over all ticks. Same quantity, two definitions, not explained. | CONFIRMED · low |
| 1.2 | Stage 2 says leaf and soil were sent every 20 min. In OF the leaf sensor's median step is 10 min (27,280 samples). The OF leaf figures therefore rest on 6–7 samples per hour, not 3. | CONFIRMED · low |
| 1.3 | Stage 2 row 7 says the 24 h mean is warmer "έως 6 °C". 5.7 / 6.0 / 4.5 are 95th percentiles, not maxima. | CONFIRMED · low |

---

## 2. Script logic — suspected errors and their measured effect

| # | Issue | Test | Effect on a reported number | Label · severity |
|---|---|---|---|---|
| 2.1 | **Crop-changeover periods are included in the greenhouse statistics.** In both greenhouse exports the shallow soil probe reads 0 % continuously for weeks (G1: 975 + 2,200 samples in June–July; G2: 1,380 + 2,026 + 679 in July–September) and air temperature exceeds 45 °C in 12–31 % of the samples of those months. These match the changeover windows already recorded in the project's own notes (instruments out of the crop, 18/6–30/7 and 11/7–28/9). Neither script nor report excludes or mentions them. | Re-ran with those windows removed | **VPD noise roughly halves.** G1: mean abs. 0.135 → 0.073 kPa, p95 0.635 → 0.272, hours > 0.2 kPa 17.6 → 9.3 %. G2: 0.153 → 0.075, 0.655 → 0.321, 23.3 → 12.0 %, threshold 1.8 kPa crossings 2.25 → 1.26 %. Temperature mean abs. 0.65 → 0.55 and 0.70 → 0.58 °C. Wet hours, wet periods, W(T) counts (Stage 3 A, B) and day-to-day salinity change are essentially unchanged (all wet hours fall outside the windows; salinity already dropped the zeros). | CONFIRMED · **high** for Stage 2 rows 1 and 4 and the sentence "θόρυβος όσο η αβεβαιότητα οργάνου (0,10–0,15 kPa)": in-crop it is 0.07–0.10. The qualitative conclusion (noise, no bias) stands. |
| 2.2 | **Open-field olive leaf spot counts are not robust to the tick minute.** The scripts assume the kernel runs at :22; Stage 1 does not establish the minute (project notes say :21). | Re-ran with tick 21, 0, 40 | OF periods 35 → 33 / 27 / 30. Reaching W(T) today: 1 → 2 / 1 / 1. With merge + wet-period T: 3 → 3 / 1 / 2. At tick 0 the reported "1 → 3" becomes "1 → 1". Everything else is stable: VPD/T statistics change in the third digit; G2 botrytis "Severe" stays 30–31 → 19–20; wet-period temperature gap stays 2.0–2.5 °C. | CONFIRMED · medium (affects Stage 3 B/Π6 only) |
| 2.3 | Stage 3 "1 → 3" for olive leaf spot mixes two changes. Merge alone (today's 24 h temperature) gives 1 → 2; 3 needs merge **and** wet-period temperature. Table B and Π6 present it as the effect of merging. | Script's own output line "T 24ώρου, ένωση 1 ώρας" | 1 → 2, not 1 → 3, for Π6 alone | CONFIRMED · medium |
| 2.4 | Stage 3 `episodes()`: an hour with no leaf sample is skipped (`continue`), so a wet period continues across a data gap of any length. Stage 2 breaks the period at such hours — the two scripts differ. | Treated missing hours as a break | G1: 120 → 121 periods, no count changes. G2: 62 → 64 periods; downy 42·40 → 43·41, with wet-period T 42·37 → 43·38; botrytis 36·30 → 37·29 and 34·**19** → 35·**18**. OF: no change (no missing hours). | CONFIRMED · low |
| 2.5 | Stage 2 "rolling 24 h mean − previous calendar day" is averaged over all 24 ticks of the day, so it mostly measures how far the window has slid into the next day, not a method error. | Restricted to ticks in local hour 00 | 0.70 / 0.77 / 0.97 °C over all ticks; **0.07 / 0.08 / 0.12 °C** at the midnight tick. Row 11's "απέχει 0,7–1,0 °C" is true as an all-day average but the two windows coincide at midnight; fixed UTC+2 is also used in summer. | CONFIRMED · low |
| 2.6 | Degree-days +4.3 % in OF. Checked the report's explanation. | Split by hours with/without samples | Confirmed: 99 empty hours (2.0 %) carry 96.1 of the 97.6 degree-day difference; on hours with samples the difference is +0.07 %. New detail: the held temperature in the empty hours averages 33.9 °C against an all-hours mean of 21.2 °C, i.e. the gaps fall in the hottest hours, so part of the credit is plausible heat, not pure over-crediting. | CONFIRMED · low (report already marks it ΥΠΟ ΕΛΕΓΧΟ) |
| 2.7 | "Upper median" ≡ "at least half the samples" is an algebraic identity (the kernel comment says so too). The equal counts 1,430 / 642 / 109 are therefore not an empirical finding. | Read of both formulas | No number changes; wording only (see 4.2) | CONFIRMED · low |
| 2.8 | With packet loss the rule degrades to "any sample": when only 1–2 samples arrive, one wet sample makes the hour wet. | Counted | G2: 56 of 642 wet hours (8.7 %) decided by a single wet sample; G1: 9 of 1,430; OF: 0. Stage 2 row 5 "Συμφωνεί" does not mention this dependence on reception. | CONFIRMED · low–medium |
| 2.9 | "Wet time = samples × step" counts lost packets as dry. In G2 (20–25 % of hours with ≤ 2 leaf samples) the 550 h is biased low. | By reasoning from the sample-count histogram | Not quantified; no conclusion in the reports depends on it | SUSPECTED · low |
| 2.10 | Stage 3 Ε measures only day-to-day jitter, which says nothing about accuracy at low moisture (the actual Stage 2 objection, row 22). Tested whether the "worse in OF" result is an artefact of comparing different day sets. | Same consecutive day pairs for both rules; plus morning median with today's > 15 % limit | Not an artefact: on common pairs OF p90 is 7.5 % (today) vs 23.1 % (alternative); with the 15 % limit the morning median still gives 18.7 %. Greenhouses: equal medians, alternative p90 slightly lower. "Not better on stability" holds; "the deviation does not justify a change" is only shown for stability. | CONFIRMED (stability) · medium (scope of conclusion) |
| 2.11 | Stage 3 Ε applies the mineral-soil chain (Topp, ε0 = 4.1) to both greenhouses without checking the growing medium. The kernel itself states (line 5119) that these formulas are invalid in substrate. If either greenhouse is on substrate, its row in table Ε is not meaningful. | Not testable from the exports | Unknown | SUSPECTED · medium |
| 2.12 | G2 has two soil probes; the scripts silently use only the one with more rows, and only the shallow channel. The kernel uses the declared sensor or the average. | Block inventory | Soil and salinity rows for G2 describe one probe | CONFIRMED · low |
| 2.13 | Stage 3 W(T) test compares the running wet-hour count with the temperature at that hour; the kernel compares the stored daily maximum counter with the 24 h mean of the current tick (10760–10778). Together with the declared simplification (no temperature band, season, rain, spray) the counts are indicative only. | Code reading | Not quantified | SUSPECTED · low (report declares the simplification) |
| 2.14 | Stage 3 "strict" 24 h rule counts an hour as covered with a single sample, and the salinity "day" is UTC with all samples, whereas the kernel uses hourly last samples on a Greek-time day. | Code reading | Small | SUSPECTED · low |

Checked and found correct: UTC parsing; tick generation; window boundaries are (t − 60 min, t], no off-by-one; `None`
values never enter a mean; W(T) interpolation and clamping; 1.5× class; EC units (µS/cm → dS/m) and the order of the 25 °C
correction (commutative with Hilhorst); percentile helper; leaf duplicate-timestamp rows carry no values and are dropped.

---

## 3. Consistency across the three reports

| # | Finding | Label · severity |
|---|---|---|
| 3.1 | **BPI light: confidence differs between stages.** Stage 2 lists "το φως του δείκτη παραγωγικότητας εξαρτάται από τον ρυθμό αποστολής" under documented conclusions, calls it "σαφές σφάλμα μεγέθους" and ranks it 2nd, while the same row says "Δεν μετρήθηκε". Stage 3 Π2 correctly says "πρώτα μέτρηση… αν επιβεβαιωθεί". Stage 1 also notes that the forecast feeds the BPI light estimate, which neither later stage takes into account. | CONFIRMED · medium |
| 3.2 | **W(T) temperature: ranking vs measured effect.** Stage 2 ranks it the most important disease deviation "that touches all fungi with a W(T) table". Stage 3 A shows ±0–4 periods for the downy mildews and late blight, no change for olive leaf spot, and one material effect (botrytis in G2, 30 → 19). Stage 3 says "targeted, not general" but Stage 2's ranking was not revised. | CONFIRMED · medium |
| 3.3 | **Direction of the W(T) error.** Stage 2 states as an assumption that risk is over-estimated below the optimum. Stage 3 A shows late blight in G1 moving the other way (71·62 → 74·66, more periods reach the limit with the wet-period temperature). Π5's stated benefit ("fewer exaggerated botrytis alerts") covers one case; the opposite case is not mentioned as a possible increase in alerts. | CONFIRMED · medium |
| 3.4 | Stage 2 row 22 judges two things as deviating: the 15 % validity limit and the choice of the driest sample. Stage 3 tests only the second (stability) and closes both with Π17 "no change". The 15 % vs 20–25 % limit gets no test and no proposal. | CONFIRMED · medium |
| 3.5 | Stage 1 questions handed to Stage 2 that were never answered: (a) "one measurement = full hour" in the server's hourly means; (b) rolling 24 h vs calendar day for BPI; (c) a single definition of "night" (three definitions) and of "silent instrument" (nine thresholds) — Stage 2 mentions "σιωπηλού" in its ranking but has no table row, Stage 3 has no proposal; (d) last sample vs hour statistic for the stress index and for hourly salinity (only the soil-moisture input was measured). | CONFIRMED · medium |
| 3.6 | Stage 1 "needs live check" items with no follow-up in Stage 3: missing decoder code for four instrument types; instantaneous vs internally averaged readings (kept only as an assumption in Stage 2); current widget settings; which parser runs on shallow/deep probes; actual rate and retention per instrument; Milesight collection vs reporting interval. Covered: items 1 (Π3), 4 (Π13), 8 (Π9α). The list is also numbered 1–5, 8, 9, 6, 7. | CONFIRMED · low |
| 3.7 | Stage 1 findings with no Stage 2 judgement and no proposal: two different Magnus formulas for dew point; rain intensity always "× 12" regardless of station step; conductivity used for nematodes without temperature compensation; +0.01 °C soil-temperature parser error below zero; single-channel probes get no 24 h mean; widget drops zero values and its down-sampling loses peaks. | CONFIRMED · low |
| 3.8 | Proposals resting on Stage 1 only (no Stage 2 row): Π1 (learned soil state lives 50 h — supported by Stage 1 appendix D, but not among the eight points re-read by the author; its link to the 27/11 loss is marked ΥΠΟ ΕΛΕΓΧΟ yet it is priority 1 and the only proposed code change in step 2), Π3, Π10, and the server-time part of Π9. Acceptable, but they should be labelled as mapping findings rather than verified deviations. | CONFIRMED · low |
| 3.9 | Stage 2 row 10 quotes best RH thresholds 79.5 % and 86.5 % "measured 25/12 (separate work)". Not reproducible from the two scripts or the three reports. | CONFIRMED · low |
| 3.10 | The tick minute (:22) used by both scripts is not established anywhere in Stage 1, which lists run frequency as ΥΠΟ ΕΛΕΓΧΟ. | CONFIRMED · low (see 2.2 for effect) |

No number quoted in more than one report was found to differ, apart from 1.1.

---

## 4. Overstated wording

| # | Claim | Why it is overstated | Severity |
|---|---|---|---|
| 4.1 | Stage 2 heading "Μετρήσεις στα δεδομένα μας (ΕΠΙΒΕΒΑΙΩΜΕΝΟ)" and "θόρυβος 0,10–0,15 kPa, όσο η αβεβαιότητα οργάνου" | Greenhouse values include weeks with no crop and instruments out of place; in-crop the figure is 0.07–0.08 kPa (2.1). | high |
| 4.2 | Stage 2 row 5 / documented list: "ο κανόνας μας ταυτίζεται ώρα προς ώρα με το «τα μισά δείγματα»" presented as a data result | Identity by construction (2.7); and under packet loss it becomes "any sample" in 8.7 % of G2's wet hours (2.8). | low |
| 4.3 | Stage 2 row 7: "συστηματικό, ίδιο πρόσημο και στους τρεις αγρούς" | True for the median. Share of wet periods with the opposite sign: G1 21 %, G2 5 %, OF 7 % (G1 p5 = −5.4 °C). OF rests on 15 periods. | low–medium |
| 4.4 | Stage 3 heading "Τι έδειξαν οι συγκριτικές δοκιμές (ΕΠΙΒΕΒΑΙΩΜΕΝΟ)" covering table B/Π6 "κυκλοκόνιο 1 → 3" | 1, 2 or 3 events out of ~30 periods, changes with tick minute and mixes two rule changes (2.2, 2.3). The text below the table does say ΥΠΟ ΕΛΕΓΧΟ; Π6's "fewer missed infections in the open field" does not. | medium |
| 4.5 | Stage 3 Ε: "το εναλλακτικό δεν είναι καλύτερο… δεν δικαιολογεί αλλαγή" | Shown only for day-to-day stability; accuracy at low moisture and validity in substrate were not tested (2.10, 2.11). | medium |
| 4.6 | Stage 3 Δ: "εύρημα ραδιοκάλυψης, όχι υπολογισμού" for G2 | Packet loss is measured; the cause (radio coverage vs instrument, gateway, changeover period) is inferred. | low |
| 4.7 | Stage 2 documented list: "Το φως του δείκτη παραγωγικότητας εξαρτάται από τον ρυθμό αποστολής" | Code reading only, not measured (3.1). | medium |
| 4.8 | Stage 2 limits: "ο θόρυβος… θα είναι τώρα μικρότερος" after the change to a 20-min step | Untested prediction, stated as fact. | low |
| 4.9 | Stage 3 Π5: 30 → 19 "Severe" periods as the main benefit | One site, one pathogen, six months, leaf sensor only; 29 → 18 with the gap handling fixed (2.4). Robust to tick minute. Wording "αν επιβεβαιωθεί" is appropriate. | low |

---

## 5. What stands after this check

- All reported numbers are reproducible from the scripts.
- Last sample vs hour mean: no bias (confirmed at four tick minutes); noise is about half the reported size once the no-crop weeks are removed from the greenhouses.
- Wet-period temperature is about 2.2–2.5 °C below the 24 h mean (median; stable across tick minutes and unaffected by the changeover windows).
- G2 botrytis "Severe" drops from about 30 to about 19 with the wet-period temperature (robust).
- The 4.3 % degree-day difference in OF is entirely gap filling (confirmed).
- The alternative salinity reference is not more stable (confirmed on common days).
- Not robust: olive leaf spot counts in OF (table B, Π6).
