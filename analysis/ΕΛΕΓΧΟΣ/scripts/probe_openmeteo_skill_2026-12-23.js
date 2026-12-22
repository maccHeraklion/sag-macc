// SAG — PROBE · ΜΟΝΟ ΑΝΑΓΝΩΣΗ · T-OM-SKILL-01 (23/12/2026)
// Ερώτηση Μιχάλη: «έλεγξε πρώτα ότι το Open-Meteo μπορεί να αντικαταστήσει επάξια το AccuWeather».
// Συγκρίνει την πρόγνωση Open-Meteo που ΗΔΗ αποθηκεύεται στους αγρούς (μεταβλητή `forecast`, ανάλυση forecast, μία
// εγγραφή/ημέρα, 72 ώρες) με τις μετρήσεις του σταθμού S2120 του ίδιου αγρού, τις τελευταίες DAYS ημέρες.
//   Θερμοκρασία / υγρασία: ωριαίος μέσος σταθμού (aggregate) έναντι ωριαίας πρόγνωσης της ΕΠΟΜΕΝΗΣ ημέρας (ώρα Ελλάδας).
//   Βάση σύγκρισης «επιμονή»: η μέτρηση της ίδιας ώρας 24 ώρες νωρίτερα (αν η πρόγνωση δεν τη νικά, δεν αξίζει).
//   Tmax / Tmin ημέρας · Βροχή: ημερήσιο rain_height_daily (UTC ημέρα) έναντι αθροίσματος πρόγνωσης της ίδιας ημέρας,
//   από πρόγνωση που εκδόθηκε την ΠΡΟΗΓΟΥΜΕΝΗ ημέρα. Όριο «βροχερής ημέρας» 1 mm.
// Δεν γράφει τίποτα. Κονσόλα: μία γραμμή ανά σταθμό (σύντομος κωδικός, χωρίς ονόματα) + σύνοψη.
const DAYS = 35, H = 3600000, D = 86400000, TZ = "Europe/Athens", RAIN_MM = 1, CONC = 4;
const API = "https://api.us-e1.tago.io";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let calls = 0, rows = 0;
async function call(token, path) {
  for (let k = 0; k < 4; k++) {
    await sleep(60); calls++;
    const r = await fetch(API + path, { headers: { Authorization: token } });
    if (r.status === 429) { await sleep(1000 * (Number(r.headers.get("retry-after")) || 20)); continue; }
    const j = await r.json().catch(() => ({}));
    if (j.status) { if (Array.isArray(j.result)) rows += j.result.length; return j.result; }
    if (k === 3) throw new Error(path.split("?")[0] + " " + r.status);
    await sleep(2000);
  }
}
const qs = (o) => Object.entries(o).filter(([, v]) => v != null).map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v)).join("&");
const ATH = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
const loc = (ms) => { const p = Object.fromEntries(ATH.formatToParts(new Date(ms)).map((x) => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) }; };
const nextDate = (d) => new Date(Date.parse(d + "T12:00:00Z") + D).toISOString().slice(0, 10);
const tag = (d, k) => ((d.tags || []).find((t) => t.key === k) || {}).value;
const f1 = (x) => (x == null || !Number.isFinite(x) ? "—" : (Math.round(x * 10) / 10).toFixed(1));
function acc() { return { n: 0, ae: 0, e: 0 }; }
function add(a, f, o) { if (!Number.isFinite(f) || !Number.isFinite(o)) return; a.n++; a.ae += Math.abs(f - o); a.e += f - o; }
const mae = (a) => (a.n ? a.ae / a.n : null), bias = (a) => (a.n ? a.e / a.n : null);

async function pool(items, fn) { const out = []; let i = 0; await Promise.all(Array.from({ length: CONC }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch((e) => ({ err: e.message })); } })); return out; }

async function hourly(token, id, variable, fromMs, toMs) {
  const m = new Map();
  for (let s = fromMs; s < toMs; s += 7 * D) {
    const e = Math.min(toMs, s + 7 * D);
    const r = await call(token, `/device/${id}/data?` + qs({ variable, query: "aggregate", interval: "hour", function: "avg", start_date: new Date(s).toISOString(), end_date: new Date(e - 1).toISOString() }));
    for (const x of Array.isArray(r) ? r : []) { const t = Date.parse(x.time), v = Number(x.value); if (Number.isFinite(t) && Number.isFinite(v)) m.set(Math.floor(t / H) * H, v); }
  }
  return m;
}

async function station(token, st, fieldId, nowMs) {
  const from = nowMs - DAYS * D;
  const fc = await call(token, `/device/${fieldId}/data?` + qs({ variable: "forecast", start_date: new Date(from - 2 * D).toISOString(), end_date: new Date(nowMs).toISOString(), qty: 80 }));
  // μία πρόγνωση ανά ημερομηνία έκδοσης (ώρα Ελλάδας), η πρώτη της ημέρας
  const byIssue = new Map();
  for (const r of (Array.isArray(fc) ? fc : []).sort((a, b) => Date.parse(a.time) - Date.parse(b.time))) {
    const md = r.metadata || {}; if (!Array.isArray(md.hourly_epoch) || !md.hourly) continue;
    const d = loc(Date.parse(r.time)).date; if (!byIssue.has(d)) byIssue.set(d, { t: Date.parse(r.time), md });
  }
  const T = await hourly(token, st.id, "air_temperature", from - D, nowMs);
  const RH = await hourly(token, st.id, "air_humidity", from - D, nowMs);
  const rd = await call(token, `/device/${st.id}/data?` + qs({ variable: "rain_height_daily", start_date: new Date(from).toISOString(), end_date: new Date(nowMs).toISOString(), qty: 120 }));
  const s = { t: acc(), tp: acc(), rh: acc(), rhp: acc(), tmax: acc(), tmin: acc(), hit: 0, miss: 0, fa: 0, cn: 0, mmObs: 0, mmFc: 0, rainDays: 0, issues: byIssue.size };
  for (const [issueDate, F] of byIssue) {
    if (F.t < from) continue;
    const target = nextDate(issueDate);
    const ep = F.md.hourly_epoch, ht = F.md.hourly.temperature_2m || [], hr = F.md.hourly.relative_humidity_2m || [];
    const fT = [], oT = [];
    ep.forEach((sec, k) => {
      const ms = sec * 1000; if (loc(ms).date !== target) return;
      const o = T.get(ms), p = T.get(ms - D);
      add(s.t, ht[k], o); add(s.tp, p, o); add(s.rh, hr[k], RH.get(ms)); add(s.rhp, RH.get(ms - D), RH.get(ms));
      if (Number.isFinite(ht[k]) && Number.isFinite(o)) { fT.push(ht[k]); oT.push(o); }
    });
    if (oT.length >= 20) { add(s.tmax, Math.max(...fT), Math.max(...oT)); add(s.tmin, Math.min(...fT), Math.min(...oT)); }
  }
  // βροχή: καλύτερη εγγραφή ανά ημέρα (ίδια προτίμηση με stationHealth/KBDI)
  const best = new Map();
  for (const x of Array.isArray(rd) ? rd : []) {
    const md = x.metadata || {}; const a = Date.parse(md.period_start_utc), b = Date.parse(md.period_end_utc), v = Number(x.value);
    if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(v) || b - a < 20 * H) continue;
    const cov = md.alg === "v34" ? (Number.isFinite(Number(md.coverage)) ? Number(md.coverage) : 1) : 1;
    const rank = (md.alg === "v34" ? 2 : 1) + cov; const p = best.get(a);
    if (!p || rank > p.rank) best.set(a, { a, b, v, rank, cov });
  }
  for (const R of best.values()) {
    if (R.cov < 0.8) continue;
    const issue = [...byIssue.values()].filter((F) => F.t < R.a - 6 * H && F.t > R.a - 36 * H).sort((x, y) => y.t - x.t)[0];
    if (!issue) continue;
    let sum = 0, n = 0; const pr = issue.md.hourly.precipitation || [];
    issue.md.hourly_epoch.forEach((sec, k) => { const ms = sec * 1000; if (ms >= R.a && ms < R.b && Number.isFinite(pr[k])) { sum += pr[k]; n++; } });
    if (n < 20) continue;
    s.rainDays++; s.mmObs += R.v; s.mmFc += sum;
    const o = R.v >= RAIN_MM, f = sum >= RAIN_MM;
    if (o && f) s.hit++; else if (o) s.miss++; else if (f) s.fa++; else s.cn++;
  }
  return s;
}

async function run(token, nowMs, log) {
  const stations = await call(token, "/device?" + qs({ "filter[tags][0][key]": "type", "filter[tags][0][value]": "s2120", amount: 200, fields: "id,name,tags" }));
  const fields = await call(token, "/device?" + qs({ "filter[tags][0][key]": "isField", "filter[tags][0][value]": "yes", amount: 200, fields: "id,name,tags" }));
  const fieldsOf = new Map();
  for (const f of fields || []) {
    let map = {}; try { map = JSON.parse(tag(f, "devices") || "{}"); } catch (_) { map = {}; }
    for (const v of Object.values(map)) for (const id of [].concat(v)) if (typeof id === "string") { if (!fieldsOf.has(id)) fieldsOf.set(id, []); fieldsOf.get(id).push(f.id); }
  }
  const work = (stations || []).filter((s) => tag(s, "storage") !== "yes" && fieldsOf.has(s.id));
  log(`T-OM-SKILL-01 · ${work.length} σταθμοί σε αγρό · ${DAYS} ημέρες · πρόγνωση επόμενης ημέρας έναντι μετρήσεων`);
  const res = await pool(work, async (st) => {
    // ο πρώτος αγρός του σταθμού που έχει εγγραφές πρόγνωσης
    for (const fid of fieldsOf.get(st.id)) { const s = await station(token, st, fid, nowMs); if (s.issues > 0) return { st, s }; }
    return { st, s: null };
  });
  const G = { t: acc(), tp: acc(), rh: acc(), rhp: acc(), tmax: acc(), tmin: acc(), hit: 0, miss: 0, fa: 0, cn: 0, mmObs: 0, mmFc: 0, rainDays: 0 };
  log("σταθμός | ώρες T | T MAE (επιμονή) bias | RH MAE (επιμονή) bias | Tmax MAE/bias | Tmin MAE/bias | βροχή ημ. H/M/FA/CN | mm μετρ./πρόγν.");
  for (const r of res) {
    if (!r || r.err || !r.s) { log(`${r && r.st ? String(r.st.id).slice(-6) : "?"} | χωρίς πρόγνωση ή σφάλμα ${r && r.err ? r.err : ""}`); continue; }
    const s = r.s, id = String(r.st.id).slice(-6);
    for (const k of ["t", "tp", "rh", "rhp", "tmax", "tmin"]) { G[k].n += s[k].n; G[k].ae += s[k].ae; G[k].e += s[k].e; }
    for (const k of ["hit", "miss", "fa", "cn", "mmObs", "mmFc", "rainDays"]) G[k] += s[k];
    log(`${id} | ${s.t.n} | ${f1(mae(s.t))} (${f1(mae(s.tp))}) ${f1(bias(s.t))} | ${f1(mae(s.rh))} (${f1(mae(s.rhp))}) ${f1(bias(s.rh))} | ${f1(mae(s.tmax))}/${f1(bias(s.tmax))} | ${f1(mae(s.tmin))}/${f1(bias(s.tmin))} | ${s.hit}/${s.miss}/${s.fa}/${s.cn} | ${f1(s.mmObs)}/${f1(s.mmFc)}`);
  }
  const pod = G.hit + G.miss ? G.hit / (G.hit + G.miss) : null, far = G.hit + G.fa ? G.fa / (G.hit + G.fa) : null;
  log(`ΣΥΝΟΛΟ | ${G.t.n} ώρες | T MAE ${f1(mae(G.t))} °C (επιμονή ${f1(mae(G.tp))}) bias ${f1(bias(G.t))} | RH MAE ${f1(mae(G.rh))} % (επιμονή ${f1(mae(G.rhp))}) bias ${f1(bias(G.rh))} | Tmax ${f1(mae(G.tmax))}/${f1(bias(G.tmax))} (n ${G.tmax.n}) | Tmin ${f1(mae(G.tmin))}/${f1(bias(G.tmin))} | βροχή ${G.rainDays} ημ.: H ${G.hit} M ${G.miss} FA ${G.fa} CN ${G.cn} · POD ${pod == null ? "—" : Math.round(pod * 100) + "%"} FAR ${far == null ? "—" : Math.round(far * 100) + "%"} · mm ${f1(G.mmObs)}/${f1(G.mmFc)}`);
  log(`αναγνώσεις: ${calls} κλήσεις · ${rows} γραμμές`);
}

if (typeof module !== "undefined" && module.exports) module.exports = { run, loc, nextDate };
if (typeof process !== "undefined" && process.env && process.env.T_ANALYSIS_TOKEN) {
  run(process.env.T_ANALYSIS_TOKEN, Date.now(), (m) => console.log(m)).catch((e) => console.log("T-OM-SKILL-01 σφάλμα " + (e && e.message ? e.message : e)));
}
