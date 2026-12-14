/* T-ERP-DOCS-01 (14/12/2026) — ΕΛΕΓΧΟΣ εγγράφων πελάτη στο erpRegistry v1.5: έλεγχος εντολής doc.add, ασφαλές όνομα αρχείου,
   ένωση κομματιών (value + metadata.d, κατά σειρά), έλεγχος μεγέθους/SHA-256, ανέβασμα σε τυχαία διαδρομή, γραμμή Entity, ιστορικό,
   σβήσιμο κομματιών, απόσυρση, και ότι το στιγμιότυπο φέρνει docs + λήξη (until). Ψεύτικο API. Κάθε μετάλλαξη πρέπει να σκοτωθεί. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import zlib from "node:zlib";
import crypto from "node:crypto";
const SRC0 = readFileSync(fileURLToPath(new URL("../erpRegistry.js", import.meta.url)), "utf8").replace(/\r\n/g, "\n");
const E_CUST = "6af22b8790b4a2000cf7e0ed", E_AUDIT = "6af22b8b90b4a2000cf7e184", E_DOCS = "6b1ff486eba222000c02adc5", XFER = "6b1ff485ac1ab1000be1bc9b";

function load(src, db) {
  const fakeFetch = async (url, opts = {}) => {
    const u = String(url), m = opts.method || "GET"; db.calls.push(m + " " + u);
    const ok = (result) => ({ json: async () => ({ status: true, result }) });
    if (u.includes(`/entity/${E_CUST}/data`)) return ok(db.cust.slice());
    if (u.includes(`/entity/${E_AUDIT}/data`)) { if (m === "POST") db.audit.push(...JSON.parse(opts.body)); return ok(m === "POST" ? 1 : []); }
    if (u.includes(`/entity/${E_DOCS}/data`)) {
      if (m === "GET") return ok(db.docs.slice());
      const rows = JSON.parse(opts.body);
      if (m === "POST") { for (const r of rows) db.docs.push(Object.assign({ id: "d" + (db.docs.length + 1), created_at: "2026-12-14T12:00:00Z" }, r)); return ok(rows.length); }
      if (m === "PUT") { for (const r of rows) { const i = db.docs.findIndex((c) => c.id === r.id); db.docs[i] = Object.assign({}, db.docs[i], r); } return ok(rows.length); }
    }
    if (u.includes(`/device/${XFER}/data`)) { if (m === "DELETE") { db.deleted.push(u); return ok("ok"); } return ok(db.parts.slice()); }
    if (u.endsWith("/files")) {
      if (opts.body instanceof FormData) {
        const a = opts.body.get("multipart_action");
        if (a === "start") { db.files.push({ name: opts.body.get("filename"), ct: opts.body.get("contentType") }); return ok("UP1"); }
        const f = opts.body.get("file"); db.files[db.files.length - 1].bytes = Buffer.from(await f.arrayBuffer()); return ok({ ETag: "e1" });
      }
      db.files[db.files.length - 1].ended = JSON.parse(opts.body).multipart_action === "end"; return ok(true);
    }
    if (u.includes("/device?")) return ok(db.devs.slice());
    if (u.includes("/device/")) { if (m === "POST") db.posts.push(JSON.parse(opts.body)); return ok([]); }
    return ok([]);
  };
  const sb = { console: { log: (...a) => db.logs.push(a.join(" ")) }, process: { env: { T_ANALYSIS_TOKEN: "T", T_ANALYSIS_DATA: "[]" } },
    fetch: fakeFetch, require: (x) => (x === "zlib" ? zlib : x === "crypto" ? crypto : null), Buffer, JSON, Math, Date, Promise, FormData, Blob,
    setTimeout: (f) => setTimeout(f, 0), encodeURIComponent };
  vm.createContext(sb);
  vm.runInContext(src + "\n;globalThis.__T = { safeFileName, validDay, planDocAdd, joinParts, runCommand, publish };", sb);
  return sb.__T;
}
function partsOf(buf, uid, shuffle) {
  const b64 = buf.toString("base64"), out = [];
  for (let i = 0, k = 0; i < b64.length; i += 15000, k++) out.push({ value: b64.slice(i, i + 5500), metadata: { u: uid, i: k, d: b64.slice(i + 5500, i + 15000) } });
  if (shuffle) out.reverse();
  return out;
}
async function check(src) {
  const bad = []; const ok = (c, m) => { if (!c) bad.push(m); };
  try {
    const db = { cust: [{ id: "c1", code: "Π-0007", name: "Αγρός", status: "active", legacy_device_id: "dev1" }, { id: "c2", code: "Π-0008", name: "Παλιός", status: "archived" }],
      audit: [], docs: [], parts: [], deleted: [], files: [], posts: [], logs: [], calls: [],
      devs: [{ id: "dev1", name: "Αγρός", tags: [{ key: "isClient", value: "yes" }, { key: "subscriptionUntil", value: "24/11/2027" }] }] };
    const T = load(src, db);
    ok(T.safeFileName("C:\\x\\Τιμολόγιο 12-2026.PDF") === "Τιμολόγιο_12-2026.pdf", "Ε1 όνομα (" + T.safeFileName("C:\\x\\Τιμολόγιο 12-2026.PDF") + ")");
    ok(T.safeFileName("../../etc/passwd") === "passwd" && T.safeFileName("...") === "eggrafo", "Ε2 όνομα χωρίς διαδρομή");
    ok(T.validDay("2026-12-14") && !T.validDay("2026-02-30") && !T.validDay("14/12/2026"), "Ε3 ημερομηνία");
    const buf = crypto.randomBytes(40000), sha = crypto.createHash("sha256").update(buf).digest("hex");
    const parts = partsOf(buf, "u12345678", true);
    const base = { op: "doc.add", customer_id: "c1", upload_id: "u12345678", parts: parts.length, size: buf.length, sha, file_name: "Προσφορά Α.pdf", mime: "application/pdf",
      data: { doc_type: "Προσφορά", doc_date: "2026-12-10", amount: "120,50", note: "  πρώτη " } };
    const p = T.planDocAdd(base, db.cust[0]);
    ok(!p.error && p.amount === 120.5 && p.n === parts.length && p.name === "Προσφορά_Α.pdf", "Ε4 σωστή εντολή (" + JSON.stringify(p) + ")");
    const rej = (over, c, msg) => ok(T.planDocAdd(Object.assign({}, base, over), c === undefined ? db.cust[0] : c).error, msg);
    rej({ data: Object.assign({}, base.data, { doc_type: "Άσχετο" }) }, undefined, "Ε5 είδος");
    rej({ size: 1024 * 1024 + 1 }, undefined, "Ε6 όριο 1 MB");
    rej({ sha: "x" }, undefined, "Ε7 αποτύπωμα");
    rej({}, db.cust[1], "Ε8 αρχειοθετημένος");
    rej({}, null, "Ε9 άγνωστος πελάτης");
    rej({ data: Object.assign({}, base.data, { amount: "-3" }) }, undefined, "Ε10 αρνητικό ποσό");
    ok(T.joinParts(parts, "u12345678", parts.length).equals(buf), "Ε11 ένωση κομματιών με ανάποδη σειρά");
    ok(T.joinParts(parts.slice(1), "u12345678", parts.length) === null, "Ε12 λείπει κομμάτι");
    // πλήρης ροή
    db.parts = parts.concat([{ value: "AAAA", metadata: { u: "άλλο", i: 0, d: "" } }]);
    const r = await T.runCommand(base);
    ok(r.ok && r.kind === "doc" && r.id === "c1", "Ε13 doc.add ΟΚ (" + JSON.stringify(r) + ")");
    const f = db.files[0] || {};
    ok(f.bytes && f.bytes.equals(buf) && f.ended && f.ct === "application/pdf", "Ε14 ανέβηκαν ακριβώς τα bytes");
    ok(/^erp_docs\/Π-0007\/[0-9a-f]{32}\/Προσφορά_Α\.pdf$/.test(f.name || ""), "Ε15 τυχαία διαδρομή (" + f.name + ")");
    const d = db.docs[0] || {};
    ok(d.customer_id === "c1" && d.legacy_device_id === "dev1" && d.amount === 120.5 && d.note === "πρώτη" && d.status === "active" && /^https:\/\/api\.tago\.io\/file\//.test(d.url) && d.size === buf.length, "Ε16 γραμμή Entity (" + JSON.stringify(d) + ")");
    ok(db.deleted.some((u) => u.includes("groups=u12345678")), "Ε17 σβήσιμο κομματιών");
    ok(db.audit.some((a) => a.ref_id === "c1" && /Προσφορά 10\/12\/2026 · 120,50 €/.test(a.note)), "Ε18 ιστορικό");
    // αλλοιωμένο αρχείο
    db.files = []; db.docs = [];
    const r2 = await T.runCommand(Object.assign({}, base, { sha: "0".repeat(64) }));
    ok(!r2.ok && !db.files.length && !db.docs.length, "Ε19 λάθος αποτύπωμα → τίποτα δεν ανεβαίνει");
    db.parts = parts.slice(1);
    const r3 = await T.runCommand(base);
    ok(!r3.ok && /κομμάτια/.test(r3.msg) && !db.files.length, "Ε20 λείπουν κομμάτια → απόρριψη");
    // απόσυρση + στιγμιότυπο
    db.docs = [{ id: "d1", customer_id: "c1", doc_type: "Τιμολόγιο", file_name: "a.pdf", status: "active" }, { id: "d2", customer_id: "c1", doc_type: "Άλλο", file_name: "b.pdf", status: "active" }];
    const r4 = await T.runCommand({ op: "doc.delete", id: "d2" });
    ok(r4.ok && db.docs[1].status === "deleted" && db.docs[0].status === "active", "Ε21 απόσυρση");
    ok(!(await T.runCommand({ op: "doc.delete", id: "d2" })).ok, "Ε22 διπλή απόσυρση");
    await T.publish(null);
    const snap = JSON.parse(zlib.inflateRawSync(Buffer.from(db.posts[db.posts.length - 1][0].metadata.z, "base64")).toString());
    ok(snap.docs.length === 1 && snap.docs[0].id === "d1" && snap.tago[0].until === "24/11/2027", "Ε23 στιγμιότυπο docs/until");
  } catch (e) { bad.push("ΕΞΑΙΡΕΣΗ " + e.message); }
  return bad;
}
const base = await check(SRC0);
if (base.length) { console.log("ΑΠΟΤΥΧΙΑ:\n" + base.join("\n")); process.exit(1); }
console.log("ΟΚ έγγραφα πελάτη");
const MUT = [
  ['if (customer.status === "archived")', "if (false)"],
  ["size > MAX_DOC", "size > MAX_DOC * 2"],
  ['String(r.value || "") + String(r.metadata.d || "")', 'String(r.value || "")'],
  ["if (byI.size !== n) return null;\n  let b64 = \"\";\n  for (let i = 0; i < n; i++) { if (!byI.has(i)) return null; b64 += byI.get(i); }", "let b64 = \"\";\n  for (let i = 0; i < n; i++) { b64 += byI.get(i) || \"\"; }"],
  ["buf.length !== plan.size || sha !== String(m.sha)", "buf.length !== plan.size"],
  ["crypto.randomBytes(16).toString(\"hex\")", "\"x\""],
  ['.filter((d) => d.status !== "deleted")', ""],
  ['until: devTag(d, "subscriptionUntil"), ', ""],
  ["{ method: \"DELETE\" }", "{ method: \"GET\" }"],
  ["normalize(\"NFC\")", "normalize(\"NFC\").replace(/^/, \"../\")"],
];
let killed = 0;
for (const [a, b] of MUT) {
  if (!SRC0.includes(a)) { console.log("μετάλλαξη δεν βρέθηκε: " + a); continue; }
  const r = await check(SRC0.replace(a, b));
  if (r.length) killed++; else console.log("ΕΠΕΖΗΣΕ: " + a);
}
console.log(`μεταλλάξεις ${killed}/${MUT.length}`);
if (killed !== MUT.length) process.exit(1);
