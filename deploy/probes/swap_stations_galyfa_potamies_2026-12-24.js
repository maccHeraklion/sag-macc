// SAG — PROBE ΑΛΛΑΓΗΣ · T-STATIONSWAP-01 · ΕΤΡΕΞΕ 24/12/2026 17:46:57 UTC (SC-0054). Σταθμοί 04e8 → ΓΑΛΥΦΑ, 047e → ΠΟΤΑΜΙΕΣ.
// Χωρίς scope = DRY (μόνο ανάγνωση). {"dry":false} = εφαρμογή. {"dry":false,"to":"previous"} = επιστροφή στα παλιά.
// Αλλάζει ΜΟΝΟ: πηγή + device_api_token + station_map των 2 widgets, και την ετικέτα devices των 2 εγγραφών αγρού.
// ΔΕΝ αλλάζει: σταθμούς, ιστορικό, ονόματα, συνδέσμους, θέσεις, συνδρομές, πρόσβαση. Δεν τυπώνει token.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "SWP|";
const S47 = "684c39adfcf7b1000a8dd206", S48 = "684c458bcd7675000a9ae991";
const PLACES = [
  { name: "ΓΑΛΥΦΑ", dash: "6a071653d88755000ba2daca", wid: "6a07177e8b1599000c0f5054", field: "6992b1c95edec6000aab2e68", correct: S48, previous: S47 },
  { name: "ΠΟΤΑΜΙΕΣ", dash: "6a4c273293aca2000cc01bf5", wid: "6a4c274d93aca2000cc02296", field: "6992b14abb5708000a52e61f", correct: S47, previous: S48 },
];
let scope = {}; try { const d = JSON.parse(process.env.T_ANALYSIS_DATA || "{}"); scope = Array.isArray(d) ? d[0] || {} : d; } catch (_) { /* χωρίς scope */ }
const DRY = scope.dry !== false, TO = scope.to === "previous" ? "previous" : "correct";
async function call(method, p, body) { const r = await fetch(API + p, { method, headers: { Authorization: TOKEN, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(method + " " + p + " → " + JSON.stringify(j.message || r.status).slice(0, 120)); return j.result; }
const param = (w, k) => ((w.display || {}).parameters || []).find((x) => x.key === k);
const stationOf = (w) => { const s = new Set((w.data || []).map((d) => String(d.origin && d.origin.id || d.origin))); if (s.size !== 1) throw new Error("widget με " + s.size + " πηγές"); return [...s][0]; };
const tagOf = (d) => (d.tags || []).filter((t) => t.key === "devices");
const short = (id) => id === S47 ? "047e" : id === S48 ? "04e8" : "ΑΓΝΩΣΤΟΣ";
(async () => {
  console.log(P + "=== " + new Date().toISOString() + (DRY ? " DRY" : " ΕΦΑΡΜΟΓΗ") + " → " + TO);
  const st = []; for (const p of PLACES) st.push({ p, w: await call("GET", `/dashboard/${p.dash}/widget/${p.wid}`), f: await call("GET", `/device/${p.field}`) });
  // token κάθε σταθμού, από το widget που τον δείχνει τώρα
  const tok = {}; for (const s of st) { const t = param(s.w, "device_api_token"); if (!t || !t.value || /redacted/i.test(t.value)) throw new Error("λείπει device_api_token στο " + s.p.name); tok[stationOf(s.w)] = t.value; }
  if (!tok[S47] || !tok[S48] || tok[S47] === tok[S48]) throw new Error("οι δύο σταθμοί δεν είναι ένας σε κάθε widget — σταματώ");
  const plan = st.map(({ p, w, f }) => {
    const want = p[TO], now = stationOf(w), other = want === S47 ? S48 : S47;
    if (param(w, "station_name").value !== p.name) throw new Error("station_name ≠ " + p.name);
    const swap = (o) => JSON.parse(JSON.stringify(o).split(other).join(want));
    const display = swap(w.display); display.parameters.find((x) => x.key === "device_api_token").value = tok[want];
    const dt = tagOf(f); if (dt.length !== 1) throw new Error("ετικέτες devices: " + dt.length);
    const cur = JSON.parse(dt[0].value); if (Object.keys(cur).join() !== "s2120" || ![S47, S48].includes(cur.s2120)) throw new Error("απρόσμενη ετικέτα devices στο " + p.name);
    const tags = f.tags.map((t) => t.key === "devices" ? { ...t, value: JSON.stringify({ s2120: want }) } : t);
    console.log(P + p.name + "|ταμπλό " + short(now) + " → " + short(want) + "|εγγραφή " + short(cur.s2120) + " → " + short(want) + "|ετικέτες " + f.tags.length + " → " + tags.length);
    return { p, want, wNeed: now !== want, fNeed: cur.s2120 !== want, data: swap(w.data), display, tags, oldTags: f.tags };
  });
  if (DRY) { console.log(P + "=== ΤΕΛΟΣ DRY, δεν γράφτηκε τίποτα"); return; }
  for (const x of plan) { if (x.wNeed) await call("PUT", `/dashboard/${x.p.dash}/widget/${x.p.wid}`, { data: x.data, display: x.display }); if (x.fNeed) await call("PUT", `/device/${x.p.field}`, { tags: x.tags }); }
  let ok = true; for (const x of plan) {
    const w = await call("GET", `/dashboard/${x.p.dash}/widget/${x.p.wid}`), f = await call("GET", `/device/${x.p.field}`);
    const rest = (t) => JSON.stringify(t.filter((y) => y.key !== "devices").map((y) => y.key + "=" + y.value).sort());
    const good = stationOf(w) === x.want && param(w, "device_api_token").value === tok[x.want] && Object.keys(JSON.parse(param(w, "station_map").value)).join() === x.want && param(w, "station_name").value === x.p.name && JSON.parse(tagOf(f)[0].value).s2120 === x.want && rest(f.tags) === rest(x.oldTags);
    ok = ok && good; console.log(P + "ΕΠΑΛΗΘΕΥΣΗ|" + x.p.name + "|" + short(stationOf(w)) + "|" + (good ? "✔" : "✘"));
  }
  console.log(P + "=== ΤΕΛΟΣ " + (ok ? "ΣΩΣΤΟ" : "ΛΑΘΟΣ: τρέξε {\"dry\":false,\"to\":\"" + (TO === "correct" ? "previous" : "correct") + "\"}"));
})().catch((e) => console.log(P + "FATAL|" + e.message));
