// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · T-VALVEMAP-01 · 24/12/2026 · πολιτική 6ac171e0 (ενεργή μόνο όσο τρέχει).
// Ποιο ταμπλό δείχνει ποιον ελεγκτή βανών, σε ποιο widget, και ποια εγγραφή αγρού τον δηλώνει. Καμία εγγραφή, καμία εντολή.
// Τα ονόματα βγαίνουν μόνο στο ιδιωτικό console. Δεν τυπώνει token ή παραμέτρους.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "VM|";
const CTL = /^(valve_\d+|valve_\d+_(time_)?command|rule\d+(_set|_enable)?)$/;
async function get(p) { const r = await fetch(API + p, { headers: { Authorization: TOKEN } }); const j = await r.json().catch(() => ({})); if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 100)); return j.result; }
const pool = async (items, fn) => { let i = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (i < items.length) await fn(items[i++]); })); };
const org = (e) => String((e.origin && e.origin.id) || e.origin || "");
(async () => {
  console.log(P + "=== " + new Date().toISOString());
  let dashes = [], err = 0; for (let page = 1; ; page++) { const a = await get(`/dashboard?amount=200&page=${page}&fields=id,label,visible`); dashes = dashes.concat(a || []); if (!a || a.length < 200) break; }
  const jobs = [];
  await pool(dashes, async (d) => { try { const info = await get(`/dashboard/${d.id}`); d.visible = info.visible; for (const wid of new Set((info.arrangement || []).map((a) => a.widget_id))) jobs.push({ d, wid }); } catch (e) { err++; } });
  const by = new Map(), ids = new Set();
  await pool(jobs, async ({ d, wid }) => {
    try {
      const w = await get(`/dashboard/${d.id}/widget/${wid}`), url = String((w.display || {}).url || "");
      const c = [...new Set((w.data || []).filter((e) => org(e) && (e.variables || []).some((v) => CTL.test(v))).map(org))];
      if (!c.length) return;
      const kind = /valvesControl/.test(url) ? "έλεγχος" : /valvesRules/.test(url) ? "κανόνες" : /sagMain/.test(url) ? "κύριο" : "άλλο:" + String(w.type || "?");
      if (!by.has(d.id)) by.set(d.id, { d, rows: [] }); by.get(d.id).rows.push({ kind, c, run: w.analysis_run ? String(w.analysis_run).slice(-6) : "-" }); c.forEach((x) => ids.add(x));
    } catch (e) { err++; }
  });
  const fields = []; for (let page = 1; ; page++) { const a = await get(`/device?amount=100&page=${page}&fields=id,name,tags&filter[tags][0][key]=isField&filter[tags][0][value]=yes`); fields.push(...(a || [])); if (!a || a.length < 100) break; }
  let decl = 0; for (const f of fields) for (const t of (f.tags || []).filter((x) => x.key === "devices")) {
    let m = {}; try { m = JSON.parse(t.value) || {}; } catch (_) { console.log(P + "F!|" + f.name + "|ετικέτα devices δεν διαβάζεται"); }
    for (const [k, v] of Object.entries(m)) if (/uc511|valve/i.test(k) || [].concat(v).some((x) => ids.has(String(x)))) { decl++; console.log(P + "F|" + f.name + "|" + String(f.id).slice(-6) + "|" + k + "|" + [].concat(v).join(",")); }
  }
  for (const { d, rows } of by.values()) for (const r of rows) console.log(P + "D|" + d.label + "|" + String(d.id).slice(-6) + "|" + (d.visible === false ? "κρυφό" : "ορατό") + "|" + r.kind + "|run " + r.run + "|" + r.c.join(","));
  console.log(P + "ΣΥΝΟΛΟ|ταμπλό " + dashes.length + "|widgets " + jobs.length + "|ταμπλό με ελεγκτή " + by.size + "|διαφορετικοί ελεγκτές " + ids.size + "|εγγραφές αγρών " + fields.length + "|δηλώσεις " + decl + "|σφάλματα " + err);
  console.log(P + "=== ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
