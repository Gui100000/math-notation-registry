// Build the visual metrics patches by inspecting STIX Two Math.
// Usage: node tools/generate_metrics_records.mjs [--out <file>]
// Default: data/generated.metrics_patch.jsonl
import fs from "node:fs";
import crypto from "node:crypto";
import opentype from "opentype.js";
import { dumps, readJsonl } from "../src/jsonl.mjs";

const FONT_URL = "https://raw.githubusercontent.com/google/fonts/main/ofl/stixtwomath/STIXTwoMath-Regular.ttf";
const EXPECTED_SHA256 = "562551b15b836e6e01d1b7350909baf3c8c8d83260c1190fbf4544333e6936de";
const TIMEOUT_MS = 120000;

async function loadFont() {
  const res = await fetch(FONT_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${FONT_URL}`);
  return Buffer.from(await res.arrayBuffer());
}

const hexOf = (hex) => "U+" + (hex.length >= 5 ? hex : hex.padStart(4, "0"));
const readU16 = (b, o) => b.readUInt16BE(o);
const readU32 = (b, o) => b.readUInt32BE(o);

// opentype.js does not expose MATH: walk the table directory and read it by hand.
function mathOffset(buffer) {
  const numTables = readU16(buffer, 4);
  for (let i = 0; i < numTables; i++) {
    const record = 12 + i * 16;
    const tag = buffer.toString("latin1", record, record + 4);
    if (tag === "MATH") return readU32(buffer, record + 8);
  }
  return null;
}

function readCoverage(buffer, base) {
  const set = new Set();
  if (!base) return set;
  const format = readU16(buffer, base);
  const count = readU16(buffer, base + 2);
  if (format === 1) {
    for (let i = 0; i < count; i++) set.add(readU16(buffer, base + 4 + i * 2));
  } else if (format === 2) {
    for (let i = 0; i < count; i++) {
      const rec = base + 4 + i * 6;
      const start = readU16(buffer, rec);
      const end = readU16(buffer, rec + 2);
      for (let g = start; g <= end; g++) set.add(g);
    }
  } else {
    throw new Error(`unknown coverage format ${format}`);
  }
  return set;
}

function mathVariantGlyphs(buffer) {
  const m = mathOffset(buffer);
  if (m === null) return null;
  const variants = m + readU16(buffer, m + 8);
  const vert = variants + readU16(buffer, variants + 2);
  const horiz = variants + readU16(buffer, variants + 4);
  const set = new Set();
  for (const g of readCoverage(buffer, vert)) set.add(g);
  for (const g of readCoverage(buffer, horiz)) set.add(g);
  return set;
}

function nameOf(font, field) {
  for (const platform of ["windows", "macintosh", "unicode"]) {
    const value = font.names?.[platform]?.[field]?.en;
    if (value) return value;
  }
  return null;
}

// --- main
const notations = readJsonl("data/core/notations.jsonl");
const buffer = await loadFont();
const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
console.log(`font sha256: ${sha256}`);
if (sha256 !== EXPECTED_SHA256) {
  console.error("FAIL the font has a new sha256: Google Fonts may have published a new version.");
  console.error(`expected ${EXPECTED_SHA256}, got ${sha256}`);
  process.exit(1);
}

const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
const font = opentype.parse(arrayBuffer);
const unitsPerEm = font.unitsPerEm;
const fontName = nameOf(font, "fontFamily");
const fontVersion = nameOf(font, "version");
if (!fontName || !fontVersion) {
  console.error("FAIL the font has no family name or version");
  process.exit(1);
}
const variantGlyphs = mathVariantGlyphs(buffer);

const today = process.env.MNR_VERIFIED_AT || new Date().toISOString().slice(0, 10);
const patches = [];
let present = 0;
let absent = 0;
let withVariants = 0;
const absentCodepoints = [];

for (const notation of notations) {
  const u = notation.unicode;
  if (!u || u === "none" || !Array.isArray(u.codepoints) || !u.codepoints.length) continue;
  const cp = u.codepoints[0];
  const glyph = font.charToGlyph(String.fromCodePoint(parseInt(cp.slice(2), 16)));
  const glyphPresent = glyph.index !== 0;
  if (glyphPresent) present++;
  else {
    absent++;
    absentCodepoints.push(cp);
  }

  let bbox = null;
  if (glyphPresent) {
    const b = glyph.getBoundingBox();
    bbox = { x_min: b.x1, y_min: b.y1, x_max: b.x2, y_max: b.y2, advance_width: glyph.advanceWidth };
  }
  let hasMathVariants = null;
  if (variantGlyphs) {
    hasMathVariants = glyphPresent && variantGlyphs.has(glyph.index);
    if (hasMathVariants) withVariants++;
  }

  patches.push({
    notation_id: notation.notation_id,
    visual_metrics: [
      {
        font_name: fontName,
        font_version: fontVersion,
        font_sha256: sha256,
        units_per_em: unitsPerEm,
        glyph_present: glyphPresent,
        bbox,
        has_math_variants: hasMathVariants,
        provenance: {
          source_id: "stix_two_math",
          source_version: fontVersion,
          locator: `glyph for ${hexOf(cp.slice(2))} (glyph id ${glyph.index}), MATH table coverage`,
          method: "font_inspection",
          confidence: "A",
          verified_at: today,
        },
      },
    ],
    field_status: { visual_metrics: "verified" },
  });
}

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const out = outIndex >= 0 ? args[outIndex + 1] : "data/generated.metrics_patch.jsonl";
fs.writeFileSync(out, patches.map((r) => dumps(r) + "\n").join(""), "utf8");

console.log(`font: ${fontName}, ${fontVersion}, units per em ${unitsPerEm}`);
console.log(`MATH table: ${variantGlyphs ? `${variantGlyphs.size} glyphs in the variant coverages` : "missing"}`);
console.log(`cards: ${patches.length}`);
console.log(`glyph present: ${present}, absent: ${absent}`);
console.log(`with math variants: ${withVariants}`);
console.log(`absent codepoints: ${absentCodepoints.join(", ")}`);

const expected = { cards: 2171, present: 2131, absent: 40, variants: 97 };
const got = { cards: patches.length, present, absent, variants: withVariants };
const wrong = Object.keys(expected).filter((k) => expected[k] !== got[k]);
if (wrong.length) {
  for (const k of wrong) console.error(`FAIL ${k}: expected ${expected[k]}, got ${got[k]}`);
  process.exit(1);
}
