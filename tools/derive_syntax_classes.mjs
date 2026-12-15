// Derive syntax_classes.fixity and syntax_classes.arity from data already in each card.
// Fixity comes from the MathML operator dictionary (D12); arity follows from the form (D16).
// Usage: node tools/derive_syntax_classes.mjs [--check]
import fs from "node:fs";
import { keepIfSame } from "../src/provenance.mjs";
import crypto from "node:crypto";
import { readJsonl, writeJsonl, dumps } from "../src/jsonl.mjs";

const NOTATIONS = "data/core/notations.jsonl";
const MANIFEST = "manifest.json";
const VERIFIED_AT = "2026-12-14";

// Radicals are class L because they grow, but they take one radicand (the index is optional).
const RADICALS = new Set(["U+221A", "U+221B", "U+221C"]);
// UTR #25 class L: large n-ary operator. Used only where the dictionary has no entry.
const LARGE = "L";

const check = process.argv.includes("--check");
const notations = readJsonl(NOTATIONS);

const valueOf = (field) => (field && typeof field === "object" ? field.value : null);
const formsOf = (dict) => [...new Set(dict.map((f) => f.form))];

const dictionaryProvenance = (dict) => ({
  source_id: "mathml3_appendix_c",
  source_version: dict[0].provenance.source_version,
  locator: dict.map((f) => f.provenance.locator).join("; "),
  method: "automatic_parser",
  confidence: "B",
  verified_at: VERIFIED_AT,
});

const ruleProvenance = (rule) => ({
  source_id: "registry_rule",
  source_version: "1",
  locator: `docs/DECISIONS.md D16, rule ${rule}`,
  method: "rule_inference",
  confidence: "C",
  verified_at: VERIFIED_AT,
});

const arityOf = ({ form, properties, mark, codepoint }) => {
  if (form === "infix") return "binary";
  if (form === "postfix") return "unary";
  // prefix
  if (properties.includes("largeop") || mark === LARGE) {
    return RADICALS.has(codepoint) ? "unary" : "variadic";
  }
  return "unary";
};

const derive = (card) => {
  const sc = card.syntax_classes;
  const dict = sc.mathml_operator_dict;
  const cp = card.unicode && card.unicode !== "none" ? card.unicode.codepoints[0] : null;
  const mark = valueOf(sc.unicode_tr25_math_class);
  const atom = valueOf(sc.tex_atom_class);

  if (Array.isArray(dict) && dict.length > 0) {
    const forms = formsOf(dict);
    const entries = [];
    for (const form of forms) {
      // several rows can share a form (different priorities); the first one decides the arity
      const row = dict.find((f) => f.form === form);
      entries.push({ form, arity: arityOf({ form, properties: row.properties, mark, codepoint: cp }) });
    }
    return {
      fixity: { value: forms, provenance: dictionaryProvenance(dict) },
      arity: { value: entries, provenance: dictionaryProvenance(dict) },
      status: "verified",
    };
  }

  // No dictionary: the TeX atom class still settles some cards, and leaves letters alone.
  if (atom === "mathord") {
    return { fixity: "none", arity: "none", status: "verified" };
  }
  if (atom === "mathrel" || atom === "mathbin") {
    const rule = atom === "mathrel" ? "relation_is_infix_binary" : "binop_is_infix_binary";
    return {
      fixity: { value: ["infix"], provenance: ruleProvenance(rule) },
      arity: { value: [{ form: "infix", arity: "binary" }], provenance: ruleProvenance(rule) },
      status: "verified",
    };
  }
  if (atom === "mathop") {
    const arity = mark === LARGE ? "variadic" : "unary";
    return {
      fixity: { value: ["prefix"], provenance: ruleProvenance("largeop_is_prefix") },
      arity: { value: [{ form: "prefix", arity }], provenance: ruleProvenance("largeop_is_prefix") },
      status: "verified",
    };
  }
  // A character the TR#25 math table does not list is not a math operator: it has no
  // position to settle, so the card says "none" instead of staying unknown (D24).
  // Fences are left out: a bracket has a position, and it comes from the pair, not from here.
  if (mark === "none" && sc.construct_role !== "fence") {
    return { fixity: "none", arity: "none", status: "verified" };
  }
  // fences and cards with no atom class: the position is not settled, and we say so
  return { fixity: null, arity: null, status: "unknown" };
};

const next = notations.map((card) => {
  const out = JSON.parse(JSON.stringify(card));
  const { fixity, arity, status } = derive(card);
  const sc = out.syntax_classes;
  const rebuilt = {};
  for (const key of Object.keys(sc)) {
    if (key === "fixity" || key === "arity") continue;
    rebuilt[key] = sc[key];
    if (key === "tex_atom_class") {
      rebuilt.fixity = keepIfSame(sc.fixity, fixity);
      rebuilt.arity = keepIfSame(sc.arity, arity);
    }
  }
  if (!("fixity" in rebuilt)) {
    rebuilt.fixity = fixity;
    rebuilt.arity = arity;
  }
  out.syntax_classes = rebuilt;
  out.field_status["syntax_classes.fixity"] = status;
  out.field_status["syntax_classes.arity"] = status;
  return out;
});

const before = fs.readFileSync(NOTATIONS, "utf8");
const after = next.map((row) => dumps(row) + "\n").join("");

if (check) {
  console.log(after === before ? "derive: fixity and arity are up to date" : "derive: fixity and arity are stale, run the tool without --check");
  process.exit(after === before ? 0 : 1);
}

if (after === before) {
  console.log("derive: nothing to write");
} else {
  fs.writeFileSync(NOTATIONS, after, "utf8");
  console.log(`derive: wrote ${next.length} cards`);
}

const tally = (key, read) => {
  const m = new Map();
  for (const card of next) {
    const k = read(card.syntax_classes[key]);
    m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const label = (v) => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "string") return v;
  return v.value.map((f) => (typeof f === "string" ? f : `${f.form}/${f.arity}`)).join("+");
};
console.log("fixity:", tally("fixity", label).map(([k, n]) => `${k}=${n}`).join(" "));
console.log("arity: ", tally("arity", label).map(([k, n]) => `${k}=${n}`).join(" "));

const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const sha = crypto.createHash("sha256").update(fs.readFileSync(NOTATIONS)).digest("hex");
if (manifest.sha256[NOTATIONS] !== sha) {
  manifest.sha256[NOTATIONS] = sha;
  manifest.generated_at = VERIFIED_AT;
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`manifest: ${NOTATIONS} sha256 ${sha}`);
}
