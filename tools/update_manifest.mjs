// Rewrites manifest.json from the data files themselves: counts are taken from the
// records, sha256 from the bytes on disk, so the manifest cannot drift from the data.
// Run with --check to only report what is stale (validate.mjs does the same check).
import fs from "node:fs";
import crypto from "node:crypto";

const MANIFEST = "manifest.json";
const GENERATED_AT = "2026-12-15";
const FILES = {
  notations: "data/core/notations.jsonl",
  representations: "data/core/representations.jsonl",
  meanings: "data/core/meanings.jsonl",
  notation_meanings: "data/core/notation_meanings.jsonl",
  relations: "data/core/relations.jsonl",
};

const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const readJsonl = (p) => fs.readFileSync(p, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));

const bytes = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, fs.readFileSync(p)]));
const rows = Object.fromEntries(Object.entries(bytes).map(([k, b]) => [k, b.toString("utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))]));
const notations = rows.notations;

const counted = (test) => notations.filter(test).length;
const entries = (pick) => notations.reduce((a, n) => a + (pick(n) ?? []).length, 0);

const counts = {
  confusables: counted((n) => Array.isArray(n.confusables) && n.confusables.length > 0),
  mathml_operator_dict: counted((n) => {
    const d = n.syntax_classes?.mathml_operator_dict;
    return Array.isArray(d) && d.length > 0;
  }),
  meanings: rows.meanings.length,
  notation_meanings: rows.notation_meanings.length,
  notations: notations.length,
  relations: rows.relations.length,
  representations: rows.representations.length,
  visual_metrics: counted((n) => Array.isArray(n.visual_metrics) && n.visual_metrics.length > 0),
  visual_metrics_entries: entries((n) => n.visual_metrics),
};
const sha = Object.fromEntries(Object.entries(bytes).map(([k, b]) => [FILES[k], sha256(b)]));

const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const next = {
  name: manifest.name,
  schema_version: manifest.schema_version,
  generated_at: GENERATED_AT,
  licenses: manifest.licenses,
  counts: Object.fromEntries(Object.keys(counts).sort().map((k) => [k, counts[k]])),
  sha256: Object.fromEntries(Object.keys(sha).sort().map((k) => [k, sha[k]])),
};
const text = JSON.stringify(next, null, 2) + "\n";
const before = JSON.stringify(manifest, null, 2) + "\n";

if (process.argv.includes("--check")) {
  const problems = [];
  for (const [k, v] of Object.entries(counts)) {
    if (JSON.stringify(manifest.counts?.[k]) !== JSON.stringify(v)) problems.push(`counts.${k}: manifest ${JSON.stringify(manifest.counts?.[k])}, data ${JSON.stringify(v)}`);
  }
  for (const [k, v] of Object.entries(sha)) {
    if (manifest.sha256?.[k] !== v) problems.push(`sha256 ${k}: manifest ${manifest.sha256?.[k]}, data ${v}`);
  }
  for (const [k, v] of Object.entries(manifest.counts ?? {})) if (!(k in counts)) problems.push(`counts.${k}: not a data-derived count`);
  for (const [k, v] of Object.entries(manifest.sha256 ?? {})) if (!(k in sha)) problems.push(`sha256 ${k}: not a data file`);
  if (problems.length) { for (const p of problems) console.log("manifest: " + p); process.exit(1); }
  console.log("ok manifest: counts and sha256 match the data");
} else if (text !== before) {
  fs.writeFileSync(MANIFEST, text, "utf8");
  console.log("manifest.json rewritten: " + Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", "));
} else {
  console.log("manifest.json already up to date");
}
