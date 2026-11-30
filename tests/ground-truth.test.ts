import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compareOfferToGroundTruth,
  compareSubmissionToGroundTruth,
} from "../src/lib/ground-truth";
import type { IssuedOffer, Organization } from "../src/lib/types";

const neem: Organization = {
  id: "neem",
  name: "Neem Labs",
  domain: "neemlabs.example",
  approved: true,
  approvedBy: "demo-admin",
};

const apex: Organization = {
  id: "apex",
  name: "Apex Systems",
  domain: "apexsystems.example",
  approved: false,
  approvedBy: "",
};

function offer(overrides: Partial<IssuedOffer> = {}): IssuedOffer {
  return {
    id: "o1",
    reference: "OT-DEMO-1042",
    candidateId: "asha",
    issuerId: "neem",
    role: "Software Engineer",
    ctc: 1200000,
    fixed: 1000000,
    variable: 200000,
    digest: "a".repeat(64),
    validUntil: new Date(Date.now() + 90 * 86400000).toISOString(),
    lifecycle: "Offered",
    ...overrides,
  };
}

test("Ground truth: seed offer with no siblings reports no baseline, not a match", () => {
  const result = compareOfferToGroundTruth(offer(), neem, []);
  assert.equal(result.orgFound, true);
  assert.equal(result.orgApproved, true);
  assert.equal(result.roleMatch, null);
  assert.equal(result.ctcBaseline, null);
  assert.equal(result.verdict, "no-baseline");
  assert.ok(result.signals.some((s) => s.includes("no CTC baseline")));
});

test("Ground truth: offer inside the company's role range matches", () => {
  const siblings = [
    offer({ id: "o2", ctc: 1100000 }),
    offer({ id: "o3", ctc: 1300000 }),
  ];
  const result = compareOfferToGroundTruth(offer(), neem, siblings);
  assert.equal(result.roleMatch, true);
  // The baseline exposes a count only — never the exact salaries of the
  // stored sibling offers.
  assert.deepEqual(result.ctcBaseline, { count: 2 });
  assert.equal(result.ctcMatch, true);
  assert.equal(result.verdict, "match");
  assert.ok(!JSON.stringify(result).includes("1100000"));
  assert.ok(!JSON.stringify(result).includes("1300000"));
  assert.ok(!result.signals.some((s) => s.includes("₹")));
});

test("Ground truth: offer outside the company's role range mismatches", () => {
  const siblings = [
    offer({ id: "o2", ctc: 1100000 }),
    offer({ id: "o3", ctc: 1300000 }),
  ];
  const result = compareOfferToGroundTruth(
    offer({ ctc: 1800000 }),
    neem,
    siblings,
  );
  assert.equal(result.ctcMatch, false);
  assert.equal(result.verdict, "mismatch");
  assert.ok(result.signals.some((s) => s.includes("outside the company's")));
});

test("Ground truth: unapproved organization mismatches even with a baseline", () => {
  const siblings = [offer({ id: "o2", issuerId: "apex" })];
  const result = compareOfferToGroundTruth(
    offer({ issuerId: "apex" }),
    apex,
    siblings,
  );
  assert.equal(result.orgApproved, false);
  assert.equal(result.verdict, "mismatch");
});

test("Ground truth: missing organization record mismatches", () => {
  const result = compareOfferToGroundTruth(offer(), undefined, []);
  assert.equal(result.orgFound, false);
  assert.equal(result.verdict, "mismatch");
});

test("Ground truth: submission with matching digest, role and CTC matches", () => {
  const issued = offer();
  const result = compareSubmissionToGroundTruth(
    {
      reference: "OT-DEMO-1042",
      digest: "a".repeat(64),
      ctc: 1200000,
      role: "Software Engineer",
    },
    issued,
    neem,
  );
  assert.equal(result.referenceMatch, true);
  assert.equal(result.digestMatch, true);
  assert.equal(result.roleMatch, true);
  assert.equal(result.ctcMatch, true);
  assert.equal(result.verdict, "match");
});

test("Ground truth: submission with a changed digest and CTC mismatches", () => {
  const issued = offer();
  const result = compareSubmissionToGroundTruth(
    {
      reference: "OT-DEMO-1042",
      digest: "b".repeat(64),
      ctc: 1800000,
      role: "Software Engineer",
    },
    issued,
    neem,
  );
  assert.equal(result.referenceMatch, true);
  assert.equal(result.digestMatch, false);
  assert.equal(result.ctcMatch, false);
  assert.equal(result.verdict, "mismatch");
});

test("Ground truth: submission reference not in company records mismatches", () => {
  const result = compareSubmissionToGroundTruth(
    { reference: "OT-FAKE-9999", digest: "c".repeat(64) },
    undefined,
    neem,
  );
  assert.equal(result.referenceMatch, false);
  assert.equal(result.verdict, "mismatch");
  assert.ok(result.signals.some((s) => s.includes("was not found")));
});

test("Ground truth: a wrong CTC guess must not reveal the issued CTC", () => {
  const issued = offer();
  const result = compareSubmissionToGroundTruth(
    {
      reference: "OT-DEMO-1042",
      digest: "a".repeat(64),
      ctc: 900000,
      role: "Software Engineer",
    },
    issued,
    neem,
  );
  assert.equal(result.ctcMatch, false);
  assert.equal(result.verdict, "mismatch");
  // The mismatch signal must not carry either figure: the response is a
  // public oracle otherwise (guess until the signal confirms the amount).
  const rendered = JSON.stringify(result);
  assert.ok(!rendered.includes("900000"));
  assert.ok(!rendered.includes("1200000"));
  assert.ok(!result.signals.some((s) => s.includes("₹")));
  assert.ok(
    result.signals.some((s) =>
      s.includes("CTC differs from the issued record"),
    ),
  );
});
