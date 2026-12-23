// ════════════════════════════════════════════════════════════════════════════
// SAG · consumptionDaily — ΗΜΕΡΗΣΙΑ ΚΑΤΑΝΑΛΩΣΗ TagoIO ΑΝΑ ΑΓΡΟ ΚΑΙ ΣΥΣΚΕΥΗ
// T-CONSUMPTION-01 (22/12/2026, αίτημα Μιχάλη: «κάνε το μέσα στη Διαχείριση → Εποπτεία
// συστήματος σαν ένα νέο Tab»). ΜΟΝΟ ανάγνωση συσκευών· γράφει ΜΟΝΟ στη «SAG Εποπτεία».
// ════════════════════════════════════════════════════════════════════════════
//
// ΤΙ ΜΕΤΡΑ, για κάθε συσκευή του λογαριασμού:
//   c24 = εγγραφές που μπήκαν τις τελευταίες 24 ώρες (query=count)
//   c7  = εγγραφές που μπήκαν τις τελευταίες 7 ημέρες (query=count) → μέσος όρος ημέρας = c7/7
//   s   = εγγραφές που κρατά σήμερα η συσκευή (data_amount) → μερίδιο στο όριο αποθήκευσης
//   διατήρηση (chunk_retention/period), τύπος (mutable/immutable), ετικέτα type, τελευταία είσοδος.
// Σε ποιον αγρό ανήκει: ετικέτα `devices` (JSON όνομα → id) κάθε συσκευής-αγρού (isField=yes),
// όπως στο warehouseSnapshot. Ένα όργανο σε Ν αγρούς μοιράζεται 1/Ν στον καθένα (το κάνει το widget).
// Επιπλέον τα όρια/χρήση του λογαριασμού (/profile/:id/summary — δεν κοστίζει Data Output).
//
// ── ΚΟΣΤΟΣ (εκτίμηση πριν την πρώτη εκτέλεση) ─────────────────────────────────
// ~2 ερωτήματα συνάθροισης ανά συσκευή (μετρούν ~1 ανάγνωση το καθένα) + data_amount + 3–4 λίστες
// ≈ 600 αναγνώσεις/ημέρα (≈ 18 χιλ./μήνα από τα 38 εκατ.)· ~17 εγγραφές/ημέρα στην Εποπτεία·
// χρόνος ανάλυσης λίγα δευτερόλεπτα/ημέρα. Η προβολή στο ταμπλό χρεώνεται στο Dashboard Output (όχι χρέωση).
//
// ΓΡΑΦΕΙ (όλα με το ίδιο `group` ανά εκτέλεση· το widget κρατά τη νεότερη ΠΛΗΡΗ ομάδα):
//   consumption_chunk   value = αύξων αριθμός · metadata { kind: "dev"|"fld", part, parts, items }
//   consumption_summary value = σύντομο κείμενο · metadata { parts, totals, account, window, ver }
// T-SYSMAP-01 (23/12/2026) — επιπλέον στοιχεία για την καρτέλα «Χάρτης συστήματος» (καμία αλλαγή στα παλιά πεδία):
//   συσκευή: u = τελευταία 8 ψηφία της ετικέτας eui (ταίριασμα με το ThingPark· ΟΧΙ ολόκληρο το DevEUI), a = δίκτυο LoRaWAN Actility,
//            w = ετικέτα storage=yes («αποθήκη»), g = ετικέτα is_gateway=yes, ca = ημέρα δημιουργίας.
//   αγρός:   pu = field_purpose, cr = καλλιέργειες της ρύθμισης, b = ώρα τελευταίου field_bundle (συμβουλές πυρήνα), sa/se = συνδρομή,
//            sb = εγγραφή με subscriptionSandbox=yes χωρίς isField=yes, ca = ημέρα δημιουργίας.
//   Αγρός πλέον = isField=yes Ή subscriptionSandbox=yes, όπως στη Διαχείριση (πριν μετρούσε 56 αντί για 58).
//   Κόστος: +1 ανάγνωση ανά αγρό την ημέρα (τελευταίο field_bundle).
// Ασφάλεια: αν η τελευταία ομάδα είναι νεότερη από MIN_GAP_H ώρες δεν ξαναγράφει (εκτός scope {"force":true}).

"use strict";
const API = "https://api.us-e1.tago.io";
const PROFILE = "67934c48e8e573000ae5964b";
const OVERSEER = "6a98855ca06e41000bfae024";   // «SAG Εποπτεία»
const MIN_GAP_H = 20;
const MAX_CHUNK_BYTES = 3500;                  // όπως το warehouse (~4 KB metadata ανά εγγραφή)
const CONCURRENCY = 4;
const VER = "T-CONSUMPTION-02";
const ACTILITY_NET = "5ede22a7427104001c248b08";   // LoRaWAN Actility
const BUNDLE_LOOKBACK_D = 60;

// ---------- μετρητής αναγνώσεων (ίδιο μοτίβο με T-READMETER-03) — μόνο καταγραφή ----------
const _RM = { calls: 0, recs: 0, agg: 0, aggRows: 0 };
function _rm(isAgg, r) { const n = Array.isArray(r) ? r.length : (r == null ? 0 : 1); _RM.calls++; if (isAgg) { _RM.agg++; _RM.aggRows += n; } else _RM.recs += n; }

const TOKEN = process.env.T_ANALYSIS_TOKEN;
async function api(path, opts = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(API + path, { ...opts, headers: { Authorization: TOKEN, "Content-Type": "application/json" } });
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 1500 * (attempt + 1))); continue; }
    const j = await r.json().catch(() => ({}));
    if (!j.status) throw new Error(path.slice(0, 70) + " -> " + String(JSON.stringify(j.message || j)).slice(0, 140));
    if ((!opts.method || opts.method === "GET") && /\/device\/[^/]+\/data(\?|$)/.test(path)) _rm(/[?&]query=/.test(path), j.result);
    return j.result;
  }
  throw new Error(path.slice(0, 70) + " -> 429 επανειλημμένα");
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch((e) => ({ err: e.message })); } }));
  return out;
}
// Αμιγείς (για δοκιμή) — T-SYSMAP-01.
const isFieldDev = (d) => (d && d.tags || []).some((t) => t && t.key === "isField" && String(t.value).trim() === "yes") || tagOf(d, "subscriptionSandbox") === "yes";
function eui8(d) { const e = tagOf(d, "eui").replace(/[^0-9a-fA-F]/g, ""); return e.length >= 8 ? e.slice(-8).toLowerCase() : ""; }
function cropsOf(f) {
  let cfg = null; try { cfg = JSON.parse(tagOf(f, "configuration") || "null"); } catch (_) { cfg = null; }
  if (!cfg || typeof cfg !== "object") return "";
  const list = Array.isArray(cfg.crops) ? cfg.crops.map((c) => c && c.cultivation_type) : [cfg.cultivation_type];
  return list.filter((x) => typeof x === "string" && x).join(",").slice(0, 80);
}
const tagOf = (d, k) => { for (const t of (d && d.tags) || []) if (t && t.key === k && String(t.value || "").trim()) return String(t.value).trim(); return ""; };
const num = (v) => { if (typeof v === "number") return v; if (Array.isArray(v) && v.length) return num(v[0].value != null ? v[0].value : v[0]); if (v && typeof v === "object" && v.value != null) return Number(v.value); const x = Number(v); return Number.isFinite(x) ? x : null; };

// Αμιγής συνάρτηση (για δοκιμή): κόβει λίστα σε κομμάτια ≤ maxBytes JSON.
function chunkBySize(list, maxBytes) {
  const out = []; let cur = []; let size = 2;
  for (const it of list) {
    const s = JSON.stringify(it).length + 1;
    if (cur.length && size + s > maxBytes) { out.push(cur); cur = []; size = 2; }
    cur.push(it); size += s;
  }
  if (cur.length) out.push(cur);
  return out;
}

async function main() {
  const t0 = Date.now();
  console.log("══ consumptionDaily " + VER + " · " + new Date(t0).toISOString() + " ══");
  let force = false;
  try { const sc = JSON.parse(process.env.T_ANALYSIS_DATA || "null"); force = !!(sc && (sc.force || (Array.isArray(sc) && sc.some((s) => s && s.force)))); } catch (_) {}

  const prev = ((await api(`/device/${OVERSEER}/data?variables[]=consumption_summary&qty=1`).catch(() => [])) || [])[0];
  const prevAgeH = prev ? (t0 - new Date(prev.time).getTime()) / 36e5 : Infinity;
  if (prevAgeH < MIN_GAP_H && !force) { console.log("ΠΑΡΑΛΕΙΨΗ|τελευταία εικόνα πριν " + prevAgeH.toFixed(1) + " ω (< " + MIN_GAP_H + ")"); return; }

  // 1 · Όλες οι συσκευές (σε σελίδες).
  const F = ["id", "name", "tags", "type", "chunk_retention", "chunk_period", "last_input", "active", "created_at", "network"].map((f) => "fields[]=" + f).join("&");
  const devs = [];
  for (let page = 1; page <= 20; page++) { const c = await api(`/device?amount=100&page=${page}&${F}`); devs.push(...(c || [])); if (!c || c.length < 100) break; }

  // 2 · Οι αγροί και ποιος ανήκει πού.
  const fieldDevs = devs.filter(isFieldDev).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const fields = []; const fIdx = {}; const owner = {}; let badJson = 0;
  for (const f of fieldDevs) {
    const k = fields.length; fIdx[f.id] = k;
    const client = tagOf(f, "clientName");
    const fo = { i: f.id, n: tagOf(f, "name") || String(f.name || "").replace(/^Field_/, ""), c: client && client !== "-" ? client : "", p: tagOf(f, "project") || "" };
    const pu = tagOf(f, "field_purpose"), cr = cropsOf(f), sa = tagOf(f, "subscriptionActive"), se = tagOf(f, "subscriptionEnd");
    if (pu) fo.pu = pu.slice(0, 16); if (cr) fo.cr = cr; if (sa) fo.sa = sa.slice(0, 4); if (se) fo.se = se.slice(0, 10);
    if (f.created_at) fo.ca = String(f.created_at).slice(0, 10);
    if (!(f.tags || []).some((t) => t && t.key === "isField" && String(t.value).trim() === "yes")) fo.sb = 1;
    fields.push(fo);
    const raw = tagOf(f, "devices"); if (!raw) continue;
    let map; try { map = JSON.parse(raw); } catch (_) { badJson++; continue; }
    for (const id of Object.values(map || {})) if (typeof id === "string") { const o = owner[id] || (owner[id] = []); if (!o.includes(k)) o.push(k); }
  }

  // 2β · T-SYSMAP-01: πότε έγραψε τελευταία φορά ο πυρήνας συμβουλές για κάθε αγρό (1 ανάγνωση ανά αγρό).
  const bSince = new Date(t0 - BUNDLE_LOOKBACK_D * 864e5).toISOString();
  const bres = await pool(fieldDevs, CONCURRENCY, async (f) => {
    const r = await api(`/device/${f.id}/data?variables[]=field_bundle&qty=1&start_date=${bSince}`);
    return (r && r[0] && r[0].time) ? String(r[0].time).slice(0, 16) : "";
  });
  let bundleErr = 0;
  fieldDevs.forEach((f, k) => { const b = bres[k]; if (b && b.err) { bundleErr++; fields[k].be = 1; } else if (b) fields[k].b = b; });

  // 3 · Μετρήσεις ανά συσκευή.
  const nowIso = new Date(t0).toISOString();
  const d1 = new Date(t0 - 864e5).toISOString(), d7 = new Date(t0 - 7 * 864e5).toISOString();
  const res = await pool(devs, CONCURRENCY, async (d) => {
    const c24 = num(await api(`/device/${d.id}/data?query=count&start_date=${d1}&end_date=${nowIso}`));
    const c7 = num(await api(`/device/${d.id}/data?query=count&start_date=${d7}&end_date=${nowIso}`));
    const s = num(await api(`/device/${d.id}/data_amount`));
    return { c24, c7, s };
  });
  let errs = 0;
  const items = devs.map((d, k) => {
    const r = res[k] || {};
    const it = { i: d.id, n: d.name, t: tagOf(d, "type").toLowerCase() || (tagOf(d, "isField") === "yes" ? "field" : ""),
      k: d.type === "mutable" ? "mut" : "imm",
      r: d.type === "mutable" ? "mut" : (d.chunk_retention == null ? "?" : String(d.chunk_retention) + (d.chunk_period ? String(d.chunk_period)[0] : "")) };
    if (r.err) { it.e = 1; errs++; } else { it.c24 = r.c24; it.c7 = r.c7; it.s = r.s; }
    if (d.last_input) it.l = d.last_input;
    if (d.active === false) it.x = 1;
    const own = owner[d.id] ? owner[d.id].slice() : [];
    if (fIdx[d.id] != null && !own.includes(fIdx[d.id])) own.push(fIdx[d.id]);   // η συσκευή-αγρός ανήκει στον εαυτό της
    if (own.length) it.f = own;
    if (tagOf(d, "project") === "hotel_volta") it.h = 1;
    const u8 = eui8(d); if (u8) it.u = u8;
    if (d.network === ACTILITY_NET) it.a = 1;
    if (tagOf(d, "storage") === "yes") it.w = 1;
    if (tagOf(d, "is_gateway") === "yes") it.g = 1;
    if (d.created_at) it.ca = String(d.created_at).slice(0, 10);
    return it;
  }).sort((a, b) => (b.c7 || 0) - (a.c7 || 0));

  // 4 · Σύνολα + όρια λογαριασμού.
  const sum = (key) => items.reduce((a, x) => a + (Number(x[key]) || 0), 0);
  const totals = { devices: items.length, fields: fields.length, in24: sum("c24"), in7avg: Math.round(sum("c7") / 7), stored: sum("s"), errors: errs,
    silent30: items.filter((x) => !x.l || (t0 - new Date(x.l).getTime()) > 30 * 864e5).length };
  let account = null;
  try { const p = await api(`/profile/${PROFILE}/summary`); account = { limit: p && p.limit, used: p && p.limit_used }; } catch (e) { account = { err: e.message.slice(0, 100) }; }

  // 5 · Εγγραφή στην Εποπτεία.
  const group = String(t0);
  const devChunks = chunkBySize(items, MAX_CHUNK_BYTES), fldChunks = chunkBySize(fields, MAX_CHUNK_BYTES);
  const parts = devChunks.length + fldChunks.length;
  const out = [];
  devChunks.forEach((list, p) => out.push({ variable: "consumption_chunk", value: out.length, group, metadata: { kind: "dev", part: out.length, parts, items: list } }));
  fldChunks.forEach((list) => out.push({ variable: "consumption_chunk", value: out.length, group, metadata: { kind: "fld", part: out.length, parts, items: list } }));
  out.push({ variable: "consumption_summary", group,
    value: `${totals.devices} συσκευές · ${Math.round(totals.in7avg).toLocaleString("el-GR")} εγγραφές εισόδου/ημέρα (μέσος 7 ημ.) · ${(totals.stored / 1e6).toFixed(2).replace(".", ",")} εκατ. αποθηκευμένες`,
    metadata: { parts, totals, account, window: { from7: d7, from24: d1, to: nowIso }, bad_json: badJson, bundle_errors: bundleErr, ms: Date.now() - t0, ver: VER } });
  for (let i = 0; i < out.length; i += 10) await api(`/device/${OVERSEER}/data`, { method: "POST", body: JSON.stringify(out.slice(i, i + 10)) });

  console.log(`ΓΡΑΦΤΗΚΕ|group=${group}|κομμάτια=${parts}|συσκευές=${totals.devices}|αγροί=${totals.fields}|με συμβουλές=${fields.filter((f) => f.b).length}|σφάλματα bundle=${bundleErr}|είσοδος24=${totals.in24}|μέσος7=${totals.in7avg}|αποθήκευση=${totals.stored}|σφάλματα=${errs}|χαλασμένο JSON=${badJson}|ms=${Date.now() - t0}`);
}

if (typeof module !== "undefined" && module.exports) module.exports = { chunkBySize, num, isFieldDev, eui8, cropsOf };
if (typeof process !== "undefined" && process.env && process.env.T_ANALYSIS_TOKEN) {
  main().catch((e) => console.log("ΣΦΑΛΜΑ|" + ((e && e.message) || e)))
    .finally(() => console.log("[T-READMETER] αναγνώσεις: " + _RM.recs + " εγγραφές σε " + (_RM.calls - _RM.agg) + " κλήσεις · συναθροίσεις " + _RM.agg + " (" + _RM.aggRows + " γραμμές)"));
}
