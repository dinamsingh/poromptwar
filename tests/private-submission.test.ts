import { test } from "node:test";
import assert from "node:assert/strict";
import {
  resolveSubmissionVerification,
  type MatchedOffer,
} from "../src/lib/private-submission";

function matched(overrides: Partial<MatchedOffer> = {}): MatchedOffer {
  return {
    id: "offer-1",
    original_sha256: "a".repeat(64),
    verification: "Verified",
    valid_until: new Date(Date.now() + 90 * 86400000).toISOString(),
    lifecycle: "Offered",
    issuer_id: "org-1",
    ...overrides,
  };
}

test("private upload: exact match to a current verified offer verifies", () => {
  const decision = resolveSubmissionVerification(matched(), "a".repeat(64));
  assert.equal(decision.verification, "Verified");
});

test("private upload: digest mismatch goes to human review", () => {
  const decision = resolveSubmissionVerification(matched(), "b".repeat(64));
  assert.equal(decision.verification, "Pending Verification");
  assert.ok(decision.reason.includes("Human review"));
});

test("private upload: no issued offer for the reference goes to human review", () => {
  const decision = resolveSubmissionVerification(null, "a".repeat(64));
  assert.equal(decision.verification, "Pending Verification");
});

test("private upload: unverified, expired, or withdrawn offers never auto-verify", () => {
  assert.equal(
    resolveSubmissionVerification(
      matched({ verification: "Pending Verification" }),
      "a".repeat(64),
    ).verification,
    "Pending Verification",
  );
  assert.equal(
    resolveSubmissionVerification(
      matched({ valid_until: new Date(Date.now() - 1000).toISOString() }),
      "a".repeat(64),
    ).verification,
    "Pending Verification",
  );
  assert.equal(
    resolveSubmissionVerification(
      matched({ lifecycle: "Withdrawn" }),
      "a".repeat(64),
    ).verification,
    "Pending Verification",
  );
  assert.equal(
    resolveSubmissionVerification(
      matched({ lifecycle: "Declined" }),
      "a".repeat(64),
    ).verification,
    "Pending Verification",
  );
});

import { createHash } from "node:crypto";
import { savePrivateSubmission } from "../src/lib/private-submission";
import { privateClientDouble } from "./helpers-private-client";

const bytes = Buffer.from("%PDF-fictional-private-upload");
const input = {
  userId: "candidate-1",
  reference: " ot-private-123 ",
  digest: createHash("sha256").update(bytes).digest("hex"),
  bytes,
  evidence: { source: "Local text • manual review" },
};

test("private persistence: normalized retry returns one durable receipt without a second object", async () => {
  const d = privateClientDouble();
  const first = await savePrivateSubmission(d.client, d.client, input);
  const second = await savePrivateSubmission(d.client, d.client, input);
  assert.deepEqual(first, second);
  assert.equal(d.uploaded.length, 1);
  assert.equal(d.audits(), 1);
  assert.equal(d.row()?.reference, "OT-PRIVATE-123");
  assert.equal(d.row()?.candidate_id, input.userId);
});

test("private persistence: concurrent inserts share the winning receipt and discard only the losing object", async () => {
  const d = privateClientDouble({ race: true });
  const [a, b] = await Promise.all([
    savePrivateSubmission(d.client, d.client, input),
    savePrivateSubmission(d.client, d.client, input),
  ]);
  assert.deepEqual(a, b);
  assert.equal(d.uploaded.length, 2);
  assert.equal(d.removed.length, 1);
  assert.ok(d.uploaded.includes(d.removed[0]));
  assert.notEqual(d.removed[0], a.storagePath);
  assert.equal(d.audits(), 1);
});

test("private persistence: database constraint failure cleans its own new object; lookup outage stores nothing", async () => {
  const d = privateClientDouble({ insertError: "23514" });
  await assert.rejects(
    savePrivateSubmission(d.client, d.client, input),
    /could not be recorded/,
  );
  assert.deepEqual(d.removed, d.uploaded);
  const unavailable = privateClientDouble({ lookupError: true });
  await assert.rejects(
    savePrivateSubmission(unavailable.client, unavailable.client, input),
    /lookup is unavailable/,
  );
  assert.equal(unavailable.uploaded.length, 0);
});

test("private persistence: lost insert response recovers the committed receipt without deleting its PDF", async () => {
  const d = privateClientDouble({ uncertainCommit: true });
  const receipt = await savePrivateSubmission(d.client, d.client, input);
  assert.equal(receipt.submissionId, "receipt-1");
  assert.equal(receipt.storagePath, d.row()?.private_path);
  assert.equal(d.removed.length, 0);
});

test("private persistence: non-candidates and mismatched digest never reach object storage", async () => {
  for (const role of [
    "recruiter",
    "issuer",
    "reviewer",
    "coordinator",
    "unknown",
  ]) {
    const d = privateClientDouble({ role });
    await assert.rejects(
      savePrivateSubmission(d.client, d.client, input),
      /Only a candidate/,
    );
    assert.equal(d.uploaded.length, 0);
  }
  const d = privateClientDouble();
  await assert.rejects(
    savePrivateSubmission(d.client, d.client, {
      ...input,
      digest: "b".repeat(64),
    }),
    /does not match/,
  );
  assert.equal(d.uploaded.length, 0);
});
