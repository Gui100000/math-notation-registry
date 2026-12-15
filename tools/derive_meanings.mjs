// Assemble meanings.jsonl and notation_meanings.jsonl from the curated lexicon (D20).
// Existing hand-written meanings and links are kept untouched. New records come only from
// tools/meaning_lexicon.mjs; operator fields of a new link are copied from the notation
// card (D16, D19) so the two can never disagree.
// Usage: node tools/derive_meanings.mjs [--check]
import fs from "node:fs";
import crypto from "node:crypto";
import { readJsonl, dumps } from "../src/jsonl.mjs";
import { MEANINGS } from "./meaning_lexicon.mjs";

const NOTATIONS = "data/core/notations.jsonl";
const MEANINGS_FILE = "data/core/meanings.jsonl";
const LINKS_FILE = "data/core/notation_meanings.jsonl";
const MANIFEST = "manifest.json";
const VERIFIED_AT = "2026-12-15";

const check = process.argv.includes("--check");
const cards = new Map(readJsonl(NOTATIONS).map((c) => [c.notation_id, c]));
const oldMeanings = readJsonl(MEANINGS_FILE);
const oldLinks = readJsonl(LINKS_FILE);

const provenance = (locator) => ({
  source_id: "meaning_lexicon",
  source_version: "1",
  locator,
  method: "rule_inference",
  confidence: "C",
  verified_at: VERIFIED_AT,
});

const valueOf = (field) => (field && typeof field === "object" ? field.value : null);
const pickForm = (field, form) => {
  const v = valueOf(field);
  if (!Array.isArray(v)) return null;
  return v.find((e) => e.form === form) || null;
};

// Hand-written meanings (before D20) are kept untouched, links included. A lexicon meaning
// that is already in the file keeps its record and can still receive new links.
const handIds = new Set(oldMeanings.filter((m) => m.provenance?.source_id === "hand").map((m) => m.meaning_id));
const meaningIds = new Set(oldMeanings.map((m) => m.meaning_id));
const lexiconIds = new Set();
const addedMeanings = [];
for (const entry of MEANINGS) {
  if (handIds.has(entry.id)) continue;
  if (lexiconIds.has(entry.id)) throw new Error(`duplicate lexicon meaning ${entry.id}`);
  lexiconIds.add(entry.id);
  if (meaningIds.has(entry.id)) continue;
  meaningIds.add(entry.id);
  addedMeanings.push({
    meaning_id: entry.id,
    schema_version: "0.1.0",
    canonical_name_en: entry.name,
    definitions: [{
      text_en: entry.definition,
      text_type: "original_cc0_synthesis",
      license: "CC0-1.0",
      provenance: provenance(`tools/meaning_lexicon.mjs, entry ${entry.id}`),
    }],
    external_ids: { openmath_cd: null, mathml4_intent: null, wikidata_qid: null },
    speech: [],
    disputes: [],
    lifecycle: { state: "active", superseded_by: null },
    provenance: provenance(`tools/meaning_lexicon.mjs, entry ${entry.id}`),
  });
}

const existing = new Set(oldLinks.map((l) => `${l.notation_id}|${l.meaning_id}|${l.fixity}`));
const addedLinks = [];
const missing = [];
for (const entry of MEANINGS) {
  for (const spec of entry.links) {
    const card = cards.get(spec.n);
    if (!card) { missing.push(`${entry.id} -> ${spec.n}`); continue; }
    const sc = card.syntax_classes;
    let fixity = spec.fixity || null;
    if (!fixity) {
      const f = valueOf(sc.fixity);
      if (Array.isArray(f) && f.length === 1) fixity = f[0];
      else { missing.push(`${entry.id} -> ${spec.n} needs an explicit fixity`); continue; }
    }
    let arity = spec.arity || null;
    if (!arity) {
      const a = pickForm(sc.arity, fixity);
      if (!a) { missing.push(`${entry.id} -> ${spec.n} has no arity for form ${fixity}`); continue; }
      arity = a.arity;
    }
    const prec = pickForm(sc.precedence, fixity);
    const assoc = pickForm(sc.associativity, fixity);
    const key = `${spec.n}|${entry.id}|${fixity}`;
    if (existing.has(key)) continue;
    existing.add(key);
    addedLinks.push({
      notation_id: spec.n,
      meaning_id: entry.id,
      marker: spec.marker || "primary",
      arity,
      fixity,
      precedence_tier: prec ? prec.level : null,
      associativity: assoc ? assoc.value : "none",
      provenance: provenance(`docs/DECISIONS.md D20, tools/meaning_lexicon.mjs, entry ${entry.id}`),
    });
  }
}
if (missing.length) {
  console.error("derive: invalid lexicon entries:\n  " + missing.join("\n  "));
  process.exit(1);
}

// A link written from the lexicon follows its card: when a later tool settles a
// precedence or an associativity on that card, the link takes the new value too.
const byId = cards;
const refreshedLinks = oldLinks.map((link) => {
  const locator = link.provenance && link.provenance.locator;
  if (typeof locator !== "string" || !locator.includes("meaning_lexicon")) return link;
  const card = byId.get(link.notation_id);
  if (!card) return link;
  const sc = card.syntax_classes;
  const prec = pickForm(sc.precedence, link.fixity);
  const assoc = pickForm(sc.associativity, link.fixity);
  return {
    ...link,
    precedence_tier: prec ? prec.level : null,
    associativity: assoc ? assoc.value : "none",
  };
});

const meanings = [...oldMeanings, ...addedMeanings.sort((a, b) => a.meaning_id.localeCompare(b.meaning_id))];
const links = [...refreshedLinks, ...addedLinks.sort((a, b) => (a.notation_id + "|" + a.meaning_id + "|" + a.fixity).localeCompare(b.notation_id + "|" + b.meaning_id + "|" + b.fixity))];
const outMeanings = meanings.map((r) => dumps(r) + "\n").join("");
const outLinks = links.map((r) => dumps(r) + "\n").join("");

const beforeM = fs.readFileSync(MEANINGS_FILE, "utf8");
const beforeL = fs.readFileSync(LINKS_FILE, "utf8");

if (check) {
  const ok = outMeanings === beforeM && outLinks === beforeL;
  console.log(ok ? "derive: meanings are up to date" : "derive: meanings are stale, run the tool without --check");
  process.exit(ok ? 0 : 1);
}

if (outMeanings === beforeM && outLinks === beforeL) {
  console.log("derive: nothing to write");
} else {
  fs.writeFileSync(MEANINGS_FILE, outMeanings, "utf8");
  fs.writeFileSync(LINKS_FILE, outLinks, "utf8");
  console.log(`derive: wrote ${meanings.length} meanings, ${links.length} links`);
}

const linked = new Set(links.map((l) => l.notation_id));
const tally = new Map();
for (const m of meanings) {
  const ctx = m.meaning_id.split(".")[0];
  tally.set(ctx, (tally.get(ctx) || 0) + 1);
}
console.log("meanings by context:", [...tally.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}=${n}`).join(" "));
console.log(`links: ${links.length} over ${linked.size} notations; marker:`, [...links.reduce((m, l) => m.set(l.marker, (m.get(l.marker) || 0) + 1), new Map()).entries()].map(([k, n]) => `${k}=${n}`).join(" "));

const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
let dirty = false;
for (const file of [MEANINGS_FILE, LINKS_FILE]) {
  const sha = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  if (manifest.sha256[file] !== sha) { manifest.sha256[file] = sha; dirty = true; console.log(`manifest: ${file} sha256 ${sha}`); }
}
if (manifest.counts.meanings !== meanings.length) { manifest.counts.meanings = meanings.length; dirty = true; }
if (manifest.counts.notation_meanings !== links.length) { manifest.counts.notation_meanings = links.length; dirty = true; }
if (dirty) {
  manifest.generated_at = VERIFIED_AT;
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
}
