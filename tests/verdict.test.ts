import { test } from "node:test";
import assert from "node:assert/strict";
import { determineVerdict, type VerdictInput } from "../src/lib/verdict";
import type { GroundTruthResult } from "../src/lib/ground-truth";
import { makeSignal } from "../src/lib/scam-rules";

function groundTruth(
  overrides: Partial<GroundTruthResult> = {},
): GroundTruthResult {
  return {
    orgFound: true,
    orgApproved: true,
    referenceMatch: true,
    digestMatch: true,
    roleMatch: true,
    ctcMatch: true,
    ctcBaseline: { min: 1100000, max: 1300000, count: 2 },
    signals: [],
    verdict: "match",
    ...overrides,
  };
}

const cleanCtc = { sumMatches: true, wordsMatch: true };

test("verdict: matching record plus consistent figures is VERIFIED", () => {
  const result = determineVerdict({
    ctcMath: cleanCtc,
    signals: [],
    groundTruth: groundTruth(),
  });
  assert.equal(result.verdict, "VERIFIED");
  assert.equal(result.advisoryOnly, true);
  assert.ok(result.reasons.length >= 1);
  assert.ok(result.reasons.some((r) => r.includes("match the issued record")));
});

test("verdict: ground-truth mismatch is MISMATCH even with clean figures", () => {
  const result = determineVerdict({
    ctcMath: cleanCtc,
    signals: [],
    groundTruth: groundTruth({
      verdict: "mismatch",
      ctcMatch: false,
      roleMatch: true,
    }),
  });
  assert.equal(result.verdict, "MISMATCH");
  assert.ok(result.reasons.some((r) => r.includes("CTC differs")));
});

test("verdict: a changed digest alone is MISMATCH", () => {
  const result = determineVerdict({
    ctcMath: cleanCtc,
    signals: [],
    groundTruth: groundTruth({ digestMatch: false, verdict: "mismatch" }),
  });
  assert.equal(result.verdict, "MISMATCH");
  assert.ok(result.reasons.some((r) => r.includes("digest differs")));
});

test("verdict: fixed + variable not adding up to CTC is MISMATCH", () => {
  const result = determineVerdict({
    ctcMath: { sumMatches: false, wordsMatch: null },
    signals: [],
    groundTruth: groundTruth(),
  });
  assert.equal(result.verdict, "MISMATCH");
  assert.ok(result.reasons.some((r) => r.includes("does not add up")));
});

test("verdict: words-vs-numbers disagreement is MISMATCH", () => {
  const result = determineVerdict({
    ctcMath: { sumMatches: true, wordsMatch: false },
    signals: [],
    groundTruth: groundTruth(),
  });
  assert.equal(result.verdict, "MISMATCH");
  assert.ok(result.reasons.some((r) => r.includes("words does not match")));
});

test("verdict: a high-severity scam signal is SUSPICIOUS, not VERIFIED", () => {
  const result = determineVerdict({
    ctcMath: cleanCtc,
    signals: [
      makeSignal(
        "UPFRONT_FEE_DEMAND",
        "high",
        "Document text references an upfront deposit or fee request.",
      ),
    ],
    groundTruth: groundTruth(),
  });
  assert.equal(result.verdict, "SUSPICIOUS");
  assert.ok(
    result.reasons.some(
      (r) => r.includes("UPFRONT_FEE_DEMAND") || r.includes("upfront"),
    ),
  );
});

test("verdict: two medium signals together are SUSPICIOUS", () => {
  const result = determineVerdict({
    ctcMath: cleanCtc,
    signals: [
      makeSignal(
        "URGENCY_PRESSURE",
        "medium",
        "High-pressure acceptance deadline language detected.",
      ),
      makeSignal(
        "UNREALISTIC_COMPENSATION",
        "medium",
        "Compensation exceeds 3x the verified cohort median.",
      ),
    ],
    groundTruth: groundTruth(),
  });
  assert.equal(result.verdict, "SUSPICIOUS");
});

test("verdict: one medium signal alone blocks VERIFIED but is not SUSPICIOUS", () => {
  const result = determineVerdict({
    ctcMath: cleanCtc,
    signals: [
      makeSignal(
        "URGENCY_PRESSURE",
        "medium",
        "High-pressure acceptance deadline language detected.",
      ),
    ],
    groundTruth: groundTruth(),
  });
  assert.equal(result.verdict, "UNVERIFIABLE");
  assert.ok(
    result.reasons.some(
      (r) => r.includes("URGENCY_PRESSURE") || r.includes("High-pressure"),
    ),
  );
});

test("verdict: active PDF content or a near-duplicate is SUSPICIOUS", () => {
  const active = determineVerdict({
    ctcMath: cleanCtc,
    signals: [],
    groundTruth: groundTruth(),
    forensics: { hasActiveContent: true },
  });
  assert.equal(active.verdict, "SUSPICIOUS");
  const dup = determineVerdict({
    ctcMath: cleanCtc,
    signals: [],
    groundTruth: groundTruth(),
    forensics: { nearDuplicate: true },
  });
  assert.equal(dup.verdict, "SUSPICIOUS");
});

test("verdict: no baseline is UNVERIFIABLE, never a match", () => {
  const result = determineVerdict({
    ctcMath: { sumMatches: null, wordsMatch: null },
    signals: [],
    groundTruth: groundTruth({
      verdict: "no-baseline",
      referenceMatch: null,
      roleMatch: null,
      ctcMatch: null,
      ctcBaseline: null,
    }),
  });
  assert.equal(result.verdict, "UNVERIFIABLE");
  assert.ok(result.reasons.some((r) => r.includes("No earlier offer")));
});

test("verdict: partial ground truth is UNVERIFIABLE", () => {
  const result = determineVerdict({
    ctcMath: cleanCtc,
    signals: [],
    groundTruth: groundTruth({ verdict: "partial", ctcMatch: null }),
  });
  assert.equal(result.verdict, "UNVERIFIABLE");
  assert.ok(result.reasons.some((r) => r.includes("Only some fields")));
});

test("verdict: no reference at all is UNVERIFIABLE with a clear reason", () => {
  const result = determineVerdict({
    ctcMath: { sumMatches: true, wordsMatch: null },
    signals: [],
    groundTruth: null,
  });
  assert.equal(result.verdict, "UNVERIFIABLE");
  assert.ok(result.reasons.some((r) => r.includes("No issued record")));
});

test("verdict: missing DNS marker and failed OCR cap an otherwise matching record at UNVERIFIABLE", () => {
  const noMarker = determineVerdict({
    ctcMath: cleanCtc,
    signals: [],
    groundTruth: groundTruth(),
    dns: { checked: true, markerFound: false },
  });
  assert.equal(noMarker.verdict, "UNVERIFIABLE");
  assert.ok(
    noMarker.reasons.some((r) => r.includes("no verification TXT marker")),
  );

  const ocrOff = determineVerdict({
    ctcMath: cleanCtc,
    signals: [],
    groundTruth: groundTruth(),
    ocr: { status: "not-configured" },
  });
  assert.equal(ocrOff.verdict, "UNVERIFIABLE");
  assert.ok(ocrOff.reasons.some((r) => r.includes("OCR is not configured")));

  // A present marker and used OCR do not block VERIFIED.
  const bothOk = determineVerdict({
    ctcMath: cleanCtc,
    signals: [],
    groundTruth: groundTruth(),
    dns: { checked: true, markerFound: true },
    ocr: { status: "used" },
  });
  assert.equal(bothOk.verdict, "VERIFIED");
});

test("verdict: a failed DNS lookup is honest, not a mismatch", () => {
  const result = determineVerdict({
    ctcMath: cleanCtc,
    signals: [],
    groundTruth: groundTruth(),
    dns: { checked: false, markerFound: false },
  });
  assert.equal(result.verdict, "UNVERIFIABLE");
  assert.ok(result.reasons.some((r) => r.includes("did not complete")));
});

test("verdict: MISMATCH outranks SUSPICIOUS, and the engine is deterministic", () => {
  const input: VerdictInput = {
    ctcMath: cleanCtc,
    signals: [
      makeSignal(
        "FREE_WEBMAIL_SENDER",
        "high",
        "Recruiter email uses consumer webmail rather than a corporate domain.",
      ),
    ],
    groundTruth: groundTruth({ verdict: "mismatch", ctcMatch: false }),
  };
  const first = determineVerdict(input);
  const second = determineVerdict(input);
  assert.equal(first.verdict, "MISMATCH");
  assert.deepEqual(first, second);
  assert.ok(first.reasons.length >= 1);
});
