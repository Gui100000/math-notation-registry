// Merge the generated codepoint records into data/core/notations.jsonl.
// The file is the source of truth: a codepoint that already has a card is left alone,
// so curated cards survive and later runs change nothing. The generator only adds cards
// for codepoints the registry does not hold yet. Cards are added in codepoint order at
// the end of the file.
// Usage: node tools/merge_codepoint_records.mjs [generated.jsonl] [target.jsonl]
import fs from "node:fs";
import { writeJsonl } from "../src/jsonl.mjs";

const genPath = process.argv[2] ?? "data/generated.codepoints.jsonl";
const targetPath = process.argv[3] ?? "data/core/notations.jsonl";

const lines = (p) => fs.readFileSync(p, "utf8").split("\n").filter((l) => l.trim().length > 0);

// Only a card for one codepoint owns that codepoint. A sequence such as >= keeps its own
// card without hiding the card for its first character, so > can be registered too.
const codepointOf = (rec) => {
  const u = rec.unicode;
  if (!u || u === "none" || !Array.isArray(u.codepoints) || u.codepoints.length !== 1) return null;
  return u.codepoints[0];
};

const existing = lines(targetPath).map((l) => JSON.parse(l));
const owned = new Set(existing.map(codepointOf).filter(Boolean));

const added = [];
let skipped = 0;
for (const rec of lines(genPath).map((l) => JSON.parse(l))) {
  const cp = codepointOf(rec);
  if (cp === null) continue;
  if (owned.has(cp)) {
    skipped++;
    continue;
  }
  owned.add(cp);
  added.push(rec);
}
added.sort((a, b) => parseInt(codepointOf(a).slice(2), 16) - parseInt(codepointOf(b).slice(2), 16));

const out = [...existing, ...added];
writeJsonl(targetPath, out);
console.log(`merge: existing ${existing.length}, added ${added.length}, skipped ${skipped}, total ${out.length}`);
