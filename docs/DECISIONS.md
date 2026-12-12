# Decisions (ADR, short form)

## D1 — Indices on the written form, never on the normalized one
NFC turns `>` + U+0338 into U+226F `≯`. Normalizing before indexing merges two notations.
We store the codepoints as written and keep normalization as a derived, non-destructive field.

## D2 — Invisible operators are first-class
U+2061..U+2064 have no glyph and carry syntax. `kind: "invisible_operator"`, `visible: false`,
`literal: "none"`.

## D3 — Class is a default, use-dependence is explicit
`unicode_tr25_math_class` is the default class of the glyph. `use_dependent: true` marks the
glyphs whose class changes with use (`:`, `!`, `|`). Per-use class belongs to the link to a
meaning, not to the glyph.

## D4 — No subject classification in the core
MSC2020 was in the first draft and is now out of scope. A symbol does not belong to a subject
class: it appears in one. Measuring that costs a corpus and gives a weak statistic, and it
would be the least objective field in the registry. If it comes back, it comes back as a
separate layer, with paper counts and confidence.

## D5 — Letters have a base
Mathematical alphanumerics carry `math_variant` (family, style, base codepoint). Without it
the registry cannot say that 𝐀, 𝐴, 𝔸 and A are the same letter.

## D6 — One source, many exports
JSONL is the truth. SQLite, Parquet, RDF and graphs are generated. Nobody edits an export.

## D7 — Language of the core: Python for ETL, TypeScript for validation now, Rust later if needed
`fontTools` has no rival for font work, and the model will change many times. The validator is
30 lines of Node and runs in a second. A Rust validator is justified only when the model is
stable, and only for the reason that constraints become compile errors.

## D8 — D-grade records never enter the core
`CoreConfidenceGrade` is A/B/C. Anything unverified goes to `backlog/doubts.jsonl`.

## D9 — One language: JavaScript
The toolchain is JavaScript only, on Node 20 or later: builders, validator, CI. The first draft
used Python for the builders; it was replaced with `src/build_records.mjs` and
`src/build_cases.mjs`, which produce byte-identical files. A second language would mean two
lockfiles, two CI images and two sets of habits for one registry of JSON.

## D10 — Codepoint cards are generated, not written by hand
`tools/generate_codepoint_records.mjs` downloads the Unicode 17.0.0 files and writes one card per
assigned codepoint in the mathematical ranges; `math_variant` comes from the name and from the
decomposition in `UnicodeData.txt`. `tex_atom_class`, senses and LaTeX representations stay
`unknown`: they need human work. `data/core/notations.jsonl` is an input for `npm run build`.

## D11 — TeX atom classes come from the unicode-math table
`tools/generate_latex_records.mjs` reads the atom class from `unicode-math-table.tex`, and the
LaTeX command from the same table and from `unimathsymbols.txt`. A class read from a file has
confidence B: nobody compiled anything to get it. Every generated representation is marked
`untested` until someone compiles it, so a broken macro cannot pass as verified. The 99
codepoints with no command keep `tex_atom_class` as `none`.
