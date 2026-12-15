// Build the MathML operator dictionary patches from Appendix C of MathML 3.
// Usage: node tools/generate_mathml_records.mjs [--out <file>]
// Default: data/generated.mathml_patch.jsonl
import fs from "node:fs";
import { dumps } from "../src/jsonl.mjs";

const APPENDIX_C = "https://www.w3.org/TR/mathml3/appendixc.html";
const UCD = "https://www.unicode.org/Public/17.0.0/ucd/";
const UCD_LATEST = "https://www.unicode.org/Public/UCD/latest/ucd/";
const APPENDIX_VERSION = "MathML 3, 2nd Edition, W3C Recommendation 2014-04-10, Appendix C";
const TIMEOUT_MS = 60000;

const FILES = [
  { name: "appendixc.html", urls: [APPENDIX_C] },
  { name: "UnicodeData.txt", urls: [UCD + "UnicodeData.txt", UCD_LATEST + "UnicodeData.txt"] },
];

async function load(file) {
  for (let i = 0; i < file.urls.length; i++) {
    const url = file.urls[i];
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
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

// The same codepoint list as tools/generate_codepoint_records.mjs.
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

const hexOf = (cp) => cp.toString(16).toUpperCase().padStart(cp < 0x10000 ? 4 : 5, "0");
const idOf = (cp) => "not:ucp:U" + hexOf(cp);
const cpOf = (hex) => "U+" + hex;

const KEPT_PROPERTIES = new Set([
  "stretchy", "symmetric", "largeop", "movablelimits", "fence", "separator",
  "accent", "accentunder", "maxsize", "minsize",
]);
const FORM_ORDER = { prefix: 0, infix: 1, postfix: 2 };

const cellText = (s) =>
  s.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").trim();

function parseAssigned(text) {
  const set = new Set();
  for (const line of text.split("\n")) {
    if (!line) continue;
    set.add(parseInt(line.split(";")[0], 16));
  }
  return set;
}

function parseEntriesTable(html) {
  const anchor = html.indexOf('name="oper-dict.entries-table"');
  if (anchor < 0) throw new Error("C.4 anchor not found in appendixc.html");
  const headEnd = html.indexOf("</thead>", anchor);
  if (headEnd < 0) throw new Error("C.4 table header not found in appendixc.html");
  const body = html.slice(headEnd);

  const rows = [];
  for (const m of body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const ths = [...m[1].matchAll(/<th([^>]*)>([\s\S]*?)<\/th>/g)];
    const tds = [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)];
    if (ths.length !== 4 || tds.length !== 4) {
      throw new Error(`C.4 row with ${ths.length} header cells and ${tds.length} data cells`);
    }
    const abbr = /abbr="(\d+)"/.exec(ths[0][1]);
    if (!abbr) throw new Error(`C.4 row without a decimal abbr: ${m[1].slice(0, 80)}`);
    rows.push({
      cp: Number(abbr[1]),
      name: cellText(ths[2][2]),
      form: cellText(ths[3][2]),
      priority: Number(cellText(tds[0][1])),
      lspace: Number(cellText(tds[1][1])),
      rspace: Number(cellText(tds[2][1])),
      properties: cellText(tds[3][1]),
    });
  }
  return rows;
}

// --- main
const texts = {};
for (const f of FILES) texts[f.name] = await load(f);

const assigned = parseAssigned(texts["UnicodeData.txt"]);
const codepoints = wantedCodepoints().filter((cp) => assigned.has(cp));
const wanted = new Set(codepoints);
const entries = parseEntriesTable(texts["appendixc.html"]);

const today = process.env.MNR_VERIFIED_AT || new Date().toISOString().slice(0, 10);
const provenance = (locator) => ({
  source_id: "mathml3_appendix_c",
  source_version: APPENDIX_VERSION,
  locator,
  method: "automatic_parser",
  confidence: "B",
  verified_at: today,
});

// lspace and rspace are indices of named spaces (C.3), each n/18 em.
const toEm = (n) => Math.round((n / 18) * 10000) / 10000;

const perCodepoint = new Map();
const formCount = new Map();
const propertyCount = new Map();
const discarded = new Map();

for (const row of entries) {
  if (!wanted.has(row.cp)) continue;
  if (!(row.form in FORM_ORDER)) throw new Error(`unknown form "${row.form}" for U+${hexOf(row.cp)}`);

  const kept = [];
  for (const raw of row.properties.split(",").map((s) => s.trim()).filter(Boolean)) {
    const name = raw.split("=")[0].trim();
    if (!KEPT_PROPERTIES.has(name)) {
      discarded.set(name, (discarded.get(name) ?? 0) + 1);
      continue;
    }
    if (!kept.includes(name)) kept.push(name);
  }
  for (const p of kept) propertyCount.set(p, (propertyCount.get(p) ?? 0) + 1);

  if (!perCodepoint.has(row.cp)) perCodepoint.set(row.cp, []);
  perCodepoint.get(row.cp).push({ row, properties: kept });
  formCount.set(row.form, (formCount.get(row.form) ?? 0) + 1);
}

const patches = [];
for (const cp of [...perCodepoint.keys()].sort((a, b) => a - b)) {
  const forms = perCodepoint
    .get(cp)
    .sort((a, b) => FORM_ORDER[a.row.form] - FORM_ORDER[b.row.form] || a.row.priority - b.row.priority);
  patches.push({
    notation_id: idOf(cp),
    mathml_operator_dict: forms.map(({ row, properties }) => ({
      form: row.form,
      lspace_em: toEm(row.lspace),
      rspace_em: toEm(row.rspace),
      properties,
      provenance: provenance(
        `Appendix C.4, row ${cpOf(hexOf(cp))}, form ${row.form}, priority ${row.priority}`
      ),
    })),
    field_status: { "syntax_classes.mathml_operator_dict": "verified" },
  });
}

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const out = outIndex >= 0 ? args[outIndex + 1] : "data/generated.mathml_patch.jsonl";
fs.writeFileSync(out, patches.map((r) => dumps(r) + "\n").join(""), "utf8");

const totalEntries = [...formCount.values()].reduce((a, b) => a + b, 0);
console.log(`codepoints: ${codepoints.length}`);
console.log(`cards with a dictionary: ${patches.length}`);
console.log(`form entries: ${totalEntries} (infix ${formCount.get("infix") ?? 0}, prefix ${formCount.get("prefix") ?? 0}, postfix ${formCount.get("postfix") ?? 0})`);
console.log(`properties: ${[...KEPT_PROPERTIES].map((p) => `${propertyCount.get(p) ?? 0} ${p}`).join(", ")}`);
console.log(`cards without a dictionary: ${codepoints.length - patches.length}`);
console.log(`discarded properties: ${[...discarded].map(([k, n]) => `${k} (${n})`).join(", ") || "none"}`);

// The spaces of U+2260 must come out as 5/18 em, not as 5.
const notEqual = patches.find((p) => p.notation_id === idOf(0x2260));
if (!notEqual || notEqual.mathml_operator_dict[0]?.lspace_em !== 0.2778 || notEqual.mathml_operator_dict[0]?.rspace_em !== 0.2778) {
  console.error("FAIL U+2260: expected lspace_em 0.2778 and rspace_em 0.2778");
  process.exit(1);
}

const expected = { codepoints: 2190, patches: 933, entries: 985, infix: 851, prefix: 93, postfix: 41, stretchy: 185, accent: 142, symmetric: 102, largeop: 47, fence: 57, movablelimits: 25, separator: 3, without: 1257, discarded: 3 };
const got = {
  codepoints: codepoints.length,
  patches: patches.length,
  entries: totalEntries,
  infix: formCount.get("infix") ?? 0,
  prefix: formCount.get("prefix") ?? 0,
  postfix: formCount.get("postfix") ?? 0,
  stretchy: propertyCount.get("stretchy") ?? 0,
  accent: propertyCount.get("accent") ?? 0,
  symmetric: propertyCount.get("symmetric") ?? 0,
  largeop: propertyCount.get("largeop") ?? 0,
  fence: propertyCount.get("fence") ?? 0,
  movablelimits: propertyCount.get("movablelimits") ?? 0,
  separator: propertyCount.get("separator") ?? 0,
  without: codepoints.length - patches.length,
  discarded: [...discarded.values()].reduce((a, b) => a + b, 0),
};
const wrong = Object.keys(expected).filter((k) => expected[k] !== got[k]);
if (wrong.length) {
  for (const k of wrong) console.error(`FAIL ${k}: expected ${expected[k]}, got ${got[k]}`);
  process.exit(1);
}
