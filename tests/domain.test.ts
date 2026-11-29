import { fixtureBytes } from "../src/lib/fixtures.generated";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  seed,
  upload,
  grant,
  requestAccess,
  disclosure,
  revoke,
  decide,
  appeal,
  report,
  lifecycle,
  view,
  analytics,
  ORIGINAL_HASH,
  CHANGED_HASH,
} from "../src/lib/domain";
import {
  compensationText,
  localEvidence,
  validateEvidence,
  extractEvidence,
} from "../src/lib/evidence";
const ready = () => {
  const s = seed();
  upload(s, ORIGINAL_HASH, "issuer-original.pdf", s.offer.reference);
  return s;
};
test("actual fixture hashes match issuer bytes; repeat converges", () => {
  for (const name of ["issuer-original.pdf", "candidate-copy.pdf"] as const)
    assert.equal(
      fixtureBytes(name).equals(readFileSync("fixtures/" + name)),
      true,
    );
  const expected = JSON.parse(readFileSync("fixtures/expected.json", "utf8"));
  for (const f of expected.files)
    assert.equal(
      createHash("sha256")
        .update(readFileSync("fixtures/" + f.file))
        .digest("hex"),
      f.sha256,
    );
  const s = ready();
  const second = upload(
    s,
    ORIGINAL_HASH,
    "issuer-original.pdf",
    s.offer.reference,
  );
  assert.equal(second.id, s.submissions[0].id);
  assert.equal(s.submissions.length, 1);
  assert.equal(second.verification, "Verified");
});
test("wrong candidate, unknown reference, inactive issuer, unapproved HR, expired offer stay pending", () => {
  for (const change of [
    (s: ReturnType<typeof seed>) => (s.offer.candidateId = "other"),
    (s: ReturnType<typeof seed>) => (s.offer.reference = "another"),
    (s: ReturnType<typeof seed>) => (s.organizations[0].approved = false),
    (s: ReturnType<typeof seed>) => (s.memberships[0].approved = false),
    (s: ReturnType<typeof seed>) =>
      (s.offer.validUntil = new Date(0).toISOString()),
  ]) {
    const s = seed();
    change(s);
    assert.equal(
      upload(s, ORIGINAL_HASH, "issuer-original.pdf", "OT-DEMO-1042")
        .verification,
      "Pending Verification",
    );
    assert.ok(!JSON.stringify(s.submissions[0]).includes("other"));
  }
});
test("consent scopes recipient, fields, expiry; revoked fresh reads are empty", () => {
  const s = ready();
  s.role = "recruiter";
  assert.deepEqual(disclosure(s), { status: "Consent required" });
  requestAccess(s, s.requestCode);
  s.role = "candidate";
  const g = grant(s, "recruiter", ["ctc"], 60);
  s.role = "recruiter";
  assert.deepEqual(disclosure(s), {
    status: "Consent active",
    ctc: { amount: 1200000, currency: "INR", period: "year" },
  });
  s.role = "other-recruiter";
  assert.deepEqual(disclosure(s), { status: "Consent required" });
  s.role = "candidate";
  revoke(s, g.id);
  s.role = "recruiter";
  assert.deepEqual(disclosure(s), { status: "Consent required" });
  s.role = "candidate";
  const g2 = grant(s, "recruiter", ["ctc"], 60);
  g2.expires = new Date(0).toISOString();
  s.role = "recruiter";
  assert.deepEqual(disclosure(s), { status: "Consent required" });
});
test("existence-only and authorized no-current do not leak compensation", () => {
  const s = ready();
  s.role = "recruiter";
  requestAccess(s, s.requestCode);
  s.role = "candidate";
  grant(s, "recruiter", ["existence"], 60);
  s.role = "recruiter";
  assert.deepEqual(disclosure(s), {
    status: "Consent active",
    currentOffer: true,
  });
  s.offer.validUntil = new Date(0).toISOString();
  assert.deepEqual(disclosure(s), { status: "No current offer" });
  s.role = "other-recruiter";
  assert.deepEqual(disclosure(s), { status: "Consent required" });
});
test("recruiter/candidate cannot moderate or transition arbitrarily", () => {
  const s = ready();
  assert.throws(() => decide(s, "no", "Confirmed", "A detailed reason"));
  assert.throws(() => lifecycle(s, "Joined"));
  s.role = "recruiter";
  assert.throws(() => grant(s, "recruiter", ["ctc"], 60));
  assert.throws(() =>
    upload(s, ORIGINAL_HASH, "issuer-original.pdf", "OT-DEMO-1042"),
  );
  assert.equal("offer" in view(s), false);
});
test("changed bytes keep first Verified record; fraud needs reason/evidence; appeal retains history", () => {
  const s = ready();
  const sub = upload(s, CHANGED_HASH, "candidate-copy.pdf", s.offer.reference);
  assert.equal(sub.verification, "Pending Verification");
  assert.equal(s.offer.ctc, 1200000);
  assert.equal(s.submissions[0].verification, "Verified");
  s.role = "reviewer";
  assert.throws(() => report(s, sub.id, ""));
  const c = report(
    s,
    sub.id,
    "Actual private evidence for human investigation.",
  );
  assert.equal(c.status, "Investigating");
  assert.throws(() => decide(s, c.id, "Confirmed", ""));
  decide(
    s,
    c.id,
    "Confirmed",
    "Reviewed actual source evidence and recorded reason.",
  );
  s.role = "candidate";
  appeal(s, c.id, "Re-saving the genuine PDF caused changed bytes.");
  s.role = "reviewer";
  decide(
    s,
    c.id,
    "Overturned",
    "The issuer confirmed re-saving; lift restriction.",
  );
  assert.equal(c.status, "Overturned");
  assert.equal(c.history.length, 3);
  const v = view(s);
  assert.ok("restricted" in v);
  assert.equal(v.restricted, false);
});
test("PDF parser reads actual uploaded compensation lines, strips identifiers", async () => {
  for (const [file, expected] of [
    ["issuer-original.pdf", 1200000],
    ["candidate-copy.pdf", 1800000],
  ] as const) {
    const text = await compensationText(readFileSync("fixtures/" + file));
    assert.ok(!text.includes("Asha"));
    assert.ok(!text.includes("OT-DEMO"));
    assert.equal(localEvidence(text).ctc, expected);
  }
});
test("model failure is honest manual review and quote validation rejects hallucination", async () => {
  const text = await compensationText(
    readFileSync("fixtures/candidate-copy.pdf"),
  );
  const originalKey = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  const e = await extractEvidence(text);
  if (originalKey) process.env.OPENAI_API_KEY = originalKey;
  assert.equal(e.source, "Local text • manual review");
  assert.equal(e.ctc, 1800000);
  const unknown = { amount: null, currency: null, period: null, quote: null };
  const term = {
    amount: 1800000,
    currency: "INR",
    period: "year",
    quote: "Total cost to company (CTC) INR 1,800,000",
  };
  assert.equal(
    validateEvidence({ ctc: term, fixed: unknown, variable: unknown }, text)
      .ctc,
    1800000,
  );
  assert.throws(() =>
    validateEvidence(
      { ctc: { ...term, amount: 9000000 }, fixed: unknown, variable: unknown },
      text,
    ),
  );
  assert.throws(() =>
    validateEvidence(
      {
        ctc: { ...term, quote: "invented INR 1,800,000" },
        fixed: unknown,
        variable: unknown,
      },
      text,
    ),
  );
});
test("analytics exposes groups of five, no individuals or small groups", () => {
  const a = analytics();
  assert.equal(a.length, 1);
  assert.equal(a[0].sampleSize, 5);
  assert.equal(a[0].median, 1200000);
  assert.equal(JSON.stringify(a).includes("candidate"), false);
});
