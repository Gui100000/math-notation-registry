// Apply the TeX atom class patches and append the LaTeX representations.
// A hand-written atom class is never overwritten.
// Usage: node tools/merge_latex_records.mjs [--patch <file>] [--reps <file>]
import fs from "node:fs";
import { readJsonl, writeJsonl } from "../src/jsonl.mjs";
import { sameValue } from "../src/provenance.mjs";

const args = process.argv.slice(2);
const argOf = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : fallback;
};
const patchPath = argOf("--patch", "data/generated.latex_patch.jsonl");
const repsPath = argOf("--reps", "data/generated.latex_reps.jsonl");
const notationsPath = "data/core/notations.jsonl";
const representationsPath = "data/core/representations.jsonl";

const notations = readJsonl(notationsPath);
const byId = new Map(notations.map((n) => [n.notation_id, n]));
const patches = readJsonl(patchPath);

let applied = 0;
let keptHand = 0;
let same = 0;
const missing = [];
for (const patch of patches) {
  const notation = byId.get(patch.notation_id);
  if (!notation) {
    missing.push(patch.notation_id);
    continue;
  }
  const current = notation.syntax_classes.tex_atom_class;
  const handValue = typeof current === "object" && current !== null ? current.value : null;
  const isHand = typeof current === "object" && current !== null && current.provenance?.source_id === "hand";
  if (isHand && handValue !== "none") {
    keptHand++;
    continue;
  }
  if (sameValue(current, patch.tex_atom_class)) {
    same++;
    continue;
  }
  notation.syntax_classes.tex_atom_class = patch.tex_atom_class;
  notation.field_status["syntax_classes.tex_atom_class"] = patch.field_status["syntax_classes.tex_atom_class"];
  applied++;
}
if (missing.length) {
  for (const id of missing) console.error(`FAIL patch points to unknown notation ${id}`);
  console.error(`merge: ${missing.length} patches without a notation, nothing written`);
  process.exit(1);
}

const representations = readJsonl(representationsPath);
const existingIds = new Set(representations.map((r) => r.rep_id));
const notationIds = new Set(notations.map((n) => n.notation_id));
const added = [];
let skipped = 0;
let unknownNotation = [];
for (const rep of readJsonl(repsPath)) {
  if (existingIds.has(rep.rep_id)) {
    skipped++;
    continue;
  }
  if (!notationIds.has(rep.notation_id)) {
    unknownNotation.push(rep.notation_id);
    continue;
  }
  existingIds.add(rep.rep_id);
  added.push(rep);
}
if (unknownNotation.length) {
  for (const id of unknownNotation) console.error(`FAIL representation points to unknown notation ${id}`);
  console.error("merge: nothing written");
  process.exit(1);
}

writeJsonl(notationsPath, notations);
writeJsonl(representationsPath, [...representations, ...added]);

console.log(`merge: patches ${patches.length} (${applied} applied, ${keptHand} kept hand-written)`);
console.log(`merge: representations ${representations.length} + ${added.length} = ${representations.length + added.length} (skipped ${skipped})`);
