import { readJsonl, writeJsonl, clone } from "./jsonl.mjs";

const N = readJsonl("data/core/notations.jsonl");
const M = readJsonl("data/core/meanings.jsonl");
const L = readJsonl("data/core/notation_meanings.jsonl");
const R = readJsonl("data/core/representations.jsonl");
const REL = readJsonl("data/core/relations.jsonl");

const [eq, neq, geq, summ, ascii_geq] = N;
const cases = [];
const add = (name, schema, valid, data) => cases.push({ name, schema, valid, data });

// positives
add("notation.equals", "notations", true, clone(eq));
add("notation.sum_with_limits_slot", "notations", true, clone(summ));
add("notation.ascii_sequence", "notations", true, clone(ascii_geq));
add("notation.math_variant_bold_A", "notations", true, {
  ...clone(eq),
  notation_id: "not:ucp:U1D400",
  display_label: "\u{1D400}",
  unicode: {
    ...clone(eq.unicode),
    codepoints: ["U+1D400"],
    literal: "\u{1D400}",
    names: ["MATHEMATICAL BOLD CAPITAL A"],
    math_variant: { family: "latin", style: "bold", base_codepoint: "U+0041", is_compatibility_decomposition: true },
  },
});

const inv = clone(eq);
Object.assign(inv, { notation_id: "not:ucp:U2062", kind: "invisible_operator", display_label: "[invisible times]" });
Object.assign(inv.unicode, { codepoints: ["U+2062"], literal: "none", visible: false, names: ["INVISIBLE TIMES"], block: "General Punctuation" });
add("notation.invisible_operator", "notations", true, inv);

const dep = clone(eq);
dep.notation_id = "not:ucp:U003D_OLD";
dep.lifecycle = { state: "deprecated", superseded_by: "not:ucp:U003D", note: "test fixture" };
add("notation.deprecated_record", "notations", true, dep);

const fr = clone(eq);
Object.assign(fr, { notation_id: "not:2d:frac", kind: "structural_2d", display_label: "a/b", unicode: "none" });
fr.structural_spec = {
  layout_kind: "fraction",
  open_codepoint: null,
  close_codepoint: null,
  self_closing: false,
  slots: [
    { name: "num", required: true, position: "numerator" },
    { name: "den", required: true, position: "denominator" },
  ],
};
fr.field_status = { unicode: "not_applicable", structural_spec: "verified" };
add("notation.structural_2d_no_unicode", "notations", true, fr);

add("meaning.equality", "relational", true, clone(M[0]));
add("meaning.assignment", "relational", true, clone(M[1]));
add("meaning.summation_binding", "relational", true, clone(M[3]));

const disp = clone(M[0]);
disp.disputes = [
  {
    summary_en: "Union sign reused for disjoint union",
    positions: [
      { claim_en: "The symbol denotes ordinary union", provenance: clone(M[0].provenance) },
      { claim_en: "The symbol denotes disjoint union", provenance: clone(M[0].provenance) },
    ],
  },
];
add("meaning.with_dispute", "relational", true, disp);

const multi = clone(M[0]);
multi.speech = multi.speech.concat([
  { locale: "it", default_template: "\u00e8 uguale a", engine_source: "MathCAT", provenance: clone(M[0].provenance) },
]);
add("meaning.multi_locale_speech", "relational", true, multi);

add("link.summation", "relational", true, clone(L[4]));
add("representation.mathml_untested", "relational", true, clone(R[4]));
add("relation.negation", "relational", true, clone(REL[0]));

// negatives
let bad = clone(eq);
delete bad.provenance;
add("invalid.notation_no_provenance", "notations", false, bad);

bad = clone(eq);
bad.provenance.confidence = "D";
add("invalid.confidence_D_in_core", "notations", false, bad);

bad = clone(eq);
bad.kind = "glyph";
add("invalid.kind_unknown", "notations", false, bad);

bad = clone(eq);
bad.notation_id = "not:U003D";
add("invalid.notation_id_pattern", "notations", false, bad);

bad = clone(eq);
bad.schema_version = "1.0";
add("invalid.schema_version", "notations", false, bad);

bad = clone(eq);
bad.unicode.math_variant = { family: "latin", style: "bold", base_codepoint: "U+0041", is_compatibility_decomposition: true };
bad.unicode.math_variant.style = "extrabold";
add("invalid.math_variant_style", "notations", false, bad);

bad = clone(M[0]);
bad.msc_links = [];
bad.unknown_field = 1;
add("invalid.meaning_unknown_field", "relational", false, bad);

bad = clone(M[0]);
bad.definitions = [];
add("invalid.meaning_no_definitions", "relational", false, bad);

bad = clone(REL[0]);
bad.rel_type = "similar";
add("invalid.relation_type", "relational", false, bad);

bad = clone(eq);
bad.structural_spec = null;
add("invalid.structural_spec_null", "notations", false, bad);

writeJsonl("fixtures/cases.jsonl", cases);
const pos = cases.filter((c) => c.valid).length;
console.log("cases:", cases.length, "positive", pos, "negative", cases.length - pos);
