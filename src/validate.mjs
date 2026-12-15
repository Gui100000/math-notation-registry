import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import fs from "node:fs";
import crypto from "node:crypto";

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
  if (!u || u === "none" || !Array.isArray(u.codepoints) || u.codepoints.length !== 1) continue;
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

// bidi_mirrored: boolean, and equal to field 10 of UnicodeData.txt for these codepoints
const expectedMirrored = {
  "U+2201": true,  // 2201;COMPLEMENT;Sm;0;ON;;;;;Y;;;;;
  "U+2202": true,  // 2202;PARTIAL DIFFERENTIAL;Sm;0;ON;;;;;Y;;;;;
  "U+2203": true,  // 2203;THERE EXISTS;Sm;0;ON;;;;;Y;;;;;
  "U+2212": false, // 2212;MINUS SIGN;Sm;0;ES;;;;;N;;;;;
  "U+2260": true,  // 2260;NOT EQUAL TO;Sm;0;ON;003D 0338;;;;Y;;;;;
};
for (const n of notations) {
  const u = n.unicode;
  if (!u || u === "none" || typeof u !== "object") continue;
  if (typeof u.bidi?.bidi_mirrored !== "boolean") fail(`bidi_mirrored is not a boolean in ${n.notation_id}`);
}
for (const [cp, expected] of Object.entries(expectedMirrored)) {
  const rec = notations.find((n) => n.unicode && n.unicode !== "none" && n.unicode.codepoints?.[0] === cp);
  if (!rec) fail(`no record for ${cp}`);
  else if (rec.unicode.bidi.bidi_mirrored !== expected) fail(`bidi_mirrored for ${cp}: expected ${expected}, got ${rec.unicode.bidi.bidi_mirrored}`);
}

// unicode_tr25_math_class: always an object with value and provenance
for (const n of notations) {
  const c = n.syntax_classes?.unicode_tr25_math_class;
  if (typeof c !== "object" || c === null || !("value" in c) || typeof c.provenance !== "object" || c.provenance === null) {
    fail(`unicode_tr25_math_class is not an object with value and provenance in ${n.notation_id}`);
  }
}

// mathml_operator_dict: Appendix C of MathML 3, imported by
// tools/generate_mathml_records.mjs and merged by tools/merge_mathml_records.mjs
const MATHML_FORMS = new Set(["prefix", "infix", "postfix"]);
const MATHML_PROPERTIES = new Set([
  "stretchy", "symmetric", "largeop", "movablelimits", "fence", "separator",
  "accent", "accentunder", "maxsize", "minsize",
]);
let mathmlCards = 0, mathmlEntries = 0;
for (const n of notations) {
  const dict = n.syntax_classes?.mathml_operator_dict;
  if (dict === null || dict === undefined || dict === "none") continue;
  if (!Array.isArray(dict) || dict.length === 0) {
    fail(`mathml_operator_dict is not a non-empty array in ${n.notation_id}`);
    continue;
  }
  mathmlCards++;
  for (const form of dict) {
    mathmlEntries++;
    if (!MATHML_FORMS.has(form.form)) fail(`mathml form ${JSON.stringify(form.form)} in ${n.notation_id}`);
    for (const key of ["lspace_em", "rspace_em"]) {
      const v = form[key];
      if (typeof v !== "number" || !(v >= 0 && v <= 0.389)) fail(`mathml ${key} ${JSON.stringify(v)} in ${n.notation_id}`);
    }
    if (!Array.isArray(form.properties)) fail(`mathml properties is not an array in ${n.notation_id}`);
    else for (const p of form.properties) {
      if (!MATHML_PROPERTIES.has(p)) fail(`mathml property ${JSON.stringify(p)} in ${n.notation_id}`);
    }
  }
}
if (mathmlCards !== 933) fail(`mathml_operator_dict: expected 933 cards, got ${mathmlCards}`);
if (mathmlEntries !== 985) fail(`mathml_operator_dict: expected 985 form entries, got ${mathmlEntries}`);
console.log(`ok mathml_operator_dict: ${mathmlCards} cards, ${mathmlEntries} form entries`);

// fixity and arity: derived by tools/derive_syntax_classes.mjs (D16)
const FIXITY_FORMS = ["prefix", "infix", "postfix"];
const ARITY_VALUES = new Set(["unary", "binary", "variadic"]);
let fixityDict = 0, fixityRule = 0, fixityNone = 0, fixityNull = 0, variadic = 0;
for (const n of notations) {
  const sc = n.syntax_classes;
  if (!sc || !("fixity" in sc) || !("arity" in sc)) {
    fail(`${n.notation_id}: fixity or arity is missing`);
    continue;
  }
  const fix = sc.fixity, ar = sc.arity;
  const hasDict = Array.isArray(sc.mathml_operator_dict) && sc.mathml_operator_dict.length > 0;
  if (fix === null) {
    fixityNull++;
    if (ar !== null) fail(`${n.notation_id}: arity is set while fixity is null`);
    if (hasDict) fail(`${n.notation_id}: fixity is null but the operator dictionary is present`);
    continue;
  }
  if (fix === "none") {
    fixityNone++;
    if (ar !== "none") fail(`${n.notation_id}: arity should be "none" when fixity is "none"`);
    if (hasDict) fail(`${n.notation_id}: fixity is "none" but the operator dictionary is present`);
    // Either the atom class says ordinary, or the TR#25 table does not list the character
    // at all: both mean the card is not an operator (D24).
    const atomNone = sc.tex_atom_class?.value === "mathord";
    const tr25None = sc.unicode_tr25_math_class?.value === "none" && sc.construct_role !== "fence";
    if (!atomNone && !tr25None) fail(`${n.notation_id}: fixity is "none" but the atom class is ${JSON.stringify(sc.tex_atom_class?.value)} and the TR#25 class is ${JSON.stringify(sc.unicode_tr25_math_class?.value)}`);
    continue;
  }
  if (typeof fix !== "object" || !Array.isArray(fix.value) || fix.value.length === 0) {
    fail(`${n.notation_id}: fixity is not an object with a non-empty value array`);
    continue;
  }
  const forms = fix.value;
  for (const f of forms) if (!FIXITY_FORMS.includes(f)) fail(`${n.notation_id}: fixity form ${JSON.stringify(f)}`);
  if (new Set(forms).size !== forms.length) fail(`${n.notation_id}: repeated fixity form`);
  if (typeof ar !== "object" || !Array.isArray(ar.value)) {
    fail(`${n.notation_id}: arity is not an object with a value array`);
    continue;
  }
  if (ar.value.length !== forms.length) fail(`${n.notation_id}: ${forms.length} fixity forms but ${ar.value.length} arity entries`);
  forms.forEach((f, i) => {
    const e = ar.value[i];
    if (!e || e.form !== f) fail(`${n.notation_id}: arity entry ${i} is not form ${f}`);
    else {
      if (!ARITY_VALUES.has(e.arity)) fail(`${n.notation_id}: arity value ${JSON.stringify(e.arity)}`);
      if (e.arity === "variadic" && e.form !== "prefix") fail(`${n.notation_id}: variadic arity outside a prefix form`);
      if (e.arity === "variadic") variadic++;
    }
  });
  if (hasDict) {
    fixityDict++;
    const dictForms = [...new Set(sc.mathml_operator_dict.map((f) => f.form))];
    if (JSON.stringify(dictForms) !== JSON.stringify(forms)) fail(`${n.notation_id}: fixity ${JSON.stringify(forms)} does not match the dictionary ${JSON.stringify(dictForms)}`);
  } else {
    fixityRule++;
  }
}
if (fixityDict !== 933) fail(`fixity: expected 933 cards from the dictionary, got ${fixityDict}`);
if (fixityRule !== 30) fail(`fixity: expected 30 cards from the atom class, got ${fixityRule}`);
if (fixityNone !== 1213) fail(`fixity: expected 1213 cards that are not operators, got ${fixityNone}`);
if (fixityNull !== 16) fail(`fixity: expected 16 cards with no settled position, got ${fixityNull}`);
if (variadic !== 53) fail(`arity: expected 53 variadic positions, got ${variadic}`);
console.log(`ok fixity: ${fixityDict} from the dictionary, ${fixityRule} from the atom class, ${fixityNone} not operators, ${fixityNull} unknown; ${variadic} variadic`);

// precedence and associativity: derived by tools/derive_precedence.mjs (D19)
const PREC_LEVEL = { relational: 1, additive: 2, multiplicative: 3, large_operator: 4, unary: 5, exponent: 6, postfix: 7, application: 8 };
const PREC_ASSOC = { relational: "none", additive: "left", multiplicative: "left", large_operator: "right", unary: "right", exponent: "right", postfix: "left", application: "left" };
const precTally = new Map();
const precStatus = new Map();
for (const n of notations) {
  const sc = n.syntax_classes;
  const prec = sc.precedence, assoc = sc.associativity;
  const status = n.field_status["syntax_classes.precedence"];
  if (n.field_status["syntax_classes.associativity"] !== status) fail(`${n.notation_id}: precedence and associativity have different status`);
  precStatus.set(status, (precStatus.get(status) || 0) + 1);
  if (prec === null) {
    if (assoc !== null) fail(`${n.notation_id}: associativity is set while precedence is null`);
    if (status !== "unknown") fail(`${n.notation_id}: precedence is null but its status is ${status}`);
    precTally.set("unknown", (precTally.get("unknown") || 0) + 1);
    continue;
  }
  if (prec === "none") {
    if (assoc !== "none") fail(`${n.notation_id}: associativity should be "none" when precedence is "none"`);
    if (status !== "verified") fail(`${n.notation_id}: precedence is "none" but its status is ${status}`);
    if (sc.fixity !== "none" && sc.construct_role !== "fence") fail(`${n.notation_id}: precedence is "none" but the card is neither a non-operator nor a fence`);
    precTally.set("none", (precTally.get("none") || 0) + 1);
    continue;
  }
  if (!prec || typeof prec !== "object" || !Array.isArray(prec.value) || !assoc || !Array.isArray(assoc.value)) {
    fail(`${n.notation_id}: precedence or associativity is not an object with a non-empty value array`);
    continue;
  }
  const forms = sc.fixity && typeof sc.fixity === "object" ? sc.fixity.value : null;
  if (!forms || prec.value.length !== forms.length) fail(`${n.notation_id}: precedence entries do not match the fixity forms`);
  if (assoc.value.length !== prec.value.length) fail(`${n.notation_id}: associativity entries do not match the precedence entries`);
  if (prec.provenance?.method !== "rule_inference") fail(`${n.notation_id}: precedence provenance is not rule_inference`);
  if (assoc.provenance?.method !== "rule_inference") fail(`${n.notation_id}: associativity provenance is not rule_inference`);
  prec.value.forEach((e, i) => {
    if (forms && e.form !== forms[i]) fail(`${n.notation_id}: precedence entry ${i} is not form ${forms[i]}`);
    if (!(e.class in PREC_LEVEL)) fail(`${n.notation_id}: precedence class ${JSON.stringify(e.class)}`);
    else if (e.level !== PREC_LEVEL[e.class]) fail(`${n.notation_id}: precedence level ${e.level} does not match class ${e.class}`);
    const a = assoc.value[i];
    if (!a || a.form !== e.form) fail(`${n.notation_id}: associativity entry ${i} is not form ${e.form}`);
    else if (a.value !== PREC_ASSOC[e.class]) fail(`${n.notation_id}: associativity ${a.value} does not match class ${e.class}`);
  });
  precTally.set(prec.value.map((e) => `${e.form}/${e.class}`).join("+"), 1 + (precTally.get(prec.value.map((e) => `${e.form}/${e.class}`).join("+")) || 0));
}
const wantPrec = { none: 1261, "infix/relational": 580, "infix/multiplicative": 63, "prefix/large_operator": 53, "infix/additive": 51, "prefix/unary": 14, "postfix/postfix": 8, "prefix/unary+infix/additive": 3, "prefix/unary+infix/additive+postfix/postfix": 2, "infix/exponent+postfix/postfix": 1, "infix/application": 1, unknown: 155 };
for (const [k, count] of Object.entries(wantPrec)) {
  if ((precTally.get(k) || 0) !== count) fail(`precedence ${k}: expected ${count}, got ${precTally.get(k) || 0}`);
}
if ((precStatus.get("verified") || 0) !== 2037) fail(`precedence: expected 2037 verified cards, got ${precStatus.get("verified") || 0}`);
if ((precStatus.get("unknown") || 0) !== 155) fail(`precedence: expected 155 unknown cards, got ${precStatus.get("unknown") || 0}`);
console.log("ok precedence: 580 relational, 51 additive, 63 multiplicative, 53 large operators, 17 unary, 8 postfix, 1 application; 1261 none; 155 unknown");

// confusables: UTS #39 confusables.txt, imported by
// tools/generate_confusables_records.mjs and merged by tools/merge_confusables_records.mjs
const CP_HEX = /^U\+[0-9A-F]{4,6}$/;
let confusableCards = 0, confusableEntries = 0;
for (const n of notations) {
  const list = n.confusables;
  if (!Array.isArray(list) || list.length === 0) continue;
  confusableCards++;
  const seen = new Set();
  for (const c of list) {
    confusableEntries++;
    if (c.category !== "uts39_confusable") fail(`confusable category ${JSON.stringify(c.category)} in ${n.notation_id}`);
    if (!Array.isArray(c.target_codepoints) || c.target_codepoints.length === 0) {
      fail(`confusable without target codepoints in ${n.notation_id}`);
    } else {
      for (const cp of c.target_codepoints) {
        if (typeof cp !== "string" || !CP_HEX.test(cp)) fail(`confusable target ${JSON.stringify(cp)} in ${n.notation_id}`);
      }
    }
    const key = JSON.stringify([c.target_codepoints, c.category]);
    if (seen.has(key)) fail(`duplicate identical confusable in ${n.notation_id}`);
    seen.add(key);
  }
}
if (confusableCards !== 1268) fail(`confusables: expected 1268 cards, got ${confusableCards}`);
if (confusableEntries !== 1268) fail(`confusables: expected 1268 entries, got ${confusableEntries}`);
console.log(`ok confusables: ${confusableCards} cards, ${confusableEntries} entries`);

// visual_metrics: STIX Two Math plus two fallbacks, by tools/generate_metrics_records.mjs
let metricCards = 0, metricEntries = 0, glyphPresent = 0, mathVariants = 0, twoEntries = 0, uncovered = 0;
const shasByFont = new Map();
for (const n of notations) {
  const list = n.visual_metrics;
  if (!Array.isArray(list) || list.length === 0) continue;
  metricCards++;
  if (list.length === 2) twoEntries++;
  if (list.length > 2) fail(`visual_metrics has ${list.length} entries in ${n.notation_id}`);
  if (list.every((m) => m.glyph_present === false)) uncovered++;
  for (const m of list) {
    metricEntries++;
    if (m.units_per_em !== 1000) fail(`units_per_em ${JSON.stringify(m.units_per_em)} in ${n.notation_id}`);
    if (typeof m.font_sha256 === "string") {
      if (!shasByFont.has(m.font_name)) shasByFont.set(m.font_name, new Set());
      shasByFont.get(m.font_name).add(m.font_sha256);
    }
    if (m.glyph_present === true) glyphPresent++;
    if (m.glyph_present === false && m.bbox !== null) fail(`bbox is not null without a glyph in ${n.notation_id}`);
    if (m.has_math_variants === true) mathVariants++;
  }
}
if (shasByFont.size !== 3) fail(`visual_metrics: expected 3 fonts, got ${[...shasByFont.keys()].join(", ")}`);
for (const [name, set] of shasByFont) if (set.size !== 1) fail(`visual_metrics: more than one sha256 for ${name}`);
if (metricCards !== 2192) fail(`visual_metrics: expected 2192 cards, got ${metricCards}`);
if (metricEntries !== 2232) fail(`visual_metrics: expected 2232 entries, got ${metricEntries}`);
if (twoEntries !== 40) fail(`visual_metrics: expected 40 cards with two entries, got ${twoEntries}`);
if (uncovered !== 0) fail(`visual_metrics: ${uncovered} cards with no glyph in any font`);
if (glyphPresent !== 2192) fail(`visual_metrics: expected a glyph for 2192 cards, got ${glyphPresent}`);
if (mathVariants !== 106) fail(`visual_metrics: expected 106 cards with math variants, got ${mathVariants}`);
const entriesOf = (name) => notations.reduce((a, n) => a + (n.visual_metrics ?? []).filter((m) => m.font_name === name).length, 0);
if (entriesOf("Noto Sans") !== 28) fail(`visual_metrics: expected 28 Noto Sans entries, got ${entriesOf("Noto Sans")}`);
if (entriesOf("Noto Sans Math") !== 12) fail(`visual_metrics: expected 12 Noto Sans Math entries, got ${entriesOf("Noto Sans Math")}`);
const bboxIn = (id, name) => notations.find((n) => n.notation_id === id)?.visual_metrics?.find((m) => m.font_name === name)?.bbox;
const checkBbox = (id, name, b, advance) => {
  const got = bboxIn(id, name);
  if (!got || got.x_min !== b[0] || got.y_min !== b[1] || got.x_max !== b[2] || got.y_max !== b[3] || got.advance_width !== advance) {
    fail(`visual_metrics: ${id} in ${name} is ${JSON.stringify(got)}, expected ${b.join(", ")} with advance ${advance}`);
  }
};
checkBbox("not:ucp:U2211", "STIX Two Math", [62, -248, 861, 782], 936);
checkBbox("not:ucp:U0370", "Noto Sans", [97, 0, 398, 714], 443);
checkBbox("not:ucp:U21EB", "Noto Sans Math", [51, -117, 611, 683], 662);
console.log(`ok visual_metrics: ${metricCards} cards, ${metricEntries} entries, ${mathVariants} with math variants`);

// construct role and structural spec: derived by tools/derive_structure.mjs (D17)
const ROLES = new Set(["accent", "radical", "over", "under", "fence", "largeop", "none"]);
const SPEC_KINDS = new Set(["paired_fence", "fraction", "radical", "script_sub_sup", "accent_over_under", "matrix_table", "big_operator_limits", "function_application"]);
const SLOT_POSITIONS = new Set(["inside", "numerator", "denominator", "radicand", "index", "base", "superscript", "subscript", "over", "under", "limits", "argument"]);
const roleTally = new Map();
const specTally = new Map();
const statusTally = new Map();
let closedFenceOk = 0;
for (const n of notations) {
  const role = n.syntax_classes.construct_role;
  if (!ROLES.has(role)) fail(`${n.notation_id}: construct_role ${JSON.stringify(role)}`);
  roleTally.set(role, (roleTally.get(role) || 0) + 1);
  const spec = n.structural_spec;
  const kind = spec === "none" ? "none" : spec && spec.layout_kind;
  if (spec !== "none") {
    if (!spec || !SPEC_KINDS.has(spec.layout_kind)) fail(`${n.notation_id}: structural_spec kind ${JSON.stringify(kind)}`);
    else {
      specTally.set(spec.layout_kind, (specTally.get(spec.layout_kind) || 0) + 1);
      if (!Array.isArray(spec.slots) || spec.slots.length === 0) fail(`${n.notation_id}: structural_spec without slots`);
      for (const slot of spec.slots) {
        if (typeof slot.name !== "string" || !slot.name) fail(`${n.notation_id}: slot without a name`);
        if (typeof slot.required !== "boolean") fail(`${n.notation_id}: slot ${slot.name} without required`);
        if (!SLOT_POSITIONS.has(slot.position)) fail(`${n.notation_id}: slot position ${JSON.stringify(slot.position)}`);
      }
      if (typeof spec.self_closing !== "boolean") fail(`${n.notation_id}: self_closing is not a boolean`);
      if (spec.layout_kind === "paired_fence") {
        if (spec.self_closing) {
          if (spec.open_codepoint !== n.unicode.codepoints[0] || spec.close_codepoint !== n.unicode.codepoints[0]) {
            fail(`${n.notation_id}: self-closing fence is not its own open and close`);
          }
        } else if (!ids.has("not:ucp:" + String(spec.open_codepoint).replace("U+", "U")) || !ids.has("not:ucp:" + String(spec.close_codepoint).replace("U+", "U"))) {
          fail(`${n.notation_id}: fence pair ${spec.open_codepoint}/${spec.close_codepoint} points outside the registry`);
        } else if (spec.open_codepoint !== n.unicode.codepoints[0] && spec.close_codepoint !== n.unicode.codepoints[0]) {
          fail(`${n.notation_id}: fence pair ${spec.open_codepoint}/${spec.close_codepoint} does not include the card`);
        } else closedFenceOk++;
      }
    }
  } else {
    specTally.set("none", (specTally.get("none") || 0) + 1);
    if (role !== "none") fail(`${n.notation_id}: role ${role} without a structural spec`);
  }
  if (role === "fence" && kind !== "paired_fence") fail(`${n.notation_id}: fence without a paired_fence spec`);
  if (role === "largeop" && kind !== "big_operator_limits") fail(`${n.notation_id}: largeop without a big_operator_limits spec`);
  if (role === "accent" && kind !== "accent_over_under") fail(`${n.notation_id}: accent without an accent_over_under spec`);
  if (role === "radical" && kind !== "radical") fail(`${n.notation_id}: radical without a radical spec`);
  const status = n.field_status["syntax_classes.construct_role"];
  statusTally.set(status, (statusTally.get(status) || 0) + 1);
}
const wantRoles = { none: 1952, accent: 142, largeop: 47, fence: 48, radical: 3 };
for (const [role, count] of Object.entries(wantRoles)) {
  if ((roleTally.get(role) || 0) !== count) fail(`construct_role ${role}: expected ${count}, got ${roleTally.get(role) || 0}`);
}
const wantSpecs = { none: 1952, accent_over_under: 142, big_operator_limits: 47, paired_fence: 48, radical: 3 };
for (const [kind, count] of Object.entries(wantSpecs)) {
  if ((specTally.get(kind) || 0) !== count) fail(`structural_spec ${kind}: expected ${count}, got ${specTally.get(kind) || 0}`);
}
if ((statusTally.get("verified") || 0) !== 2095) fail(`construct_role: expected 2095 verified cards, got ${statusTally.get("verified") || 0}`);
if ((statusTally.get("unknown") || 0) !== 97) fail(`construct_role: expected 97 unknown cards, got ${statusTally.get("unknown") || 0}`);
if (closedFenceOk !== 46) fail(`structural_spec: expected 46 matched fence pairs, got ${closedFenceOk}`);
console.log(`ok structure: 48 fences, 47 large operators, 142 accents, 3 radicals, 1952 none; 46 matched pairs, 1 mirrored by itself`);

// relations: typographic variants are derived by tools/derive_relations.mjs (D18)
const relTypes = new Map();
for (const r of rels) relTypes.set(r.rel_type, (relTypes.get(r.rel_type) || 0) + 1);
if (rels.length !== 352) fail(`relations: expected 352 records, got ${rels.length}`);
if ((relTypes.get("typographic_variant") || 0) !== 292) fail(`relations: expected 292 typographic variants, got ${relTypes.get("typographic_variant") || 0}`);
for (const r of rels) {
  if (r.rel_type === "typographic_variant") {
    if (r.algebraic_property !== "symmetric") fail(`${r.rel_id}: a typographic variant is not recorded as symmetric`);
    if (!r.rel_id.startsWith("rel:typo.")) fail(`${r.rel_id}: typographic variant with an unexpected id`);
  }
  if (r.rel_type === "negation" || r.rel_type === "converse" || r.rel_type === "dual") {
    if (r.provenance?.source_id !== "semantic_relations" && r.provenance?.source_id !== "hand") fail(`${r.rel_id}: semantic relation with an unexpected source`);
    if (r.level !== "notation") fail(`${r.rel_id}: semantic relation is not at notation level`);
    if (r.algebraic_property !== "involution") fail(`${r.rel_id}: semantic relation is not recorded as an involution`);
    if (r.provenance?.source_id !== "hand" && !r.rel_id.startsWith(`rel:${r.rel_type}.`)) fail(`${r.rel_id}: unexpected id for a ${r.rel_type} relation`);
  }
}
const semCounts = { negation: 0, converse: 0, dual: 0 };
for (const r of rels) if (r.rel_type in semCounts && r.provenance?.source_id === "semantic_relations") semCounts[r.rel_type]++;
if (semCounts.negation !== 37 || semCounts.converse !== 13 || semCounts.dual !== 8) fail(`semantic relations: expected 37 negation, 13 converse, 8 dual, got ${JSON.stringify(semCounts)}`);
console.log(`ok relations: ${rels.length} records, ${relTypes.get("typographic_variant")} typographic variants, 37 negation, 13 converse, 8 dual`);


// meanings and links: curated lexicon added by tools/derive_meanings.mjs (D20)
const cardById = new Map(notations.map((n) => [n.notation_id, n]));
const linkKeys = new Set();
const meaningLinkCount = new Map();
const markerTally = new Map();
const linkValueOf = (field) => (field && typeof field === "object" ? field.value : field ?? null);
for (const l of links) {
  const key = `${l.notation_id}|${l.meaning_id}|${l.fixity}`;
  if (linkKeys.has(key)) fail(`duplicate link ${key}`);
  linkKeys.add(key);
  meaningLinkCount.set(l.meaning_id, (meaningLinkCount.get(l.meaning_id) || 0) + 1);
  markerTally.set(l.marker, (markerTally.get(l.marker) || 0) + 1);
  if (l.provenance?.source_id === "hand") continue; // hand-written before D16-D19: kept as written
  const card = cardById.get(l.notation_id);
  if (!card) continue; // already reported by referential integrity
  const sc = card.syntax_classes;
  const cardFixity = linkValueOf(sc.fixity);
  if (l.fixity === "constant") {
    if (cardFixity !== "none") fail(`${l.notation_id}: link is constant but the card is an operator`);
    if (l.arity !== "0-ary") fail(`${l.notation_id}: constant link with arity ${l.arity}`);
    if (l.precedence_tier !== null) fail(`${l.notation_id}: constant link with a precedence tier`);
  } else {
    if (!Array.isArray(cardFixity) || !cardFixity.includes(l.fixity)) fail(`${l.notation_id}: link fixity ${l.fixity} is not a form of the card`);
    const ar = linkValueOf(sc.arity);
    if (Array.isArray(ar)) {
      const entry = ar.find((e) => e.form === l.fixity);
      if (!entry || entry.arity !== l.arity) fail(`${l.notation_id}: link arity ${l.arity} does not match the card form ${l.fixity}`);
    }
    const pr = linkValueOf(sc.precedence);
    if (Array.isArray(pr)) {
      const entry = pr.find((e) => e.form === l.fixity);
      if (!entry || entry.level !== l.precedence_tier) fail(`${l.notation_id}: link precedence tier ${l.precedence_tier} does not match the card form ${l.fixity}`);
    } else if (pr === "none" && l.precedence_tier !== null) fail(`${l.notation_id}: link gives a tier where the card has none`);
  }
  const assoc = linkValueOf(sc.associativity);
  if (Array.isArray(assoc)) {
    const entry = assoc.find((e) => e.form === l.fixity);
    if (!entry || entry.value !== l.associativity) fail(`${l.notation_id}: link associativity ${l.associativity} does not match the card form ${l.fixity}`);
  }
}
for (const m of meanings) {
  if (!meaningLinkCount.get(m.meaning_id)) fail(`meaning without any link: ${m.meaning_id}`);
  if (!m.definitions.length || typeof m.definitions[0].text_en !== "string") fail(`meaning without a definition: ${m.meaning_id}`);
}
if (meanings.length !== 132) fail(`meanings: expected 132 records, got ${meanings.length}`);
if (links.length !== 173) fail(`notation_meanings: expected 173 links, got ${links.length}`);
const linkedNotations = new Set(links.map((l) => l.notation_id));
if (linkedNotations.size !== 165) fail(`notation_meanings: expected links over 165 notations, got ${linkedNotations.size}`);
if ((markerTally.get("primary") || 0) !== 145 || (markerTally.get("secondary") || 0) !== 28) fail(`notation_meanings: marker counts changed: primary=${markerTally.get("primary") || 0}, secondary=${markerTally.get("secondary") || 0}`);
console.log(`ok meanings: ${meanings.length} meanings, ${links.length} links over ${linkedNotations.size} notations (primary ${markerTally.get("primary") || 0}, secondary ${markerTally.get("secondary") || 0})`);

// manifest: counts and sha256 are derived by tools/update_manifest.mjs and must match
// the data files, so the manifest can never describe an older data set.
const MANIFEST = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
const MANIFEST_FILES = [
  "data/core/meanings.jsonl",
  "data/core/notation_meanings.jsonl",
  "data/core/notations.jsonl",
  "data/core/relations.jsonl",
  "data/core/representations.jsonl",
];
const derivedCounts = {
  notations: notations.length,
  representations: reps.length,
  meanings: meanings.length,
  notation_meanings: links.length,
  relations: rels.length,
  confusables: confusableCards,
  mathml_operator_dict: mathmlCards,
  visual_metrics: metricCards,
  visual_metrics_entries: metricEntries,
};
for (const [k, v] of Object.entries(derivedCounts)) {
  if (MANIFEST.counts?.[k] !== v) fail(`manifest: counts.${k} is ${JSON.stringify(MANIFEST.counts?.[k])}, data has ${v}`);
}
for (const k of Object.keys(MANIFEST.counts ?? {})) if (!(k in derivedCounts)) fail(`manifest: counts.${k} is not derived from the data`);
for (const f of MANIFEST_FILES) {
  const sha = crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
  if (MANIFEST.sha256?.[f] !== sha) fail(`manifest: sha256 of ${f} is ${MANIFEST.sha256?.[f]}, file has ${sha}`);
}
for (const k of Object.keys(MANIFEST.sha256 ?? {})) if (!MANIFEST_FILES.includes(k)) fail(`manifest: sha256 entry for ${k} is not a core data file`);
console.log(`ok manifest: ${Object.keys(derivedCounts).length} counts and ${MANIFEST_FILES.length} sha256 match the data`);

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
