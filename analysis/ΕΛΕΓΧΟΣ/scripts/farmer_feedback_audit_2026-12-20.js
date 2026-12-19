// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 20/12/2026 · T-FEEDBACK-01
// Ερώτηση Μιχάλη: «δες τι έχουμε σχετικά με ημερολόγια και ενημερώσεις αγροτών ώστε να βελτιωθεί ο αλγόριθμος».
// Από κάθε συσκευή αγρού (isField=yes) διαβάζει:
//   (α) τι είπε ο αγρότης  : field_calendar, spray_declaration, inspection_declaration, declaration_undo, action_log
//   (β) τι του είπε το σύστημα: push_alert των τελευταίων DAYS ημερών (irrigation / risk / frost / heat / sensor)
// και για κάθε δήλωση/καταγραφή δείχνει τις ειδοποιήσεις κινδύνου των 14 προηγούμενων ημερών (προηγήθηκε προειδοποίηση;).
// Πολιτική 6aa2e0cf. ΤΙΠΟΤΑ δεν γράφεται. Scope (προαιρετικό): {"part":"sum"|"rec"|"alerts","days":60,"from":0,"to":999}
//   sum    = σύνολα στόλου + μία γραμμή ανά αγρό με δεδομένα (προεπιλογή)
//   rec    = πλήρεις εγγραφές αγρότη (ίδιες εγγραφές συμπτύσσονται ×N) + προηγηθείσες ειδοποιήσεις κινδύνου
//   alerts = ειδοποιήσεις ανά αγρό: πλήθη ανά είδος και τα κείμενα κινδύνου κατά ημερομηνία
const TOKEN = process.env.T_ANALYSIS_TOKEN;
const API = "https://api.us-e1.tago.io";
let SCOPE = {}; try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); SCOPE = (Array.isArray(sc) ? sc[0] : sc) || {}; } catch (e) { SCOPE = {}; }
const PART = String(SCOPE.part || "sum"), DAYS = Number(SCOPE.days) > 0 ? Number(SCOPE.days) : 60;
const FROM = Number(SCOPE.from) >= 0 ? Number(SCOPE.from) : 0, TO = Number(SCOPE.to) > 0 ? Number(SCOPE.to) : 999;
const LAST_AUDIT = Date.parse("2026-10-14T00:00:00Z");
const FARMER = ["field_calendar", "spray_declaration", "inspection_declaration", "declaration_undo", "action_log"];
const P = "FB|";
async function get(p) {
  const r = await fetch(API + p, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120));
  return j.result;
}
const cut = (s, n) => { s = String(s == null ? "" : s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; };
const d16 = (t) => String(t || "").slice(0, 16).replace("T", " ");
const d10 = (t) => String(t || "").slice(5, 10);
function cfg(dev) {
  try {
    const c = (dev.tags || []).find((t) => t.key === "configuration");
    const j = c ? JSON.parse(c.value) : null;
    if (!j) return "χωρίς ρύθμιση";
    const a = Array.isArray(j.crops) && j.crops.length ? j.crops : [j];
    return a.map((x) => x.cultivation_type || "?").join("+") + (j.covered_cultivation ? " (καλυμμένη)" : "");
  } catch (e) { return "ρύθμιση μη αναγνώσιμη"; }
}
function parse(x) {
  let val = x.value;
  if (typeof val === "string" && /^[\[{]/.test(val)) { try { val = JSON.parse(val); } catch (e) {} }
  return val;
}
function when(v, x) { // πότε ΕΓΙΝΕ αυτό που δηλώνεται (όχι πότε καταχωρήθηκε)
  const m = x.metadata || {}, val = parse(x);
  const t = v === "field_calendar" ? m.datetimeISO : (val && typeof val === "object" ? (val.spray_date || val.date) : null);
  const ms = Date.parse(t || x.time);
  return Number.isFinite(ms) ? ms : Date.parse(x.time);
}
function fmt(v, x) {
  const m = x.metadata || {}, val = parse(x);
  if (v === "field_calendar") {
    const parts = [];
    if (m.issueText) parts.push("Π:" + cut(m.issueText, 100));
    if (m.actionText) parts.push("Ε:" + cut(m.actionText, 100));
    if (m.productText) parts.push("Σ:" + cut(m.productText, 60));
    if (m.otherText) parts.push("Α:" + cut(m.otherText, 100));
    if (m.notes) parts.push("Ν:" + cut(m.notes, 140));
    if (!parts.length) parts.push("τιμή:" + cut(x.value, 140));
    return parts.join(" ");
  }
  if (val && typeof val === "object") {
    const tg = cut((val.target_pathogens || val.targets || val.pathogens || []).join(","), 140);
    if (v === "spray_declaration") return "στόχοι:" + tg + " σκ:" + cut(val.product_name || val.product || val.pesticide_key || "—", 50) + " πρ:" + (val.protection_days ?? val.days ?? "—") + "ημ PHI:" + (val.phi_days ?? val.phi ?? "—");
    if (v === "inspection_declaration") return "στόχοι:" + tg + (val.found != null ? " βρέθηκε:" + val.found : "") + (val.note ? " σημ:" + cut(val.note, 80) : "");
    if (v === "action_log") return cut(val.summary || val.x || JSON.stringify(val), 110);
    return cut(JSON.stringify(val), 140);
  }
  return cut(val, 140);
}
function squash(v, rows) { // ίδιες εγγραφές (ίδια ημέρα γεγονότος + ίδιο κείμενο) → μία με ×N
  const map = new Map();
  for (const x of rows) {
    const key = new Date(when(v, x)).toISOString().slice(0, 10) + "|" + fmt(v, x);
    const o = map.get(key) || { ev: when(v, x), reg: Date.parse(x.time), txt: fmt(v, x), n: 0 };
    o.n++; o.reg = Math.min(o.reg, Date.parse(x.time)); map.set(key, o);
  }
  return [...map.values()].sort((a, b) => a.ev - b.ev);
}
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " · part=" + PART + " · days=" + DAYS + " ===");
  let devs = (await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300")) || [];
  devs.sort((a, b) => String(a.name).localeCompare(String(b.name), "el"));
  console.log(P + "αγροί " + devs.length);
  const since = new Date(Date.now() - DAYS * 864e5).toISOString();
  const tot = {}, totNew = {}, kindsAll = {}; let pushTot = 0, pushFields = 0, withFarmer = 0, idx = -1;
  for (const v of FARMER) { tot[v] = 0; totNew[v] = 0; }
  const quiet = []; // αγροί με ειδοποιήσεις κινδύνου αλλά καμία απάντηση αγρότη
  for (const d of devs) {
    const name = cut(d.name || ((d.tags || []).find((t) => t.key === "name") || {}).value || d.id, 34), F = {};
    let any = false;
    for (const v of FARMER) {
      let a = [];
      try { a = await get(`/device/${d.id}/data?variable=${v}&qty=${v === "action_log" ? 200 : 500}&ordination=descending`); } catch (e) { F[v] = null; continue; }
      a = (a || []).filter((x) => !(typeof x.value === "string" && x.value === "init"));
      F[v] = a; tot[v] += a.length; totNew[v] += a.filter((x) => Date.parse(x.time) >= LAST_AUDIT).length;
      if (a.length) any = true;
    }
    let push = [];
    try { push = await get(`/device/${d.id}/data?variables=push_alert&qty=1000&start_date=${encodeURIComponent(since)}&ordination=ascending`); } catch (e) { push = []; }
    const k = {};
    for (const r of push) { const x = (r.metadata && r.metadata.kind) || "?"; k[x] = (k[x] || 0) + 1; kindsAll[x] = (kindsAll[x] || 0) + 1; }
    pushTot += push.length; if (push.length) pushFields++;
    const risk = push.filter((r) => r.metadata && r.metadata.kind === "risk");
    const answered = (F.spray_declaration || []).length + (F.inspection_declaration || []).length + (F.field_calendar || []).length;
    if (risk.length && !answered) quiet.push(name + ":" + risk.length);
    if (any) withFarmer++;
    if (!any && !push.length) continue;
    idx++;
    if (idx < FROM || idx > TO) continue;
    const head = name + " [" + cfg(d) + "]";
    const cnt = FARMER.map((v) => v.replace(/_declaration|field_|_log|declaration_/g, "") + "=" + (F[v] ? F[v].length : "ERR")).join(" ");
    if (PART === "sum") {
      if (any) console.log(P + "S|" + idx + "|" + head + "|" + cnt + "|push " + DAYS + "ημ: " + JSON.stringify(k));
    } else if (PART === "rec") {
      if (!any) continue;
      console.log(P + "R|" + idx + "|" + head + "|" + cnt);
      for (const v of FARMER) {
        const rows = F[v] || [];
        if (!rows.length) continue;
        if (v === "action_log") {
          const s = squash(v, rows);
          console.log(P + "  action_log " + rows.length + " · " + d16(new Date(s[0].ev).toISOString()) + " → " + d16(new Date(s[s.length - 1].ev).toISOString()) + " · τελευταίες: " + s.slice(-4).map((o) => d10(new Date(o.ev).toISOString()) + " " + o.txt).join(" ¦ "));
          continue;
        }
        const out = squash(v, rows).map((o) => {
          const ev = new Date(o.ev).toISOString(), late = Math.round((o.reg - o.ev) / 864e5);
          const before = risk.filter((r) => { const t = Date.parse(r.time); return t <= o.ev && t >= o.ev - 14 * 864e5; })
            .map((r) => d10(r.time) + " " + cut(String(r.value).replace(/^\[[^\]]*\]\s*/, "").replace(/ — δείτε.*$/, ""), 90));
          return d16(ev) + (o.n > 1 ? " ×" + o.n : "") + (Math.abs(late) >= 1 ? " (καταχ. " + (late > 0 ? "+" : "") + late + "ημ)" : "") + " " + o.txt
            + (o.ev >= Date.parse(since) ? " ⟵πριν14ημ:[" + (before.length ? before.join("; ") : "καμία") + "]" : "");
        }).join(" ¦ ");
        const line = "  " + v + "(" + rows.length + "): " + out;
        for (let i = 0; i < line.length; i += 1700) console.log(P + line.slice(i, i + 1700));
      }
    } else if (PART === "alerts") {
      if (!push.length) continue;
      const byDay = {};
      for (const r of risk) { const day = d10(r.time); (byDay[day] = byDay[day] || []).push(cut(String(r.value).replace(/^\[[^\]]*\]\s*Σοβαρός κίνδυνος:\s*/, "").replace(/ — δείτε.*$/, ""), 80)); }
      const line = "A|" + idx + "|" + head + "|" + JSON.stringify(k) + "|" + cnt + "|κίνδυνος: " + Object.keys(byDay).map((day) => day + " " + byDay[day].join(" / ")).join(" ¦ ");
      for (let i = 0; i < line.length; i += 1700) console.log(P + line.slice(i, i + 1700));
    }
  }
  console.log(P + "T|αγρότης σύνολο: " + FARMER.map((v) => v + "=" + tot[v] + " (από 14/10: " + totNew[v] + ")").join(" · ") + " · αγροί με κάτι=" + withFarmer + "/" + devs.length);
  console.log(P + "T|push " + DAYS + "ημ: σύνολο=" + pushTot + " · αγροί=" + pushFields + "/" + devs.length + " · είδη=" + JSON.stringify(kindsAll));
  for (let i = 0; i < quiet.length; i += 14) console.log(P + "Q|κίνδυνος χωρίς καμία απάντηση αγρότη (αγρός:πλήθος): " + quiet.slice(i, i + 14).join(" · "));
  console.log(P + "=== ΤΕΛΟΣ · γραμμές αγρών " + (idx + 1) + " ===");
})();
