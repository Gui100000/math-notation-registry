// Merge the generated codepoint records into data/core/notations.jsonl.
// The curated records stay first and unchanged; a record whose notation_id is
// already present is dropped. New records are sorted by codepoint.
// Usage: node tools/merge_codepoint_records.mjs [generated.jsonl] [target.jsonl]
import fs from "node:fs";
import { dumps } from "../src/jsonl.mjs";

const genPath = process.argv[2] ?? "data/generated.codepoints.jsonl";
const targetPath = process.argv[3] ?? "data/core/notations.jsonl";

const lines = (p) => fs.readFileSync(p, "utf8").split("\n").filter((l) => l.trim().length > 0);
const codepointOf = (rec) => parseInt(rec.unicode.codepoints[0].slice(2), 16);
const idOf = (rec) => rec.notation_id;

const existingLines = lines(targetPath);
const existing = existingLines.map((l) => JSON.parse(l));
const ids = new Set(existing.map(idOf));

const added = [];
let skipped = 0;
for (const line of lines(genPath)) {
  const rec = JSON.parse(line);
  if (ids.has(idOf(rec))) {
    skipped++;
    continue;
  }
  ids.add(idOf(rec));
  added.push(rec);
}
added.sort((a, b) => codepointOf(a) - codepointOf(b));

if (added.length) {
  fs.writeFileSync(targetPath, existingLines.join("\n") + "\n" + added.map((r) => dumps(r) + "\n").join(""), "utf8");
}
console.log(`merge: existing ${existingLines.length}, added ${added.length}, skipped ${skipped}, total ${existingLines.length + added.length}`);
