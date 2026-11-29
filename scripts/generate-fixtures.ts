import { readFileSync, writeFileSync } from "node:fs";
const files = ["issuer-original.pdf", "candidate-copy.pdf"] as const;
const samples = Object.fromEntries(
  files.map((file) => [
    file,
    readFileSync("fixtures/" + file).toString("base64"),
  ]),
);
writeFileSync(
  "src/lib/fixtures.generated.ts",
  `// Generated from the bundled fictional PDFs. Do not place genuine documents here.\nconst samples = ${JSON.stringify(samples, null, 2)} as const;\nexport type SampleFile=keyof typeof samples;\nexport function fixtureBytes(file:SampleFile){return Buffer.from(samples[file],"base64");}\n`,
);
