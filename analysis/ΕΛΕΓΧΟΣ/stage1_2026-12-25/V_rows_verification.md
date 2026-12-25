# Part B — adversarial verification of rows Α1…Γ16

Kernel: `analysis/runPerTich.js` v50.204 (line numbers of that file). Read-only. Numeric checks were run by loading the whole kernel locally (`new Function` + SDK mock, test mode) and calling the real functions; scripts are in `scratchpad\part_b\V\` (`b1.cjs b4.cjs b12.cjs g1.cjs g3.cjs g7.cjs g7b.cjs g9.cjs g9b.cjs g10.cjs b17.cjs a9.py`). "Not re-measured" = the report's fleet/export number was not reproduced by me.

Verdict key: CONFIRMED · NARROWER (= confirmed but narrower) · WRONG · CANNOT VERIFY.

---

## Α — data collection

**Α1 — hourly T/RH = last sample — NARROWER**
- Code: exact (VPD 13467–13501 `air_temperature[0].value`; infection hours 8920–8923).
- Numbers reproduced with `decision_level.py` at tick minute 22: tomato greenhouse P. infestans 162 days, 26 with different max counter, 3 class changes; Botrytis 25 / 4; cucumber greenhouse 0 / 0; open field Spilocaea 1 / 1.
- Break 1: the open-field result "the only High day is lost with the mean" exists ONLY at tick minute 22. At tick 2, 12, 32, 42, 52: 0 class changes. It is a tick-minute artefact, not a property of the rule.
- Break 2: tomato greenhouse at other tick minutes: 23–31 days with a different counter, 1–2 class changes, direction not consistent (ticks 42/52: 2 up, 0 down).
- Break 3: the script's "class" is the internal one (hours ≥ W, ≥ 1.5 W). For P. infestans and Botrytis the card shows the same «Υψηλός — επιθεωρήστε» for both (13985–13990), so part of the counted changes is not visible to the farmer.
- Correction (hourly mean): safe; expected visible effect on these three exports ≈ 1–4 days in 162, no direction. Other consumers of the same last sample: VPD → IPSI → dose; GDD.

**Α2 — VPD and pest GDD accept old measurements — NARROWER; proposed correction unsafe for GDD**
- VPD: no age gate (13467–13501). True.
- GDD: not "silently current": `gdd_pest_status` = «Ενεργό — εκτίμηση» (orange) when air age > 90 min (13440–13448); `measurement_age` / `stale_measurement_groups` are published orange (16037–16061).
- The kernel documents a MEASURED decision not to freeze (15921–15943): freezing GDD gave mean error 32.0 %, partial 24-h mean 24.4 %, carry-forward 9.7 %; 6 of 25 stations had 1.4–10.8 h gaps on 20/8.
- So a 90-min gate on GDD would make degree-days worse (32 % vs 9.7 %). For VPD a gate greys stress and dose on every station gap. Smaller correction: keep the calculation, show the age on the VPD/stress card as GDD already does.

**Α3 — 24-h mean accepted with 6 samples / 6 h; unknown coverage = accept — NARROWER**
- Code exact: `_SAG_AVG_MIN_N = 6`, `_SAG_AVG_MIN_SPAN_H = 6`, `return cov ? cov.ok : true;` (15994–16010).
- "Light without any check" holds only for BPI `light_intensity_sum` (18820–18828; wind mean also ungated). ET0 radiation has its own completeness check (`_rsQuality`, ~8000–8044).
- Correction risk: a rejected mean falls back to the LAST INSTANT value (comment 15992), which is worse than a 16-h mean. "Unknown = reject" rejects every mean when the daily diagnostic record is missing. The correction needs a defined fallback (e.g. keep the mean, mark it partial) before the gate is tightened.

**Α4 — covered field with station + canopy sensor uses the station — CONFIRMED (correction needs a comparison first)**
- Code: station first, canopy only if station missing (19345–19359); ET0 uses `air_temperature_max/min/avg` (7925–7927); `dew_point` is one key for both instruments → averaged in the merge (226–262, 15862).
- T-MET-REFERENCE-01 (18703–18718) is a measured decision on 5 fields: canopy sensor max up to +6.4 °C, 54.3 °C in one greenhouse, mixing raised ET0 +6.5 % mean.
- Not affected: fields with one instrument; dew-point averaging matters only when no RH-ceiling correction is active (9069–9071 recomputes it).
- Correction risk: switching covered fields to the inside sensor changes GDD, stage, ET0, VPD and inherits that sensor's bias. Which fields have both instruments: CANNOT VERIFY (needs device lists). Do it shadow-first.

**Α5 — two instruments of the same kind are averaged, however old — NARROWER**
- Code: running mean `(a*k+b)/(k+1)` (15862), first shape/time kept.
- Already guarded for soil: divergence ≥ 8 VWC is shown (`sensor_divergence`, 15868–15871), EC ratio (15874–15879); a declared probe overrides when fresh ≤ 360 min (15717–15760). No warning for air or leaf.
- Correction must define the case "all instruments stale" (keep the least stale), otherwise the channel empties.

**Α6 — air-age check in infection hours takes the larger of two keys — CONFIRMED**
- `Math.max` of both keys (8965–8975). Correction (age of the key actually used) is safe and local.

**Α7 — temperature arriving as text gives VPD null without error — CONFIRMED (occurrence unknown)**
- Run: `calculate_VPD` with `'-5.3'` (string), RH 80 → `vpd: null`, `vpdError ''`; numeric −5.3 → 0.0823. Line 13498 has no `Number()`; plausibility gate tests `Number(raw)` but does not convert (19956–20016).
- Repo parser returns a string for negatives (`payload_parsers/sensecap_s210_parser.js:450`). Whether the LIVE decoder does: CANNOT VERIFY (needs the live connector code). Correction (`Number()` at read) is safe.

**Α8 — RH ceiling correction — CONFIRMED**
- Run: `_sagRhEff(87.5, 92.5)=90.7`, `(90, 92.5)=95.87`, `(86, 89.5)=92.6`, `(84.5, 92.5)=84.5`. Constants 8704–8727. "ΔΕΝ ΞΕΡΟΥΜΕ" is the right status.

**Α9 — leaf-wet threshold 15 % — CONFIRMED**
- `_SAG_LWS_WET = 15` (8624). Independent count (hourly, upper median, noon-to-noon nights, changeover weeks excluded): cucumber greenhouse 74 / 57 / 40 nights with ≥ 6 wet hours at 5 / 10 / 15 (report 81 / 58 / 40); tomato 111 / 91 / 76 (report 108 / 90 / 75). Differences come from the night definition.

**Α10 — "disagreeing" leaf sensor ignored even when wet — CONFIRMED (code); 842 of 999 not re-measured**
- `leafMoisture: _leafStuck ? null : leafMoistureHour` (9082). Per P1 the practical loss was 7 wet-reading hours of 999. Correction is small and safe.

**Α11 — daily learned/accumulated values and expiry — CONFIRMED**
- TTL 50 h daily (14693–14695); source flip (20845–20850) applies only to fields with ≥ 2 same-depth probes and a declared sensor; BPI totals carry an "at least N days" marker (11701–11722).

**Α12 — year, day of year, seasonal windows from server clock — CONFIRMED (server zone unknown)**
- `new Date(now.getFullYear(),0,0)` (7938), `_pnow.getFullYear()` (13343). Seasonal windows use the pulse time in Athens (13865–13870), dormancy uses UTC (7558–7562): three different clocks. Effect = a few hours around midnight/New Year.

**Α13 — crop changeover weeks computed as normal data — NARROWER**
- No changeover state exists (grep: none). True.
- Partial guards the row omits: soil probe with moisture, temperature and EC all 0 is rejected as disconnected (19964–19976); moisture exactly 0 is removed by the range gate (comment 19961–19964); daily soil-temperature range > 18 °C raises "probe out of soil" in the health card (16401, diagnosis only); covered air is accepted up to 65 °C by design (19981–19984).
- So what passes as normal: probe reading 0.5–few %, air 45–65 °C, leaf sensor in an empty house.

**Α14 — ΣΩΣΤΟ** — sanity only, nothing found.

---

## Β — irrigation and soil

**Β1 — dose fills only to the top of the band — CONFIRMED**
- Code 8151–8195 (`_fillTo = lim.real_upper_limit`, 8179).
- Run (tomato/flowering, loam 12/27/45, band 20.25–23.25, drip, 1,000 m², July): Tmax/Tmin 24/14 → 3,004 L; 30/19 → 1,299 L; 34/22 → 1,131 L; 39/26 → 1,131 L.
- Precise condition: this is the dose at the first hour of crossing. 1 / 2 / 4 moisture units lower: 2,529 / 3,926 / 6,721 L.
- Correction: fill-to-field-capacity raises that example from 1,131 to ≈ 6,400 L (×5.7) on every field at once → shadow comparison first.

**Β2 — start threshold from the texture table vs instant probe reading — CONFIRMED (code); 4 of 85 and 9 of 57 not re-measured**
- Code 8151–8182; shadow indicator exists (19578–19589).

**Β3 — automatic soil-limit learning — CONFIRMED**
- Run (`computeSoilMoistureLimits`, tomato/loam): table start 20.25; learned plateau 24 with floor 8 (n ≥ 3) → source SOILCAL, WP 7.5, start 16.57 (report 20.3 → 16.6).
- One-sided gate confirmed: plateau 33 / floor 26 (wetter than table) → table kept (12701–12703).
- Wording to tighten: the floor rises by 1 % of the GAP per day (20898), falls by half the gap in one day; activation needs ≥ 3 plateau samples (12648); floor ≥ 3 units under the table wilting point is enough to activate even when the plateau is above the refill point.
- "23.4 instead of 35.7": not re-measured.

**Β4 — cold-soil cliff — NARROWER**
- Run (orange/loam, θ 22, December): soil 10.01 °C → IPSI 0 «Ιδανικό»; 10.00 °C → 9.42, both cards «ΜΗΝ ποτίζετε — κρύο έδαφος». Tomato cliff at 8.0, olive at 6.0.
- Not affected: loam θ < 16.2 (0.6 × FC, 13190) → normal branch, «Απαιτείται άρδευση». In clay the wet test is always true (0.6 × FC 25.2 < WP 28).
- "Hour by hour" is overstated: soil temperature crosses a fixed value about once or twice a day in a cold spell. Fleet frequency not measured.

**Β5 — waterlogging = 1.1 × field capacity — CONFIRMED**
- 13131–13147. FC × 1.1 wins over SAT × 0.95 in all six textures; margin above FC 1.0 (sand) to 4.2 units (clay).
- Run: tomato/sand θ 11.5 with 24-h mean 11.5 → both cards «ΜΗΝ ποτίζετε — υπερβολικό νερό». With 24-h mean 9.0 → normal. With NO 24-h mean → fires (treated as persistent).
- Consumers of the threshold: IPSI, the twin test in the irrigation card (8218–8225), zones. Correction lowers protection where the texture is mis-declared.

**Β6 — waterlogging and cold branches switched off by a leaf sensor — NARROWER; ordering risk**
- Gates 13154 and 13201.
- Run, waterlogging (tomato/loam θ 44): leaf ΔT 0 → IPSI 0, stress card «Ιδανικό», BUT the irrigation card still says «ΜΗΝ ποτίζετε — υπερβολικό νερό» (independent test 8218). Only the stress card / IPSI / BPI differ.
- Run, cold (orange, soil 8 °C, leaf ΔT 0): IPSI 0 «Ιδανικό», irrigation «Δεν χρειάζεται άρδευση» → the veto is lost on both cards.
- Risk: removing the gate before Β5 and Β4 are fixed exposes leaf-sensor fields (mostly greenhouses, irrigated daily) to the FC × 1.1 false waterlogging (IPSI up to 10 → red stress card, BPI) and to the cold cliff. Order must be Β5/Β4 first.

**Β7 — stress index zero while the soil is inside the band — NARROWER**
- Run (tomato/loam θ 23): 32 °C / 25 % (VPD 3.57) → IPSI 0 «Ιδανικό». Confirmed.
- Exception the row omits: above the crop maximum with VPD > 1.8 the heat floor fires (36 °C / 20 % → 4.59 «Προγραμμάτισε πότισμα») while the irrigation card says «Δεν χρειάζεται»; the coherence guard (14441–14457) rewrites only the RED case.
- Hour counts not re-measured.

**Β8 — evergreens in winter — NARROWER**
- Dormancy list is deciduous only (7539–7565): true.
- The evidence is one field whose probe sat at the declared wilting point with a texture the data did not support (record since deleted). A winter rule would hide a wrong soil limit. Fix the limit question first.

**Β9 — two depths weighted by biological root depth, dose for 40 cm — CONFIRMED**
- Run `_sagRootZoneMoisture` (probes 24 % / 16 %): olive and orange 40 / 60 → 19.2; tomato 90 / 10; cucumber 70 / 30; lettuce 100 / 0. Wetting depth drip 400 mm (7869–7874). Effect on fields: not measured (row says so).

**Β10 — leaching: dose × (1 + LR) — CONFIRMED; correction unsafe alone**
- 8396, 8416. By hand: ECw 1.2 / ECe 2.5 → ×1.106 vs ×1.119 (−1 %); 2.2 / 1.7 → −12 %; 3.5 / 2.5 → −15 %; 3.5 / 1.7 → ×1.70 vs ×3.33 (−49 %).
- Risk: ÷(1 − LR) with an ASSUMED water class (Β11) gives ×4.7 for ECe 1.0 + "marginal" (today ×1.79) and is unbounded as LR → 1 (kernel caps LR at 1.0). Needs measured ECw and a cap first. FAO-29 formula checked from memory only, no document opened.

**Β11 — irrigation-water salinity is an assumption — CONFIRMED (code); 42 of 43 CANNOT VERIFY (needs TagoIO)**
- Class values 0.5 / 1.2 / 2.2 / 3.5 (5228–5250); `ecw = _ecwOk ? _ecwM : _wp.waterECw` (8382).
- Omission: "not fixable in code" is not fully true. A missing water class stops the dose with a configuration error BEFORE the measured ECw is read (8366–8373), even when a valid measured value exists. That is a code fix.

**Β12 — red «Συσσώρευση αλάτων» only at exactly 2.00 — NARROWER**
- Run (fertiliser 2.0, water 1.0): root 3.9 «Παρακολούθηση», 4.0 red, 4.1+ «Ελέγξτε τις δηλώσεις EC». Confirmed (12364–12365, 12396).
- Not true when water EC > fertiliser EC: fertiliser 1.5, water 2.2 → red from 3.0 to 4.4. Without declared fertiliser there is no upper guard and no verdict (grey). The crop-limit rule (12399) still gives red «Πάνω από το όριο της καλλιέργειας» when ECe estimate > limit (root 5.1 at θ/θsat 0.5, limit 2.5).
- Correction risk: the 2× guard also screens the Β13 error (±3 moisture units = +36 % / −26 %). Widening to 3–4× turns measurement error of an unvalidated chain into red "leaching irrigation" advice. Do Β13 (bucket test) first, or widen in shadow.

**Β13 — pore-water EC (Hilhorst/Topp) from 15 % — CONFIRMED**
- Run `_sagEcChain(300 µS/cm, θ, 22 °C)`: θ 15.5 / 18 / 21 → 7.07 / 5.20 / 3.84 dS/m (+36 % / −26 %); below 15 % no value. "ΔΕΝ ΞΕΡΟΥΜΕ" is right.

**Β14 — productivity index — NARROWER**
- Triangles 6687–6694, 11598, 11603: true.
- «…Ελέγξτε πότισμα και θρέψη…» appears only when season performance < 60 % (14124–14126); 60–75 % gives «Συσσωρευμένη απώλεια». It is the accumulated card, not the daily one. The 44–64 % figures (25/9) not re-measured.
- Correction risk: changing the light input changes the scale of P_base; season totals would mix two magnitudes unless reset or rescaled.

**Β15 — kernel does not read applied water or forecast rain — CONFIRMED**
- «Πότισα» is journal only (10327–10334). Forecast rain is excluded from the dose by an explicit owner decision of 6/9/2026 (17360–17365, enforced by `audit_forecast.js`) — that half is a decision, not an oversight. The proposed first step (read «Πότισα» for comparison only) is safe.

**Β16 — salinity tolerance values — CONFIRMED as "unknown"**
- Kernel: almond 2.8, eggplant 1.5, zucchini 2.0. FAO values quoted from memory by the report and by me (1.5 / 1.1 / 4.7); no document opened.

**Β17 — ΣΩΣΤΟ** — `calculate_ET0_PM(16.9,21.5,12.3,73.5,2.78,22.07,187,50.8,100)` = 3.853; VPD 25 °C / 60 % = 1.2671 (hand 1.2671).

---

## Γ — diseases and pests

**Γ1 — pest degree-days reset on 1 January also in greenhouses — CONFIRMED**
- 13392–13394; exemption list 13854.
- Run (covered tomato, Tuta, accumulated 3,100): 31/12 20:21 UTC → «Υψηλός κίνδυνος»; 1/1 08:21 UTC → season 2027, 0.25, «Δεν ξεκίνησε».
- Durations to leave «Δεν ξεκίνησε» (half the first milestone) at mean 14 / 15 / 17 °C: Tuta 19 / 15 / 11 days; spider mite 38 / 25 / 15; whitefly 75 / 50 / 30; leafhopper 25 / 20 / 14; aphid 8 / 7 / 6. Report ranges fit 14–15 °C.
- Of the six exempt species, thrips has no tomato/cucumber/pepper/eggplant host in the profile, so five apply there.

**Γ2 — pest class is today's weather — NARROWER**
- Run (Tuta, 20 °C / 70 %): 74 → «Δεν ξεκίνησε»; 75, 80, 160, 300, 3,000 → identical red «Υψηλός κίνδυνος». Confirmed.
- Not "every day": outside the temperature range it drops (12 °C → Μέτριος, 36 °C → Χαμηλός); humidity lowers at most one level (10499–10503); in the open field the card is green outside the seasonal window (10826) and during olive-fly heat arrest.
- 0 of 16 and 45 of 46 not re-measured.

**Γ3 — two class scales — NARROWER; one example WRONG**
- There are three scales, not two (run through `calculate_FIR` + `getPathogenMessages`):
  1. Inspect list (downy mildews of vegetables, P. infestans, Botrytis, vine downy outside April–June; 13876, 13985–13990): «Υψηλός — επιθεωρήστε» (orange) for any value ≥ 0.4, never «Σοβαρός» from the card. Downy mildews become «Σοβαρός» only after a ≥ 48-h repeated series (13754–13768).
  2. Table but not inspect-capped (olive leaf spot; vine downy April–June): «Υψηλός» at W, «Σοβαρός» at 1.5 W (olive leaf spot 14 h at 15 °C → red; vine downy 5 h at 16 °C in May → red).
  3. No table (about 36 leaf pathogens): «Υψηλός» from 80 % of the fixed hours, «Σοβαρός» at 100 % (Alternaria: 5 h yellow, 6 h red — confirmed).
- WRONG example: "cucurbit downy mildew: «Σοβαρός» at 3 h at 20 °C". Real card: 2 h, 3 h, 6 h, 12 h all «Υψηλός κίνδυνος» (orange, inspect); internal value 0.75. The report's demo used a hand-written class function, not the message path.
- "The 48-h grace never applies outside the table" is overstated: it applies whenever the level is «Υψηλός» (13786–13787), i.e. in the 80–99 % band and when protection lowers the value; it is bypassed at «Σοβαρός».
- Correction ("one scale") must decide which of the three; moving group 3 to group 1 removes red cards from ~36 pathogens.

**Γ4 — required wet hours use the 24-h mean temperature — NARROWER**
- 10773–10775: true.
- "Botrytis «Σοβαρός» 30 → 19" counts the internal class. Botrytis and P. infestans cards never say «Σοβαρός» (see Γ3), and show the same orange «Υψηλός» at W and at 1.5 W. The farmer-visible effect is only the number of periods that cross W, which the report does not give. Not re-measured.

**Γ5 — wet-hour counter resets on one unfavourable hour — CONFIRMED (code)**
- 9334–9337. 0–3 nights of 15 not re-measured. "ΔΕΝ ΞΕΡΟΥΜΕ" is right.

**Γ6 — risk held until the daily tick, whose hour drifts — CONFIRMED (code reading, not run)**
- Max consumed only at the daily tick (10795–10797); daily tick = first hourly tick after 1,435 min (20370–20376).

**Γ7 — spray protection decays twice — CONFIRMED; proposed correction does not remove the contradiction**
- 10384–10388 and 10187–10212. 14 days / 0.03: 0.52 on day 3, 0 from day 9 (by hand).
- Run end to end (Alternaria, copper 10 days, factor 0.01, 8 wet hours): day 3–4 «Υψηλός», day 5–9 «Σοβαρός κίνδυνος» with text «Προστασία έως … — μην ψεκάσετε ξανά»; on day 9 the same card says «χωρίς προστασία. Προστασία έως …».
- Precision: the second factor is 0.01–0.10 by product (32 products), not always 0.03; for a declared spray with a product not in the list the second term is 0 (10388).
- Without the second term «Σοβαρός» still arrives at 52 % of the interval (exponential reaches 0.3 there): day 5.2 instead of 5 for the 10-day product, day 7.3 instead of 5 for 14 days / 0.03. The contradiction comes from `risk × (1 − protection)` with 10 % at the end of the interval. Removing the term is not enough; the card class inside the declared interval must be capped, and the push (21973–21983, any value starting «Σοβαρ») with it.

**Γ8 — olive knot: optimum 20–25 °C used as absolute limit — CONFIRMED**
- 9831–9837; `T_min_C 0 / T_max_C 32` never read.
- Run (rain 25 mm, pruning 2 days, hail 1 day): 8, 12, 16, 19.9, 20, 25, 26 °C → 0; 21 and 24 → 0.5 «Υψηλός»; 22.5 → 1.0. «Σοβαρός» holds for about 21.4–23.6 °C, not only 22.5.
- Correction risk: with the 0–32 limits every winter day with ≥ 2 mm rain inside the 14-day pruning window becomes at least «Υψηλός». Count alerts on past data before enabling.

**Γ9 — soil-borne, sclerotinia, cankers: optimum as absolute limit — CONFIRMED; sclerotinia part NARROWER**
- 9728–9735, 9795–9801, 9867–9898. Pepper Phytophthora at 23.9 °C → 0 (confirmed); at 24.5 → 0.11, 26.5 → 0.54.
- Extra finding: in soil wetter than field capacity (available water > 100 %) the moisture factor falls, so truly saturated soil at 26.5 °C gives 0.16 «Χαμηλός» — the opposite of the biology the profile describes.
- Sclerotinia "one humid reading gives «Υψηλός»" needs soil temperature 15–22 °C AND measured available water ≥ 70 %: then RH 86 → 0.56 «Υψηλός», flowering 0.8 «Σοβαρός». Dry soil → 0.2; soil at 23 °C → 0.
- Unread parameters: 21 found in four profiles alone (report says about 15).

**Γ10 — nematodes — CONFIRMED, and wider than stated**
- Run: score 100 with a two-channel probe and full field history → «Νηματώδεις: καμία ένδειξη». Score 53 → «παρακολούθηση»; score 82 → «καμία ένδειξη».
- Cause: confidence can only be low or medium (10088–10091); medium does not allow the top class and the fallback is `allowed_tiers[0]` = informational (9931–9935). So EVERY field loses the message at score ≥ 80, not only single-channel probes. Single-channel probes are always "low" → always «καμία ένδειξη» (confirmed).
- Generation index only resets on winter dormancy (9999–10000, 10008): confirmed.
- Correction must change the fallback to the highest allowed class; "show the profile message" alone does not say that.

**Γ11 — leafless deciduous crops get leaf-disease alerts — CONFIRMED; correction needs exceptions**
- `_sagDormantNow` is used only in irrigation (7796). Vine downy and powdery are already silent 1/12–15/2 (13882); Botrytis on vine and Monilinia on peach are not.
- A blanket dormancy rule would also silence pathogens that infect buds or wood in dormancy (peach leaf curl is in the profile, 12 h). List the pathogens the rule covers.

**Γ12 — forecast card "infection ahead" uses other criteria than the measurement — NARROWER**
- 17432–17470 vs 9296–9297 and the W(T) table: true.
- "≥ 95 %" applies to 9 of 33 wet-leaf pathogens; 23 have ≤ 90, Botrytis 92. The card is off in covered fields (17415), so cucurbit downy mildew in greenhouses is not concerned. Also a forecast rain hour with RH below the profile minimum fails (17461).
- "Almost never lights" is not measured.

**Γ13 — "days to next milestone" from the running total of the current day — CONFIRMED**
- 10505–10508, 10808–10809. Run (accumulated 200, next 280, true 10/day): 01:00–06:00 no figure; 09:00 «~22»; 12:00 «~16»; 18:00 «~11»; 23:00 «~9».

**Γ14 — clean inspection does not lower the level — CONFIRMED (code); 15 of 22 not re-measured**
- 13706–13713, 13694 («οι εκτιμήσεις κινδύνου συνεχίζουν κανονικά»).

**Γ15 — profile values under review — NARROWER (naming)**
- Carob powdery mildew RH ≥ 40, 10–35 °C, 12 h: confirmed. The "pistachio, 65 %" entry is Botryosphaeria panicle and shoot blight (RH ≥ 65, 15–40 °C), not a powdery mildew. Olive-fly heat arrest 31 °C (13856); bases Tuta 10, grape moth 7, codling moth 10. Literature comparison not done by me either.

**Γ16 — ΣΩΣΤΟ** — sanity only. Note for wording: "W(T) table interpolation" is correct, but the classes built on it differ by pathogen group (see Γ3).

---

## Count

- CONFIRMED: 28 — Α4, Α6, Α7, Α8, Α9, Α10, Α11, Α12, Β1, Β2, Β3, Β5, Β9, Β10, Β11, Β13, Β15, Β16, Γ1, Γ5, Γ6, Γ7, Γ8, Γ9, Γ10, Γ11, Γ13, Γ14
- NARROWER: 16 — Α1, Α2, Α3, Α5, Α13, Β4, Β6, Β7, Β8, Β12, Β14, Γ2, Γ3, Γ4, Γ12, Γ15
- WRONG (whole row): 0 — one example inside Γ3 is wrong
- CANNOT VERIFY (whole row): 0 — parts: Α7 live decoder, Β11 field count, fleet/export numbers marked "not re-measured"
- ΣΩΣΤΟ rows, sanity only: 3 — Α14, Β17, Γ16

Tally: 28 CONFIRMED + 16 NARROWER + 3 sanity = 47.

Corrections that are unsafe or incomplete as written, even where the row is confirmed: Α2 (GDD gate), Α3 (fallback), Α4, Β1 (×5.7), Β6 (order), Β10 (needs Β11 + cap), Β12 (needs Β13), Γ7 (does not remove the contradiction), Γ8 (alert count), Γ10 (fallback class), Γ11 (dormant-infecting pathogens).
