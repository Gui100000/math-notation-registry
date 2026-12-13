// Merge the generated codepoint records into data/core/notations.jsonl.
// The curated records stay first and unchanged. A generated card is dropped when
// a curated card already covers its codepoint. Cards written by a previous run of
// the generator are removed first, so the merge is idempotent.
// Usage: node tools/merge_codepoint_records.mjs [generated.jsonl] [target.jsonl]
import fs from "node:fs";
import { dumps } from "../src/jsonl.mjs";

const genPath = process.argv[2] ?? "data/generated.codepoints.jsonl";
const targetPath = process.argv[3] ?? "data/core/notations.jsonl";

const lines = (p) => fs.readFileSync(p, "utf8").split("\n").filter((l) => l.trim().length > 0);
const codepointOf = (rec) => {
  const u = rec.unicode;
  if (!u || u === "none" || !Array.isArray(u.codepoints) || !u.codepoints.length) return null;
  return u.codepoints[0];
};

// A card written by tools/generate_codepoint_records.mjs always has this shape:
// codepoint sequence, no TeX atom class, and that field marked as unknown.
const isGeneratedCard = (rec) =>
  rec.kind === "codepoint_sequence" &&
  rec.syntax_classes?.tex_atom_class?.value === "none" &&
  rec.field_status?.["syntax_classes.tex_atom_class"] === "unknown";

const existingAll = lines(targetPath).map((l) => JSON.parse(l));
const curated = existingAll.filter((rec) => !isGeneratedCard(rec));
const curatedCodepoints = new Set(curated.map(codepointOf).filter(Boolean));

const added = [];
let skipped = 0;
for (const line of lines(genPath)) {
  const rec = JSON.parse(line);
  const cp = codepointOf(rec);
  if (cp !== null && curatedCodepoints.has(cp)) {
    skipped++;
    continue;
  }
  added.push(rec);
}
added.sort((a, b) => parseInt(codepointOf(a).slice(2), 16) - parseInt(codepointOf(b).slice(2), 16));

const merged = [...curated, ...added];

const ids = new Set();
const cps = new Set();
const problems = [];
for (const rec of merged) {
  if (ids.has(rec.notation_id)) problems.push(`duplicate notation_id ${rec.notation_id}`);
  ids.add(rec.notation_id);
  const cp = codepointOf(rec);
  if (cp === null) continue;
  if (cps.has(cp)) problems.push(`duplicate codepoint ${cp} (${rec.notation_id})`);
  cps.add(cp);
}
if (problems.length) {
  for (const p of problems) console.error("FAIL " + p);
  console.error(`merge: ${problems.length} duplicates, nothing written`);
  process.exit(1);
}

fs.writeFileSync(targetPath, merged.map((r) => dumps(r) + "\n").join(""), "utf8");
console.log(`merge: curated ${curated.length}, added ${added.length}, skipped ${skipped}, total ${merged.length}`);
