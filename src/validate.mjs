import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import fs from "node:fs";

const S = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
for (const f of ["common", "notations", "relational-entities"]) {
  ajv.addSchema(S(`schemas/${f}.schema.json`));
}
const vNotation = ajv.getSchema("https://math-notation-registry.org/schemas/notations.schema.json");
const vRel = ajv.getSchema("https://math-notation-registry.org/schemas/relational-entities.schema.json");
if (!vNotation || !vRel) throw new Error("schemas not compiled");

const readJsonl = (p) => fs.readFileSync(p, "utf8").trim().split("\n").filter(Boolean).map((l, i) => {
  try { return JSON.parse(l); } catch (e) { throw new Error(`${p}:${i + 1} invalid JSON: ${e.message}`); }
});

let fails = 0;
const fail = (m) => { fails++; console.log("FAIL " + m); };

const notations = readJsonl("data/core/notations.jsonl");
const meanings = readJsonl("data/core/meanings.jsonl");
const links = readJsonl("data/core/notation_meanings.jsonl");
const reps = readJsonl("data/core/representations.jsonl");
const rels = readJsonl("data/core/relations.jsonl");

const checks = [["notations.jsonl", notations, vNotation], ["meanings.jsonl", meanings, vRel],
  ["notation_meanings.jsonl", links, vRel], ["representations.jsonl", reps, vRel], ["relations.jsonl", rels, vRel]];

for (const [file, rows, validate] of checks) {
  rows.forEach((r, i) => {
    if (!validate(r)) fail(`${file}[${i + 1}] ${JSON.stringify(validate.errors?.[0]?.instancePath || "")} ${validate.errors?.[0]?.message}`);
  });
  console.log(`ok ${file}: ${rows.length} records schema-valid`);
}

// duplicates and referential integrity
const ids = new Set(), dupes = new Set();
for (const n of notations) { if (ids.has(n.notation_id)) dupes.add(n.notation_id); ids.add(n.notation_id); }
if (dupes.size) fail("duplicate notation_id: " + [...dupes].join(", "));
const seenCodepoints = new Map();
for (const n of notations) {
  const u = n.unicode;
  if (!u || u === "none" || !Array.isArray(u.codepoints) || !u.codepoints.length) continue;
  const cp = u.codepoints[0];
  if (seenCodepoints.has(cp)) fail(`duplicate codepoint ${cp}: ${seenCodepoints.get(cp)} and ${n.notation_id}`);
  else seenCodepoints.set(cp, n.notation_id);
}
const mids = new Set(meanings.map((m) => m.meaning_id));
for (const l of links) {
  if (!ids.has(l.notation_id)) fail(`link points to unknown notation ${l.notation_id}`);
  if (!mids.has(l.meaning_id)) fail(`link points to unknown meaning ${l.meaning_id}`);
}
for (const r of reps) if (!ids.has(r.notation_id)) fail(`representation points to unknown notation ${r.notation_id}`);
for (const r of rels) {
  const pool = r.level === "notation" ? ids : mids;
  if (!pool.has(r.source_id)) fail(`relation source unknown ${r.source_id}`);
  if (!pool.has(r.target_id)) fail(`relation target unknown ${r.target_id}`);
}
console.log(`ok referential integrity: ${ids.size} notations, ${mids.size} meanings`);

// fixtures: positive must validate, negative must fail
const cases = readJsonl("fixtures/cases.jsonl");
let pos = 0, neg = 0;
for (const c of cases) {
  const validate = c.schema === "notations" ? vNotation : vRel;
  const got = validate(c.data);
  if (got === c.valid) { c.valid ? pos++ : neg++; }
  else fail(`fixture ${c.name}: expected valid=${c.valid}, got ${got} (${validate.errors?.[0]?.message || "no error"})`);
}
console.log(`ok fixtures: ${pos}/${cases.filter((c) => c.valid).length} positive accepted, ${neg}/${cases.filter((c) => !c.valid).length} negative rejected`);

console.log(fails === 0 ? "\nRESULT: PASS" : `\nRESULT: FAIL (${fails})`);
process.exit(fails === 0 ? 0 : 1);
