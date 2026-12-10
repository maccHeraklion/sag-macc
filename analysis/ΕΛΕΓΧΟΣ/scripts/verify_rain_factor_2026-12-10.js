// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · 10/12/2026 · επαλήθευση της απάντησης προς τον ερευνητή ΕΛΓΟ (rain_height = ένταση × 5/60).
// Α. Ζωντανός κώδικας του connector των S2120 (67adaf5b): sha (LF) σε σύγκριση με payload_parsers/sensecap_s210_parser.js του git·
//    τυπώνει ΜΟΝΟ τις γραμμές που αφορούν βροχή. Β. Parser συσκευής (payload_decoder) των 052A/054F: αν αγγίζει βροχή.
// Γ. Εμπειρικά: rain_height (Νοε–Δεκ) στους 052A, 054F (10΄) και 0401 (5΄): βήμα, μη μηδενικές τιμές, και αν τιμή × 12 είναι
//    «στρογγυλή» ένταση (πολλαπλάσιο 0,1 mm/h) — δηλαδή αν η τιμή είναι ένταση × 5/60.
// Πολιτικές 6ad63aec (connectors, ενεργή μόνο κατά την εκτέλεση) + 6aa2e0cf (συσκευές). Δεν γράφει τίποτα.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "VR|";
const crypto = require("crypto");
const RAW = "https://raw.githubusercontent.com/maccHeraklion/sag-macc/main/payload_parsers/sensecap_s210_parser.js";
async function get(path) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 120)); return j.result; }
const lf = (s) => String(s).replace(/^﻿/, "").replace(/\r\n/g, "\n").trim();
const sha = (s) => crypto.createHash("sha256").update(lf(s)).digest("hex").slice(0, 16);
const dec = (b) => { try { return Buffer.from(String(b || ""), "base64").toString("utf8"); } catch (e) { return ""; } };
(async () => {
  try {
    const c = await get("/connector/67adaf5b36089a000a16aa5a");
    const code = dec(c.payload_decoder); const git = await (await fetch(RAW)).text();
    console.log(P + `CONNECTOR|${c.name}|μέγεθος ${code.length}|sha ${sha(code)}|git ${sha(git)}|${sha(code) === sha(git) ? "ΙΔΙΟΣ ΜΕ GIT" : "ΔΙΑΦΕΡΕΙ"}`);
    code.split("\n").forEach((l, i) => { if (/rain/i.test(l)) console.log(P + `CONNECTOR-ΓΡ${i + 1}|${l.trim().slice(0, 180)}`); });
  } catch (e) { console.log(P + "CONNECTOR|σφάλμα " + e.message); }
  for (const [id, nm] of [["683379a2038bf5000a7eaaf3", "052A"], ["683379ed697657000a7185e2", "054F"]]) {
    try { const d = await get(`/device/${id}`); const code = dec(d.payload_decoder);
      console.log(P + `DEVICE-PARSER|${nm}|μέγεθος ${code.length}|αγγίζει βροχή: ${/rain/i.test(code) ? "ΝΑΙ" : "όχι"}`);
      code.split("\n").forEach((l, i) => { if (/rain/i.test(l)) console.log(P + `DEVICE-${nm}-ΓΡ${i + 1}|${l.trim().slice(0, 160)}`); });
    } catch (e) { console.log(P + `DEVICE-PARSER|${nm}|σφάλμα ${e.message}`); }
  }
  const st = await get(`/device?amount=200&fields[]=id&fields[]=name&filter[tags][0][key]=type&filter[tags][0][value]=s2120`);
  for (const nm of ["052A", "054F", "0401"]) {
    const d = st.find((x) => x.name.endsWith(nm)); if (!d) { console.log(P + nm + "|δεν βρέθηκε"); continue; }
    const r = await get(`/device/${d.id}/data?variables[]=rain_height&start_date=2026-10-15T00:00:00Z&qty=10000`);
    const t = r.map((x) => Date.parse(x.time)).sort((a, b) => a - b); const dd = []; for (let i = 1; i < t.length; i++) dd.push((t[i] - t[i - 1]) / 60000); dd.sort((a, b) => a - b);
    const nz = r.map((x) => Number(x.value)).filter((v) => v > 0);
    const round = nz.filter((v) => { const i = v * 12; return Math.abs(i * 10 - Math.round(i * 10)) < 1e-6; }).length;
    const ex = nz.slice(0, 8).map((v) => `${+v.toFixed(5)}→${+(v * 12).toFixed(4)}`).join(" ");
    console.log(P + `${nm}|μετρήσεις ${r.length}|διάμεσο βήμα ${dd.length ? dd[Math.floor(dd.length / 2)] : "—"}΄|μη μηδενικές ${nz.length}|×12 πολλαπλάσιο 0,1: ${round}/${nz.length}|παραδείγματα τιμή→×12: ${ex}`);
  }
  console.log(P + "ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
