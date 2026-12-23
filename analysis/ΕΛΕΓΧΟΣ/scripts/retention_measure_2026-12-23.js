// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · 23/12/2026 · T-RETENTION-6M-02 · μέτρηση πριν από τη διατήρηση 6 μηνών.
// Για κάθε όργανο: πλήθος εγγραφών ανά μήνα (query=count, κόστος ≈ 1 ανά ερώτημα). Δεν γράφει τίποτα.
// Ομάδα A = οι 31 αισθητήρες της αλλαγής· ομάδα P = αισθητήρες των τριών παραγωγών (χωρίς ελεγκτές βανών). Πολιτική 6aa2e0cf.
// Παγίδες του count: θέλει πάντα start_date, και το εύρος δεν περνά τον 1 μήνα (γι' αυτό το «Αυγ-Δεκ26» βγήκε x(...)).
// Η ρύθμιση διατήρησης ΔΕΝ επιστρέφεται από το GET /device με token ανάλυσης (τυπώνεται undefined) — διαβάζεται από το get_device.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "RT|";
const A = ["681859264f9c59000a881ace","68185926ed779e000aa85bae","6818592638b932000a2fb11b","681859265e2146000a8f48cd","681859261d3cfa000a4df347","681859262ad137000aaf1ea6","681859261d3cfa000a4df348","68185926c227a7000ad4be75","68185926f1b648000adbfe45","6818592638b932000a2fb11a","68186154ed779e000aa93d14","681861540a7b23000a5283f1","68186154c227a7000ad5ae99","681861542efa76000b9a73d0","681861548ee17b000abf980c","681861546c0953000a16a174","681861541d3cfa000a4ee07a","6818615438b932000a309624","68186154e8d40e000a68f322","67ada90670d187000a621236","67ada906caec1900096b1306","67ada906394a4d000a52b415","67ada906394a4d000a52b416","67ada906f52f96000ac71114","67ada90670d187000a621235","67ada90636089a000a15e72e","67ada906a04298000a0a1a4d","67ada90636089a000a15e72d","67ada906576be9000ab1e281","67a766e6a56e20000ae2821a","6818812a6c0953000a1ab9c8"];
const PR = { a67124: ["69f1c7b866cc6a00090edc9e","69779797803f37000a21342e","69f85a0fb313c5000901d994"],
  afec9f: ["67fe9ae85fccdd000a4bdd42","688b7dcb11758d000906fa22","69779a27a6e2fb0011490969","688cd0e4fbe87e000a219941"],
  "7fb3aa": ["684c0e90df4dd2000a09fb43","68d6691e15f048000abad6e8","679791f44c1a960009574564"] };
const MONTHS = ["2025-12","2026-01","2026-02","2026-03","2026-04","2026-05","2026-06","2026-07"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) { for (let k = 0; k < 5; k++) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); if (r.status === 429) { await sleep(3000 * (k + 1)); continue; } const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120)); return j.result; } throw new Error("429"); }
const num = (x) => { if (typeof x === "number") return x; if (Array.isArray(x)) return x.reduce((s, r) => s + (Number(r && r.value) || 0), 0); return Number(x) || 0; };
const nextMonth = (m) => { const [y, mo] = m.split("-").map(Number); return mo === 12 ? (y + 1) + "-01" : y + "-" + String(mo + 1).padStart(2, "0"); };
async function cnt(id, a, b) { try { return num(await get("/device/" + id + "/data?query=count&start_date=" + a + "&end_date=" + b)); } catch (e) { return "x(" + String(e.message).slice(0, 40) + ")"; } }
async function one(group, id) {
  try {
    const d = await get("/device/" + id);
    const cells = []; const nums = []; let tot = 0;
    for (const m of MONTHS) {
      const n = await cnt(id, m + "-01T00:00:00Z", nextMonth(m) + "-01T00:00:00Z");
      cells.push(m.slice(2) + ":" + n); nums.push(Number(n) || 0); tot += Number(n) || 0;
    }
    const rest = await cnt(id, "2026-08-01T00:00:00Z", "2026-12-24T00:00:00Z");
    console.log(P + group + "|" + d.name + "|" + d.type + "|" + d.chunk_period + "/" + d.chunk_retention + "|δημ " + String(d.created_at).slice(0, 10) + "|" + cells.join(" ") + "|Δεκ25-Ιουλ26 " + tot + "|Αυγ-Δεκ26 " + rest);
    return { cells: nums, rest: Number(rest) || 0 };
  } catch (e) { console.log(P + group + "|" + id.slice(-6) + "|ΣΦΑΛΜΑ|" + String(e.message).slice(0, 110)); return null; }
}
(async () => {
  console.log(P + "=== " + new Date().toISOString() + " | μήνες " + MONTHS.join(",") + " ===");
  const sumA = MONTHS.map(() => 0); let restA = 0;
  for (const id of A) { const r = await one("A", id); if (r) { r.cells.forEach((c, i) => { sumA[i] += c; }); restA += r.rest; } }
  console.log(P + "ΣΥΝΟΛΟ-A|" + MONTHS.map((m, i) => m.slice(2) + ":" + sumA[i]).join(" ") + "|Αυγ-Δεκ26 " + restA);
  for (const f of Object.keys(PR)) for (const id of PR[f]) await one("P-" + f, id);
  console.log(P + "=== ΤΕΛΟΣ ===");
})().catch((e) => console.log(P + "FATAL|" + e.message));
