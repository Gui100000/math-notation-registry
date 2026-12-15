// Derive semantic relations between notation cards from a curated table (D21).
// Each row names two codepoints: for negation the first is the positive relation and the
// second is its negated form; for converse and dual the pair is unordered. Nothing is
// inferred from glyph shapes here: every row is asserted by hand.
// Usage: node tools/semantic_relations.mjs [--check]
import fs from "node:fs";
import crypto from "node:crypto";
import { readJsonl, dumps } from "../src/jsonl.mjs";

const NOTATIONS = "data/core/notations.jsonl";
const RELATIONS = "data/core/relations.jsonl";
const MANIFEST = "manifest.json";
const VERIFIED_AT = "2026-12-15";

// [positive, negated]
const NEGATIONS = [
  ["U2261", "U2262"], // identical to / not identical to
  ["U223C", "U2241"], // tilde / not tilde
  ["U2243", "U2244"], // asymptotically equal / not asymptotically equal
  ["U2245", "U2247"], // approximately equal / neither approximately nor actually equal
  ["U2248", "U2249"], // almost equal / not almost equal
  ["U224D", "U226D"], // equivalent to / not equivalent to
  ["U2203", "U2204"], // there exists / there does not exist
  ["U2208", "U2209"], // element of / not an element of
  ["U220B", "U220C"], // contains as member / does not contain as member
  ["U2282", "U2284"], // subset / not a subset
  ["U2283", "U2285"], // superset / not a superset
  ["U2286", "U2288"], // subset or equal / neither subset nor equal
  ["U2287", "U2289"], // superset or equal / neither superset nor equal
  ["U003C", "U226E"], // less than / neither less than nor equal to
  ["U003E", "U226F"], // greater than / neither greater than nor equal to
  ["U2223", "U2224"], // divides / does not divide
  ["U2225", "U2226"], // parallel to / not parallel to
  ["U2264", "U2270"], // less than or equal / neither less than nor equal
  ["U2265", "U2271"], // greater than or equal / neither greater than nor equal
  ["U227A", "U2280"], // precedes / does not precede
  ["U227B", "U2281"], // succeeds / does not succeed
  ["U227C", "U22E0"], // precedes or equal / does not precede or equal
  ["U227D", "U22E1"], // succeeds or equal / does not succeed or equal
  ["U2272", "U2274"], // less than or equivalent / neither less than nor equivalent
  ["U2273", "U2275"], // greater than or equivalent / neither greater than nor equivalent
  ["U2276", "U2278"], // less than or greater than / neither
  ["U2277", "U2279"], // greater than or less than / neither
  ["U2291", "U22E2"], // square image of or equal / not square image of or equal
  ["U2292", "U22E3"], // square original of or equal / not square original of or equal
  ["U22A2", "U22AC"], // turnstile (proves) / does not prove
  ["U22A8", "U22AD"], // models (entails) / does not model
  ["U22A9", "U22AE"], // forces / does not force
  ["U22AB", "U22AF"], // double turnstile forces / negated
  ["U22B2", "U22EA"], // normal subgroup of / not normal subgroup of
  ["U22B3", "U22EB"], // contains as normal subgroup / does not contain
  ["U22B4", "U22EC"], // normal subgroup of or equal / not
  ["U22B5", "U22ED"], // contains as normal subgroup or equal / not
];

// [left, right], unordered
const CONVERSE = [
  ["U2208", "U220B"], // element of / contains as member
  ["U2282", "U2283"], // subset / superset
  ["U2286", "U2287"], // subset or equal / superset or equal
  ["U228A", "U228B"], // proper subset / proper superset
  ["U003C", "U003E"], // less than / greater than
  ["U2264", "U2265"], // less than or equal / greater than or equal
  ["U227A", "U227B"], // precedes / succeeds
  ["U227C", "U227D"], // precedes or equal / succeeds or equal
  ["U2291", "U2292"], // square image of / square original of
  ["U228F", "U2290"], // square image of / square original of
  ["U22B2", "U22B3"], // normal subgroup of / contains as normal subgroup
  ["U22B4", "U22B5"], // normal subgroup of or equal / contains as normal subgroup or equal
  ["U22B6", "U22B7"], // original of / image of
];

// [left, right], unordered: each is the other with and/or, union/intersection and
// quantifiers swapped
const DUAL = [
  ["U2227", "U2228"], // conjunction / disjunction
  ["U2229", "U222A"], // intersection / union
  ["U22C0", "U22C1"], // n-ary conjunction / n-ary disjunction
  ["U22C2", "U22C3"], // n-ary intersection / n-ary union
  ["U2200", "U2203"], // for all / there exists
  ["U22BC", "U22BD"], // nand / nor
  ["U2293", "U2294"], // square cap (meet) / square cup (join)
  ["U2A05", "U2A06"], // n-ary square intersection / n-ary square union
];

const check = process.argv.includes("--check");
const cards = readJsonl(NOTATIONS);
const existing = readJsonl(RELATIONS);
const ids = new Set(cards.map((c) => c.notation_id));

const CP = {
  U2261: "IDENTICAL TO", U2262: "NOT IDENTICAL TO", U223C: "TILDE OPERATOR", U2241: "NOT TILDE",
  U2243: "ASYMPTOTICALLY EQUAL TO", U2244: "NOT ASYMPTOTICALLY EQUAL TO", U2245: "APPROXIMATELY EQUAL TO",
  U2247: "NEITHER APPROXIMATELY NOR ACTUALLY EQUAL TO", U2248: "ALMOST EQUAL TO", U2249: "NOT ALMOST EQUAL TO",
  U224D: "EQUIVALENT TO", U226D: "NOT EQUIVALENT TO", U2203: "THERE EXISTS", U2204: "THERE DOES NOT EXIST",
  U2208: "ELEMENT OF", U2209: "NOT AN ELEMENT OF", U220B: "CONTAINS AS MEMBER", U220C: "DOES NOT CONTAIN AS MEMBER",
  U2282: "SUBSET OF", U2284: "NOT A SUBSET OF", U2283: "SUPERSET OF", U2285: "NOT A SUPERSET OF",
  U2286: "SUBSET OF OR EQUAL TO", U2288: "NEITHER A SUBSET OF NOR EQUAL TO", U2287: "SUPERSET OF OR EQUAL TO",
  U2289: "NEITHER A SUPERSET OF NOR EQUAL TO", U2223: "DIVIDES", U2224: "DOES NOT DIVIDE", U2225: "PARALLEL TO",
  U003C: "LESS-THAN SIGN", U003E: "GREATER-THAN SIGN", U226E: "NEITHER LESS-THAN NOR EQUAL TO", U226F: "NEITHER GREATER-THAN NOR EQUAL TO",
  U2226: "NOT PARALLEL TO", U2264: "LESS-THAN OR EQUAL TO", U2270: "NEITHER LESS-THAN NOR EQUAL TO",
  U2265: "GREATER-THAN OR EQUAL TO", U2271: "NEITHER GREATER-THAN NOR EQUAL TO", U227A: "PRECEDES",
  U2280: "DOES NOT PRECEDE", U227B: "SUCCEEDS", U2281: "DOES NOT SUCCEED", U227C: "PRECEDES OR EQUAL TO",
  U22E0: "DOES NOT PRECEDE OR EQUAL", U227D: "SUCCEEDS OR EQUAL TO", U22E1: "DOES NOT SUCCEED OR EQUAL",
  U2272: "LESS-THAN OR EQUIVALENT TO", U2274: "NEITHER LESS-THAN NOR EQUIVALENT TO",
  U2273: "GREATER-THAN OR EQUIVALENT TO", U2275: "NEITHER GREATER-THAN NOR EQUIVALENT TO",
  U2276: "LESS-THAN OR GREATER-THAN", U2278: "NEITHER LESS-THAN NOR GREATER-THAN",
  U2277: "GREATER-THAN OR LESS-THAN", U2279: "NEITHER GREATER-THAN NOR LESS-THAN",
  U2291: "SQUARE IMAGE OF OR EQUAL TO", U22E2: "NOT SQUARE IMAGE OF OR EQUAL TO",
  U2292: "SQUARE ORIGINAL OF OR EQUAL TO", U22E3: "NOT SQUARE ORIGINAL OF OR EQUAL TO",
  U22A2: "RIGHT TACK (TURNSTILE)", U22AC: "DOES NOT PROVE", U22A8: "TRUE (SEMANTIC TURNSTILE)",
  U22AD: "NOT TRUE", U22A9: "FORCES", U22AE: "DOES NOT FORCE",
  U22AB: "DOUBLE VERTICAL BAR DOUBLE RIGHT TURNSTILE", U22AF: "NEGATED DOUBLE VERTICAL BAR DOUBLE RIGHT TURNSTILE",
  U22B2: "NORMAL SUBGROUP OF", U22EA: "NOT NORMAL SUBGROUP OF", U22B3: "CONTAINS AS NORMAL SUBGROUP",
  U22EB: "DOES NOT CONTAIN AS NORMAL SUBGROUP", U22B4: "NORMAL SUBGROUP OF OR EQUAL TO",
  U22EC: "NOT NORMAL SUBGROUP OF OR EQUAL TO", U22B5: "CONTAINS AS NORMAL SUBGROUP OR EQUAL TO",
  U22ED: "DOES NOT CONTAIN AS NORMAL SUBGROUP OR EQUAL", U228A: "PROPER SUBSET OF", U228B: "PROPER SUPERSET OF",
  U228F: "SQUARE IMAGE OF", U2290: "SQUARE ORIGINAL OF", U22B6: "ORIGINAL OF", U22B7: "IMAGE OF",
  U2227: "LOGICAL AND", U2228: "LOGICAL OR", U2229: "INTERSECTION", U222A: "UNION",
  U22C0: "N-ARY LOGICAL AND", U22C1: "N-ARY LOGICAL OR", U22C2: "N-ARY INTERSECTION", U22C3: "N-ARY UNION",
  U2200: "FOR ALL", U22BC: "NAND", U22BD: "NOR", U2293: "SQUARE CAP", U2294: "SQUARE CUP",
  U2A05: "N-ARY SQUARE INTERSECTION OPERATOR", U2A06: "N-ARY SQUARE UNION OPERATOR",
};

const mk = (type, a, b, criterion) => ({
  rel_id: `rel:${type}.${a.toLowerCase()}.${b.toLowerCase()}`,
  level: "notation",
  source_id: "not:ucp:" + a,
  target_id: "not:ucp:" + b,
  rel_type: type,
  algebraic_property: "involution",
  operational_criterion: criterion,
  provenance: {
    source_id: "semantic_relations",
    source_version: "1",
    locator: `docs/DECISIONS.md D21, tools/semantic_relations.mjs, row ${a}/${b}`,
    method: "rule_inference",
    confidence: "C",
    verified_at: VERIFIED_AT,
  },
});

const derived = [];
const problems = [];
const push = (r) => {
  for (const id of [r.source_id, r.target_id]) if (!ids.has(id)) problems.push(`${r.rel_id}: no card ${id}`);
  derived.push(r);
};
for (const [pos, neg] of NEGATIONS) {
  push(mk("negation", pos, neg, `${CP[pos]} is negated by ${CP[neg]}: the negated symbol says that the relation on the left does not hold.`));
}
for (const [a, b] of CONVERSE) {
  push(mk("converse", a, b, `${CP[a]} and ${CP[b]} are converses: swapping the two operands turns one relation into the other.`));
}
for (const [a, b] of DUAL) {
  push(mk("dual", a, b, `${CP[a]} is dual to ${CP[b]}: negating the formula and swapping the two operations turns one into the other.`));
}
if (problems.length) {
  console.error("semantic_relations: invalid rows:\n  " + problems.join("\n  "));
  process.exit(1);
}
derived.sort((a, b) => (a.rel_id < b.rel_id ? -1 : a.rel_id > b.rel_id ? 1 : 0));

const seen = new Set(existing.map((r) => r.rel_id));
const added = derived.filter((r) => !seen.has(r.rel_id));
const next = [...existing, ...added];

const before = fs.readFileSync(RELATIONS, "utf8");
const after = next.map((r) => dumps(r) + "\n").join("");
if (check) {
  console.log(after === before ? "semantic_relations: up to date" : "semantic_relations: stale, run the tool without --check");
  process.exit(after === before ? 0 : 1);
}
if (after === before) console.log("semantic_relations: nothing to write");
else {
  fs.writeFileSync(RELATIONS, after, "utf8");
  console.log(`semantic_relations: wrote ${next.length} records (${added.length} new)`);
}
const tally = new Map();
for (const r of next) tally.set(r.rel_type, (tally.get(r.rel_type) || 0) + 1);
console.log("rel_type:", [...tally.entries()].map(([k, n]) => `${k}=${n}`).join(" "));

const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const sha = crypto.createHash("sha256").update(fs.readFileSync(RELATIONS)).digest("hex");
let dirty = false;
if (manifest.sha256[RELATIONS] !== sha) { manifest.sha256[RELATIONS] = sha; dirty = true; console.log(`manifest: ${RELATIONS} sha256 ${sha}`); }
if (manifest.counts.relations !== next.length) { manifest.counts.relations = next.length; dirty = true; }
if (dirty) {
  manifest.generated_at = VERIFIED_AT;
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
}
