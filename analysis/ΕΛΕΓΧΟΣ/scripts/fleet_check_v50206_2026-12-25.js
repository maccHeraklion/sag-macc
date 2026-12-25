// SAG — PROBE ΑΝΑΓΝΩΣΗΣ (ΜΟΝΟ ΑΝΑΓΝΩΣΗ) · έλεγχος στόλου μετά τον v50.206 (SC-0061, T-NEMTIER-01). Δεν γράφει τίποτα. Χωρίς ονόματα.
// scope {"since":"<ISO UTC>"}: 3 πακέτα ανά αγρό. Α = πρώτο πακέτο μετά, Β = τελευταίο πριν, Γ = το προηγούμενό του.
// Συγκρίνει μήνυμα/λίτρα άρδευσης, κάρτες και μέγεθος Β→Α με τη φυσική ωριαία μεταβολή Γ→Β του παλιού πυρήνα.
const zlib = require("zlib");
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "FC|", WANT = "v50.206";
let o = {}; try { o = JSON.parse(process.env.T_ANALYSIS_DATA || "{}"); if (Array.isArray(o)) o = o[0] || {}; } catch (e) { o = {}; }
const SINCE = Date.parse(o.since || "");
async function get(p) { const j = await (await fetch(API + p, { headers: { Authorization: TOKEN } })).json().catch(() => ({})); if (!j.status) throw new Error(JSON.stringify(j.message || j).slice(0, 120)); return j.result; }
const V = (x, k) => (x && x[k] && x[k].value !== undefined) ? x[k].value : undefined;
const cut = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const unpack = (r) => JSON.parse(zlib.inflateRawSync(Buffer.from(String(r.metadata.data), "base64")).toString("utf8"));
const NEM = /^(i75|fir_message_meloidogyne_incognita)$/, CARD = /^(i\d\d|fir_message_.+)$/;
function cmp(b1, b0, onDiff) {
  const t = { crops: 0, msg: 0, litres: 0, cards: 0, lost: 0 };
  for (const c of b1.crops || []) {
    const pc = (b0.crops || []).find((x) => String(x.id).toLowerCase() === String(c.id).toLowerCase()); if (!pc) continue;
    t.crops++; const I1 = c.indicators || {}, I0 = pc.indicators || {}, cid = String(c.id).split(":")[1];
    const m1 = cut(V(I1, "irrigation_message"), 60), m0 = cut(V(I0, "irrigation_message"), 60), L1 = Number(V(I1, "grossIrrigationLiters")), L0 = Number(V(I0, "grossIrrigationLiters"));
    const big = Number.isFinite(L1) !== Number.isFinite(L0) || (Number.isFinite(L1) && Math.abs(L1 - L0) > Math.max(500, 0.2 * Math.max(L0, L1)));
    if (m1 !== m0) t.msg++; if (big) t.litres++; if ((m1 !== m0 || big) && onDiff) onDiff("C|" + cid + "|L " + L0 + "→" + L1 + "|" + m0 + " → " + m1);
    for (const k of new Set([...Object.keys(I1), ...Object.keys(I0)])) { if (!CARD.test(k) || NEM.test(k)) continue;
      if (I0[k] && !I1[k]) t.lost++; if (String(V(I1, k)) !== String(V(I0, k))) { t.cards++; if (onDiff) onDiff("F|" + cid + "|" + k + "|" + cut(V(I0, k), 25) + " → " + cut(V(I1, k), 25)); } }
    if (onDiff) for (const k of Object.keys(I1)) if (NEM.test(k)) onDiff("N|" + cid + "|" + cut(V(I0, k), 45) + " → " + cut(V(I1, k), 45) + "|" + cut((I1[k].metadata || {}).text, 230));
  }
  return t;
}
(async () => {
  if (!Number.isFinite(SINCE)) { console.log(P + "ΑΚΥΡΟ: λείπει since"); return; }
  const devs = await get("/device?filter[tags][0][key]=isField&filter[tags][0][value]=yes&amount=300&fields[]=id");
  const T = { fields: devs.length, records: 0, bundle: 0, want: 0, other: {}, notYet: 0, err: 0, b64Before: 0, b64After: 0, max: 0 }, A = {}, B = {};
  const add = (S, t) => { for (const k in t) S[k] = (S[k] || 0) + t[k]; };
  await Promise.all([0, 1, 2, 3].map(async (w) => { for (let i = w; i < devs.length; i += 4) { const s6 = String(devs[i].id).slice(-6); try {
    const rr = (await get(`/device/${devs[i].id}/data?variables[]=field_bundle&qty=3`)).filter((r) => (T.records++, r.metadata && r.metadata.data)); if (!rr.length) continue; T.bundle++;
    const aft = rr.filter((r) => Date.parse(r.time) >= SINCE), bef = rr.filter((r) => Date.parse(r.time) < SINCE);
    if (!aft.length) { T.notYet++; console.log(P + "S|" + s6 + "|τελευταίο πακέτο " + String(rr[0].time).slice(0, 16)); continue; }
    const a = unpack(aft[0]), ver = String(V(a.shared || {}, "kernel_version") || "—").slice(0, 7); if (ver === WANT) T.want++; else T.other[ver] = (T.other[ver] || 0) + 1;
    const la = aft[0].metadata.data.length; T.max = Math.max(T.max, la);
    if (bef[0]) { T.b64After += la; T.b64Before += bef[0].metadata.data.length; add(A, cmp(a, unpack(bef[0]), (s) => console.log(P + s6 + "|" + s))); }
    if (bef[1]) add(B, cmp(unpack(bef[0]), unpack(bef[1]), null));
  } catch (e) { T.err++; console.log(P + "E|" + s6 + "|" + cut(e.message, 100)); } } }));
  console.log(P + "ΣΥΝΟΛΟ|" + JSON.stringify(T)); console.log(P + "ΝΕΟΣ_ΕΝΑΝΤΙ_ΠΑΛΙΟΥ|" + JSON.stringify(A)); console.log(P + "ΠΑΛΙΟΣ_ΩΡΑ_ΜΕ_ΩΡΑ|" + JSON.stringify(B));
})().catch((e) => console.log(P + "ERR|" + e.message));
