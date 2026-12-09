// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · 9/12/2026 · έλεγχοι που καθυστέρησαν (ομάδα 1, εντολή Μιχάλη «Ξεκίνα με την ομάδα 1»).
// Α. Βροχή UTC από 1/12 (T-RAIN-UTC-01, SC-0017): rain_height_daily ανά σταθμό S2120, 29/11–σήμερα: όρια 30/11 = 29/11 22Z–30/11 22Z,
//    1/12 = 30/11 22Z–2/12 00Z (26 ω), από 2/12 ημέρες UTC· διπλές εγγραφές ίδιας ημέρας· κενά.
// Β. KBDI (kbdi-v2.1): kbdi1 ανά σταθμό topalidouType=weatherStation, ίδια όρια ημερών, ώρα υπολογισμού (00:40 UTC επομένης).
// Γ. stationHealth (σκιώδες έως 5/12): station_health ανά σταθμό και ημέρα, πλήθος ok/warning/fault και συχνότητα ευρημάτων.
// Πολιτική 6aa2e0cf (ανάγνωση συσκευών, ήδη ενεργή). Δεν γράφει τίποτα. Κόστος: ~2.000 αναγνώσεις.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "G1|";
async function get(path) { for (let k = 0; k < 4; k++) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); if (r.status === 429) { await new Promise((s) => setTimeout(s, 1500 * (k + 1))); continue; } const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 120)); return j.result; } throw new Error("429"); }
const devs = (k, v) => get(`/device?amount=200&fields[]=id&fields[]=name&filter[tags][0][key]=${k}&filter[tags][0][value]=${v}`);
const data = (id, v, s) => get(`/device/${id}/data?variables[]=${v}&start_date=${s}&qty=200`);
const hm = (iso) => iso ? iso.slice(5, 16).replace("T", " ") : "—";
(async () => {
  const S = "2026-11-28T00:00:00.000Z";
  const EXP = { "2026-11-30": ["11-29 22:00", "11-30 22:00"], "2026-12-01": ["11-30 22:00", "12-02 00:00"], "2026-12-02": ["12-02 00:00", "12-03 00:00"] };
  // Α. βροχή
  const st = await devs("type", "s2120"); let okA = 0, badA = [], dupA = 0, noRec = 0;
  for (const d of st) {
    let recs; try { recs = await data(d.id, "rain_height_daily", S); } catch (e) { badA.push(d.name + " σφάλμα " + e.message); continue; }
    if (!recs.length) { noRec++; continue; }
    const by = new Map(); for (const r of recs) { const m = r.metadata || {}; const k = m.period_key; if (!k) continue; if (by.has(k)) dupA++; else by.set(k, m); }
    let good = true;
    for (const [k, [a, b]] of Object.entries(EXP)) { const m = by.get(k); if (!m) { good = false; badA.push(`${d.name} ${k} λείπει`); continue; } if (hm(m.period_start_utc) !== a || hm(m.period_end_utc) !== b) { good = false; badA.push(`${d.name} ${k} ${hm(m.period_start_utc)}→${hm(m.period_end_utc)} (αναμ. ${a}→${b})`); } }
    const keys = [...by.keys()].sort(); const missing = []; for (let t = Date.parse("2026-12-02T00:00Z"); t < Date.now() - 864e5 * 1.2; t += 864e5) { const k = new Date(t).toISOString().slice(0, 10); if (!by.has(k)) missing.push(k.slice(5)); }
    if (missing.length) { good = false; badA.push(`${d.name} χωρίς ημέρες ${missing.join(",")}`); }
    if (good) okA++;
    if (d === st[0]) console.log(P + "ΔΕΙΓΜΑ " + d.name + " " + keys.map((k) => k.slice(5) + "=" + hm(by.get(k).period_start_utc) + "→" + hm(by.get(k).period_end_utc) + " " + (by.get(k).status || "")).join(" | "));
  }
  console.log(P + `ΒΡΟΧΗ|σταθμοί ${st.length}|σωστοί ${okA}|χωρίς εγγραφές ${noRec}|διπλές ${dupA}|ευρήματα ${badA.length}`);
  for (const x of badA.slice(0, 25)) console.log(P + "ΒΡΟΧΗ-ΕΥΡΗΜΑ|" + x);
  // Β. KBDI
  const ws = await devs("topalidouType", "weatherStation"); let okB = 0, badB = [];
  for (const d of ws) {
    let recs; try { recs = await data(d.id, "kbdi1", S); } catch (e) { badB.push(d.name + " σφάλμα " + e.message); continue; }
    const by = new Map(); let dup = 0; for (const r of recs) { const m = r.metadata || {}; if (!m.period_key) continue; if (by.has(m.period_key)) dup++; else by.set(m.period_key, Object.assign({ v: r.value }, m)); }
    let good = !dup; if (dup) badB.push(`${d.name} διπλές ${dup}`);
    for (const [k, [a, b]] of Object.entries(EXP)) { const m = by.get(k); if (!m) { good = false; badB.push(`${d.name} ${k} λείπει`); continue; } if (hm(m.period_start_utc) !== a || hm(m.period_end_utc) !== b) { good = false; badB.push(`${d.name} ${k} ${hm(m.period_start_utc)}→${hm(m.period_end_utc)}`); } }
    if (good) okB++;
    const m1 = by.get("2026-12-01"), m8 = by.get("2026-12-08");
    console.log(P + `KBDI|${d.name}|1/12 τιμή ${m1 ? m1.v : "—"} υπολ. ${m1 ? hm(m1.calc_at) : "—"} βροχή ${m1 ? m1.rain_mm : "—"}|8/12 τιμή ${m8 ? m8.v : "—"} υπολ. ${m8 ? hm(m8.calc_at) : "—"}|ημέρες ${by.size}`);
  }
  console.log(P + `KBDI|σταθμοί ${ws.length}|σωστοί ${okB}|ευρήματα ${badB.length}`); for (const x of badB.slice(0, 15)) console.log(P + "KBDI-ΕΥΡΗΜΑ|" + x);
  // Γ. stationHealth
  const tally = { ok: 0, warning: 0, fault: 0 }, finds = new Map(), perDay = new Map(); let stations = 0;
  for (const d of st) {
    let recs; try { recs = await data(d.id, "station_health", S); } catch (e) { continue; } if (!recs.length) continue; stations++;
    const seq = recs.slice().sort((a, b) => Date.parse(a.time) - Date.parse(b.time)).map((r) => (r.value || "?")[0]).join("");
    for (const r of recs) { tally[r.value] = (tally[r.value] || 0) + 1; const day = String(r.time).slice(5, 10); perDay.set(day, (perDay.get(day) || 0) + (r.value === "ok" ? 0 : 1));
      for (const c of ((r.metadata || {}).checks || [])) { const k = c.id || "?"; finds.set(k, (finds.get(k) || 0) + 1); } }
    if (/[wf]/.test(seq)) console.log(P + `ΥΓΕΙΑ|${d.name}|${seq}|${((recs[0].metadata || {}).checks || []).map((c) => c.id + ":" + String(c.text || c.msg || "").slice(0, 50)).join(" · ")}`);
  }
  console.log(P + `ΥΓΕΙΑ-ΣΥΝΟΛΟ|σταθμοί με εγγραφές ${stations}|ok ${tally.ok}|warning ${tally.warning}|fault ${tally.fault}|ευρήματα ${[...finds].map(([k, n]) => k + "×" + n).join(" ")}`);
  console.log(P + `ΥΓΕΙΑ-ΑΝΑ-ΗΜΕΡΑ|${[...perDay].sort().map(([k, n]) => k + ":" + n).join(" ")}`);
  console.log(P + "ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
