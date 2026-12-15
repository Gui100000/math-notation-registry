# ID policy

1. An ID is never reassigned, not even to an identical notation.
2. A record is never deleted. It becomes `lifecycle.state = "deprecated"` with `superseded_by`.
3. An ID carries no meaning. `mnr:sym:equals` reads well and becomes false the day the glyph
   has three senses.
4. Notation IDs are derived from the written form (`not:ucp:U003D`, `not:seq:U003E_U003D`),
   because the codepoint is the only stable handle Unicode gives us. When a notation has no
   codepoint (`not:2d:frac`), the ID is minted once and never reused.
5. Unicode does not delete codepoints. It does rename, reclassify and deprecate sequences;
   LaTeX renames and drops commands. The registry must survive all of that without changing
   its own identifiers.
6. A codepoint belongs to the card written for that single codepoint. A card for a sequence
   (`not:seq:U003E_U003D`, written `>=`) does not own its characters, so `not:ucp:U003E` can
   exist beside it.
