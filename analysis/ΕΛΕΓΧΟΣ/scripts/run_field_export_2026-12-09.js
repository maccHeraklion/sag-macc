// SAG — PROBE · εκτέλεση της εξαγωγής αγρού (fieldExportData 6a884b5c) για ένα αγρό και διάστημα · 9/12/2026.
// Αίτημα Μιχάλη: CSV τελευταίου εξαμήνου για ΚΑΜΠΑΝΗΣ ΧΡΗΣΤΟΣ και Καμπιτάκης BIO Olive Oil, μόνο μετρήσεις.
// Γιατί probe: το run_analysis του MCP στέλνει το scope ως ΕΝΑ αντικείμενο, ενώ η εξαγωγή περιμένει λίστα πεδίων φόρμας.
// Το email ΔΕΝ γράφεται εδώ (δημόσιο repo): έρχεται από το scope της εκτέλεσης του probe {field, start, end, email}.
// Η πρόοδος (validationExport) και το export_log γράφονται στον ίδιο τον αγρό (device = field), όχι σε φόρμα άλλου πελάτη.
// Πολιτική 6b19c328 (Analysis access + run_analysis ΜΟΝΟ στην 6a884b5c) ενεργή μόνο κατά την εκτέλεση.
const TOKEN = process.env.T_ANALYSIS_TOKEN;
const API = "https://api.us-e1.tago.io";
const EXPORT_ID = "6a884b5ce36742000c656d04";
(async () => {
  let o = {};
  try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); o = (Array.isArray(sc) ? sc[0] : sc) || {}; } catch (e) { /* κενό */ }
  const field = String(o.field || ""), email = String(o.email || "");
  const start = String(o.start || ""), end = String(o.end || "");
  if (!/^[0-9a-f]{24}$/.test(field) || !email.includes("@") || !Date.parse(start) || !Date.parse(end)) return console.log("ΣΤΟΠ · λείπει field/email/start/end");
  const scope = [
    { variable: "time_period", value: start + " – " + end, device: field, metadata: { start_date: start, end_date: end } },
    { variable: "location", value: field, device: field },
    { variable: "email", value: email, device: field },
  ];
  const r = await fetch(`${API}/analysis/${EXPORT_ID}/run`, { method: "POST", headers: { Authorization: TOKEN, "Content-Type": "application/json" }, body: JSON.stringify({ scope }) });
  const j = await r.json().catch(() => ({}));
  console.log(`EXPORT_RUN · αγρός ${field} · ${start} → ${end} · ${j.status ? "ΞΕΚΙΝΗΣΕ" : "ΑΠΟΤΥΧΙΑ " + JSON.stringify(j.message || j).slice(0, 200)}`);
})();
