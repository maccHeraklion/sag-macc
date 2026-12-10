// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · 10/12/2026 · ερώτημα ερευνητή ΕΛΓΟ: rain_height = ένταση × 5/60 σταθερά, ενώ σταθμοί στέλνουν ανά 10΄.
// Για κάθε σταθμό S2120: αγρός, διάμεσο βήμα μετρήσεων (λεπτά) σε 3 περιόδους (Ιούν 2026, Οκτ 2026, Δεκ 2026), αν γράφει rain_height
// (εκτίμηση από ένταση) ή rain_height_acc (μετρητής). Πολιτική 6aa2e0cf. Δεν γράφει τίποτα. ~10 χιλ. αναγνώσεις.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "RS|";
async function get(path) { for (let k = 0; k < 4; k++) { const r = await fetch(API + path, { headers: { Authorization: TOKEN } }); if (r.status === 429) { await new Promise((s) => setTimeout(s, 1500 * (k + 1))); continue; } const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(String(JSON.stringify(j.message || j)).slice(0, 100)); return j.result; } throw new Error("429"); }
const med = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
async function step(id, v, s, e) { const r = await get(`/device/${id}/data?variables[]=${v}&start_date=${s}&end_date=${e}&qty=120`); const t = r.map((x) => Date.parse(x.time)).sort((a, b) => a - b); const d = []; for (let i = 1; i < t.length; i++) d.push((t[i] - t[i - 1]) / 60000); return { n: r.length, m: med(d) }; }
(async () => {
  const st = await get(`/device?amount=200&fields[]=id&fields[]=name&fields[]=tags&filter[tags][0][key]=type&filter[tags][0][value]=s2120`);
  const fields = await get(`/device?amount=200&fields[]=id&fields[]=name&fields[]=tags&filter[tags][0][key]=isField&filter[tags][0][value]=yes`);
  const fieldOf = new Map(); for (const f of fields) { const t = (f.tags || []).find((x) => x.key === "devices"); let m = {}; try { m = JSON.parse(t ? t.value : "{}"); } catch (e) {} const nm = ((f.tags || []).find((x) => x.key === "name") || {}).value || f.name; for (const v of Object.values(m)) for (const id of [].concat(v)) if (typeof id === "string") fieldOf.set(id, (fieldOf.get(id) ? fieldOf.get(id) + "+" : "") + nm); }
  for (const d of st) {
    const elgo = (d.tags || []).some((t) => t.key === "topalidouType" && t.value === "weatherStation");
    try {
      const W = [["Ιουν", "2026-06-10T00:00:00Z", "2026-06-12T00:00:00Z"], ["Οκτ", "2026-10-10T00:00:00Z", "2026-10-12T00:00:00Z"], ["Δεκ", "2026-12-07T00:00:00Z", "2026-12-09T00:00:00Z"]];
      const parts = []; for (const [k, a, b] of W) { const s = await step(d.id, "air_temperature", a, b); parts.push(`${k} ${s.m == null ? "—" : Math.round(s.m) + "΄"}`); }
      const rh = await get(`/device/${d.id}/data?variables[]=rain_height&start_date=2026-11-01T00:00:00Z&qty=1`);
      const ra = await get(`/device/${d.id}/data?variables[]=rain_height_acc&start_date=2026-11-01T00:00:00Z&qty=1`);
      console.log(P + `${elgo ? "ΕΛΓΟ" : "—"}|${d.name}|${fieldOf.get(d.id) || "χωρίς αγρό"}|βήμα ${parts.join(" · ")}|${ra.length ? "ΜΕΤΡΗΤΗΣ" : rh.length ? "ΕΚΤΙΜΗΣΗ ×5/60" : "χωρίς βροχή Νοε–Δεκ"}`);
    } catch (e) { console.log(P + d.name + "|σφάλμα " + e.message); }
  }
  console.log(P + "ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
