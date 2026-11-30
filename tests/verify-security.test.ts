import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import nextConfig from "../next.config";
import {
  GET as verifyGet,
  POST as verifyPost,
} from "../src/app/api/verify/route";
import {
  GET as privateGet,
  POST as privatePost,
} from "../src/app/api/private/route";

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === ".open-next")
      continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

test("security hygiene: no committed API secrets, private keys, or client-to-server imports", () => {
  const secretPatterns = [
    /AKIA[0-9A-Z]{16}/,
    /ghp_[A-Za-z0-9]{30,}/,
    /gsk_[A-Za-z0-9]{24,}/,
    /AIza[0-9A-Za-z_-]{35}/,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  ];
  for (const dir of ["src", "scripts", "docs", "supabase"]) {
    for (const file of walkFiles(dir)) {
      const content = readFileSync(file, "utf8");
      for (const re of secretPatterns) {
        assert.equal(
          re.test(content),
          false,
          `Potential secret pattern ${re} found in ${file}`,
        );
      }
    }
  }

  for (const file of walkFiles("src/components")) {
    const content = readFileSync(file, "utf8");
    assert.equal(
      /@\/lib\/store|@\/lib\/supabase\/server|node:crypto/.test(content),
      false,
      `Server module imported from client component ${file}`,
    );
  }
});

test("code quality: all TypeScript source modules remain modular (<= 300 lines)", () => {
  for (const file of walkFiles("src")) {
    if (!/\.(ts|tsx)$/.test(file)) continue;
    const lines = readFileSync(file, "utf8").split(/\r?\n/).length;
    assert.ok(
      lines <= 300,
      `Source file ${file} exceeds 300-line ceiling (${lines} lines)`,
    );
  }
});

test("security headers: next.config enforces strict CSP, frame-ancestors, nosniff, and COOP", async () => {
  const entries = await nextConfig.headers!();
  assert.ok(entries.length >= 1);
  const map = new Map(entries[0].headers.map((h) => [h.key, h.value]));
  assert.equal(map.get("X-Frame-Options"), "DENY");
  assert.equal(map.get("X-Content-Type-Options"), "nosniff");
  assert.equal(map.get("Cross-Origin-Opener-Policy"), "same-origin");
  const csp = map.get("Content-Security-Policy") || "";
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
});

test("verify POST returns a VERIFIED verdict for a clean scan against the issued record", async () => {
  const res = await verifyPost(
    new NextRequest("http://localhost:3000/api/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text: "Software Engineer offer from Neem Labs. Fixed pay INR 10,00,000 per year. Variable pay INR 2,00,000 per year. Total CTC INR 12,00,000 per year.",
        ctc: 1200000,
        fixed: 1000000,
        variable: 200000,
        reference: "OT-DEMO-1042",
        role: "Software Engineer",
      }),
    }),
  );
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.groundTruth.verdict, "match");
  assert.equal(json.ctcMath.sumMatches, true);
  assert.equal(json.signals.length, 0);
  assert.equal(json.verdict, "VERIFIED");
  assert.ok(json.verdictReasons.some((r: string) => r.includes("match")));
  assert.equal(json.advisoryOnly, true);
});

test("verify and private route handlers enforce zero-PII and closed private mode", async () => {
  const badRef = await verifyGet(
    new NextRequest("http://localhost:3000/api/verify"),
  );
  assert.equal(badRef.status, 400);

  const badDigest = await verifyGet(
    new NextRequest("http://localhost:3000/api/verify?digest=not-hex"),
  );
  assert.equal(badDigest.status, 400);

  const found = await verifyGet(
    new NextRequest("http://localhost:3000/api/verify?reference=OT-DEMO-1042"),
  );
  assert.equal(found.status, 200);
  const payload = await found.json();
  assert.equal(payload.found, true);
  assert.equal(payload.companyName, "Neem Labs");
  assert.equal("ctc" in payload, false);

  const scanRes = await verifyPost(
    new NextRequest("http://localhost:3000/api/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text: "Pay registration fee immediately and must accept within 24 hours.",
        ctc: 1200000,
        fixed: 1000000,
        variable: 200000,
        senderEmail: "offers@gmail.com",
      }),
    }),
  );
  assert.equal(scanRes.status, 200);
  const scanJson = await scanRes.json();
  assert.equal(scanJson.ctcMath.sumMatches, true);
  assert.ok(scanJson.signals.length >= 2);
  // The deterministic verdict rides alongside the existing fields.
  assert.equal(scanJson.advisoryOnly, true);
  assert.equal(scanJson.verdict, "SUSPICIOUS");
  assert.ok(Array.isArray(scanJson.verdictReasons));
  assert.ok(scanJson.verdictReasons.length >= 1);

  const savedAuth = process.env.PRIVATE_AUTH_ENABLED;
  delete process.env.PRIVATE_AUTH_ENABLED;
  try {
    assert.equal((await privateGet()).status, 503);
    assert.equal(
      (
        await privatePost(
          new NextRequest("http://localhost:3000/api/private", {
            method: "POST",
          }),
        )
      ).status,
      503,
    );
  } finally {
    if (savedAuth !== undefined) process.env.PRIVATE_AUTH_ENABLED = savedAuth;
  }
});
