# math-notation-registry (skeleton, v0.1.0)

A registry of mathematical notation for machines and humans: the identity card of a symbol.
Each record says what the glyph is, which codepoints it uses, how it is written in LaTeX and
MathML, which senses it can carry, which relations it has to other symbols, and where every
value comes from.

Scope, v0.1: representations and senses. Subject classification is out of scope.

## Status

Skeleton only. 2,192 notation records (five written by hand, 2,187 generated from Unicode 17.0.0), 132 senses, 3,374 representations, 352 relations.
The records cover the Unicode math blocks from U+0370 up and the 21 Basic Latin characters a formula is typed with (`+ < > * / ^ _ ~ ! ( ) [ ] { } , ; : % |`).
933 of the cards carry the MathML operator dictionary, with 985 form entries.
Every card says where its operator sits (fixity) and how many arguments it takes (arity): 933 from the
dictionary, 30 from the atom class, 1,213 that are not operators, 16 with no settled position.
Every card that is an operator also carries the binding strength of each position (precedence) and how
a chain of the same operator groups (associativity), stated as a convention: 739 cards carry a
precedence by form (580 relational, 56 with an additive form, 63 multiplicative, 53 large operators,
19 with a unary form, 11 postfix, 1 exponent, 1 function application), 1,261 cards are verified to
have none (not operators or fences), and 155 are unknown (16 with no settled position, 139 symbols
with no conventional precedence).
Every card says what part it plays in a two-dimensional construction (construct role) and, where it
builds one, how the pieces fit (structural spec): 48 fences, 47 large operators, 142 accents and 3
radicals have a spec, and 1,952 cards are verified to have none; 97 have no settled answer.
292 relations say that a styled letter is the same letter in another typographic style, and 60
semantic relations link a symbol to its negation (38), its converse (13) or its dual (8): `∈`
and `∉`, `⊂` and `⊃`, `∧` and `∨`, `⊢` and `⊬` for example.
132 senses in 10 contexts are linked to 165 cards through 173 links (145 primary, 28 secondary).
The senses cover the logic connectives, sets, order relations, arithmetic and calculus
operators, common algebra symbols, number sets and key constants; the remaining symbol cards
of the supplementary Unicode blocks wait for a curated sense.
1,268 of the cards have a UTS #39 confusable; 924 have none.
All 2,192 cards have visual metrics: STIX Two Math 2.12 b168a covers 2,152 of them, and Noto Sans Math 3.000 and Noto Sans 2.015 cover the other 40.
All tests pass. Nothing here is a finished dataset.

## Layout

```
schemas/    JSON Schema Draft 2020-12 (common, notations, relational-entities)
data/core/  JSONL, the source of truth (CC0)
fixtures/   cases.jsonl: 15 records that must validate, 12 that must not
src/        build_records.mjs, build_cases.mjs, jsonl.mjs, validate.mjs
docs/       ID-POLICY.md, DECISIONS.md
manifest.json      counts and sha256 of every data file
sources.lock.json  pinned upstream versions and hashes
```

## Run

```
npm install
npm run build   # regenerates data/core/*.jsonl and fixtures/cases.jsonl
npm test        # validates every record against the schemas and the manifest
npm run manifest  # rewrites manifest.json counts and sha256 from the data files
```

The whole toolchain is JavaScript, on Node 20 or later. There is no Python step.

`npm test` validates every record, checks referential integrity, and runs the fixture cases
(positive must pass, negative must fail).

## How a record is built

A notation is a glyph or a codepoint sequence. A meaning is a sense in a context.
A link says which notation can carry which sense, with what arity and fixity.
A relation connects two notations (negation, variant, look-alike) or two meanings.
Every field carries its provenance: source, version, locator, method and confidence.

## What the tests already caught

- `oneOf` with `{"const": "none"}` and a general string branch: "none" matched both,
  so every nullable field was invalid. Fixed by excluding "none" from the string branch.
- `=` is UTR #25 class **R** (relational), not N. Checked against MathClassEx-15.

## Licence

Data: CC0-1.0. Code: MIT. See THIRD_PARTY_NOTICES.md.
