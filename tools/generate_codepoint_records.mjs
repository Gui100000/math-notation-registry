// Build the codepoint records from the Unicode 17.0.0 data files.
// Usage: node tools/generate_codepoint_records.mjs [outFile]   (no argument: stdout)
import fs from "node:fs";
import { dumps } from "../src/jsonl.mjs";

const UCD = "https://www.unicode.org/Public/17.0.0/ucd/";
const UCD_LATEST = "https://www.unicode.org/Public/UCD/latest/ucd/";
const MATH = "https://www.unicode.org/Public/math/17.0.0/MathClassEx.txt";
const MATH_LATEST = "https://www.unicode.org/Public/math/latest/MathClassEx-15.txt";

const FILES = [
  { name: "UnicodeData.txt", urls: [UCD + "UnicodeData.txt", UCD_LATEST + "UnicodeData.txt"] },
  { name: "Blocks.txt", urls: [UCD + "Blocks.txt", UCD_LATEST + "Blocks.txt"] },
  { name: "DerivedCoreProperties.txt", urls: [UCD + "DerivedCoreProperties.txt", UCD_LATEST + "DerivedCoreProperties.txt"] },
  { name: "BidiMirroring.txt", urls: [UCD + "BidiMirroring.txt", UCD_LATEST + "BidiMirroring.txt"] },
  { name: "MathClassEx.txt", urls: [MATH, MATH_LATEST] },
];

async function load(file) {
  for (let i = 0; i < file.urls.length; i++) {
    const url = file.urls[i];
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      console.log(i === 0 ? `source: ${file.name} <- ${url}` : `fallback: ${file.name} <- ${url} (first URL failed)`);
      return text;
    } catch (e) {
      console.log(`failed: ${url} (${e.message})`);
    }
  }
  throw new Error(`no source for ${file.name}`);
}

const cpHex = (cp) => "U+" + cp.toString(16).toUpperCase().padStart(cp < 0x10000 ? 4 : 5, "0");
const idOf = (cp) => "not:ucp:U" + cp.toString(16).toUpperCase().padStart(cp < 0x10000 ? 4 : 5, "0");
const isInvisibleCategory = (gc) => ["Cc", "Cf", "Zs", "Zl", "Zp"].includes(gc);

// --- ranges of the codepoints that get a card
const RANGES = [
  [0x0370, 0x03ff, [[0x03e2, 0x03ef]]],
  [0x2100, 0x214f, []],
  [0x2190, 0x21ff, []],
  [0x2900, 0x297f, []],
  [0x2200, 0x22ff, []],
  [0x27c0, 0x27ef, []],
  [0x2980, 0x29ff, []],
  [0x2a00, 0x2aff, []],
  [0x1d400, 0x1d7ff, []],
  [0x239b, 0x23ad, []],
];
// ASCII characters with a math role: the 20 that unicode-math (unicode-math-table.tex)
// gives an atom class, plus the TeX primitives - * ^ _ ~ and the bar |, minus the
// catcode characters # $ & @ and the plain punctuation not used in formulas.
const ASCII_MATH = [
  0x0021, 0x0025, 0x0028, 0x0029, 0x002a, 0x002b, 0x002c, 0x002d, 0x002f, 0x003a, 0x003b,
  0x003c, 0x003e, 0x005b, 0x005d, 0x005e, 0x005f, 0x007b, 0x007c, 0x007d, 0x007e,
];

const SINGLES = [
  0x00b1, 0x00b7, 0x00d7, 0x00f7, 0x00ac, 0x00b0, 0x2026, 0x2032, 0x2033, 0x2034, 0x2035, 0x2036, 0x2037,
  0x2061, 0x2062, 0x2063, 0x2064, 0x2308, 0x2309, 0x230a, 0x230b, 0x2320, 0x2321, 0x2329, 0x232a,
];

function wantedCodepoints() {
  const set = new Set([...SINGLES, ...ASCII_MATH]);
  for (const [lo, hi, gaps] of RANGES) {
    for (let cp = lo; cp <= hi; cp++) {
      if (gaps.some(([a, b]) => cp >= a && cp <= b)) continue;
      set.add(cp);
    }
  }
  return [...set].sort((a, b) => a - b);
}

// --- parsers
function parseRanges(text, name) {
  const out = [];
  for (const raw of text.split("\n")) {
    const line = raw.split("#")[0].trim();
    if (!line) continue;
    const [field, value] = line.split(";").map((s) => s.trim());
    if (value !== name) continue;
    const [a, b] = field.split("..");
    out.push([parseInt(a, 16), parseInt(b ?? a, 16)]);
  }
  return out;
}

function parseUnicodeData(text) {
  const map = new Map();
  let pending = null;
  for (const line of text.split("\n")) {
    if (!line) continue;
    const f = line.split(";");
    const cp = parseInt(f[0], 16);
    const name = f[1];
    if (name.endsWith(", First>")) {
      pending = { start: cp, name, gc: f[2], bidi: f[4], decomp: f[5], mirrored: f[9] };
      continue;
    }
    if (name.endsWith(", Last>") && pending) {
      for (let c = pending.start; c <= cp; c++) {
        map.set(c, { name: pending.name.replace(", First>", ">"), gc: pending.gc, bidi: pending.bidi, decomp: pending.decomp, mirrored: pending.mirrored });
      }
      pending = null;
      continue;
    }
    map.set(cp, { name, gc: f[2], bidi: f[4], decomp: f[5], mirrored: f[9] });
  }
  return map;
}

function parseBlocks(text) {
  const out = [];
  for (const raw of text.split("\n")) {
    const line = raw.split("#")[0].trim();
    if (!line) continue;
    const [range, name] = line.split(";").map((s) => s.trim());
    const [a, b] = range.split("..");
    out.push([parseInt(a, 16), parseInt(b, 16), name]);
  }
  return out;
}

function parseBidiMirroring(text) {
  const map = new Map();
  for (const raw of text.split("\n")) {
    const line = raw.split("#")[0].trim();
    if (!line) continue;
    const [a, b] = line.split(";").map((s) => s.trim());
    map.set(parseInt(a, 16), parseInt(b, 16));
  }
  return map;
}

function parseMathClass(text) {
  const map = new Map();
  for (const raw of text.split("\n")) {
    const line = raw.split("#")[0].trim();
    if (!line) continue;
    const f = line.split(";").map((s) => s.trim());
    const cls = f[1];
    if (!cls) continue;
    map.set(parseInt(f[0], 16), cls);
  }
  return map;
}

// --- math_variant from the name and the decomposition
const STYLES = [
  ["SANS-SERIF BOLD ITALIC", "bold_sans_italic"],
  ["SANS-SERIF BOLD", "bold_sans"],
  ["SANS-SERIF ITALIC", "sans_italic"],
  ["SANS-SERIF", "sans"],
  ["BOLD SCRIPT", "bold_script"],
  ["BOLD FRAKTUR", "bold_fraktur"],
  ["BOLD ITALIC", "bold_italic"],
  ["DOUBLE-STRUCK", "double_struck"],
  ["MONOSPACE", "monospace"],
  ["SCRIPT", "script"],
  ["FRAKTUR", "fraktur"],
  ["ITALIC", "italic"],
  ["BOLD", "bold"],
].sort((a, b) => b[0].length - a[0].length);

const GREEK = new Set([
  "ALPHA", "BETA", "GAMMA", "DELTA", "EPSILON", "ZETA", "ETA", "THETA", "IOTA", "KAPPA", "LAMDA", "MU", "NU",
  "XI", "OMICRON", "PI", "RHO", "FINAL SIGMA", "SIGMA", "TAU", "UPSILON", "PHI", "CHI", "PSI", "OMEGA",
  "THETA SYMBOL", "EPSILON SYMBOL", "KAPPA SYMBOL", "PHI SYMBOL", "RHO SYMBOL", "PI SYMBOL", "DIGAMMA",
  "NABLA", "PARTIAL DIFFERENTIAL",
]);

function mathVariant(name, decomp) {
  let rest = name.replace(/^MATHEMATICAL /, "");
  let style = null;
  for (const [word, value] of STYLES) {
    if (rest === word) { style = value; rest = ""; break; }
    if (rest.startsWith(word + " ")) { style = value; rest = rest.slice(word.length + 1); break; }
  }
  if (!style) return null;
  let family = "other";
  if (/^(CAPITAL|SMALL) [A-Z]$/.test(rest)) family = "latin";
  else if (/^(CAPITAL|SMALL) .+$/.test(rest) && GREEK.has(rest.replace(/^(CAPITAL|SMALL) /, ""))) family = "greek";
  else if (/^DIGIT .+$/.test(rest)) family = "digit";
  const tokens = decomp.trim().split(/\s+/).filter(Boolean);
  const last = tokens.length ? tokens[tokens.length - 1] : "";
  const base = /^[0-9A-F]{4,6}$/.test(last) ? "U+" + last : "none";
  return { family, style, base_codepoint: base, is_compatibility_decomposition: decomp.trim().startsWith("<") };
}

// --- main
const texts = {};
for (const f of FILES) texts[f.name] = await load(f);

const unicode = parseUnicodeData(texts["UnicodeData.txt"]);
const blocks = parseBlocks(texts["Blocks.txt"]);
const mathProp = parseRanges(texts["DerivedCoreProperties.txt"], "Math");
const mirrors = parseBidiMirroring(texts["BidiMirroring.txt"]);
const mathClass = parseMathClass(texts["MathClassEx.txt"]);

const blockOf = (cp) => {
  for (const [a, b, name] of blocks) if (cp >= a && cp <= b) return name;
  return "none";
};
const isMath = (cp) => mathProp.some(([a, b]) => cp >= a && cp <= b);
const decomposeTo = (s) => [...s].map((c) => cpHex(c.codePointAt(0)));

const today = new Date().toISOString().slice(0, 10);
const verifiedAt = process.env.MNR_VERIFIED_AT || today;

const ucdProv = { source_id: "ucd", source_version: "17.0.0", locator: "UnicodeData.txt", method: "automatic_parser", confidence: "A", verified_at: verifiedAt };
const mcProv = { source_id: "mathclassex", source_version: "17", locator: "MathClassEx.txt", method: "automatic_parser", confidence: "A", verified_at: verifiedAt };
const mcAbsentProv = { source_id: "mathclassex", source_version: "17", locator: "MathClassEx.txt", method: "automatic_parser", confidence: "C", verified_at: verifiedAt };
const texProv = { source_id: "hand", source_version: "1", locator: "not filled yet", method: "manual_primary", confidence: "C", verified_at: verifiedAt };

const records = [];
const perBlock = new Map();
let withVariant = 0;
const styles = new Set();

for (const cp of wantedCodepoints()) {
  const u = unicode.get(cp);
  if (!u) continue; // unassigned: skip silently
  const ch = String.fromCodePoint(cp);
  const invisible = isInvisibleCategory(u.gc);
  const variant = blockOf(cp) === "Mathematical Alphanumeric Symbols" ? mathVariant(u.name, u.decomp) : null;
  if (variant) { withVariant++; styles.add(variant.style); }
  const cls = mathClass.get(cp);
  const nfc = ch.normalize("NFC");
  const nfd = ch.normalize("NFD");
  const nfkc = ch.normalize("NFKC");
  const block = blockOf(cp);
  perBlock.set(block, (perBlock.get(block) ?? 0) + 1);

  records.push({
    notation_id: idOf(cp),
    schema_version: "0.1.0",
    kind: "codepoint_sequence",
    display_label: [0x2061, 0x2062, 0x2063, 0x2064].includes(cp) ? "[invisible]" : ch,
    unicode: {
      codepoints: [cpHex(cp)],
      literal: invisible ? "none" : ch,
      visible: !invisible,
      names: [u.name],
      block,
      general_category: [u.gc],
      is_math_property: isMath(cp),
      math_variant: variant,
      variation_selector: "none",
      normalization: {
        nfc_codepoints: decomposeTo(nfc),
        nfd_codepoints: decomposeTo(nfd),
        nfkc_codepoints: decomposeTo(nfkc),
        nfkc_is_lossy: nfkc !== nfc,
      },
      bidi: {
        bidi_class: u.bidi,
        bidi_mirrored: u.mirrored === "Y",
        mirroring_glyph: mirrors.has(cp) ? cpHex(mirrors.get(cp)) : "none",
      },
    },
    structural_spec: "none",
    syntax_classes: {
      unicode_tr25_math_class: { value: cls ?? "none", provenance: cls ? mcProv : mcAbsentProv },
      tex_atom_class: { value: "none", provenance: texProv },
      construct_role: "none",
      mathml_operator_dict: null,
      use_dependent: false,
    },
    confusables: [],
    visual_metrics: null,
    field_status: {
      unicode: "verified",
      "unicode.math_variant": variant ? "verified" : "unknown",
      "syntax_classes.unicode_tr25_math_class": cls ? "verified" : "unknown",
      "syntax_classes.tex_atom_class": "unknown",
      visual_metrics: "unknown",
    },
    lifecycle: { state: "active", superseded_by: null },
    provenance: ucdProv,
  });
}

const jsonl = records.map((r) => dumps(r) + "\n").join("");
const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const out = outIndex >= 0 ? args[outIndex + 1] : args.find((a) => !a.startsWith("--"));
if (out) fs.writeFileSync(out, jsonl, "utf8");
else process.stdout.write(jsonl);

console.log(`records: ${records.length}`);
console.log(`with math_variant: ${withVariant}, styles: ${styles.size} (${[...styles].sort().join(", ")})`);
console.log("per block:");
for (const [name, n] of [...perBlock.entries()].sort((a, b) => b[1] - a[1])) console.log(`  ${n} ${name}`);
