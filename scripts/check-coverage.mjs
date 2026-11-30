// Enforces the unit-coverage gate: lines >= 90, branches >= 85.
// Runs the coverage suite, parses Node's printed "all files" summary row,
// and exits non-zero when the gate fails or the summary cannot be found.
// Thresholds match the documented bar in docs/CODE_QUALITY.md.
import { spawnSync } from "node:child_process";

const LINES_MIN = 90;
const BRANCHES_MIN = 85;

const run = spawnSync(
  process.platform === "win32" ? "npm.cmd" : "npm",
  ["run", "test:coverage"],
  {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    shell: process.platform === "win32",
  },
);
const output = `${run.stdout || ""}\n${run.stderr || ""}`;

if (run.status !== 0) {
  console.error("Coverage run failed (exit code %d).", run.status);
  console.error(output.slice(-4000));
  process.exit(1);
}

const match = output.match(
  /all files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/,
);
if (!match) {
  console.error("Could not find the 'all files' coverage summary row.");
  console.error(output.slice(-4000));
  process.exit(1);
}

const lines = Number(match[1]);
const branches = Number(match[2]);
const funcs = Number(match[3]);
console.log(
  `Coverage: lines ${lines}% (min ${LINES_MIN}), branches ${branches}% (min ${BRANCHES_MIN}), functions ${funcs}%.`,
);
const failures = [];
if (lines < LINES_MIN) failures.push(`lines ${lines}% < ${LINES_MIN}%`);
if (branches < BRANCHES_MIN)
  failures.push(`branches ${branches}% < ${BRANCHES_MIN}%`);
if (failures.length > 0) {
  console.error(`Coverage gate FAILED: ${failures.join("; ")}.`);
  process.exit(1);
}
console.log("Coverage gate passed.");
