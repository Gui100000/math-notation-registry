// Derive syntax_classes.precedence and syntax_classes.associativity from data already in each card.
// Precedence is a convention, not a property of the glyph: it is assigned from the operator
// form, the TeX atom class and the words of the Unicode name, and every card that fits no
// rule stays null (unknown) instead of being guessed (D19).
// Usage: node tools/derive_precedence.mjs [--check]
import fs from "node:fs";
import crypto from "node:crypto";
import { readJsonl, dumps } from "../src/jsonl.mjs";
import { keepIfSame } from "../src/provenance.mjs";

const NOTATIONS = "data/core/notations.jsonl";
const MANIFEST = "manifest.json";
const VERIFIED_AT = "2026-12-15";

const check = process.argv.includes("--check");
const cards = readJsonl(NOTATIONS);

const valueOf = (field) => (field && typeof field === "object" ? field.value : null);

const ruleProvenance = (rule) => ({
  source_id: "registry_rule",
  source_version: "1",
  locator: `docs/DECISIONS.md D19, rule ${rule}`,
  method: "rule_inference",
  confidence: "C",
  verified_at: VERIFIED_AT,
});

// Increasing bind: a higher level applies before a lower one. Parentheses override any level.
const LEVEL = {
  relational: 1,
  additive: 2,
  multiplicative: 3,
  large_operator: 4,
  unary: 5,
  exponent: 6,
  postfix: 7,
  application: 8,
};
const ASSOC = {
  relational: "none",
  additive: "left",
  multiplicative: "left",
  large_operator: "right",
  unary: "right",
  exponent: "right",
  postfix: "left",
  application: "left",
};
const CLASS_RULE = {
  relational: "relation_binds_loosest",
  additive: "additive_keyword",
  multiplicative: "multiplicative_keyword",
  large_operator: "large_operator_binds_body",
  unary: "prefix_binds_right",
  exponent: "power_binds_right",
  postfix: "postfix_binds_left",
  application: "function_application_binds_tightest",
};

// Words of the Unicode name that mark the additive family and the multiplicative family.
// DOT belongs only to the multiplicative family and yields to a strong additive word, so
// DOT PLUS is additive while DOT OPERATOR is multiplicative. A name with one word of each
// strong family is mixed and stays unknown.
const ADD_WORDS = new Set(["PLUS", "MINUS", "UNION", "CUP", "VEE", "OR", "XOR", "SUMMATION", "COPRODUCT", "AMALGAMATION", "DASH"]);
const MUL_WORDS = new Set(["TIMES", "MULTIPLICATION", "DIVISION", "DIVIDES", "INTERSECTION", "CAP", "WEDGE", "AND", "ASTERISK", "STAR", "RING", "PRODUCT", "WREATH", "SLASH", "COMPOSITION", "INTERIOR", "SMASH", "SHUFFLE", "SEMIDIRECT", "TENSOR", "BULLET", "MODULO"]);
const DOT = "DOT";

const nameOf = (card) => {
  const n = card.unicode && card.unicode.names;
  if (!n) return "";
  if (typeof n === "string") return n;
  return Object.values(n).flat().join(" ").toUpperCase();
};
const wordsOf = (name) => name.split(/[^A-Z0-9]+/).filter(Boolean);
const codepointOf = (card) => (card.unicode && card.unicode !== "none" && card.unicode.codepoints ? card.unicode.codepoints[0] : null);
// Unicode TR#25 math class, as recorded in the card: "R" marks a relation.
const tr25ClassOf = (card) => {
  const f = card.syntax_classes && card.syntax_classes.unicode_tr25_math_class;
  if (!f || f === "none") return null;
  return typeof f === "object" ? f.value : f;
};

const familyOf = (card) => {
  const words = new Set(wordsOf(nameOf(card)));
  const add = [...words].some((w) => ADD_WORDS.has(w));
  const mul = [...words].some((w) => MUL_WORDS.has(w));
  const dot = words.has(DOT);
  if (add && mul) return null; // mixed name: not settled
  if (add) return "additive";
  if (mul || dot) return "multiplicative";
  return null;
};

// Class of one operator in one form, or null when no rule settles it.
const classOf = (card, form, arity) => {
  const sc = card.syntax_classes;
  const rawAtom = sc.tex_atom_class;
  const atom = rawAtom === "none" || rawAtom === null ? "none" : valueOf(rawAtom);
  const cp = codepointOf(card);
  if (form === "infix") {
    if (atom === "mathrel") return { cls: "relational", rule: CLASS_RULE.relational };
    if (cp === "U+005E") return { cls: "exponent", rule: CLASS_RULE.exponent }; // CIRCUMFLEX ACCENT, used as power
    if (cp === "U+2061") return { cls: "application", rule: CLASS_RULE.application }; // FUNCTION APPLICATION
    if (cp === "U+2062") return { cls: "multiplicative", rule: CLASS_RULE.multiplicative }; // INVISIBLE TIMES
    if (cp === "U+2064") return { cls: "additive", rule: CLASS_RULE.additive }; // INVISIBLE PLUS
    if (atom === "mathbin" || atom === "none" || atom === "mathop" || atom === "mathopen" || atom === "mathclose") {
      const family = familyOf(card);
      if (family) return { cls: family, rule: CLASS_RULE[family] };
    }
    // No atom class and no name word settles it: a relation in the TR#25 table is a
    // relation here too (D23). Anything else stays unknown instead of being guessed.
    if (tr25ClassOf(card) === "R") return { cls: "relational", rule: "relation_from_tr25_class" };
    return null; // ordinary symbol with no settled operator precedence
  }
  if (form === "prefix") {
    if (arity === "variadic") return { cls: "large_operator", rule: CLASS_RULE.large_operator };
    return { cls: "unary", rule: CLASS_RULE.unary };
  }
  if (form === "postfix") return { cls: "postfix", rule: CLASS_RULE.postfix };
  return null;
};

// Returns { precedence, associativity, status } with the same shapes as fixity and arity.
const derive = (card) => {
  const sc = card.syntax_classes;
  const raw = sc.fixity;
  if (raw === null) return { precedence: null, associativity: null, status: "unknown" };
  if (raw === "none") return { precedence: "none", associativity: "none", status: "verified" };
  const fix = valueOf(raw);
  if (sc.construct_role === "fence") return { precedence: "none", associativity: "none", status: "verified" };

  const forms = fix;
  const arities = sc.arity.value;
  const prec = [];
  const assoc = [];
  const rules = new Set();
  for (const form of forms) {
    const entry = arities.find((e) => e.form === form);
    const got = classOf(card, form, entry ? entry.arity : null);
    if (!got) return { precedence: null, associativity: null, status: "unknown" };
    prec.push({ form, class: got.cls, level: LEVEL[got.cls] });
    assoc.push({ form, value: ASSOC[got.cls] });
    rules.add(got.rule);
  }
  const rule = [...rules].join("+");
  return {
    precedence: { value: prec, provenance: ruleProvenance(rule) },
    associativity: { value: assoc, provenance: ruleProvenance(rule) },
    status: "verified",
  };
};

const next = cards.map((card) => {
  const out = JSON.parse(JSON.stringify(card));
  const { precedence, associativity, status } = derive(card);
  const sc = out.syntax_classes;
  const rebuilt = {};
  for (const key of Object.keys(sc)) {
    if (key === "precedence" || key === "associativity") continue;
    rebuilt[key] = sc[key];
    if (key === "arity") {
      rebuilt.precedence = keepIfSame(sc.precedence, precedence);
      rebuilt.associativity = keepIfSame(sc.associativity, associativity);
    }
  }
  if (!("precedence" in rebuilt)) {
    rebuilt.precedence = keepIfSame(sc.precedence, precedence);
    rebuilt.associativity = keepIfSame(sc.associativity, associativity);
  }
  out.syntax_classes = rebuilt;
  out.field_status["syntax_classes.precedence"] = status;
  out.field_status["syntax_classes.associativity"] = status;
  return out;
});

const before = fs.readFileSync(NOTATIONS, "utf8");
const after = next.map((row) => dumps(row) + "\n").join("");

if (check) {
  console.log(after === before ? "derive: precedence and associativity are up to date" : "derive: precedence and associativity are stale, run the tool without --check");
  process.exit(after === before ? 0 : 1);
}

if (after === before) {
  console.log("derive: nothing to write");
} else {
  fs.writeFileSync(NOTATIONS, after, "utf8");
  console.log(`derive: wrote ${next.length} cards`);
}

const tallyClass = new Map();
const tallyStatus = new Map();
for (const card of next) {
  const p = card.syntax_classes.precedence;
  const key = p === null ? "unknown" : p === "none" ? "none" : p.value.map((e) => `${e.form}/${e.class}`).join("+");
  tallyClass.set(key, (tallyClass.get(key) || 0) + 1);
  const s = card.field_status["syntax_classes.precedence"];
  tallyStatus.set(s, (tallyStatus.get(s) || 0) + 1);
}
console.log("precedence:", [...tallyClass.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}=${n}`).join(" "));
console.log("status:", [...tallyStatus.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}=${n}`).join(" "));

const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const sha = crypto.createHash("sha256").update(fs.readFileSync(NOTATIONS)).digest("hex");
if (manifest.sha256[NOTATIONS] !== sha) {
  manifest.sha256[NOTATIONS] = sha;
  manifest.generated_at = VERIFIED_AT;
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`manifest: ${NOTATIONS} sha256 ${sha}`);
}
