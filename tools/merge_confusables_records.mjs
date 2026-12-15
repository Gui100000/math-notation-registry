// Apply the confusables patches to the core notations.
// Usage: node tools/merge_confusables_records.mjs [--patch <file>]
import fs from "node:fs";
import { readJsonl, writeJsonl } from "../src/jsonl.mjs";
import { sameValue } from "../src/provenance.mjs";

const args = process.argv.slice(2);
const argOf = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : fallback;
};
const patchPath = argOf("--patch", "data/generated.confusables_patch.jsonl");
const notationsPath = "data/core/notations.jsonl";

const notations = readJsonl(notationsPath);
const byId = new Map(notations.map((n) => [n.notation_id, n]));
const patches = readJsonl(patchPath);

let applied = 0;
let same = 0;
const missing = [];
for (const patch of patches) {
  const notation = byId.get(patch.notation_id);
  if (!notation) {
    missing.push(patch.notation_id);
    continue;
  }
  if (sameValue(notation.confusables, patch.confusables)) {
    same++;
    continue;
  }
  notation.confusables = patch.confusables;
  notation.field_status.confusables = patch.field_status.confusables;
  applied++;
}
if (missing.length) {
  for (const id of missing) console.error(`FAIL patch points to unknown notation ${id}`);
  console.error(`merge: ${missing.length} patches without a notation, nothing written`);
  process.exit(1);
}

writeJsonl(notationsPath, notations);

console.log(`merge: patches ${patches.length} (${applied} applied)`);
