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

## D12 — The MathML operator dictionary comes from Appendix C of MathML 3
`tools/generate_mathml_records.mjs` reads table C.4 of the Appendix C of MathML 3 (2nd Edition,
W3C Recommendation 2014-04-10) and writes one array entry for each form of the operator, ordered
`prefix`, `infix`, `postfix` and then by `priority`. Confidence is B: this is a parser on a table,
not a compilation, so nobody built a MathML document to test the values. In the table `lspace` and
`rspace` are indices of named spaces (note C.3), each `n/18` em; the registry stores em, so a table
value of 5 becomes 0.2778 em. `linebreakstyle=after` is dropped because the schema does not allow
it. The 1257 cards without a dictionary are letters and mathematical alphabets, which are not
operators.

## D13 — Confusables come from UTS #39, source direction only
`tools/generate_confusables_records.mjs` reads `confusables.txt` from the Unicode security data and
writes one confusable for each card that appears as a source in the table. We take only the source
direction: the inverse rows are derivable from the data we keep. The version comes from the
`# Version:` header, 18.0.0 at the time of writing. Confidence is B: a parser on a table.
`https://www.unicode.org/Public/security/17.0.0/confusables.txt` returns 404, because the security
data did not get a 17.0.0 directory; the tool tries `latest` first and falls back to 16.0.0.
The 905 cards without a confusable are not in the table as sources.

## D14 — Visual metrics are measured on STIX Two Math
`tools/generate_metrics_records.mjs` downloads STIX Two Math 2.12 b168a from Google Fonts (licence
OFL), parses it with `opentype.js`, and measures each glyph: bounding box, advance width, presence,
and the MATH variant coverages. The method is `font_inspection` and the confidence is A, because
these are direct measurements of the file, not an interpretation of it. The font `sha256` is pinned
in the tool: if Google Fonts publishes a new file, the tool stops instead of writing different
numbers. 40 cards have no glyph in this font (archaic Greek letters and a few arrows); they keep
`glyph_present: false` and `bbox: null`, with no made-up values. Two fallback fonts close those 40:
Noto Sans Math 3.000 and Noto Sans 2.015, each used only for the cards where STIX has no glyph.
The Noto Sans file is the variable font (`[wdth,wght]`), read by `opentype.js` at the default
coordinates. Neither fallback has a `MATH` table, so their `has_math_variants` is `null` and not
`false`: the value is unknown, not negative. After this extension every card has at least one
measurement.

## D15 — The history is one commit
On 2026-12-13 the history was squashed into one commit. The earlier history is in the tag
`pre-squash`.

## D16 — Fixity and arity are derived from the card, never written by hand
`tools/derive_syntax_classes.mjs` fills `syntax_classes.fixity` and `syntax_classes.arity` from the
data already in the card. Fixity is the set of syntactic positions the symbol can take, `prefix`,
`infix` or `postfix`, in this order; it comes from the operator dictionary of D12, which is the only
source in the registry that states the position of a symbol. Arity is the number of arguments in
each of those positions: `infix` takes `binary`, `postfix` takes `unary`, and `prefix` takes `unary`
unless the symbol is a large n-ary operator (UTR #25 class L, or a dictionary row with `largeop`),
which takes `variadic`. `√`, `∛` and `∜` are class L because they grow, but they take one radicand,
so they stay `unary`. Where there is no dictionary row two rules still settle the card: `mathrel`
and `mathbin` are `infix` and `binary`, `mathop` is `prefix`, and `mathord` is not an operator at
all, so fixity and arity are `none`, which means verified absent. Fences and cards without an atom
class keep `null`: the position is not settled and the registry says so instead of guessing. The
method is `rule_inference`, added to `ExtractionMethod` for fields of this kind, and the confidence
is C: one cited source plus a documented rule. The counts are 912 cards from the dictionary
(confidence B), 30 from the atom class, 1132 that are not operators and 97 unknown, with 53
variadic positions. A binding operator such as `∀` is recorded as `prefix` and `unary`: the bound
variable belongs to the sense, not to the glyph. `npm test` re-derives the pairing and fails if a
fixity list and its arity list disagree.

## D17 — Construct role and structural spec are derived from the card, never written by hand
`tools/derive_structure.mjs` fills `syntax_classes.construct_role` and `structural_spec`. The role is
one of `fence`, `largeop`, `accent`, `radical` or `none`, and it says what part the glyph plays in a
two-dimensional construction, not what it means as an operator. A root is a radical by its Unicode
name (`SQUARE ROOT`, `CUBE ROOT`, `RADICAL`); any other card takes the first keyword the operator
dictionary of D12 gives it, in this order: `fence`, `largeop`, `accent`. A glyph may carry two
keywords, so the order decides: a bracket stays a fence even when it also stretches. A card the
dictionary lists without a structural keyword, and a card with a TeX atom class but no dictionary
row, are `none`, and its `structural_spec` is `none` with status `verified_absent`: the glyph builds
no construction. The 97 cards without a dictionary row and without an atom class stay `unknown`.
The spec records the slots of the construction: a fence has one slot `content` inside; a large
operator has its operand plus an optional lower and upper limit, which sit under and over for
`∑` and to the subscript and superscript sides for the integrals; an accent has a base and an accent
over it; a root has the radicand and an optional index. For a fence the open and close codepoints
come from BidiMirroring, and the Unicode name decides which side is which (`LEFT` or `OPEN` against
`RIGHT` or `CLOSE`); a glyph that mirrors itself, such as `⦀`, is `self_closing` and is its own
open and close. Nothing here is written by hand. Counts: 41 fences, 47 large operators, 139
accents, 3 radicals, 1,941 verified absent, 97 unknown.

## D18 — A styled letter is a typographic variant of its base, and nothing else
`tools/derive_relations.mjs` writes one `typographic_variant` relation for every card whose
`unicode.math_variant` names a base codepoint that is itself a card: 292 relations. The relation is
symmetric, and its operational criterion is the Unicode name of the styled glyph, which is the name
of the base letter preceded by the style. The 704 cards whose base codepoint is outside the
repertoire, mostly the plain ASCII letters, get no relation: a relation to something the registry
does not hold would point outside the data. Nothing is inferred beyond that: a look-alike pair from
UTS #39 stays a confusable and does not become a relation, because looking the same is not the same
sense.

## D19 — Precedence and associativity are a stated convention, not a property of the glyph
`tools/derive_precedence.mjs` fills `syntax_classes.precedence` and `syntax_classes.associativity`.
No Unicode file gives a precedence for mathematical operators: binding strength depends on the
notation and the system that reads it. The registry therefore records the common convention, one
entry for each form in `fixity`, and says so in every provenance (`rule_inference`, confidence C,
`registry_rule`, `docs/DECISIONS.md D19`). The scale runs from 1 (binds loosest) to 8 (binds
tightest): 1 `relational`, 2 `additive`, 3 `multiplicative`, 4 `large_operator`, 5 `unary`,
6 `exponent`, 7 `postfix`, 8 `application`. Associativity follows the class: relations `none` (a
chain `a < b < c` is not grouped), additive and multiplicative `left`, large operators, unary
prefixes and powers `right`, postfix and application `left`. Parentheses override any level.

The class comes from data already in the card. A fence (D17) and a card that is not an operator
have no precedence: the value is `none` with status `verified`. An infix `mathrel` is `relational`.
An infix operator takes `additive` or `multiplicative` from the words of its Unicode name: `PLUS`,
`MINUS`, `UNION`, `CUP`, `VEE`, `OR`, `XOR`, `SUMMATION`, `COPRODUCT`, `AMALGAMATION`, `DASH`
against `TIMES`, `MULTIPLICATION`, `DIVISION`, `DIVIDES`, `INTERSECTION`, `CAP`, `WEDGE`, `AND`,
`ASTERISK`, `STAR`, `RING`, `PRODUCT`, `WREATH`, `SLASH`, `COMPOSITION`, `INTERIOR`, `SMASH`,
`SHUFFLE`, `SEMIDIRECT`, `TENSOR`, `BULLET`, `MODULO` and `DOT`. `DOT` yields to a strong additive
word, so `DOT PLUS` is additive and `DOT OPERATOR` is multiplicative; a name with one strong word
of each family (`UNION ABOVE INTERSECTION`) is mixed and stays unknown. A prefix with variadic
arity is a `large_operator`; any other prefix is `unary`; a postfix is `postfix`. Three codepoints
are named directly: `U+005E` CIRCUMFLEX ACCENT is `exponent`, `U+2061` FUNCTION APPLICATION is
`application`, `U+2062` INVISIBLE TIMES and `U+2064` INVISIBLE PLUS take their family. An infix
`mathord` — an ordinary symbol that the operator dictionary lists as infix, such as arrows, angles
and empty-set shapes — has no conventional precedence and stays `null` (`unknown`), as does a mixed
name and every card whose position is unknown. Counts: 541 relational, 54 additive entries,
62 multiplicative, 53 large operators, 17 unary entries, 7 postfix, 1 application; 1,173 `none`;
266 unknown (97 from fixity, 169 operators with no settled convention). A multi-form symbol such as
`−` gets one entry per form: `prefix/unary` and `infix/additive`. The level is not a theorem:
`npm test` checks that every entry matches its class, its form and the counts above.

## D20 — A meaning is asserted only where the glyph has one standard sense
`tools/derive_meanings.mjs` assembles `data/core/meanings.jsonl` and
`data/core/notation_meanings.jsonl` from the curated lexicon in `tools/meaning_lexicon.mjs`.
The four meanings and five links written by hand before D16–D19 are kept untouched; the tool
only adds records and leaves them in place on every run. A meaning is a sense in a context:
its id is `ctx:<context>.<sense>`, the definition is one original sentence in `text_en`
(`original_cc0_synthesis`, CC0-1.0), and `external_ids` stay `null` until each one has been
checked against OpenMath, MathML 4 intent and Wikidata. Every generated record carries
`source_id: "meaning_lexicon"`, `method: "rule_inference"`, confidence C.

The lexicon asserts a link only when the Unicode name of the symbol, or its established use in
mathematics, names one standard concept. A card whose meaning depends on the context is left
unlinked and listed as a gap: `<` and `>` and `+` have no card in the registry at all, `→` links
to implication as primary and to function mapping as secondary, `⊕` links to direct sum as
primary and to exclusive or and symmetric difference as secondary, and glyphs such as `⊥`, `⊤`,
`∼`, `≡`, `≈` variants and the harpoon and arrow tables stay unlinked. A link copies `arity`,
`fixity`, `precedence_tier` and `associativity` from the notation card (D16, D19), one link per
form used: `−` has an infix link (subtraction) and a prefix link (negation of a quantity), `±`
and `∓` an infix link. A constant such as `∞`, `π` or `∅` has fixity `constant` and arity
`0-ary`, with precedence `null`. This first batch gives 81 new meanings and 99 new links: 85
meanings in all, 104 links over 99 notations (93 primary, 11 secondary). `npm test` checks the
schema, uniqueness of each (notation, meaning, fixity) state, that every meaning has at least
one link, and that each generated link agrees with its card (the five hand-written links keep
the values written before D16–D19).

## D21 — Senses for the core blocks, and semantic relations as a curated table
Step 14 widens the lexicon of D20 inside the same two tools. `tools/meaning_lexicon.mjs`
now holds 123 entries and `tools/derive_meanings.mjs` keeps a hand-written meaning untouched
(links included) while allowing a lexicon meaning already in the file to receive new links.
New senses cover the number sets (`ℕ`, `ℤ`, `ℚ`, `ℝ`, `ℂ`, `ℍ`, `ℙ`), `ℵ`, the Planck
constants `ℎ` and `ℏ`, the logic relations `⊦`, `⊧`, `⊩`, `⊸` and `⇐`, the angles `∠ ∡ ∢`,
the order and algebra symbols `≡ ≅ ⊓ ⊔ ≐ ≙ ≝ ≔ ≜`, ceiling and floor brackets, primes,
clockwise and anticlockwise integrals, `∼` (distributed as primary, similar secondary),
normal-subgroup symbols and semidirect products, the wreath product and `⋅` as a secondary
multiplication. Ambiguous glyphs keep marked secondary links only: `⊥` is perpendicular as
secondary, `⊔` is join as secondary, `⊞` direct sum and `⊠` tensor product as secondary.
Result: 42 new meanings and 59 new links, 127 meanings in all, 163 links over 155 notations
(140 primary, 23 secondary). `external_ids` stay `null`.

`tools/semantic_relations.mjs` adds the first semantic relations at notation level from a
curated table, one row per pair, written by hand: 35 negations (`≠` and `=` were already a
hand-written row, so they stay the only hand row), 12 converses (membership, subset and
superset, order, normal subgroup, image and original) and 8 duals (conjunction and
disjunction, intersection and union, n-ary forms, quantifiers, nand and nor, meet and join).
All are recorded with `algebraic_property: "involution"`, `source_id: "semantic_relations"`,
`method: "rule_inference"`, confidence C, and the criterion names both Unicode names and the
reading. Relations total 349: 292 typographic variants, 35 negation, 12 converse, 8 dual,
1 same sense different notation, 1 hand-written negation of `=`. `npm test` checks the counts
and that every derived semantic row carries the expected id prefix, level and property.

## D22 — ASCII notation cards, and the merge now only adds

The registry covered the Unicode math blocks from U+0370 up but held no card for the characters
a formula is mostly typed with: `+ < > * / ^ _ ~ ! ( ) [ ] { } , ; : % |`. D22 adds 21 of them.
The rule is written in the generator and is narrow enough to repeat: a Basic Latin character
gets a card when it has a math role, that is when `unicode-math-table.tex` gives it an atom
class, plus the TeX primitives `- * ^ _ ~` and the bar `|`, and never the catcode characters
`# $ & @` or the plain punctuation that a formula does not use. `=` already had a hand-written
card, so it is not minted again. Result: 2,192 cards (2,187 generated, 5 written by hand).

Every new card then carries what the other sources say about it: the LaTeX atom class from
unicode-math (16 of the 21 have a command), the MathML operator dictionary from Appendix C
(all 21 have one: the dictionary knows the ASCII operators), the STIX Two Math glyph metrics,
and the UTS #39 confusable where Unicode lists one. Derived in the same pass: fixity and arity
(`+` is prefix, infix and postfix), construct role (`( ) [ ] { }` are fences, `^ _ ~` accents,
`|` a fence), precedence (`<` and `>` relational, `*` multiplicative, `+` additive, `^`
exponent), senses (`+ - * /` link to the arithmetic senses as secondary forms, `<` and `>`
are the primary forms of two new senses, `^` exponentiation, `!` factorial, `%` percent are new)
and semantic relations (`<` and `>` are converses, and each is the negation of `≮` and `≯`).

Two decisions sit under it:

1. A card owns a codepoint only when it is a card for that one codepoint. Until now the sequence
   card `>=` claimed `>` through its first codepoint, and that hid the card for `>`; both the
   merge and the validator now skip cards that hold more than one codepoint.
2. `tools/merge_codepoint_records.mjs` changed meaning: the JSONL file is the source of truth,
   and the merge only appends the codepoints the registry does not hold yet. Before, it removed
   the cards a previous generator run had written and added them again at the end, which made
   the file depend on the order in which the latex, MathML and metrics patches had been applied:
   two full runs in a row produced two different orders. Now a full run is a fixed point
   (checked: a second full pass changes no byte of the five data files).
3. A derived value that does not change keeps the provenance it already had, date included, through
   `src/provenance.mjs`: `verified_at` says when the value was last checked, not when the tool last
   ran. Before this, every run on a new day rewrote every card, and a patch of 21 new cards looked
   like a change of the whole file. The price is that a
   generator change no longer rewrites the cards already in the file; a refresh of existing
   cards is a separate job, to be written when it is needed.

Counts after D22: 2,192 cards, 2,192 with visual metrics (2,232 font entries), 3,374 LaTeX
representations, 933 cards with the MathML dictionary (985 form entries), 1,268 cards with a
confusable, 132 senses and 173 links over 165 cards, 352 relations (292 typographic variants,
38 negations, 13 converses, 8 duals, 1 same sense). Precedence: 776 cards carry it by form,
1,180 verified to have none, 236 unknown (see D23).

## D23 — A relation in the TR#25 table is a relation for precedence too

`tools/derive_precedence.mjs` settles an infix form from the TeX atom class, the
codepoint and the words of the Unicode name. Some cards have none of these: their atom
class is `mathord` or `none`, their name carries no additive or multiplicative word, and
the MathML dictionary does not list them. For those the tool now reads the Unicode TR#25
math class recorded in the card (`syntax_classes.unicode_tr25_math_class`) and gives the
form the relational class when that class is `R`.

Why `R` and only `R`: TR#25 marks a relation directly, and TeX sets arrows and relation
signs as `\mathrel` as well, so the two sources agree. The other TR#25 classes do not
settle a level: `B` means a binary operator, but not whether it binds like `+` or like
`×`, and `N` means ordinary. Those cards stay `null` (unknown) instead of being guessed.

Counts after D23: 580 cards carry the relational class in an infix form (543 before),
1,956 cards have a verified precedence, 236 remain unknown (273 before), of which 97
have no settled fixity at all. The provenance of a form settled this way carries the rule
name `relation_from_tr25_class` with the same `rule_inference` method and confidence C.

## D24 — A character outside the TR#25 table is not an operator

`tools/derive_syntax_classes.mjs` settles fixity from the MathML dictionary, then from the
TeX atom class, and leaves everything else `null`. That left 81 cards unknown that need no
doubt: their `unicode_tr25_math_class` is `none`, which means the Unicode math table does
not list the character at all, and the atom class is `none` as well. These are letters such
as GREEK CAPITAL LETTER HETA, numerals and signs like GREEK TONOS: they are not operators,
so a position does not exist for them.

The tool now gives such a card `fixity: "none"` and `arity: "none"` with status `verified`
under rule `not_in_tr25_table_is_not_operator`, and `tools/derive_precedence.mjs` then
records precedence `none` for it through the rule already in D19. Fences are excluded: a
bracket has a position, and it comes from its pair, not from this rule.

Counts after D24: 933 cards take fixity from the dictionary, 30 from the atom class, 1,213
are not operators, 16 are unknown (down from 97). Precedence: 1,261 cards verified to have
none, 2,037 carry it by form, 155 remain unknown (down from 236), of which 16 have no
settled fixity and 139 are operators whose name settles no family and that the TR#25 table
marks ordinary or binary, so no level may be inferred for them.
