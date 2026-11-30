import { test } from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  upload,
  publicVerifyOffer,
  ORIGINAL_HASH,
  CHANGED_HASH,
} from "../src/lib/domain";

/** State where the demo offer is genuinely Verified (fixture PDF uploaded). */
function verifiedState() {
  const s = seed();
  upload(s, ORIGINAL_HASH, "issuer-original.pdf", "OT-DEMO-1042");
  assert.equal(
    publicVerifyOffer(s, { reference: "OT-DEMO-1042" }).verified,
    true,
  );
  return s;
}

test("public verify: valid reference + wrong digest is Not Found, never Verified", () => {
  const s = verifiedState();
  const result = publicVerifyOffer(s, {
    reference: "OT-DEMO-1042",
    digest: "0".repeat(64),
  });
  assert.equal(result.found, false);
  assert.equal(result.verified, false);
  assert.equal(result.verificationStatus, "Not Found");
});

test("public verify: wrong reference + valid digest is Not Found", () => {
  const s = verifiedState();
  const result = publicVerifyOffer(s, {
    reference: "OT-FAKE-9999",
    digest: ORIGINAL_HASH,
  });
  assert.equal(result.found, false);
  assert.equal(result.verified, false);
  assert.equal(result.verificationStatus, "Not Found");
});

test("public verify: both identifiers correct verifies; either alone verifies", () => {
  const s = verifiedState();
  const both = publicVerifyOffer(s, {
    reference: "OT-DEMO-1042",
    digest: ORIGINAL_HASH,
  });
  assert.equal(both.found, true);
  assert.equal(both.verified, true);
  assert.equal(both.verificationStatus, "Verified");

  const byDigest = publicVerifyOffer(s, { digest: ORIGINAL_HASH });
  assert.equal(byDigest.found, true);
  assert.equal(byDigest.verified, true);

  const byReference = publicVerifyOffer(s, { reference: "OT-DEMO-1042" });
  assert.equal(byReference.found, true);
  assert.equal(byReference.verified, true);
});

test("public verify: a digest belonging to a different document does not verify the reference", () => {
  const s = verifiedState();
  // CHANGED_HASH is the real digest of the altered candidate copy: a
  // genuine SHA-256 of a different document, not a random string.
  const result = publicVerifyOffer(s, {
    reference: "OT-DEMO-1042",
    digest: CHANGED_HASH,
  });
  assert.equal(result.found, false);
  assert.equal(result.verified, false);
});
