import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { compensationText, extractEvidence } from "../src/lib/evidence";

async function main() {
  if (!process.env.GROQ_API_KEY) {
    console.error(
      "BLOCKED: set GROQ_API_KEY in .env.local or server environment, never in chat.",
    );
    process.exit(2);
  }
  const results: Record<
    string,
    Awaited<ReturnType<typeof extractEvidence>>
  > = {};
  for (const file of ["issuer-original.pdf", "candidate-copy.pdf"] as const) {
    const text = await compensationText(await readFile("fixtures/" + file));
    const evidence = await extractEvidence(text);
    console.log(JSON.stringify({ fictional: true, file, ...evidence }));
    assert.equal(evidence.source, "Live AI");
    assert.ok(evidence.quotes.length >= 1);
    results[file] = evidence;
  }
  const originalCtc = results["issuer-original.pdf"].ctc;
  const changedCtc = results["candidate-copy.pdf"].ctc;
  assert.equal(originalCtc, 1200000);
  assert.equal(changedCtc, 1800000);
  assert.equal(changedCtc! - originalCtc!, 600000);
  console.log(
    JSON.stringify({
      verified: true,
      originalCtc,
      changedCtc,
      discrepancy: changedCtc! - originalCtc!,
    }),
  );
}

void main().catch((err) => {
  console.error("AI check failed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
