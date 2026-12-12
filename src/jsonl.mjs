import fs from "node:fs";

// Serialise a value the way the builders must write it: keys in insertion order,
// ", " between items and keys, ": " after a key, non-ASCII characters kept raw.
export function dumps(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (Array.isArray(value)) return "[" + value.map(dumps).join(", ") + "]";
  const keys = Object.keys(value);
  return "{" + keys.map((k) => JSON.stringify(k) + ": " + dumps(value[k])).join(", ") + "}";
}

export function readJsonl(path) {
  return fs
    .readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line, i) => {
      try {
        return JSON.parse(line);
      } catch (e) {
        throw new Error(`${path}:${i + 1} invalid JSON: ${e.message}`);
      }
    });
}

export function writeJsonl(path, rows) {
  fs.writeFileSync(path, rows.map((row) => dumps(row) + "\n").join(""), "utf8");
}

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
