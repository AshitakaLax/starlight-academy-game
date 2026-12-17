#!/usr/bin/env node
/**
 * Syntax-check every JavaScript file in the project with `node --check`.
 *
 * It finds the files itself, so a new module or test is checked without
 * editing package.json. Folders that hold generated or installed code are
 * skipped. Exits non-zero, naming each file, if any file fails to parse.
 */
import { spawn } from "node:child_process";
import { readdir } from "node:fs/promises";
import { availableParallelism } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SEARCHED_FOLDERS = ["src", "tests", "build", "scripts"];
const SKIPPED_FOLDERS = new Set(["node_modules", "dist", "release", ".git"]);
const EXTENSIONS = new Set([".js", ".mjs", ".cjs"]);

async function listScripts(folder) {
  let entries;
  try {
    entries = await readdir(folder, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_FOLDERS.has(entry.name)) files.push(...await listScripts(fullPath));
    } else if (entry.isFile() && EXTENSIONS.has(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }
  return files;
}

function checkFile(file) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ["--check", file], { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("close", (code) => resolve({ file, ok: code === 0, stderr }));
  });
}

async function checkAll(files) {
  const results = [];
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(8, availableParallelism())) }, async () => {
    while (next < files.length) {
      const file = files[next];
      next += 1;
      results.push(await checkFile(file));
    }
  });
  await Promise.all(workers);
  return results;
}

const files = (await Promise.all(SEARCHED_FOLDERS.map((folder) => listScripts(path.join(projectRoot, folder)))))
  .flat()
  .sort();
const failures = (await checkAll(files)).filter((result) => !result.ok)
  .sort((left, right) => left.file.localeCompare(right.file));

for (const failure of failures) {
  console.error("✗ " + path.relative(projectRoot, failure.file));
  console.error(failure.stderr.trim());
}
if (failures.length > 0) {
  console.error(failures.length + " of " + files.length + " files failed the syntax check.");
  process.exitCode = 1;
} else {
  console.log("Syntax-checked " + files.length + " JavaScript files.");
}
