// Build the visual metrics patches by inspecting STIX Two Math and two fallbacks.
// Usage: node tools/generate_metrics_records.mjs [--out <file>]
// Default: data/generated.metrics_patch.jsonl
import fs from "node:fs";
import crypto from "node:crypto";
import opentype from "opentype.js";
import { dumps, readJsonl } from "../src/jsonl.mjs";

const TIMEOUT_MS = 120000;

// The fallbacks are used only for the cards where STIX has no glyph.
const FONTS = [
  {
    key: "stix",
    url: "https://raw.githubusercontent.com/google/fonts/main/ofl/stixtwomath/STIXTwoMath-Regular.ttf",
    sha256: "562551b15b836e6e01d1b7350909baf3c8c8d83260c1190fbf4544333e6936de",
    sourceId: "stix_two_math",
    family: "STIX Two Math",
    version: "Version 2.12 b168a",
    fallback: false,
  },
  {
    key: "noto_sans_math",
    url: "https://raw.githubusercontent.com/google/fonts/main/ofl/notosansmath/NotoSansMath-Regular.ttf",
    sha256: "3f495fe933c06786e4d5f6d86b8ee70b6753a68ee3b9d87528726de0f6e2c47d",
    sourceId: "noto_sans_math",
    family: "Noto Sans Math",
    version: "Version 3.000; ttfautohint (v1.8.4.7-5d5b)",
    fallback: true,
  },
  {
    // The variable file: opentype.js reads it at the default coordinates.
    key: "noto_sans",
    url: "https://raw.githubusercontent.com/google/fonts/main/ofl/notosans/NotoSans%5Bwdth%2Cwght%5D.ttf",
    sha256: "bfb7bb691513f12e734dc346c03a03f784912432d7e3fa8e56efcf906fe86b3d",
    sourceId: "noto_sans",
    family: "Noto Sans",
    version: "Version 2.015",
    fallback: true,
  },
];

async function loadFont(font) {
  const res = await fetch(font.url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${font.url}`);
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

function bboxOf(glyph) {
  const b = glyph.getBoundingBox();
  return { x_min: b.x1, y_min: b.y1, x_max: b.x2, y_max: b.y2, advance_width: glyph.advanceWidth };
}

// --- main
const notations = readJsonl("data/core/notations.jsonl");
const today = process.env.MNR_VERIFIED_AT || new Date().toISOString().slice(0, 10);

const loaded = [];
for (const font of FONTS) {
  const buffer = await loadFont(font);
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  console.log(`${font.family} sha256: ${sha256}`);
  if (sha256 !== font.sha256) {
    console.error(`FAIL ${font.family} has a new sha256: Google Fonts may have published a new version.`);
    console.error(`expected ${font.sha256}, got ${sha256}`);
    process.exit(1);
  }
  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  const otFont = opentype.parse(arrayBuffer);
  const unitsPerEm = otFont.unitsPerEm;
  const family = nameOf(otFont, "fontFamily");
  const version = nameOf(otFont, "version");
  if (!family || !version || unitsPerEm !== 1000) {
    console.error(`FAIL ${font.family}: name ${family}, version ${version}, units per em ${unitsPerEm}`);
    process.exit(1);
  }
  loaded.push({ ...font, sha256, unitsPerEm, family, version, font: otFont, variantGlyphs: mathVariantGlyphs(buffer) });
}
const stix = loaded[0];
const fallbacks = loaded.slice(1);

const patches = [];
const entryCount = new Map();
let stixPresent = 0;
let stixAbsent = 0;
let stixVariants = 0;
let noGlyphAnywhere = 0;

for (const notation of notations) {
  const u = notation.unicode;
  if (!u || u === "none" || !Array.isArray(u.codepoints) || !u.codepoints.length) continue;
  const cp = u.codepoints[0];
  const code = parseInt(cp.slice(2), 16);

  const glyph = stix.font.charToGlyph(String.fromCodePoint(code));
  const present = glyph.index !== 0;
  if (present) stixPresent++;
  else stixAbsent++;

  let hasMathVariants = null;
  if (stix.variantGlyphs) {
    hasMathVariants = present && stix.variantGlyphs.has(glyph.index);
    if (hasMathVariants) stixVariants++;
  }

  const entries = [
    {
      font_name: stix.family,
      font_version: stix.version,
      font_sha256: stix.sha256,
      units_per_em: stix.unitsPerEm,
      glyph_present: present,
      bbox: present ? bboxOf(glyph) : null,
      has_math_variants: hasMathVariants,
      provenance: {
        source_id: stix.sourceId,
        source_version: stix.version,
        locator: `glyph for ${hexOf(cp.slice(2))} (glyph id ${glyph.index}), MATH table coverage`,
        method: "font_inspection",
        confidence: "A",
        verified_at: today,
      },
    },
  ];

  if (!present) {
    for (const font of fallbacks) {
      const fallbackGlyph = font.font.charToGlyph(String.fromCodePoint(code));
      if (fallbackGlyph.index === 0) continue;
      entries.push({
        font_name: font.family,
        font_version: font.version,
        font_sha256: font.sha256,
        units_per_em: font.unitsPerEm,
        glyph_present: true,
        bbox: bboxOf(fallbackGlyph),
        has_math_variants: null,
        provenance: {
          source_id: font.sourceId,
          source_version: font.version,
          locator: `glyph for ${hexOf(cp.slice(2))} (glyph id ${fallbackGlyph.index})`,
          method: "font_inspection",
          confidence: "A",
          verified_at: today,
        },
      });
    }
  }
  if (entries.every((e) => e.glyph_present === false)) noGlyphAnywhere++;
  entryCount.set(notation.notation_id, entries.length);

  patches.push({
    notation_id: notation.notation_id,
    visual_metrics: entries,
    field_status: { visual_metrics: "verified" },
  });
}

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const out = outIndex >= 0 ? args[outIndex + 1] : "data/generated.metrics_patch.jsonl";
fs.writeFileSync(out, patches.map((r) => dumps(r) + "\n").join(""), "utf8");

const totalEntries = patches.reduce((a, p) => a + p.visual_metrics.length, 0);
const byFont = (family) => patches.reduce((a, p) => a + p.visual_metrics.filter((e) => e.font_name === family).length, 0);
const twoEntries = [...entryCount.values()].filter((n) => n === 2).length;
const maxEntries = Math.max(...entryCount.values());

console.log(`cards: ${patches.length}`);
console.log(`entries: ${totalEntries} (${patches.length - twoEntries} with one, ${twoEntries} with two, max ${maxEntries})`);
console.log(`STIX Two Math: ${byFont("STIX Two Math")} (${stixPresent} with a glyph, ${stixAbsent} without, ${stixVariants} with math variants)`);
console.log(`Noto Sans Math: ${byFont("Noto Sans Math")}`);
console.log(`Noto Sans: ${byFont("Noto Sans")}`);
console.log(`cards with no glyph at all: ${noGlyphAnywhere}`);

// Two control measurements: the parser must read the right files.
const expectedBbox = (id, family, bbox, advance) => {
  const entry = patches.find((p) => p.notation_id === id)?.visual_metrics.find((e) => e.font_name === family);
  const b = entry?.bbox;
  if (!b || b.x_min !== bbox[0] || b.y_min !== bbox[1] || b.x_max !== bbox[2] || b.y_max !== bbox[3] || b.advance_width !== advance) {
    console.error(`FAIL ${id} in ${family}: bbox ${JSON.stringify(b)}, expected ${bbox.join(", ")} with advance ${advance}`);
    process.exit(1);
  }
};
expectedBbox("not:ucp:U0370", "Noto Sans", [97, 0, 398, 714], 443);
expectedBbox("not:ucp:U21EB", "Noto Sans Math", [51, -117, 611, 683], 662);

const expected = { cards: 2192, entries: 2232, two: 40, max: 2, stix: 2152, absent: 40, variants: 106, notoMath: 12, notoSans: 28, uncovered: 0 };
const got = {
  cards: patches.length,
  entries: totalEntries,
  two: twoEntries,
  max: maxEntries,
  stix: stixPresent,
  absent: stixAbsent,
  variants: stixVariants,
  notoMath: byFont("Noto Sans Math"),
  notoSans: byFont("Noto Sans"),
  uncovered: noGlyphAnywhere,
};
const wrong = Object.keys(expected).filter((k) => expected[k] !== got[k]);
if (wrong.length) {
  for (const k of wrong) console.error(`FAIL ${k}: expected ${expected[k]}, got ${got[k]}`);
  process.exit(1);
}
