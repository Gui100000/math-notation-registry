// Curated lexicon of standard mathematical senses for the notation cards (D20).
// A meaning is a sense in a context, not a property of the glyph: it is asserted only when
// the Unicode name of the symbol, or its established use in mathematics, names one standard
// concept. Ambiguous glyphs (for example → as limit, ↦ as mapping, ⊥ as bottom or
// perpendicular, ∼ as similarity or distribution) are left unlinked or linked only with the
// markers stated here. Definitions are original text released under CC0-1.0.
//
// Each entry: { id, name, definition, links: [{ n: notation_id, marker?, fixity?, arity? }] }
// fixity/arity are needed only when the card has more than one form or is a constant.
// Meanings already in data/core/meanings.jsonl (hand-written before D20) are kept untouched;
// only new links to them are added.

export const MEANINGS = [
  // Logic
  { id: "ctx:logic.negation", name: "negation", definition: "The negation of a statement is true when the statement is false and false when the statement is true.", links: [{ n: "not:ucp:U00AC" }] },
  { id: "ctx:logic.conjunction", name: "conjunction", definition: "The conjunction of two statements is true exactly when both statements are true.", links: [{ n: "not:ucp:U2227" }, { n: "not:ucp:U22C0" }] },
  { id: "ctx:logic.disjunction", name: "disjunction", definition: "The disjunction of two statements is true when at least one of the statements is true.", links: [{ n: "not:ucp:U2228" }, { n: "not:ucp:U22C1" }] },
  { id: "ctx:logic.exclusive_or", name: "exclusive or", definition: "The exclusive or of two statements is true exactly when one statement is true and the other is false.", links: [{ n: "not:ucp:U22BB" }, { n: "not:ucp:U2295", marker: "secondary" }] },
  { id: "ctx:logic.nand", name: "nand", definition: "The negation of the conjunction of two statements: it is false exactly when both statements are true.", links: [{ n: "not:ucp:U22BC" }] },
  { id: "ctx:logic.nor", name: "nor", definition: "The negation of the disjunction of two statements: it is true exactly when both statements are false.", links: [{ n: "not:ucp:U22BD" }] },
  { id: "ctx:logic.implication", name: "implication", definition: "A implies B is false exactly when A is true and B is false.", links: [{ n: "not:ucp:U21D2" }, { n: "not:ucp:U2192" }] },
  { id: "ctx:logic.equivalence", name: "logical equivalence", definition: "A is logically equivalent to B when each of the two statements implies the other.", links: [{ n: "not:ucp:U21D4" }, { n: "not:ucp:U2194" }] },
  { id: "ctx:logic.for_all", name: "for all", definition: "A quantifier stating that the formula that follows holds for every value of the bound variable.", links: [{ n: "not:ucp:U2200" }] },
  { id: "ctx:logic.exists", name: "there exists", definition: "A quantifier stating that the formula that follows holds for at least one value of the bound variable.", links: [{ n: "not:ucp:U2203" }] },
  { id: "ctx:logic.not_exists", name: "there does not exist", definition: "A quantifier stating that the formula that follows is false for every value of the bound variable.", links: [{ n: "not:ucp:U2204" }] },
  { id: "ctx:logic.therefore", name: "therefore", definition: "Placed before a statement that follows from the statements put before it.", links: [{ n: "not:ucp:U2234" }] },
  { id: "ctx:logic.because", name: "because", definition: "Placed before a statement from which the statement put before it follows.", links: [{ n: "not:ucp:U2235" }] },
  { id: "ctx:logic.turnstile", name: "turnstile", definition: "In a formal system, A proves B: B can be derived from A by the inference rules of the system.", links: [{ n: "not:ucp:U22A2" }] },
  { id: "ctx:logic.entailment", name: "semantic entailment", definition: "A entails B in every model of the theory: wherever A is true, B is also true.", links: [{ n: "not:ucp:U22A8" }] },

  // Sets
  { id: "ctx:set.membership", name: "membership", definition: "x belongs to A: x is one of the elements of the set A.", links: [{ n: "not:ucp:U2208" }, { n: "not:ucp:U220A", marker: "secondary" }] },
  { id: "ctx:set.non_membership", name: "non-membership", definition: "x does not belong to A: x is not one of the elements of the set A.", links: [{ n: "not:ucp:U2209" }] },
  { id: "ctx:set.contains", name: "contains as member", definition: "A contains x: x is one of the elements of the set A.", links: [{ n: "not:ucp:U220B" }, { n: "not:ucp:U220D", marker: "secondary" }] },
  { id: "ctx:set.does_not_contain", name: "does not contain as member", definition: "A does not contain x: x is not one of the elements of the set A.", links: [{ n: "not:ucp:U220C" }] },
  { id: "ctx:set.subset", name: "subset", definition: "A is a subset of B: every element of A is also an element of B.", links: [{ n: "not:ucp:U2282" }] },
  { id: "ctx:set.subset_or_equal", name: "subset or equal", definition: "A is a subset of B or equal to B: every element of A is also an element of B.", links: [{ n: "not:ucp:U2286" }, { n: "not:ucp:U2AC5", marker: "secondary" }] },
  { id: "ctx:set.proper_subset", name: "proper subset", definition: "A is a proper subset of B: A is a subset of B and A is not equal to B.", links: [{ n: "not:ucp:U228A" }] },
  { id: "ctx:set.superset", name: "superset", definition: "A is a superset of B: every element of B is also an element of A.", links: [{ n: "not:ucp:U2283" }] },
  { id: "ctx:set.superset_or_equal", name: "superset or equal", definition: "A is a superset of B or equal to B: every element of B is also an element of A.", links: [{ n: "not:ucp:U2287" }, { n: "not:ucp:U2AC6", marker: "secondary" }] },
  { id: "ctx:set.proper_superset", name: "proper superset", definition: "A is a proper superset of B: A is a superset of B and A is not equal to B.", links: [{ n: "not:ucp:U228B" }] },
  { id: "ctx:set.not_subset", name: "not a subset", definition: "A is not a subset of B: at least one element of A is not an element of B.", links: [{ n: "not:ucp:U2284" }] },
  { id: "ctx:set.not_superset", name: "not a superset", definition: "A is not a superset of B: at least one element of B is not an element of A.", links: [{ n: "not:ucp:U2285" }] },
  { id: "ctx:set.not_subset_or_equal", name: "neither a subset of nor equal to", definition: "A is neither a subset of B nor equal to B.", links: [{ n: "not:ucp:U2288" }] },
  { id: "ctx:set.not_superset_or_equal", name: "neither a superset of nor equal to", definition: "A is neither a superset of B nor equal to B.", links: [{ n: "not:ucp:U2289" }] },
  { id: "ctx:set.union", name: "union", definition: "A union B is the set of all elements that belong to A or to B.", links: [{ n: "not:ucp:U222A" }, { n: "not:ucp:U22C3" }] },
  { id: "ctx:set.intersection", name: "intersection", definition: "A intersection B is the set of all elements that belong to both A and B.", links: [{ n: "not:ucp:U2229" }, { n: "not:ucp:U22C2" }] },
  { id: "ctx:set.empty_set", name: "empty set", definition: "The set that has no elements.", links: [{ n: "not:ucp:U2205", fixity: "constant", arity: "0-ary" }] },
  { id: "ctx:set.set_difference", name: "set difference", definition: "A set minus B is the set of elements of A that are not elements of B.", links: [{ n: "not:ucp:U2216" }] },
  { id: "ctx:set.disjoint_union", name: "disjoint union", definition: "A disjoint union B is the union of two sets kept apart by a label on each element.", links: [{ n: "not:ucp:U2294" }, { n: "not:ucp:U228E" }] },
  { id: "ctx:set.symmetric_difference", name: "symmetric difference", definition: "A symmetric difference B is the set of elements that belong to exactly one of A and B.", links: [{ n: "not:ucp:U2295", marker: "secondary" }] },

  // Order and relations
  { id: "ctx:order.less_than_or_equal", name: "less than or equal", definition: "a is less than or equal to b: a is smaller than b or equal to b in the given order.", links: [{ n: "not:ucp:U2264" }, { n: "not:ucp:U2A7D", marker: "secondary" }, { n: "not:ucp:U2266", marker: "secondary" }] },
  { id: "ctx:order.not_equal", name: "not equal", definition: "a is not equal to b: a and b do not denote the same object.", links: [{ n: "not:ucp:U2260" }] },
  { id: "ctx:order.approximately_equal", name: "approximately equal", definition: "a is approximately equal to b: a and b agree up to some tolerance that the context states.", links: [{ n: "not:ucp:U2248" }] },
  { id: "ctx:order.asymptotically_equal", name: "asymptotically equal", definition: "f is asymptotically equal to g: the ratio f/g tends to one in the limit considered.", links: [{ n: "not:ucp:U2243" }] },
  { id: "ctx:order.proportional_to", name: "proportional to", definition: "y is proportional to x: y is a constant multiple of x.", links: [{ n: "not:ucp:U221D" }] },
  { id: "ctx:order.divides", name: "divides", definition: "a divides b: b is an integer multiple of a.", links: [{ n: "not:ucp:U2223" }, { n: "not:ucp:U007C", marker: "secondary", fixity: "infix" }] },
  { id: "ctx:order.does_not_divide", name: "does not divide", definition: "a does not divide b: b is not an integer multiple of a.", links: [{ n: "not:ucp:U2224" }] },
  { id: "ctx:order.parallel_to", name: "parallel to", definition: "Two lines or vectors are parallel when they point in the same or in opposite directions.", links: [{ n: "not:ucp:U2225" }] },
  { id: "ctx:order.not_parallel_to", name: "not parallel to", definition: "Two lines or vectors are not parallel when neither is a multiple of the other.", links: [{ n: "not:ucp:U2226" }] },
  { id: "ctx:order.much_less_than", name: "much less than", definition: "a is much less than b: a is far below b, often in the sense that a/b is negligible.", links: [{ n: "not:ucp:U226A" }] },
  { id: "ctx:order.much_greater_than", name: "much greater than", definition: "a is much greater than b: a is far above b, often in the sense that b/a is negligible.", links: [{ n: "not:ucp:U226B" }] },
  { id: "ctx:order.precedes", name: "precedes", definition: "a precedes b in a strict order or preorder on a set.", links: [{ n: "not:ucp:U227A" }] },
  { id: "ctx:order.succeeds", name: "succeeds", definition: "a succeeds b in a strict order or preorder on a set.", links: [{ n: "not:ucp:U227B" }] },
  { id: "ctx:order.precedes_or_equal", name: "precedes or equal", definition: "a precedes b or is equal to b in a preorder on a set.", links: [{ n: "not:ucp:U227C" }, { n: "not:ucp:U2AAF" }] },
  { id: "ctx:order.succeeds_or_equal", name: "succeeds or equal", definition: "a succeeds b or is equal to b in a preorder on a set.", links: [{ n: "not:ucp:U227D" }, { n: "not:ucp:U2AB0" }] },

  // Geometry
  { id: "ctx:geometry.perpendicular", name: "perpendicular", definition: "Two lines, planes or vectors are perpendicular when they meet at a right angle or have zero inner product.", links: [{ n: "not:ucp:U27C2" }, { n: "not:ucp:U22A5", marker: "secondary" }] },
  { id: "ctx:geometry.degree", name: "degree", definition: "A unit of angle equal to one three-hundred-and-sixtieth of a turn; written after the number it measures.", links: [{ n: "not:ucp:U00B0" }] },

  // Functions
  { id: "ctx:function.mapping", name: "mapping", definition: "f: A maps to B gives the domain and codomain of a function; x maps to y gives the image of x under the function.", links: [{ n: "not:ucp:U21A6" }, { n: "not:ucp:U2192", marker: "secondary" }] },
  { id: "ctx:function.application", name: "function application", definition: "The invisible operator that applies the function on its left to the argument on its right, as in f(x).", links: [{ n: "not:ucp:U2061" }] },

  // Arithmetic
  { id: "ctx:arithmetic.addition", name: "addition", definition: "a plus b is the sum of a and b; the invisible plus marks an addition that is not written.", links: [{ n: "not:ucp:U2064" }, { n: "not:ucp:U002B", marker: "secondary", fixity: "infix" }] },
  { id: "ctx:arithmetic.subtraction", name: "subtraction", definition: "a minus b is the difference of a and b.", links: [{ n: "not:ucp:U2212", fixity: "infix" }, { n: "not:ucp:U002D", marker: "secondary", fixity: "infix" }] },
  { id: "ctx:arithmetic.negation", name: "negation of a quantity", definition: "The unary minus before a quantity gives its additive inverse.", links: [{ n: "not:ucp:U2212", fixity: "prefix" }] },
  { id: "ctx:arithmetic.multiplication", name: "multiplication", definition: "a times b is the product of a and b; the invisible times marks a product written by juxtaposition.", links: [{ n: "not:ucp:U00D7" }, { n: "not:ucp:U2062", marker: "secondary" }, { n: "not:ucp:U22C5", marker: "secondary" }, { n: "not:ucp:U2219", marker: "secondary" }, { n: "not:ucp:U002A", marker: "secondary" }] },
  { id: "ctx:arithmetic.division", name: "division", definition: "a divided by b is the quotient of a by b.", links: [{ n: "not:ucp:U00F7" }, { n: "not:ucp:U2215" }, { n: "not:ucp:U002F", marker: "secondary" }] },
  { id: "ctx:arithmetic.plus_or_minus", name: "plus or minus", definition: "a plus or minus b stands for the two values a + b and a - b.", links: [{ n: "not:ucp:U00B1", fixity: "infix" }] },
  { id: "ctx:arithmetic.minus_or_plus", name: "minus or plus", definition: "a minus or plus b stands for the two values a - b and a + b.", links: [{ n: "not:ucp:U2213", fixity: "infix" }] },
  { id: "ctx:arithmetic.square_root", name: "square root", definition: "The non-negative number whose square is the operand.", links: [{ n: "not:ucp:U221A" }] },
  { id: "ctx:arithmetic.cube_root", name: "cube root", definition: "The number whose cube is the operand.", links: [{ n: "not:ucp:U221B" }] },
  { id: "ctx:arithmetic.fourth_root", name: "fourth root", definition: "The non-negative number whose fourth power is the operand.", links: [{ n: "not:ucp:U221C" }] },

  // Algebra
  { id: "ctx:algebra.product", name: "product", definition: "The n-ary product over an index set is the product of the values of a function over that set.", links: [{ n: "not:ucp:U220F" }] },
  { id: "ctx:algebra.coproduct", name: "coproduct", definition: "The n-ary coproduct of a family is the coproduct of its members: the disjoint union in sets and the direct sum in abelian groups.", links: [{ n: "not:ucp:U2210" }] },
  { id: "ctx:algebra.direct_sum", name: "direct sum", definition: "A direct sum B is the direct sum of two algebraic structures: the Cartesian product with operations defined component by component.", links: [{ n: "not:ucp:U2295" }, { n: "not:ucp:U229E", marker: "secondary" }] },
  { id: "ctx:algebra.tensor_product", name: "tensor product", definition: "A tensor product B is the tensor product of two modules, vector spaces or algebras.", links: [{ n: "not:ucp:U2297" }, { n: "not:ucp:U22A0", marker: "secondary" }] },
  { id: "ctx:algebra.cross_product", name: "cross product", definition: "u cross v is the vector product of two vectors in three-dimensional space, perpendicular to both.", links: [{ n: "not:ucp:U2A2F" }] },
  { id: "ctx:algebra.composition", name: "function composition", definition: "g composed with f is the function that applies f first and then g.", links: [{ n: "not:ucp:U2218" }] },

  // Analysis and constants
  { id: "ctx:analysis.integral", name: "integral", definition: "The operator that forms the integral of a function over a domain: the signed area or its higher-dimensional and vector-valued generalisations.", links: [{ n: "not:ucp:U222B" }] },
  { id: "ctx:analysis.double_integral", name: "double integral", definition: "The integral of a function of two variables over a two-dimensional domain.", links: [{ n: "not:ucp:U222C" }] },
  { id: "ctx:analysis.triple_integral", name: "triple integral", definition: "The integral of a function of three variables over a three-dimensional domain.", links: [{ n: "not:ucp:U222D" }] },
  { id: "ctx:analysis.contour_integral", name: "contour integral", definition: "The integral of a complex-valued function along a path in the complex plane.", links: [{ n: "not:ucp:U222E" }] },
  { id: "ctx:analysis.surface_integral", name: "surface integral", definition: "The integral of a function over a surface.", links: [{ n: "not:ucp:U222F" }] },
  { id: "ctx:analysis.volume_integral", name: "volume integral", definition: "The integral of a function over a three-dimensional region.", links: [{ n: "not:ucp:U2230" }] },
  { id: "ctx:analysis.quadruple_integral", name: "quadruple integral", definition: "The integral of a function of four variables over a four-dimensional domain.", links: [{ n: "not:ucp:U2A0C" }] },
  { id: "ctx:analysis.partial_derivative", name: "partial derivative", definition: "The operator that takes the derivative of a function of several variables with respect to one of them, the others held fixed.", links: [{ n: "not:ucp:U2202" }] },
  { id: "ctx:analysis.del", name: "del (nabla)", definition: "The vector differential operator that gives the gradient, the divergence or the curl of the operand.", links: [{ n: "not:ucp:U2207" }] },
  { id: "ctx:analysis.infinity", name: "infinity", definition: "The point or value larger than every real number, or a limit without bound.", links: [{ n: "not:ucp:U221E", fixity: "constant", arity: "0-ary" }] },
  { id: "ctx:constants.pi", name: "pi", definition: "The ratio of the circumference of a circle to its diameter, about 3.14159265358979.", links: [{ n: "not:ucp:U03C0", fixity: "constant", arity: "0-ary" }] },

  // --- Step 14: senses for the core blocks of Unicode mathematical symbols (D21) ---

  // Number sets and named constants
  { id: "ctx:set.natural_numbers", name: "set of natural numbers", definition: "The set of the whole numbers 0, 1, 2, ... used for counting and ordering.", links: [{ n: "not:ucp:U2115", fixity: "constant", arity: "0-ary" }] },
  { id: "ctx:set.integers", name: "set of integers", definition: "The set of the whole numbers, positive, negative and zero.", links: [{ n: "not:ucp:U2124", fixity: "constant", arity: "0-ary" }] },
  { id: "ctx:set.rational_numbers", name: "set of rational numbers", definition: "The set of the numbers that can be written as a ratio of two integers with a non-zero denominator.", links: [{ n: "not:ucp:U211A", fixity: "constant", arity: "0-ary" }] },
  { id: "ctx:set.real_numbers", name: "set of real numbers", definition: "The set of the numbers that measure a position or length on the real line, including the irrational ones.", links: [{ n: "not:ucp:U211D", fixity: "constant", arity: "0-ary" }] },
  { id: "ctx:set.complex_numbers", name: "set of complex numbers", definition: "The set of the numbers a + bi with a and b real and i a square root of minus one.", links: [{ n: "not:ucp:U2102", fixity: "constant", arity: "0-ary" }] },
  { id: "ctx:set.quaternions", name: "set of quaternions", definition: "The four-dimensional algebra of numbers a + bi + cj + dk with a, b, c, d real and i, j, k the quaternion units.", links: [{ n: "not:ucp:U210D", fixity: "constant", arity: "0-ary" }] },
  { id: "ctx:set.primes", name: "set of prime numbers", definition: "The set of the integers greater than one whose only positive divisors are one and themselves.", links: [{ n: "not:ucp:U2119", fixity: "constant", arity: "0-ary" }] },
  { id: "ctx:set.aleph", name: "aleph", definition: "A symbol for the cardinal numbers of infinite sets; aleph-null is the cardinality of the natural numbers.", links: [{ n: "not:ucp:U2135", fixity: "constant", arity: "0-ary" }] },
  { id: "ctx:analysis.planck_constant", name: "Planck constant", definition: "The fundamental constant that relates the energy of a photon to its frequency, about 6.62607015 times ten to the minus thirty-four joule seconds.", links: [{ n: "not:ucp:U210E", fixity: "constant", arity: "0-ary" }] },
  { id: "ctx:analysis.reduced_planck_constant", name: "reduced Planck constant", definition: "The Planck constant divided by two pi, about 1.054571817 times ten to the minus thirty-four joule seconds.", links: [{ n: "not:ucp:U210F", fixity: "constant", arity: "0-ary" }] },

  // Logic
  { id: "ctx:logic.reverse_implication", name: "is implied by", definition: "A is implied by B means that B implies A.", links: [{ n: "not:ucp:U21D0" }, { n: "not:ucp:U2190", marker: "secondary" }] },
  { id: "ctx:logic.assertion", name: "assertion", definition: "A sign placed before a formula to state that the formula is asserted as true.", links: [{ n: "not:ucp:U22A6" }] },
  { id: "ctx:logic.models", name: "models", definition: "A models B when every interpretation that makes A true also makes B true.", links: [{ n: "not:ucp:U22A7" }] },
  { id: "ctx:logic.forces", name: "forces", definition: "A forces B in set-theoretic forcing when every generic filter that contains A also contains B.", links: [{ n: "not:ucp:U22A9" }] },
  { id: "ctx:logic.linear_implication", name: "linear implication", definition: "A linear implication B is the implication of linear logic: the premise A is used exactly once to derive B.", links: [{ n: "not:ucp:U22B8" }] },

  // Geometry
  { id: "ctx:geometry.angle", name: "angle", definition: "The figure formed by two rays or lines that share a point, written before its name.", links: [{ n: "not:ucp:U2220" }] },
  { id: "ctx:geometry.measured_angle", name: "measured angle", definition: "An angle together with the direction or the measure attached to it.", links: [{ n: "not:ucp:U2221" }] },
  { id: "ctx:geometry.spherical_angle", name: "spherical angle", definition: "The angle between two great circles of a sphere that meet at a point.", links: [{ n: "not:ucp:U2222" }] },
  { id: "ctx:geometry.similar_to", name: "similar", definition: "Two figures are similar when one is a scaled and possibly reflected copy of the other.", links: [{ n: "not:ucp:U223D" }, { n: "not:ucp:U223C", marker: "secondary" }] },

  // Order and relations
  { id: "ctx:order.identical_to", name: "identical to", definition: "a is identical to b: a and b denote the same object.", links: [{ n: "not:ucp:U2261" }, { n: "not:ucp:U2263", marker: "secondary" }] },
  { id: "ctx:order.congruence", name: "congruence", definition: "a is congruent to b modulo n when n divides a minus b.", links: [{ n: "not:ucp:U2261", marker: "secondary" }] },
  { id: "ctx:order.congruent", name: "congruent or isomorphic", definition: "Two figures or algebraic structures are congruent or isomorphic when a bijection between them preserves all the relevant structure.", links: [{ n: "not:ucp:U2245" }] },
  { id: "ctx:order.meet", name: "meet", definition: "The meet of two elements is their greatest lower bound in a partially ordered set.", links: [{ n: "not:ucp:U2293" }] },
  { id: "ctx:order.join", name: "join", definition: "The join of two elements is their least upper bound in a partially ordered set.", links: [{ n: "not:ucp:U2294", marker: "secondary" }] },
  { id: "ctx:order.approaches_limit", name: "approaches the limit", definition: "a approaches b as a limit: a can be made as close to b as desired.", links: [{ n: "not:ucp:U2250" }] },
  { id: "ctx:order.estimates", name: "estimates", definition: "The value on the left is an estimate of the value on the right.", links: [{ n: "not:ucp:U2259" }] },
  { id: "ctx:computation.definition", name: "defined as", definition: "The expression on the left is defined to stand for the expression on the right.", links: [{ n: "not:ucp:U225D" }, { n: "not:ucp:U2254", marker: "secondary" }, { n: "not:ucp:U225C", marker: "secondary" }] },

  // Arithmetic and analysis
  { id: "ctx:arithmetic.ratio", name: "ratio", definition: "The ratio of a to b compares the size of a with the size of b, as the quotient a divided by b.", links: [{ n: "not:ucp:U2236" }] },
  { id: "ctx:arithmetic.ceiling", name: "ceiling", definition: "The ceiling of a number is the smallest integer greater than or equal to it; the number is placed between the two ceiling brackets.", links: [{ n: "not:ucp:U2308" }, { n: "not:ucp:U2309" }] },
  { id: "ctx:arithmetic.floor", name: "floor", definition: "The floor of a number is the largest integer less than or equal to it; the number is placed between the two floor brackets.", links: [{ n: "not:ucp:U230A" }, { n: "not:ucp:U230B" }] },
  { id: "ctx:analysis.first_derivative", name: "first derivative", definition: "A prime written after a function marks its first derivative: f prime is the derivative of f.", links: [{ n: "not:ucp:U2032" }] },
  { id: "ctx:analysis.second_derivative", name: "second derivative", definition: "A double prime written after a function marks its second derivative.", links: [{ n: "not:ucp:U2033" }] },
  { id: "ctx:analysis.third_derivative", name: "third derivative", definition: "A triple prime written after a function marks its third derivative.", links: [{ n: "not:ucp:U2034" }] },
  { id: "ctx:analysis.clockwise_integral", name: "clockwise integral", definition: "A contour integral taken along the contour in the clockwise direction.", links: [{ n: "not:ucp:U2231" }, { n: "not:ucp:U2232" }] },
  { id: "ctx:analysis.anticlockwise_contour_integral", name: "anticlockwise contour integral", definition: "A contour integral taken along the contour in the anticlockwise direction.", links: [{ n: "not:ucp:U2233" }] },
  { id: "ctx:analysis.distributed_as", name: "distributed as", definition: "The random variable on the left has the probability distribution named on the right.", links: [{ n: "not:ucp:U223C" }] },

  // Algebra
  { id: "ctx:algebra.wreath_product", name: "wreath product", definition: "The wreath product of two groups is a semidirect product of a direct power of the first group by the second.", links: [{ n: "not:ucp:U2240" }] },
  { id: "ctx:algebra.normal_subgroup_of", name: "normal subgroup of", definition: "H is a normal subgroup of G: H is a subgroup of G and every conjugate of an element of H by an element of G is again in H.", links: [{ n: "not:ucp:U22B2" }] },
  { id: "ctx:algebra.contains_normal_subgroup", name: "contains as normal subgroup", definition: "G contains H as a normal subgroup: H is a normal subgroup of G.", links: [{ n: "not:ucp:U22B3" }] },
  { id: "ctx:algebra.normal_subgroup_or_equal", name: "normal subgroup of or equal to", definition: "H is a normal subgroup of G or equal to G.", links: [{ n: "not:ucp:U22B4" }] },
  { id: "ctx:algebra.contains_normal_subgroup_or_equal", name: "contains as normal subgroup or equal to", definition: "G contains H as a normal subgroup or is equal to H.", links: [{ n: "not:ucp:U22B5" }] },
  { id: "ctx:algebra.semidirect_product", name: "semidirect product", definition: "The semidirect product of two groups combines a normal subgroup and a subgroup that acts on it by automorphisms.", links: [{ n: "not:ucp:U22C9" }, { n: "not:ucp:U22CA" }, { n: "not:ucp:U22CB" }, { n: "not:ucp:U22CC" }] },
  // ASCII forms (D22)
  { id: "ctx:order.less_than", name: "less than", definition: "a is less than b: a is smaller than b in the order considered.", links: [{ n: "not:ucp:U003C" }] },
  { id: "ctx:order.greater_than", name: "greater than", definition: "a is greater than b: a is larger than b in the order considered.", links: [{ n: "not:ucp:U003E" }] },
  { id: "ctx:arithmetic.exponentiation", name: "exponentiation", definition: "a raised to b is the product of b copies of a when b is a whole number, and the matching power otherwise.", links: [{ n: "not:ucp:U005E", fixity: "infix" }] },
  { id: "ctx:arithmetic.factorial", name: "factorial", definition: "n factorial is the product of the whole numbers from 1 to n, and 1 when n is 0.", links: [{ n: "not:ucp:U0021", fixity: "postfix" }] },
  { id: "ctx:arithmetic.percent", name: "percent", definition: "A number followed by the percent sign is that number divided by one hundred.", links: [{ n: "not:ucp:U0025" }] },
];
