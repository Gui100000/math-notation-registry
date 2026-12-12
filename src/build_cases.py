import json, copy, pathlib
N = [json.loads(l) for l in open("data/core/notations.jsonl", encoding="utf-8")]
M = [json.loads(l) for l in open("data/core/meanings.jsonl", encoding="utf-8")]
L = [json.loads(l) for l in open("data/core/notation_meanings.jsonl", encoding="utf-8")]
R = [json.loads(l) for l in open("data/core/representations.jsonl", encoding="utf-8")]
REL = [json.loads(l) for l in open("data/core/relations.jsonl", encoding="utf-8")]
eq, neq, geq, summ, ascii_geq = N
cases = []
def add(name, schema, valid, data):
    cases.append({"name": name, "schema": schema, "valid": valid, "data": data})

# positives
add("notation.equals", "notations", True, eq)
add("notation.sum_with_limits_slot", "notations", True, summ)
add("notation.ascii_sequence", "notations", True, ascii_geq)
add("notation.math_variant_bold_A", "notations", True, {**copy.deepcopy(eq), "notation_id": "not:ucp:U1D400", "display_label": "𝐀",
    "unicode": {**copy.deepcopy(eq["unicode"]), "codepoints": ["U+1D400"], "literal": "𝐀", "names": ["MATHEMATICAL BOLD CAPITAL A"],
                "math_variant": {"family": "latin", "style": "bold", "base_codepoint": "U+0041", "is_compatibility_decomposition": True}}})
inv = copy.deepcopy(eq)
inv.update({"notation_id": "not:ucp:U2062", "kind": "invisible_operator", "display_label": "[invisible times]"})
inv["unicode"].update({"codepoints": ["U+2062"], "literal": "none", "visible": False, "names": ["INVISIBLE TIMES"], "block": "General Punctuation"})
add("notation.invisible_operator", "notations", True, inv)
dep = copy.deepcopy(eq); dep["notation_id"] = "not:ucp:U003D_OLD"
dep["lifecycle"] = {"state": "deprecated", "superseded_by": "not:ucp:U003D", "note": "test fixture"}
add("notation.deprecated_record", "notations", True, dep)
fr = copy.deepcopy(eq); fr.update({"notation_id": "not:2d:frac", "kind": "structural_2d", "display_label": "a/b", "unicode": "none"})
fr["structural_spec"] = {"layout_kind": "fraction", "open_codepoint": None, "close_codepoint": None, "self_closing": False,
    "slots": [{"name": "num", "required": True, "position": "numerator"}, {"name": "den", "required": True, "position": "denominator"}]}
fr["field_status"] = {"unicode": "not_applicable", "structural_spec": "verified"}
add("notation.structural_2d_no_unicode", "notations", True, fr)
add("meaning.equality", "relational", True, M[0])
add("meaning.assignment", "relational", True, M[1])
add("meaning.summation_binding", "relational", True, M[3])
disp = copy.deepcopy(M[0]); disp["disputes"] = [{"summary_en": "Union sign reused for disjoint union", "positions": [
    {"claim_en": "The symbol denotes ordinary union", "provenance": M[0]["provenance"]},
    {"claim_en": "The symbol denotes disjoint union", "provenance": M[0]["provenance"]}]}]
add("meaning.with_dispute", "relational", True, disp)
multi = copy.deepcopy(M[0]); multi["speech"] = multi["speech"] + [{"locale": "it", "default_template": "è uguale a", "engine_source": "MathCAT", "provenance": M[0]["provenance"]}]
add("meaning.multi_locale_speech", "relational", True, multi)
add("link.summation", "relational", True, L[4])
add("representation.mathml_untested", "relational", True, R[4])
add("relation.negation", "relational", True, REL[0])

# negatives
bad = copy.deepcopy(eq); del bad["provenance"]; add("invalid.notation_no_provenance", "notations", False, bad)
bad = copy.deepcopy(eq); bad["provenance"]["confidence"] = "D"; add("invalid.confidence_D_in_core", "notations", False, bad)
bad = copy.deepcopy(eq); bad["kind"] = "glyph"; add("invalid.kind_unknown", "notations", False, bad)
bad = copy.deepcopy(eq); bad["notation_id"] = "not:U003D"; add("invalid.notation_id_pattern", "notations", False, bad)
bad = copy.deepcopy(eq); bad["schema_version"] = "1.0"; add("invalid.schema_version", "notations", False, bad)
bad = copy.deepcopy(eq); bad["unicode"]["math_variant"] = {"family": "latin", "style": "bold", "base_codepoint": "U+0041", "is_compatibility_decomposition": True}
bad["unicode"]["math_variant"]["style"] = "extrabold"; add("invalid.math_variant_style", "notations", False, bad)
bad = copy.deepcopy(M[0]); bad["msc_links"] = []; bad["unknown_field"] = 1; add("invalid.meaning_unknown_field", "relational", False, bad)
bad = copy.deepcopy(M[0]); bad["definitions"] = []; add("invalid.meaning_no_definitions", "relational", False, bad)
bad = copy.deepcopy(REL[0]); bad["rel_type"] = "similar"; add("invalid.relation_type", "relational", False, bad)
bad = copy.deepcopy(eq); bad["structural_spec"] = None; add("invalid.structural_spec_null", "notations", False, bad)

with open("fixtures/cases.jsonl", "w", encoding="utf-8") as f:
    for c in cases:
        f.write(json.dumps(c, ensure_ascii=False) + "\n")
print("cases:", len(cases), "positive", sum(c["valid"] for c in cases), "negative", sum(not c["valid"] for c in cases))
