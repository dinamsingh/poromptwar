import { readFile } from "node:fs/promises";
import { compensationText, extractEvidence } from "../src/lib/evidence";
async function main() {
  if (!process.env.OPENAI_API_KEY && !process.env.GROQ_API_KEY) {
    console.error(
      "BLOCKED: set OPENAI_API_KEY or GROQ_API_KEY in .env.local or server environment, never in chat.",
    );
    process.exit(2);
  }
  for (const file of ["issuer-original.pdf", "candidate-copy.pdf"]) {
    const text = await compensationText(await readFile("fixtures/" + file));
    const evidence = await extractEvidence(text);
    console.log(JSON.stringify({ fictional: true, file, ...evidence }));
    if (evidence.source !== "Live AI") process.exitCode = 1;
  }
}
void main().catch(() => {
  console.error("AI check failed; inspect provider configuration.");
  process.exitCode = 1;
});
