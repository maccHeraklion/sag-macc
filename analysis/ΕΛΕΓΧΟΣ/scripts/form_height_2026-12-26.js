// SAG — PROBE · T-FORMUX-01: ύψος της φόρμας ρυθμίσεων 22 (KEK 30.5) → 9 σε 21 ταμπλό αγρών. ΟΧΙ το πρότυπο 68f92649 (Κώστας), ΟΧΙ staging.
// scope: {} = μόνο ανάγνωση + αντίγραφο (BK|) · {"dry":false,"only":"first"} = μόνο το πρώτο · {"dry":false} = όλα · {"dry":false,"back":true} = επιστροφή στο παλιό ύψος.
// Αλλάζει ΕΝΑΝ αριθμό (height) του ενός widget. Μετά συγκρίνει ολόκληρη τη διάταξη και τις καρτέλες· σε διαφορά γράφει πίσω το αντίγραφο και σταματά.
const crypto = require("crypto"), API = "https://api.us-e1.tago.io", TOKEN = process.env.T_ANALYSIS_TOKEN, NEW = 9;
let S = {}; try { const s = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); S = (Array.isArray(s) ? s[0] : s) || {}; } catch (e) { /* ανάγνωση */ }
const DRY = String(S.dry) !== "false", BACK = String(S.back) === "true";
const IDS = ["692779499f02df000a198f9c", "697668c4093f0f000b9a102b", "697668d3de8115000a625118", "697669e6421b0d000a1d6289", "69766a44421b0d000a1d6a31", "69e0aa6654a00e000aa67136", "6aec978d0120f0000c6479e5",
  "6af31a2ccd6a89000ca0178c", "6a425d5179b84e000b38a677", "6a841fdb052bf2000ce06517", "699733fa0afb26000a2aeaab", "6a4b9dac61916f000cbda82e", "6a61dfb91965a7000cedba9f", "6927edd0dc0eee000a59bb15",
  "69766812f01b55000ad86718", "697668a9c8a765000a4fb357", "691b630b9a653f000a9e60bf", "69766a61312a11000a1faa12", "69766a3d421b0d000a1d69bf", "69766a55a16354000a03c834", "6a424cb4eb6593000ca19fe1"];
const old = (id) => (id === IDS[0] ? 30.5 : 22);
async function api(p, body) {
  const r = await fetch(API + p, { method: body ? "PUT" : "GET", headers: { Authorization: TOKEN, "Content-Type": "application/json" }, body: body && JSON.stringify(body) }), j = await r.json().catch(() => ({}));
  if (!j.status) throw new Error(p.slice(0, 40) + " " + JSON.stringify(j.message || j).slice(0, 120)); return j.result;
}
const srt = (o) => (Array.isArray(o) ? o.map(srt) : o && typeof o === "object" ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, srt(o[k])])) : o);
const key = (a) => JSON.stringify([...a].sort((x, y) => String(x.widget_id).localeCompare(String(y.widget_id))).map(srt));
const rest = (d) => JSON.stringify(srt({ l: d.label, t: d.tabs, g: d.tags, v: d.visible }));
(async () => {
  const C = { ok: 0, already: 0, bad: 0 }; console.log(`HT|${DRY ? "ΑΝΑΓΝΩΣΗ" : BACK ? "ΕΠΙΣΤΡΟΦΗ" : "ΑΛΛΑΓΗ"}|${new Date().toISOString()}`);
  for (const id of S.only === "first" ? IDS.slice(0, 1) : IDS) {
    const t = "…" + id.slice(-6);
    try {
      const d = await api("/dashboard/" + id), A = d.arrangement || [], tab = (d.tabs || []).filter((x) => x.value === "Παραμετροποίηση").map((x) => x.key), c = A.filter((x) => tab.includes(x.tab));
      if (tab.length !== 1 || c.length !== 1) { C.bad++; console.log(`HT|STOP|${t}|καρτέλες=${tab.length} widgets=${c.length}`); if (!DRY) break; continue; }
      const w = await api(`/dashboard/${id}/widget/${c[0].widget_id}`), form = /html_files\/configuration\.html/.test(JSON.stringify(w.display || {}));
      const from = BACK ? NEW : old(id), to = BACK ? old(id) : NEW, h = Number(c[0].height);
      if (DRY) { const b = JSON.stringify(A); console.log(`BK|${id}|${crypto.createHash("sha256").update(b).digest("hex").slice(0, 12)}|${b}`); }
      if (!form || (h !== from && h !== to)) { C.bad++; console.log(`HT|STOP|${t}|φόρμα=${form} ύψος=${h}`); if (!DRY) break; continue; }
      if (h === to) { C.already++; console.log(`HT|ΗΔΗ|${t}|${h}`); continue; }
      if (DRY) { C.ok++; console.log(`HT|ΘΑ ΑΛΛΑΞΕΙ|${t}|${h}→${to}|widgets=${A.length}`); continue; }
      const N = A.map((x) => (x === c[0] ? { ...x, height: to } : x)); await api("/dashboard/" + id, { arrangement: N });
      // Το TagoIO επιστρέφει για λίγο την παλιά εικόνα μετά την εγγραφή (26/12: KEK, ΕΠΑΛ) — περιμένουμε έως ~30 s πριν το πούμε διαφορά.
      let e, n = 0, good = false; for (; n < 8 && !good; n++) { if (n) await new Promise((z) => setTimeout(z, 4000)); e = await api("/dashboard/" + id); good = key(e.arrangement || []) === key(N) && rest(e) === rest(d); }
      if (!good) {
        const same = key(e.arrangement || []) === key(A); await api("/dashboard/" + id, { arrangement: A }); C.bad++;
        console.log(`HT|ΔΙΑΦΟΡΑ → ΕΠΑΝΑΦΟΡΑ|${t}|${same ? "μένει η παλιά διάταξη" : rest(e) !== rest(d) ? "αλλαγή εκτός διάταξης" : "άλλη διάταξη"}`); break;
      }
      C.ok++; console.log(`HT|OK|${t}|${h}→${to}|widgets=${A.length}|αναγνώσεις=${n}`);
    } catch (e) { C.bad++; console.log(`HT|ERR|${t}|${e.message}`); if (!DRY) break; }
  }
  console.log(`HT|ΣΥΝΟΛΟ|εντάξει=${C.ok} ήδη=${C.already} πρόβλημα=${C.bad}`);
})();
