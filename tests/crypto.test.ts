import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canonicalJson,
  signOfferRecord,
  verifyOfferSignature,
} from "../src/lib/crypto";

function offer() {
  return {
    reference: "OT-TEST-1",
    candidateId: "asha",
    issuerId: "neem",
    role: "Software Engineer",
    ctc: 1200000,
    fixed: 1000000,
    variable: 200000,
    digest: "a".repeat(64),
    validUntil: new Date(Date.now() + 90 * 86400000).toISOString(),
  };
}

test("HMAC offer signature verifies on a round-trip", () => {
  const base = offer();
  const { signature, keyMode } = signOfferRecord(base);
  assert.match(signature, /^[a-f0-9]{64}$/);
  assert.ok(keyMode === "configured" || keyMode === "ephemeral-demo");
  assert.equal(verifyOfferSignature({ ...base, signature }), true);
});

test("HMAC verification fails when any signed field changes", () => {
  const base = offer();
  const { signature } = signOfferRecord(base);
  assert.equal(
    verifyOfferSignature({ ...base, ctc: 1800000, signature }),
    false,
  );
  assert.equal(
    verifyOfferSignature({ ...base, reference: "OT-TEST-2", signature }),
    false,
  );
  assert.equal(
    verifyOfferSignature({ ...base, digest: "b".repeat(64), signature }),
    false,
  );
});

test("HMAC verification fails on a tampered signature", () => {
  const base = offer();
  const { signature } = signOfferRecord(base);
  const flipped = (signature[0] === "a" ? "b" : "a") + signature.slice(1);
  assert.equal(verifyOfferSignature({ ...base, signature: flipped }), false);
});

test("HMAC verification rejects malformed signatures", () => {
  const base = offer();
  assert.equal(verifyOfferSignature({ ...base, signature: "xyz" }), false);
  assert.equal(
    verifyOfferSignature({ ...base, signature: "a".repeat(63) }),
    false,
  );
  assert.equal(
    verifyOfferSignature({ ...base, signature: "g".repeat(64) }),
    false,
  );
  assert.equal(verifyOfferSignature(base), false);
});

test("canonical JSON sorts keys recursively and drops undefined", () => {
  assert.equal(
    canonicalJson({ b: 1, a: { d: 4, c: 3 }, e: undefined }),
    '{"a":{"c":3,"d":4},"b":1}',
  );
  assert.equal(canonicalJson([3, { b: 1, a: 2 }]), '[3,{"a":2,"b":1}]');
  assert.equal(canonicalJson(null), "null");
});

test("HMAC key mode is configured with a 32+ char secret", () => {
  const previous = process.env.OFFER_SIGNING_SECRET;
  try {
    process.env.OFFER_SIGNING_SECRET = "x".repeat(32);
    const { keyMode } = signOfferRecord(offer());
    assert.equal(keyMode, "configured");
  } finally {
    if (previous === undefined) delete process.env.OFFER_SIGNING_SECRET;
    else process.env.OFFER_SIGNING_SECRET = previous;
  }
});

test("HMAC key mode falls back to ephemeral-demo without a valid secret", () => {
  const previous = process.env.OFFER_SIGNING_SECRET;
  try {
    delete process.env.OFFER_SIGNING_SECRET;
    assert.equal(signOfferRecord(offer()).keyMode, "ephemeral-demo");
    process.env.OFFER_SIGNING_SECRET = "too-short";
    assert.equal(signOfferRecord(offer()).keyMode, "ephemeral-demo");
  } finally {
    if (previous === undefined) delete process.env.OFFER_SIGNING_SECRET;
    else process.env.OFFER_SIGNING_SECRET = previous;
  }
});
