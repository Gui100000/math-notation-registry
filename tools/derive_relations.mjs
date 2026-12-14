// Derive relation records that come from data already in the cards.
// D18: a card that UnicodeData calls a styled form of a base codepoint gets one
// typographic_variant relation to the card of that base, and nothing else is invented.
// Usage: node tools/derive_relations.mjs [--check]
import fs from "node:fs";
import crypto from "node:crypto";
import { readJsonl, dumps } from "../src/jsonl.mjs";

const NOTATIONS = "data/core/notations.jsonl";
const RELATIONS = "data/core/relations.jsonl";
const MANIFEST = "manifest.json";
const VERIFIED_AT = "2026-12-14";

const check = process.argv.includes("--check");
const cards = readJsonl(NOTATIONS);
const existing = readJsonl(RELATIONS);

const byCodepoint = new Map();
for (const card of cards) {
  const cps = card.unicode && card.unicode !== "none" ? card.unicode.codepoints : [];
  if (cps.length === 1) byCodepoint.set(cps[0], card);
}

const idOfCp = (cp) => "not:ucp:" + cp.slice(2);

const derived = [];
let noBase = 0;
for (const card of cards) {
  const mv = card.unicode && card.unicode !== "none" ? card.unicode.math_variant : null;
  if (!mv) continue;
  const base = mv.base_codepoint;
  const baseCard = byCodepoint.get(base);
  if (!baseCard) {
    noBase++;
    continue;
  }
  const cp = card.unicode.codepoints[0];
  derived.push({
    rel_id: `rel:typo.${cp.slice(2).toLowerCase()}.${base.slice(2).toLowerCase()}`,
    level: "notation",
    source_id: card.notation_id,
    target_id: baseCard.notation_id,
    rel_type: "typographic_variant",
    algebraic_property: "symmetric",
    operational_criterion: `${cp} is a styled form of ${base} in the Unicode name (${mv.family}, ${mv.style}); the base is the same letter without the style.`,
    provenance: {
      source_id: "ucd",
      source_version: "17.0.0",
      locator: `UnicodeData.txt, decomposition of ${cp}`,
      method: "automatic_parser",
      confidence: "B",
      verified_at: VERIFIED_AT,
    },
  });
}

derived.sort((a, b) => (a.rel_id < b.rel_id ? -1 : a.rel_id > b.rel_id ? 1 : 0));

const seen = new Set(existing.map((r) => r.rel_id));
const added = derived.filter((r) => !seen.has(r.rel_id));
const next = [...existing, ...added];

const before = fs.readFileSync(RELATIONS, "utf8");
const after = next.map((r) => dumps(r) + "\n").join("");

if (check) {
  console.log(after === before ? "relations: up to date" : "relations: stale, run the tool without --check");
  process.exit(after === before ? 0 : 1);
}
if (after === before) console.log("relations: nothing to write");
else {
  fs.writeFileSync(RELATIONS, after, "utf8");
  console.log(`relations: wrote ${next.length} records (${added.length} new, ${noBase} cards whose base is not in the registry)`);
}

const tally = new Map();
for (const r of next) tally.set(r.rel_type, (tally.get(r.rel_type) || 0) + 1);
console.log("rel_type:", [...tally.entries()].map(([k, n]) => `${k}=${n}`).join(" "));

const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const sha = crypto.createHash("sha256").update(fs.readFileSync(RELATIONS)).digest("hex");
if (manifest.sha256[RELATIONS] !== sha) {
  manifest.sha256[RELATIONS] = sha;
  manifest.generated_at = VERIFIED_AT;
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`manifest: ${RELATIONS} sha256 ${sha}`);
}
