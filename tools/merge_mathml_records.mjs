// Apply the MathML operator dictionary patches to the core notations.
// A hand-written dictionary is never overwritten.
// Usage: node tools/merge_mathml_records.mjs [--patch <file>]
import fs from "node:fs";
import { readJsonl, writeJsonl } from "../src/jsonl.mjs";
import { sameValue } from "../src/provenance.mjs";

const args = process.argv.slice(2);
const argOf = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : fallback;
};
const patchPath = argOf("--patch", "data/generated.mathml_patch.jsonl");
const notationsPath = "data/core/notations.jsonl";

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
  const status = notation.field_status?.["syntax_classes.mathml_operator_dict"];
  const current = notation.syntax_classes.mathml_operator_dict;
  const sources = Array.isArray(current) ? current.map((f) => f.provenance?.source_id) : [];
  const isHand = status === "verified" && sources.some((s) => s !== "mathml3_appendix_c");
  if (isHand) {
    keptHand++;
    continue;
  }
  if (sameValue(current, patch.mathml_operator_dict)) {
    same++;
    continue;
  }
  notation.syntax_classes.mathml_operator_dict = patch.mathml_operator_dict;
  notation.field_status["syntax_classes.mathml_operator_dict"] = patch.field_status["syntax_classes.mathml_operator_dict"];
  applied++;
}
if (missing.length) {
  for (const id of missing) console.error(`FAIL patch points to unknown notation ${id}`);
  console.error(`merge: ${missing.length} patches without a notation, nothing written`);
  process.exit(1);
}

writeJsonl(notationsPath, notations);

console.log(`merge: patches ${patches.length} (${applied} applied, ${keptHand} kept hand-written)`);
