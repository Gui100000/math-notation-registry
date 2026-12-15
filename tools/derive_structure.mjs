// Derive syntax_classes.construct_role and structural_spec from data already in each card.
// The MathML operator dictionary (D12) names the 2D keywords; the Unicode name says which
// side of a bracket pair a glyph is on (LEFT/OPEN vs RIGHT/CLOSE). Nothing is written by hand.
// Usage: node tools/derive_structure.mjs [--check]
import fs from "node:fs";
import crypto from "node:crypto";
import { readJsonl, dumps } from "../src/jsonl.mjs";
import { keepIfSame } from "../src/provenance.mjs";

const NOTATIONS = "data/core/notations.jsonl";
const MANIFEST = "manifest.json";
const VERIFIED_AT = "2026-12-14";

const check = process.argv.includes("--check");
const cards = readJsonl(NOTATIONS);

const propertiesOf = (dict) => {
  const out = new Set();
  if (Array.isArray(dict)) for (const form of dict) for (const p of form.properties) out.add(p);
  return out;
};

// Unicode name of the glyph, taken from the card. Multi-codepoint cards have no single name.
const nameOf = (card) => {
  const n = card.unicode && card.unicode.names;
  if (!n) return "";
  if (typeof n === "string") return n;
  return Object.values(n).flat().join(" ").toUpperCase();
};

const dictProvenance = (dict) => ({
  source_id: "mathml3_appendix_c",
  source_version: dict[0].provenance.source_version,
  locator: dict.map((f) => f.provenance.locator).join("; "),
  method: "automatic_parser",
  confidence: "B",
  verified_at: VERIFIED_AT,
});

const ruleProvenance = (rule) => ({
  source_id: "registry_rule",
  source_version: "1",
  locator: `docs/DECISIONS.md D17, rule ${rule}`,
  method: "rule_inference",
  confidence: "C",
  verified_at: VERIFIED_AT,
});

const CONTENT_SLOT = { name: "content", required: true, position: "inside" };
const BASE_SLOT = { name: "base", required: true, position: "base" };

const radicalSpec = (cp) => ({
  layout_kind: "radical",
  open_codepoint: "none",
  close_codepoint: "none",
  self_closing: false,
  slots: [
    { name: "radicand", required: true, position: "radicand" },
    { name: "index", required: false, position: "index" },
  ],
});

const fenceSpec = (card, cp, name) => {
  const mirrorField = card.unicode.bidi && card.unicode.bidi.mirroring_glyph;
  const mirror = typeof mirrorField === "string" && /^U\+[0-9A-F]{4,6}$/.test(mirrorField) ? mirrorField : null;
  const opens = /\b(LEFT|OPEN|BEGIN)\b/.test(name);
  const closes = /\b(RIGHT|CLOSE|END)\b/.test(name);
  // A glyph with neither word in its name is used on both sides, as |x| or a triple bar.
  if (mirror === cp || (!opens && !closes)) {
    return {
      layout_kind: "paired_fence",
      open_codepoint: cp,
      close_codepoint: cp,
      self_closing: true,
      slots: [CONTENT_SLOT],
    };
  }
  const open = opens ? cp : mirror;
  const close = opens ? mirror : cp;
  return {
    layout_kind: "paired_fence",
    open_codepoint: open || "none",
    close_codepoint: close || "none",
    self_closing: false,
    slots: [CONTENT_SLOT],
  };
};

const largeopSpec = (name) => {
  if (/INTEGRAL/.test(name)) {
    return {
      layout_kind: "big_operator_limits",
      open_codepoint: "none",
      close_codepoint: "none",
      self_closing: false,
      slots: [
        { name: "integrand", required: true, position: "argument" },
        { name: "lower limit", required: false, position: "subscript" },
        { name: "upper limit", required: false, position: "superscript" },
      ],
    };
  }
  return {
    layout_kind: "big_operator_limits",
    open_codepoint: "none",
    close_codepoint: "none",
    self_closing: false,
    slots: [
      { name: "operand", required: true, position: "inside" },
      { name: "lower limit", required: false, position: "under" },
      { name: "upper limit", required: false, position: "over" },
    ],
  };
};

const accentSpec = () => ({
  layout_kind: "accent_over_under",
  open_codepoint: "none",
  close_codepoint: "none",
  self_closing: false,
  slots: [BASE_SLOT, { name: "accent", required: true, position: "over" }],
});

// Returns { role, spec, status } where status is the field_status for both fields.
const derive = (card) => {
  const sc = card.syntax_classes;
  const dict = sc.mathml_operator_dict;
  const hasDict = Array.isArray(dict) && dict.length > 0;
  const props = propertiesOf(dict);
  const cp = card.unicode && card.unicode !== "none" ? card.unicode.codepoints[0] : null;
  const name = nameOf(card);
  const atom = sc.tex_atom_class && typeof sc.tex_atom_class === "object" ? sc.tex_atom_class.value : null;

  const byName = /^(SQUARE ROOT|CUBE ROOT|FOURTH ROOT|RADICAL)/.test(name) || /\bRADICAL\b/.test(name);

  if (byName) return { role: "radical", spec: radicalSpec(cp), prov: ruleProvenance("root_name") };
  if (props.has("fence")) return { role: "fence", spec: fenceSpec(card, cp, name), prov: dictProvenance(dict) };
  if (props.has("largeop")) return { role: "largeop", spec: largeopSpec(name), prov: dictProvenance(dict) };
  if (props.has("accent")) return { role: "accent", spec: accentSpec(), prov: dictProvenance(dict) };
  if (hasDict) return { role: "none", spec: "none", status: "verified", absent: true };
  if (atom === "mathord") return { role: "none", spec: "none", status: "verified", absent: true };
  if (atom === "mathrel" || atom === "mathbin" || atom === "mathop") {
    return { role: "none", spec: "none", status: "verified", absent: true };
  }
  return { role: "none", spec: "none", status: "unknown" };
};

const next = cards.map((card) => {
  const out = JSON.parse(JSON.stringify(card));
  const d = derive(card);
  out.syntax_classes.construct_role = keepIfSame(card.syntax_classes.construct_role, d.role);
  out.structural_spec = keepIfSame(card.structural_spec, d.spec);
  if (d.status) {
    out.field_status["syntax_classes.construct_role"] = d.status;
    out.field_status["structural_spec"] = d.status === "verified" ? "verified_absent" : "unknown";
  } else {
    out.field_status["syntax_classes.construct_role"] = "verified";
    out.field_status["structural_spec"] = "verified";
  }
  return out;
});

const before = fs.readFileSync(NOTATIONS, "utf8");
const after = next.map((row) => dumps(row) + "\n").join("");

if (check) {
  console.log(after === before ? "structure: role and spec are up to date" : "structure: role and spec are stale, run the tool without --check");
  process.exit(after === before ? 0 : 1);
}

if (after === before) console.log("structure: nothing to write");
else {
  fs.writeFileSync(NOTATIONS, after, "utf8");
  console.log(`structure: wrote ${next.length} cards`);
}

const tally = (read) => {
  const m = new Map();
  for (const c of next) m.set(read(c), (m.get(read(c)) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}=${n}`).join(" ");
};
console.log("construct_role:", tally((c) => c.syntax_classes.construct_role));
console.log("structural_spec:", tally((c) => (c.structural_spec === "none" ? "none" : c.structural_spec.layout_kind)));
console.log("status:", tally((c) => c.field_status["syntax_classes.construct_role"]));

const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const sha = crypto.createHash("sha256").update(fs.readFileSync(NOTATIONS)).digest("hex");
if (manifest.sha256[NOTATIONS] !== sha) {
  manifest.sha256[NOTATIONS] = sha;
  manifest.generated_at = VERIFIED_AT;
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`manifest: ${NOTATIONS} sha256 ${sha}`);
}
