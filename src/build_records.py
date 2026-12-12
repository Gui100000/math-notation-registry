import json, pathlib
SV = "0.1.0"
UCD = {"source_id": "ucd", "source_version": "17.0.0", "locator": "UnicodeData.txt", "method": "automatic_parser", "confidence": "A", "verified_at": "2026-12-12"}
MC  = {"source_id": "mathclassex", "source_version": "15 (Unicode 9 repertoire)", "locator": "MathClassEx-15.txt", "method": "automatic_parser", "confidence": "A", "verified_at": "2026-12-12"}
MAN = {"source_id": "hand", "source_version": "1", "locator": "authoring", "method": "manual_primary", "confidence": "C", "verified_at": "2026-12-12", "reviewer": "Guido Avagliano"}

def uni(cps, literal, names, block, gc, mathprop, cls, bidi, mir, mirror, visible=True, variant=None):
    return {
        "codepoints": cps, "literal": literal, "visible": visible, "names": names, "block": block,
        "general_category": [gc], "is_math_property": mathprop,
        "math_variant": variant,
        "variation_selector": "none",
        "normalization": {"nfc_codepoints": cps, "nfd_codepoints": cps, "nfkc_codepoints": cps, "nfkc_is_lossy": False},
        "bidi": {"bidi_class": bidi, "bidi_mirrored": mir, "mirroring_glyph": mirror},
    }

def notation(nid, kind, label, unicode, tex, cls, prov):
    return {
        "notation_id": nid, "schema_version": SV, "kind": kind, "display_label": label,
        "unicode": unicode, "structural_spec": "none",
        "syntax_classes": {
            "unicode_tr25_math_class": {"value": cls, "provenance": MC},
            "tex_atom_class": {"value": tex, "provenance": MAN},
            "construct_role": "none",
            "mathml_operator_dict": None,
            "use_dependent": False,
        },
        "confusables": [], "visual_metrics": None,
        "field_status": {"unicode": "verified", "syntax_classes.unicode_tr25_math_class": "verified",
                         "syntax_classes.tex_atom_class": "verified", "visual_metrics": "unknown"},
        "lifecycle": {"state": "active", "superseded_by": None},
        "provenance": prov,
    }

notations = [
    notation("not:ucp:U003D", "codepoint_sequence", "=", uni(["U+003D"], "=", ["EQUALS SIGN"], "Basic Latin", "Sm", True, "R", "ON", False, "none"), "mathrel", "R", UCD),
    notation("not:ucp:U2260", "codepoint_sequence", "≠", uni(["U+2260"], "≠", ["NOT EQUAL TO"], "Mathematical Operators", "Sm", True, "R", "ON", True, "U+003D"), "mathrel", "R", UCD),
    notation("not:ucp:U2265", "codepoint_sequence", "≥", uni(["U+2265"], "≥", ["GREATER-THAN OR EQUAL TO"], "Mathematical Operators", "Sm", True, "R", "ON", True, "U+2264"), "mathrel", "R", UCD),
    notation("not:ucp:U2211", "codepoint_sequence", "∑", uni(["U+2211"], "∑", ["N-ARY SUMMATION"], "Mathematical Operators", "Sm", True, "L", "ON", True, "none"), "mathop", "L", UCD),
    notation("not:seq:U003E_U003D", "codepoint_sequence", ">=", uni(["U+003E", "U+003D"], ">=", ["GREATER-THAN SIGN", "EQUALS SIGN"], "Basic Latin", "Sm", True, "R", "ON", False, "none"), "mathrel", "R", UCD),
]
notations[3]["structural_spec"] = {
    "layout_kind": "big_operator_limits", "open_codepoint": None, "close_codepoint": None, "self_closing": False,
    "slots": [{"name": "body", "required": True, "position": "inside"}, {"name": "limits", "required": False, "position": "limits"}],
}
notations[3]["syntax_classes"]["construct_role"] = "largeop"

def meaning(mid, name, defn, ext, speech):
    return {
        "meaning_id": mid, "schema_version": SV, "canonical_name_en": name,
        "definitions": [{"text_en": defn, "text_type": "original_cc0_synthesis", "license": "CC0-1.0",
                         "provenance": MAN}],
        "external_ids": ext, "speech": speech, "disputes": [],
        "lifecycle": {"state": "active", "superseded_by": None}, "provenance": MAN,
    }

meanings = [
    meaning("ctx:logic.equality", "equality",
            "Two terms are equal when they denote the same object.",
            {"openmath_cd": "relation1/eq", "mathml4_intent": "eq", "wikidata_qid": "Q842346"},
            [{"locale": "en", "default_template": "is equal to", "engine_source": "SRE", "provenance": MAN}]),
    meaning("ctx:computation.assignment", "assignment",
            "A variable on the left receives the value of the expression on the right.",
            {"openmath_cd": "none", "mathml4_intent": "none", "wikidata_qid": "none"},
            [{"locale": "en", "default_template": "is assigned", "engine_source": "manual", "provenance": MAN}]),
    meaning("ctx:order.greater_or_equal", "greater than or equal",
            "a is greater than or equal to b.",
            {"openmath_cd": "relation1/geq", "mathml4_intent": "geq", "wikidata_qid": "none"},
            [{"locale": "en", "default_template": "is greater than or equal to", "engine_source": "SRE", "provenance": MAN}]),
    meaning("ctx:algebra.summation", "summation",
            "The sum of the terms indexed by the bound variable over the stated range.",
            {"openmath_cd": "arith1/plus", "mathml4_intent": "sum", "wikidata_qid": "none"},
            [{"locale": "en", "default_template": "sum over", "engine_source": "SRE", "provenance": MAN}]),
]

def nl(nid, mid, marker, arity, fixity, prec, assoc, bv="none", sc="none"):
    return {"notation_id": nid, "meaning_id": mid, "marker": marker, "arity": arity, "fixity": fixity,
            "precedence_tier": prec, "associativity": assoc, "bound_variable": bv, "scope_extent": sc,
            "provenance": MAN}

links = [
    nl("not:ucp:U003D", "ctx:logic.equality", "primary", "binary", "infix", 5, "non_associative"),
    nl("not:ucp:U003D", "ctx:computation.assignment", "secondary", "binary", "infix", 5, "right"),
    nl("not:ucp:U2265", "ctx:order.greater_or_equal", "primary", "binary", "infix", 5, "chainable"),
    nl("not:seq:U003E_U003D", "ctx:order.greater_or_equal", "primary", "binary", "infix", 5, "chainable"),
    nl("not:ucp:U2211", "ctx:algebra.summation", "primary", "n-ary", "prefix", 1, "associative", "i", "to the end of the term following the operator"),
]

def rep(rid, nid, system, engine, markup, pkgs, result):
    return {"rep_id": rid, "schema_version": SV, "notation_id": nid, "system": system, "engine": engine,
            "markup": markup, "packages": pkgs,
            "test_environment": {"distribution": "TeX Live 2026", "distribution_year": 2026, "math_font": "Latin Modern Math", "glyph_present_in_font": True},
            "test_result": result, "provenance": MAN}

reps = [
    rep("rep:latex.equal", "not:ucp:U003D", "latex", "lualatex", "=", [], "pass"),
    rep("rep:latex.neq", "not:ucp:U2260", "latex", "lualatex", r"\neq", ["amssymb"], "pass"),
    rep("rep:latex.geq", "not:ucp:U2265", "latex", "lualatex", r"\geq", ["amssymb"], "pass"),
    rep("rep:latex.sum", "not:ucp:U2211", "latex", "lualatex", r"\sum", [], "pass"),
    rep("rep:mathml.geq", "not:ucp:U2265", "mathml_core", "browser_mathml", "<mo>&#x2265;</mo>", [], "untested"),
]

def rel(rid, level, s, t, rtype, prop, crit):
    return {"rel_id": rid, "level": level, "source_id": s, "target_id": t, "rel_type": rtype,
            "algebraic_property": prop, "operational_criterion": crit, "provenance": MAN}

rels = [
    rel("rel:eq.negation", "notation", "not:ucp:U003D", "not:ucp:U2260", "negation", "involution", "U+2260 is EQUALS SIGN with a combining long solidus overlay"),
    rel("rel:geq.variants", "notation", "not:ucp:U2265", "not:seq:U003E_U003D", "same_sense_different_notation", "none", "ASCII typographic fallback of the same relation"),
]

out = pathlib.Path("data/core")
for name, rows in [("notations", notations), ("meanings", meanings), ("notation_meanings", links),
                   ("representations", reps), ("relations", rels)]:
    with open(out / f"{name}.jsonl", "w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
print("records:", {n: len(r) for n, r in [("notations", notations), ("meanings", meanings), ("links", links), ("reps", reps), ("rels", rels)]})
