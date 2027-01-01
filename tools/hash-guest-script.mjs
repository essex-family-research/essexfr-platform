#!/usr/bin/env node
/**
 * Recompute GUEST_SCRIPT_HASH (base64 SHA-256 of the exact GUEST_SCRIPT
 * output) and rewrite the single pinned line in src/community/guest-script.ts.
 *
 * Usage:
 *   node tools/hash-guest-script.mjs
 *
 * Run after editing any file in src/community/script/*.ts or the
 * src/community/guest-script.ts manifest (tasks.md: "After changing any
 * script module, run node tools/hash-guest-script.mjs and commit the updated
 * hash"). The tool is idempotent: it prints "already up to date" and writes
 * nothing when the hash matches. No dependencies; resolves paths relative to
 * this file so it works from any working directory.
 */

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..");
const manifestPath = resolve(repoRoot, "src/community/guest-script.ts");
const source = readFileSync(manifestPath, "utf8");

// Collect the manifest's plain-string module imports in order.
const imports = [];
const importPattern = /^import\s*\{\s*(\w+)\s*\}\s*from\s*"([^"]+)";\s*$/gm;
let match;
while ((match = importPattern.exec(source)) !== null) {
  imports.push({ name: match[1], spec: match[2] });
}
if (imports.length === 0) {
  throw new Error("hash-guest-script: no module imports found in " + manifestPath);
}

// Extract each module's exported plain-string template body. Script modules
// are guaranteed backtick-free inside their template (hygiene rule).
const values = new Map();
for (const { name, spec } of imports) {
  const modulePath = resolve(dirname(manifestPath), spec + ".ts");
  const moduleSource = readFileSync(modulePath, "utf8");
  const marker = "export const " + name + " = `";
  const start = moduleSource.indexOf(marker);
  if (start === -1) {
    throw new Error("hash-guest-script: missing export " + name + " in " + modulePath);
  }
  const bodyStart = start + marker.length;
  const bodyEnd = moduleSource.indexOf("`;", bodyStart);
  if (bodyEnd === -1) {
    throw new Error("hash-guest-script: unterminated template export " + name + " in " + modulePath);
  }
  values.set(name, moduleSource.slice(bodyStart, bodyEnd));
}

// Evaluate the manifest itself (strip imports, expose the same variables) so
// concatenation order/joining stays owned by guest-script.ts.
const manifestBody =
  source
    .split("\n")
    .filter((line) => !/^import\s/.test(line))
    .join("\n")
    .replace(/^export const /gm, "const ") + "\nreturn GUEST_SCRIPT;\n";
const names = imports.map((entry) => entry.name);
const guestScript = new Function(...names, manifestBody)(...names.map((name) => values.get(name)));
if (typeof guestScript !== "string" || guestScript.length === 0) {
  throw new Error("hash-guest-script: GUEST_SCRIPT manifest did not produce a string");
}

const hash = createHash("sha256").update(guestScript, "utf8").digest("base64");
const hashLinePattern = /^export const GUEST_SCRIPT_HASH = "[^"]*";$/m;
if (!hashLinePattern.test(source)) {
  throw new Error("hash-guest-script: GUEST_SCRIPT_HASH line not found in " + manifestPath);
}
const next = source.replace(hashLinePattern, 'export const GUEST_SCRIPT_HASH = "' + hash + '";');
if (next === source) {
  process.stdout.write("GUEST_SCRIPT_HASH already up to date: " + hash + "\n");
} else {
  writeFileSync(manifestPath, next, "utf8");
  process.stdout.write("GUEST_SCRIPT_HASH updated: " + hash + "\n");
}
