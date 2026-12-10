// SAG — PROBE ΜΟΝΟ ΑΝΑΓΝΩΣΗΣ · 10/12/2026 · ζωντανός κώδικας του connector S2120 (67adaf5b): ίδιος με payload_parsers/sensecap_s210_parser.js;
// Τυπώνει ΜΟΝΟ τις γραμμές βροχής. Ίδια διαδρομή με read_koxari_elia_uplinks_2026-11-27.js (fields=payload_decoder). Πολιτική 6ad63aec.
const TOKEN = process.env.T_ANALYSIS_TOKEN, API = "https://api.us-e1.tago.io", P = "VC|";
const crypto = require("crypto");
const RAW = "https://raw.githubusercontent.com/maccHeraklion/sag-macc/main/payload_parsers/sensecap_s210_parser.js";
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 12);
(async () => {
  const r = await fetch(API + `/integration/connector/67adaf5b36089a000a16aa5a?fields=["payload_decoder","name","updated_at"]`, { headers: { Authorization: TOKEN } });
  const j = await r.json().catch(() => ({})); if (!j.status) return console.log(P + "σφάλμα " + JSON.stringify(j.message || j).slice(0, 150));
  const c = j.result; let code = String(c.payload_decoder || "");
  if (code && !/[;{}()]/.test(code.slice(0, 200))) code = Buffer.from(code, "base64").toString("utf8");
  const norm = (s) => s.replace(/^﻿/, "").replace(/\r\n/g, "\n").trim();
  const repo = await (await fetch(RAW)).text();
  console.log(P + `connector ${c.name} · ενημ. ${c.updated_at} · γραμμές ${norm(code).split("\n").length} · sha ${sha(norm(code))} · git sha ${sha(norm(repo))} · ${norm(code) === norm(repo) ? "ΙΔΙΟΣ ΜΕ GIT" : "ΔΙΑΦΕΡΕΙ"}`);
  norm(code).split("\n").forEach((l, i) => { if (/rain/i.test(l)) console.log(P + `γρ.${i + 1}|${l.trim().slice(0, 200)}`); });
  console.log(P + "ΤΕΛΟΣ");
})().catch((e) => console.log(P + "FATAL|" + e.message));
