// SAG — PROBE · μόνο ανάγνωση: μήκος της ετικέτας ρυθμίσεων κάθε αγρού (όριο 1.900 χαρακτήρες) πριν από δύο νέα πεδία (έως 54 χαρακτήρες, T-NEMLAB-01).
const H = { headers: { Authorization: process.env.T_ANALYSIS_TOKEN } }, HOSTS = ["carrot", "cucumber", "eggplant", "melon", "pepper", "tomato", "watermelon", "zucchini"];
(async () => {
  const j = await (await fetch("https://api.us-e1.tago.io/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300&fields[]=id&fields[]=tags", H)).json();
  if (!j.status) { console.log("TL|ERR|" + String(j.message).slice(0, 100)); return; }
  const L = []; for (const d of j.result) { const t = (d.tags || []).find((x) => x.key === "configuration"); if (!t) continue; let c = {}; try { c = JSON.parse(t.value); } catch (e) {}
    L.push({ s: String(d.id).slice(-6), n: String(t.value).length, nem: (c.crops || [{ cultivation_type: c.cultivation_type }]).some((q) => HOSTS.includes(q.cultivation_type)) }); }
  L.sort((a, b) => b.n - a.n); const N = L.filter((x) => x.nem);
  console.log("TL|αγροί=" + j.result.length + "|με ρύθμιση=" + L.length + "|μέγιστο=" + L.slice(0, 3).map((x) => x.s + ":" + x.n).join(" ") + "|με νηματώδεις=" + N.map((x) => x.s + ":" + x.n).join(" ") + "|δεν χωρούν=" + N.filter((x) => x.n + 54 > 1900).length);
})();
