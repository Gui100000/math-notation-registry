// Build the TeX atom class patches and the LaTeX representations from the
// unicode-math table and unimathsymbols.txt.
// Usage: node tools/generate_latex_records.mjs [--patch <file>] [--reps <file>]
// Defaults: data/generated.latex_patch.jsonl and data/generated.latex_reps.jsonl.
import fs from "node:fs";
import { dumps } from "../src/jsonl.mjs";

const UCD = "https://www.unicode.org/Public/17.0.0/ucd/";
const UCD_LATEST = "https://www.unicode.org/Public/UCD/latest/ucd/";
const UMT_URL = "https://raw.githubusercontent.com/latex3/unicode-math/main/unicode-math-table.tex";
const UMS_URL = "https://raw.githubusercontent.com/kawabata/math-symbols/master/unimathsymbols.txt";

const UMT_VERSION = "unicode-math 0.8r (CTAN 2023-08-13)";
const UMS_VERSION = "unimathsymbols.txt rev. 2011-11-08";
const TIMEOUT_MS = 60000;

const FILES = [
  { name: "unicode-math-table.tex", urls: [UMT_URL] },
  { name: "unimathsymbols.txt", urls: [UMS_URL] },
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
const repSuffix = (cp) => cp.toString(16).toLowerCase().padStart(cp < 0x10000 ? 4 : 5, "0");

const CLASS_MAP = {
  mathord: "mathord",
  mathop: "mathop",
  mathbin: "mathbin",
  mathrel: "mathrel",
  mathopen: "mathopen",
  mathclose: "mathclose",
  mathpunct: "mathpunct",
  mathinner: "mathinner",
  mathalpha: "mathord",
  mathfence: "none",
};

function parseUnicodeMathTable(text) {
  const map = new Map();
  const lines = text.split("\n");
  const re = /^\\UnicodeMathSymbol\{"([0-9A-Fa-f]+)\}\{([^}]*)\}\{([^}]*)\}\{(.*)\}%\s*$/;
  for (let i = 0; i < lines.length; i++) {
    const m = re.exec(lines[i].trim());
    if (!m) continue;
    const cp = parseInt(m[1], 16);
    // A few codepoints sit on two rows (U+221A as \sqrt then \surd,
    // U+2243 and U+2244 twice): the last row wins.
    const rawClass = m[3].trim().replace(/^\\/, "");
    map.set(cp, {
      command: m[2].trim(),
      atom_class: CLASS_MAP[rawClass] ?? "none",
      description: m[4].trim(),
      line: i + 1,
    });
  }
  return map;
}

function parseUnimathSymbols(text) {
  const map = new Map();
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw || raw.startsWith("#")) continue;
    const f = raw.split("^");
    if (f.length < 4) continue;
    const cp = parseInt(f[0], 16);
    if (Number.isNaN(cp)) continue;
    const command = (f[2] ?? "").trim();
    if (!command.startsWith("\\")) continue; // field 3 holds a plain character for letters
    if (map.has(cp)) continue; // first command in file order wins
    map.set(cp, { command, line: i + 1 });
  }
  return map;
}

function parseAssigned(text) {
  const set = new Set();
  for (const line of text.split("\n")) {
    if (!line) continue;
    set.add(parseInt(line.split(";")[0], 16));
  }
  return set;
}

// --- main
const texts = {};
for (const f of FILES) texts[f.name] = await load(f);

const assigned = parseAssigned(texts["UnicodeData.txt"]);
const table = parseUnicodeMathTable(texts["unicode-math-table.tex"]);
const unimath = parseUnimathSymbols(texts["unimathsymbols.txt"]);

const codepoints = wantedCodepoints().filter((cp) => assigned.has(cp));
const today = process.env.MNR_VERIFIED_AT || new Date().toISOString().slice(0, 10);

function provenance(sourceId, version, locator) {
  return {
    source_id: sourceId,
    source_version: version,
    locator,
    method: "automatic_parser",
    confidence: "B",
    verified_at: today,
  };
}

const patches = [];
const reps = [];
const classCount = new Map();
let classicCount = 0;
let noCommand = 0;

for (const cp of codepoints) {
  const hex = repSuffix(cp);
  const notationId = idOf(cp);
  const row = table.get(cp);
  const alt = unimath.get(cp);

  if (row) {
    patches.push({
      notation_id: notationId,
      tex_atom_class: {
        value: row.atom_class,
        provenance: provenance("unicode_math_table", UMT_VERSION, `unicode-math-table.tex line ${row.line}, atom class ${row.atom_class}`),
      },
      field_status: { "syntax_classes.tex_atom_class": "verified" },
    });
    classCount.set(row.atom_class, (classCount.get(row.atom_class) ?? 0) + 1);

    reps.push({
      rep_id: `rep:latex.ucp.${hex}`,
      schema_version: "0.1.0",
      notation_id: notationId,
      system: "latex",
      engine: "lualatex",
      markup: row.command,
      packages: ["unicode-math"],
      test_environment: null,
      test_result: "untested",
      provenance: provenance("unicode_math_table", UMT_VERSION, `unicode-math-table.tex line ${row.line}, field 2`),
    });
  }

  if (alt) {
    classicCount++;
    reps.push({
      rep_id: `rep:latex.ucp.${hex}.classic`,
      schema_version: "0.1.0",
      notation_id: notationId,
      system: "latex",
      engine: "lualatex",
      markup: alt.command,
      packages: [],
      test_environment: null,
      test_result: "untested",
      provenance: provenance("unimathsymbols", UMS_VERSION, `unimathsymbols.txt line ${alt.line}, field 3`),
    });
  }

  if (!row && !alt) noCommand++;
}

const args = process.argv.slice(2);
const argOf = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : fallback;
};
const patchPath = argOf("--patch", "data/generated.latex_patch.jsonl");
const repsPath = argOf("--reps", "data/generated.latex_reps.jsonl");

fs.writeFileSync(patchPath, patches.map((r) => dumps(r) + "\n").join(""), "utf8");
fs.writeFileSync(repsPath, reps.map((r) => dumps(r) + "\n").join(""), "utf8");

const distribution = ["mathord", "mathrel", "mathbin", "mathop", "mathopen", "mathclose", "none"]
  .map((k) => `${k} ${classCount.get(k) ?? 0}`)
  .join(", ");
console.log(`codepoints: ${codepoints.length}`);
console.log(`patches: ${patches.length} (${distribution})`);
console.log(`representations: ${reps.length}, classic: ${classicCount}`);
console.log(`codepoints without a command: ${noCommand}`);

const expected = { codepoints: 2190, patches: 2076, mathord: 1254, mathrel: 541, mathbin: 162, mathop: 60, mathopen: 28, mathclose: 26, none: 2, reps: 3369, classic: 1293, noCommand: 101 };
const got = {
  codepoints: codepoints.length,
  patches: patches.length,
  mathord: classCount.get("mathord") ?? 0,
  mathrel: classCount.get("mathrel") ?? 0,
  mathbin: classCount.get("mathbin") ?? 0,
  mathop: classCount.get("mathop") ?? 0,
  mathopen: classCount.get("mathopen") ?? 0,
  mathclose: classCount.get("mathclose") ?? 0,
  none: classCount.get("none") ?? 0,
  reps: reps.length,
  classic: classicCount,
  noCommand,
};
const wrong = Object.keys(expected).filter((k) => expected[k] !== got[k]);
if (wrong.length) {
  for (const k of wrong) console.error(`FAIL ${k}: expected ${expected[k]}, got ${got[k]}`);
  process.exit(1);
}
