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
