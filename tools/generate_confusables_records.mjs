// Build the confusables patches from confusables.txt (UTS #39).
// The source list is data/core/notations.jsonl, not a hand-written list.
// Usage: node tools/generate_confusables_records.mjs [--out <file>]
// Default: data/generated.confusables_patch.jsonl
import fs from "node:fs";
import { dumps, readJsonl } from "../src/jsonl.mjs";

// 17.0.0 is 404 on the security path: fall back to 16.0.0.
const SOURCES = [
  "https://www.unicode.org/Public/security/latest/confusables.txt",
  "https://www.unicode.org/Public/security/16.0.0/confusables.txt",
];
const TIMEOUT_MS = 60000;

async function load() {
  for (let i = 0; i < SOURCES.length; i++) {
    const url = SOURCES[i];
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      console.log(i === 0 ? `source: confusables.txt <- ${url}` : `fallback: confusables.txt <- ${url} (first URL failed)`);
      return text;
    } catch (e) {
      console.log(`failed: ${url} (${e.message})`);
    }
  }
  throw new Error("no source for confusables.txt");
}

const NOTE_MAX = 200;
const cpOf = (hex) => "U+" + (hex.length >= 5 ? hex : hex.padStart(4, "0"));
const isHex = (hex) => /^[0-9A-F]{4,6}$/.test(hex);

// --- main
const notations = readJsonl("data/core/notations.jsonl");
const text = await load();
const lines = text.split("\n");

const version = (() => {
  for (const line of lines) {
    const m = /^#\s*Version:\s*(\S+)/.exec(line);
    if (m) return m[1];
  }
  throw new Error("no # Version: line in confusables.txt");
})();
const sourceVersion = `confusables.txt ${version} (UTS #39)`;

const byCodepoint = new Map();
for (const n of notations) {
  const u = n.unicode;
  if (!u || u === "none" || !Array.isArray(u.codepoints) || !u.codepoints.length) continue;
  for (const cp of u.codepoints) byCodepoint.set(cp, n.notation_id);
}

const today = process.env.MNR_VERIFIED_AT || new Date().toISOString().slice(0, 10);
const provenance = (line) => ({
  source_id: "unicode_confusables",
  source_version: sourceVersion,
  locator: `confusables.txt line ${line}, MA`,
  method: "automatic_parser",
  confidence: "B",
  verified_at: today,
});

const perNotation = new Map();
let dataLines = 0;
let otherType = 0;
let noSource = 0;
let singleTargets = 0;
let multiTargets = 0;
const invalid = [];
const discarded = [];

for (let i = 0; i < lines.length; i++) {
  const raw = lines[i];
  if (!raw.trim() || raw.startsWith("#")) continue;
  dataLines++;

  const fields = raw.split(";");
  const source = (fields[0] ?? "").trim().toUpperCase();
  const target = (fields[1] ?? "").trim().toUpperCase();
  const type = (fields[2] ?? "").split("#")[0].trim();

  if (type !== "MA") {
    otherType++;
    discarded.push({ line: i + 1, reason: `type ${type || "(empty)"}` });
    continue;
  }
  const notationId = byCodepoint.get(cpOf(source));
  if (!notationId) {
    noSource++;
    continue;
  }

  const targets = target.split(/\s+/).filter(Boolean);
  if (!targets.length || targets.some((t) => !isHex(t))) {
    invalid.push({ line: i + 1, source, target });
    continue;
  }
  if (targets.length > 1) multiTargets++;
  else singleTargets++;

  const comment = raw.slice(raw.indexOf("#") + 1);
  const close = comment.indexOf(")");
  const note = (close >= 0 ? comment.slice(close + 1).split("#")[0] : "").trim().slice(0, NOTE_MAX);

  if (!perNotation.has(notationId)) perNotation.set(notationId, []);
  perNotation.get(notationId).push({
    target_codepoints: targets.map(cpOf),
    category: "uts39_confusable",
    ...(note ? { note } : {}),
    provenance: provenance(i + 1),
  });
}

if (invalid.length) {
  for (const row of invalid) console.error(`FAIL line ${row.line}: invalid target "${row.target}" for source ${row.source}`);
  process.exit(1);
}
if (discarded.length) {
  for (const row of discarded) console.error(`FAIL line ${row.line}: ${row.reason}`);
  process.exit(1);
}

const patches = [...perNotation.keys()]
  .map((id) => ({
    notation_id: id,
    confusables: perNotation.get(id),
    field_status: { confusables: "verified" },
  }))
  .sort((a, b) => a.notation_id.localeCompare(b.notation_id));

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const out = outIndex >= 0 ? args[outIndex + 1] : "data/generated.confusables_patch.jsonl";
fs.writeFileSync(out, patches.map((r) => dumps(r) + "\n").join(""), "utf8");

const entries = [...perNotation.values()].reduce((a, list) => a + list.length, 0);
console.log(`source: ${sourceVersion}`);
console.log(`notations read: ${notations.length}`);
console.log(`data lines: ${dataLines} (${noSource} not about our codepoints)`);
console.log(`cards with a confusable: ${patches.length}`);
console.log(`entries: ${entries} (${singleTargets} one target codepoint, ${multiTargets} more than one)`);
console.log(`cards without a confusable: ${notations.length - patches.length}`);
console.log(`discarded rows: ${discarded.length}, invalid targets: ${invalid.length}`);

const expected = { notations: 2192, cards: 1268, entries: 1268, single: 1151, multi: 117, without: 924, discarded: 0, invalid: 0 };
const got = {
  notations: notations.length,
  cards: patches.length,
  entries,
  single: singleTargets,
  multi: multiTargets,
  without: notations.length - patches.length,
  discarded: discarded.length,
  invalid: invalid.length,
};
const wrong = Object.keys(expected).filter((k) => expected[k] !== got[k]);
if (wrong.length) {
  for (const k of wrong) console.error(`FAIL ${k}: expected ${expected[k]}, got ${got[k]}`);
  process.exit(1);
}
