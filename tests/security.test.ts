import { test } from "node:test";
import assert from "node:assert/strict";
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
  issueOffer,
  offerLetterDigest,
  requestOrg,
  reviewOrg,
  reviewSubmission,
  markNotificationsRead,
  verifyAuditChain,
  Denied,
  ORIGINAL_HASH,
} from "../src/lib/domain";
import { GET as healthGET } from "../src/app/api/health/route";

const ready = () => {
  const s = seed();
  upload(s, ORIGINAL_HASH, "issuer-original.pdf", s.offer.reference);
  return s;
};
const longReason = "Reviewed with recorded reason for this decision.";

test("security: role self-assignment is forbidden — personas cannot claim another role", () => {
  const s = seed();
  // Candidate cannot issue offers, review submissions, or decide cases.
  assert.throws(
    () =>
      issueOffer(s, {
        reference: "OT-X-1",
        role: "Analyst",
        ctc: 1000000,
        fixed: 900000,
        variable: 100000,
      }),
    Denied,
  );
  assert.throws(() => reviewSubmission(s, "nope", "Rejected", longReason));
  assert.throws(() => decide(s, "nope", "Confirmed", longReason));
  // Recruiter cannot grant consent or upload documents.
  s.role = "recruiter";
  assert.throws(() => grant(s, "recruiter", ["ctc"], 60));
  assert.throws(() =>
    upload(s, ORIGINAL_HASH, "issuer-original.pdf", "OT-DEMO-1042"),
  );
  // Reviewer cannot grant consent either.
  s.role = "reviewer";
  assert.throws(() => grant(s, "recruiter", ["ctc"], 60));
  // Issuer cannot read recruiter disclosures.
  s.role = "issuer";
  assert.throws(() => disclosure(s));
});

test("security: issuer reviews only their own org submissions; reviewer is unrestricted", () => {
  const s = ready();
  const neemSub = s.submissions[0];
  // Issuer (approved Neem membership) may review the Neem submission.
  s.role = "issuer";
  const reviewed = reviewSubmission(s, neemSub.id, "Rejected", longReason);
  assert.equal(reviewed.verification, "Rejected");
  // Craft an Apex offer + submission: the demo issuer has no APPROVED Apex
  // membership, so reviewing it must be denied.
  const apexOffer = {
    ...s.offer,
    id: "apex-offer-1",
    reference: "OT-APEX-1",
    issuerId: "apex",
  };
  s.offers!.push(apexOffer);
  s.submissions.push({
    id: "apex-sub-1",
    candidateId: "asha",
    reference: "OT-APEX-1",
    digest: ORIGINAL_HASH,
    file: "issuer-original.pdf",
    verification: "Pending Verification",
    reason: "Seeded for ownership test.",
    created: new Date().toISOString(),
  });
  assert.throws(
    () => reviewSubmission(s, "apex-sub-1", "Rejected", longReason),
    Denied,
  );
  // A reviewer may review any org's submission.
  s.role = "reviewer";
  const apexReviewed = reviewSubmission(
    s,
    "apex-sub-1",
    "Rejected",
    longReason,
  );
  assert.equal(apexReviewed.verification, "Rejected");
});

test("security: revoked and expired consent deny future reads", () => {
  const s = ready();
  s.role = "recruiter";
  requestAccess(s, s.requestCode);
  s.role = "candidate";
  const g = grant(s, "recruiter", ["ctc", "fixed"], 60);
  s.role = "recruiter";
  assert.deepEqual(disclosure(s), {
    status: "Consent active",
    ctc: { amount: 1200000, currency: "INR", period: "year" },
    fixed: { amount: 1000000, currency: "INR", period: "year" },
  });
  s.role = "candidate";
  revoke(s, g.id);
  s.role = "recruiter";
  assert.deepEqual(disclosure(s), { status: "Consent required" });
  // Fresh grant that already expired denies reads too.
  s.role = "candidate";
  const g2 = grant(s, "recruiter", ["ctc"], 60);
  g2.expires = new Date(0).toISOString();
  s.role = "recruiter";
  assert.deepEqual(disclosure(s), { status: "Consent required" });
});

test("security: consent grants are bound to one offer id", () => {
  const s = seed();
  s.role = "issuer";
  const issued = issueOffer(s, {
    reference: "OT-BOUND-1",
    role: "Designer",
    ctc: 900000,
    fixed: 800000,
    variable: 100000,
  });
  s.role = "candidate";
  // Verify against the offer's own letter digest, not the fixture hash.
  upload(
    s,
    offerLetterDigest(issued, "Neem Labs"),
    "issuer-original.pdf",
    "OT-BOUND-1",
  );
  s.role = "recruiter";
  requestAccess(s, s.requestCode);
  s.role = "candidate";
  grant(s, "recruiter", ["ctc"], 60, issued.id);
  s.role = "recruiter";
  // Reading the default offer with the bound grant must not disclose it.
  assert.deepEqual(disclosure(s, s.offer.id), { status: "Consent required" });
  // Reading the bound offer discloses exactly the consented field.
  assert.deepEqual(disclosure(s, issued.id), {
    status: "Consent active",
    ctc: { amount: 900000, currency: "INR", period: "year" },
  });
});

test("security: restricted candidate cannot grant consent", () => {
  const s = ready();
  const c = report(s, null, "Candidate submitted forged documents.");
  s.role = "reviewer";
  decide(s, c.id, "Confirmed", "Evidence verified; restriction applies.");
  s.role = "candidate";
  assert.throws(() => grant(s, "recruiter", ["ctc"], 60), Denied);
});

test("security: duplicate org requests and invalid org review are rejected", () => {
  const s = seed();
  s.role = "issuer";
  const org = requestOrg(
    s,
    "Beacon Tech",
    "beacontech.example",
    "Corporate domain DNS TXT record and incorporation proof.",
  );
  // Same name or domain cannot be requested twice.
  assert.throws(() =>
    requestOrg(
      s,
      "Beacon Tech",
      "other.example",
      "Corporate domain DNS TXT record and incorporation proof.",
    ),
  );
  assert.throws(() =>
    requestOrg(
      s,
      "Other Name",
      "beacontech.example",
      "Corporate domain DNS TXT record and incorporation proof.",
    ),
  );
  // Short review reasons and unknown orgs are rejected.
  s.role = "reviewer";
  assert.throws(() => reviewOrg(s, org.id, true, "too short"));
  assert.throws(() =>
    reviewOrg(s, "missing-org", true, "A sufficiently long reason."),
  );
});

test("security: offer issuance validates amounts, validity and reference", () => {
  const s = seed();
  s.role = "issuer";
  // fixed + variable must equal CTC.
  assert.throws(() =>
    issueOffer(s, {
      reference: "OT-BAD-1",
      role: "Analyst",
      ctc: 1000000,
      fixed: 900000,
      variable: 200000,
    }),
  );
  // Validity outside 1–365 days is rejected.
  assert.throws(() =>
    issueOffer(s, {
      reference: "OT-BAD-2",
      role: "Analyst",
      ctc: 1000000,
      fixed: 900000,
      variable: 100000,
      validDays: 0,
    }),
  );
  assert.throws(() =>
    issueOffer(s, {
      reference: "OT-BAD-3",
      role: "Analyst",
      ctc: 1000000,
      fixed: 900000,
      variable: 100000,
      validDays: 366,
    }),
  );
  // Reference too short is rejected.
  assert.throws(() =>
    issueOffer(s, {
      reference: "AB",
      role: "Analyst",
      ctc: 1000000,
      fixed: 900000,
      variable: 100000,
    }),
  );
});

test("security: consent grants validate fields and expiry bounds", () => {
  const s = ready();
  s.role = "recruiter";
  requestAccess(s, s.requestCode);
  s.role = "candidate";
  assert.throws(() => grant(s, "recruiter", [], 60));
  assert.throws(() => grant(s, "recruiter", ["ctc"], 0));
  assert.throws(() => grant(s, "recruiter", ["ctc"], 10081));
  // Unknown field names are rejected.
  assert.throws(() => grant(s, "recruiter", ["salary" as never], 60));
});

test("security: wrong request codes create no access request", () => {
  const s = ready();
  s.role = "recruiter";
  const res = requestAccess(s, "WRONG-CODE");
  assert.equal(res.status, "Request received. Consent required.");
  assert.equal(s.requests.length, 0);
  s.role = "candidate";
  assert.throws(() => grant(s, "recruiter", ["ctc"], 60), Denied);
});

test("security: lifecycle transitions outside the allowed map are denied", () => {
  const s = ready();
  // Candidate cannot withdraw; issuer cannot accept.
  assert.throws(() => lifecycle(s, "Withdrawn"));
  s.role = "issuer";
  assert.throws(() => lifecycle(s, "Accepted"));
  // Reviewer has no lifecycle transitions at all.
  s.role = "reviewer";
  assert.throws(() => lifecycle(s, "Joined"));
  // Unknown offer id is denied.
  s.role = "candidate";
  assert.throws(() => lifecycle(s, "Accepted", "missing-offer"));
});

test("security: appeals are limited to the affected subject", () => {
  const s = ready();
  const recCase = report(
    s,
    null,
    "Recruiter demanded an advance deposit via email.",
    "recruiter",
    "recruiter",
  );
  s.role = "reviewer";
  decide(s, recCase.id, "Confirmed", "Verified misleading communication.");
  // The candidate cannot appeal someone else's case.
  s.role = "candidate";
  assert.throws(
    () => appeal(s, recCase.id, "Not my case but appealing anyway."),
    Denied,
  );
  // The other-recruiter persona cannot appeal the recruiter's case either.
  s.role = "other-recruiter";
  assert.throws(
    () => appeal(s, recCase.id, "Not my case but appealing anyway."),
    Denied,
  );
  // The affected recruiter can appeal.
  s.role = "recruiter";
  const appealed = appeal(
    s,
    recCase.id,
    "Account was compromised; 2FA reset and confirmed.",
  );
  assert.equal(appealed.status, "Appealed");
});

test("security: case decisions follow the allowed transition map", () => {
  const s = ready();
  const c = report(s, null, "Candidate submitted forged documents.");
  s.role = "reviewer";
  // Confirmed cannot go back to Dismissed.
  decide(s, c.id, "Confirmed", "Evidence verified; restriction applies.");
  assert.throws(() => decide(s, c.id, "Dismissed", longReason));
  // Appealed can only be Overturned or Upheld.
  s.role = "candidate";
  appeal(s, c.id, "Re-saving the genuine PDF caused changed bytes.");
  s.role = "reviewer";
  assert.throws(() => decide(s, c.id, "Dismissed", longReason));
  const done = decide(
    s,
    c.id,
    "Upheld",
    "Appeal reviewed; original decision stands.",
  );
  assert.equal(done.status, "Upheld");
  // A decided case accepts no further transition.
  assert.throws(() => decide(s, c.id, "Overturned", longReason));
});

test("security: notifications are per-role; marking read is scoped", () => {
  const s = ready();
  // Ready() notified the candidate once (Verified upload).
  const candUnread = (view(s) as { unreadNotifications: number })
    .unreadNotifications;
  assert.ok(candUnread >= 1);
  // Generate a recruiter notification via consent grant.
  s.role = "recruiter";
  requestAccess(s, s.requestCode);
  s.role = "candidate";
  grant(s, "recruiter", ["ctc"], 60);
  // Marking read as recruiter must not clear the candidate's unread items.
  s.role = "recruiter";
  assert.equal(
    (view(s) as { unreadNotifications: number }).unreadNotifications,
    1,
  );
  markNotificationsRead(s);
  assert.equal(
    (view(s) as { unreadNotifications: number }).unreadNotifications,
    0,
  );
  s.role = "candidate";
  // The recruiter's mark-read did not touch the candidate's items, which
  // include the upload notice plus the access-request notice.
  assert.equal(
    (view(s) as { unreadNotifications: number }).unreadNotifications,
    candUnread + 1,
  );
});

test("security: audit log is hash-chained and tampering is detected", () => {
  const s = ready();
  s.role = "recruiter";
  requestAccess(s, s.requestCode);
  s.role = "candidate";
  grant(s, "recruiter", ["ctc"], 60);
  assert.equal(verifyAuditChain(s), true);
  assert.ok(s.audit.length >= 3);
  // Every entry links to the previous hash.
  for (let i = 1; i < s.audit.length; i++) {
    assert.equal(s.audit[i].prevHash, s.audit[i - 1].hash);
  }
  // Tampering with one entry breaks verification.
  s.audit[0].action = "Forged action";
  assert.equal(verifyAuditChain(s), false);
  // Legacy entries without hashes are re-chained on load and verify again.
  const legacy = ready();
  for (const e of legacy.audit) {
    const r = e as unknown as Record<string, unknown>;
    delete r.hash;
    delete r.prevHash;
  }
  view(legacy);
  assert.equal(verifyAuditChain(legacy), true);
});

test("security: student view exposes analytics but no offer or grants", () => {
  const s = ready();
  s.role = "student";
  const v = view(s) as Record<string, unknown>;
  assert.ok(Array.isArray(v.analytics));
  assert.equal("offer" in v, false);
  assert.equal("grants" in v, false);
  assert.equal("requestCode" in v, false);
});

test("security: health endpoint reports AI as configured only for Groq", async () => {
  const savedGroq = process.env.GROQ_API_KEY;
  const savedOpenai = process.env.OPENAI_API_KEY;
  try {
    delete process.env.GROQ_API_KEY;
    process.env.OPENAI_API_KEY = "sk-test-openai-only";
    const onlyOpenai = await (await healthGET()).json();
    assert.equal(onlyOpenai.aiConfigured, false);
    delete process.env.OPENAI_API_KEY;
    const none = await (await healthGET()).json();
    assert.equal(none.aiConfigured, false);
    process.env.GROQ_API_KEY = "gsk_test";
    const groq = await (await healthGET()).json();
    assert.equal(groq.aiConfigured, true);
    assert.equal(groq.mode, "synthetic-only");
  } finally {
    if (savedGroq !== undefined) process.env.GROQ_API_KEY = savedGroq;
    else delete process.env.GROQ_API_KEY;
    if (savedOpenai !== undefined) process.env.OPENAI_API_KEY = savedOpenai;
    else delete process.env.OPENAI_API_KEY;
  }
});

test("security: recruiter report cannot reference candidate documents", () => {
  const s = ready();
  s.role = "recruiter";
  assert.throws(() =>
    report(
      s,
      s.submissions[0].id,
      "Trying to reference a private submission.",
      "company",
      "neem",
    ),
  );
  // The same recruiter may report a company from interaction evidence.
  const c = report(
    s,
    null,
    "Company issued contradictory compensation in writing.",
    "company",
    "neem",
  );
  assert.equal(c.status, "Investigating");
});

test("security: revoked grants stay revoked and cannot be reused", () => {
  const s = ready();
  s.role = "recruiter";
  requestAccess(s, s.requestCode);
  s.role = "candidate";
  const g = grant(s, "recruiter", ["ctc"], 60);
  revoke(s, g.id);
  // Revoking twice is still "Revoked" and still denies reads.
  const again = revoke(s, g.id);
  assert.equal(again.status, "Revoked");
  s.role = "recruiter";
  assert.deepEqual(disclosure(s), { status: "Consent required" });
});

test("security: org requests validate name, domain and evidence length", () => {
  const s = seed();
  s.role = "issuer";
  const note = "Corporate domain DNS TXT record and incorporation proof.";
  assert.throws(() => requestOrg(s, "A", "beacon.example", note));
  assert.throws(() => requestOrg(s, "Beacon Tech", "ab", note));
  assert.throws(() => requestOrg(s, "Beacon Tech", "beacon.example", "short"));
});

test("security: legacy states missing audit and notification arrays are repaired on load", () => {
  const s = ready();
  const raw = s as unknown as Record<string, unknown>;
  raw.audit = undefined;
  raw.notifications = undefined;
  const repaired = view(s) as { audit: unknown[]; notifications: unknown[] };
  assert.deepEqual(repaired.audit, []);
  assert.deepEqual(repaired.notifications, []);
  assert.equal(verifyAuditChain(s), true);
});

test("security: offer shows Rejected when every matching submission was rejected", () => {
  const s = ready();
  s.role = "reviewer";
  reviewSubmission(s, s.submissions[0].id, "Rejected", longReason);
  s.role = "candidate";
  const v = view(s) as { offer: { verification: string } };
  assert.equal(v.offer.verification, "Rejected");
});

test("security: issuance rejects non-integer and negative amounts", () => {
  const s = seed();
  s.role = "issuer";
  assert.throws(() =>
    issueOffer(s, {
      reference: "OT-BAD-4",
      role: "Analyst",
      ctc: 1000000.5,
      fixed: 900000,
      variable: 100000,
    }),
  );
  assert.throws(() =>
    issueOffer(s, {
      reference: "OT-BAD-5",
      role: "Analyst",
      ctc: 1000000,
      fixed: -1,
      variable: 1000001,
    }),
  );
});

test("security: reviewer cannot verify a submission for an expired offer", () => {
  const s = ready();
  s.offer.validUntil = new Date(0).toISOString();
  s.role = "reviewer";
  assert.throws(
    () => reviewSubmission(s, s.submissions[0].id, "Verified", longReason),
    Denied,
  );
});
