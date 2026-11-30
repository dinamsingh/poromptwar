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
  computeMedian,
  issueOffer,
  offerLetterDigest,
  requestOrg,
  reviewOrg,
  markNotificationsRead,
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
  const originalKey = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  try {
    const e = await extractEvidence(text);
    assert.equal(e.source, "Local text • manual review");
    assert.equal(e.ctc, 1800000);
  } finally {
    if (originalKey !== undefined) process.env.GROQ_API_KEY = originalKey;
  }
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
test("analytics exposes groups of five, fixes even-group median, and hides individuals", () => {
  const a = analytics();
  assert.equal(a.length, 1);
  assert.equal(a[0].sampleSize, 5);
  assert.equal(a[0].median, 1200000);
  assert.equal(JSON.stringify(a).includes("candidate"), false);

  assert.equal(computeMedian([1000000, 1200000, 1400000, 1800000]), 1300000);
  const evenCohort = analytics([
    {
      candidate: "a1",
      company: "Apex Systems",
      role: "Analyst",
      ctc: 1000000,
      verified: true,
    },
    {
      candidate: "a2",
      company: "Apex Systems",
      role: "Analyst",
      ctc: 1100000,
      verified: true,
    },
    {
      candidate: "a3",
      company: "Apex Systems",
      role: "Analyst",
      ctc: 1200000,
      verified: true,
    },
    {
      candidate: "a4",
      company: "Apex Systems",
      role: "Analyst",
      ctc: 1400000,
      verified: true,
    },
    {
      candidate: "a5",
      company: "Apex Systems",
      role: "Analyst",
      ctc: 1600000,
      verified: true,
    },
    {
      candidate: "a6",
      company: "Apex Systems",
      role: "Analyst",
      ctc: 1900000,
      verified: true,
    },
  ]);
  assert.equal(evenCohort.length, 1);
  assert.equal(evenCohort[0].sampleSize, 6);
  assert.equal(evenCohort[0].median, 1300000);
});

test("HR issues new offer, org verification gates issuance, and candidate verifies against it", () => {
  const s = seed();
  assert.throws(() =>
    issueOffer(s, {
      reference: "OT-DEMO-2099",
      role: "Backend Engineer",
      ctc: 1500000,
      fixed: 1300000,
      variable: 200000,
    }),
  );
  s.role = "issuer";
  // Unapproved org cannot issue
  assert.throws(() =>
    issueOffer(s, {
      issuerId: "apex",
      reference: "OT-APEX-3001",
      role: "Analyst",
      ctc: 1000000,
      fixed: 900000,
      variable: 100000,
    }),
  );
  // Duplicate reference rejected
  assert.throws(() =>
    issueOffer(s, {
      reference: "OT-DEMO-1042",
      role: "Duplicate",
      ctc: 1200000,
      fixed: 1000000,
      variable: 200000,
    }),
  );
  // Request new org and approve via reviewer
  const newOrg = requestOrg(
    s,
    "Beacon Tech",
    "beacontech.example",
    "Corporate domain DNS TXT record and incorporation proof.",
  );
  assert.equal(newOrg.approved, false);
  s.role = "reviewer";
  reviewOrg(
    s,
    newOrg.id,
    true,
    "Verified domain TXT record and corporate filing.",
  );
  s.role = "issuer";
  const issued = issueOffer(s, {
    issuerId: newOrg.id,
    reference: "OT-BEACON-2099",
    role: "Backend Engineer",
    ctc: 1500000,
    fixed: 1300000,
    variable: 200000,
  });
  assert.equal(issued.reference, "OT-BEACON-2099");
  s.role = "candidate";
  // The new offer binds to its own letter digest, not the fixture hash:
  // uploading a document whose digest is the letter digest verifies.
  const sub = upload(
    s,
    offerLetterDigest(issued, "Beacon Tech"),
    "issuer-original.pdf",
    "OT-BEACON-2099",
  );
  assert.equal(sub.verification, "Verified");
  // The bundled fixture PDF is NOT this offer's letter, so it cannot
  // verify the new offer: it goes to human review instead.
  const fixtureSub = upload(
    s,
    ORIGINAL_HASH,
    "issuer-original.pdf",
    "OT-BEACON-2099",
  );
  assert.equal(fixtureSub.verification, "Pending Verification");
  // Cannot grant consent for unverified OT-DEMO-1042 using OT-BEACON-2099 receipt
  s.role = "recruiter";
  requestAccess(s, s.requestCode);
  s.role = "candidate";
  assert.throws(() => grant(s, "recruiter", ["ctc"], 60, s.offer.id));
  const g = grant(s, "recruiter", ["ctc"], 60, issued.id);
  s.role = "recruiter";
  assert.deepEqual(disclosure(s, issued.id), {
    status: "Consent active",
    ctc: { amount: 1500000, currency: "INR", period: "year" },
  });
  assert.ok(g.id);
});

test("newly issued offers bind to their own letter digest, never the fixture hash", () => {
  const s = seed();
  s.role = "issuer";
  const first = issueOffer(s, {
    reference: "OT-NEW-1",
    role: "Backend Engineer",
    ctc: 1500000,
    fixed: 1300000,
    variable: 200000,
  });
  const second = issueOffer(s, {
    reference: "OT-NEW-2",
    role: "Backend Engineer",
    ctc: 1600000,
    fixed: 1400000,
    variable: 200000,
  });
  assert.notEqual(first.digest, ORIGINAL_HASH);
  assert.notEqual(second.digest, ORIGINAL_HASH);
  assert.notEqual(first.digest, second.digest);
  // The digest re-derives from the stored record alone.
  assert.equal(first.digest, offerLetterDigest(first, "Neem Labs"));
  assert.equal(second.digest, offerLetterDigest(second, "Neem Labs"));
  // A supplied digest must be a real SHA-256; an issuer who already has
  // the letter PDF supplies that file's hash instead.
  assert.throws(() =>
    issueOffer(s, {
      reference: "OT-NEW-3",
      role: "Analyst",
      ctc: 1000000,
      fixed: 900000,
      variable: 100000,
      digest: "not-a-sha256",
    }),
  );
  const withPdf = issueOffer(s, {
    reference: "OT-NEW-4",
    role: "Analyst",
    ctc: 1000000,
    fixed: 900000,
    variable: 100000,
    digest: "f".repeat(64),
  });
  assert.equal(withPdf.digest, "f".repeat(64));
});

test("verification status remains independent of Declined/Withdrawn lifecycle", () => {
  const s = ready();
  lifecycle(s, "Declined");
  const declinedView = view(s) as {
    offer: { verification: string; lifecycle: string };
  };
  assert.equal(declinedView.offer.lifecycle, "Declined");
  assert.equal(declinedView.offer.verification, "Verified");

  const s2 = ready();
  s2.role = "issuer";
  lifecycle(s2, "Withdrawn");
  const withdrawnView = view(s2) as {
    offer: { verification: string; lifecycle: string };
  };
  assert.equal(withdrawnView.offer.lifecycle, "Withdrawn");
  assert.equal(withdrawnView.offer.verification, "Verified");
});

test("recruiter and company fraud decisions enforce restrictions and support appeals", () => {
  const s = ready();
  // Candidate reports recruiter using interaction evidence (no PDF id)
  const recCase = report(
    s,
    null,
    "Recruiter demanded an advance deposit via unofficial email.",
    "recruiter",
    "recruiter",
  );
  s.role = "reviewer";
  decide(
    s,
    recCase.id,
    "Confirmed",
    "Verified misleading advance-fee communication.",
  );
  s.role = "recruiter";
  assert.throws(() => requestAccess(s, s.requestCode));
  assert.throws(() => disclosure(s));
  assert.equal((view(s) as { restricted: boolean }).restricted, true);
  appeal(
    s,
    recCase.id,
    "Account was compromised; 2FA reset and confirmed by admin.",
  );
  s.role = "reviewer";
  decide(
    s,
    recCase.id,
    "Overturned",
    "Verified account recovery and lifted restriction.",
  );
  s.role = "recruiter";
  assert.equal((view(s) as { restricted: boolean }).restricted, false);
  requestAccess(s, s.requestCode);

  // Recruiter cannot access candidate document IDs when reporting, but can report company via interaction evidence
  assert.throws(() =>
    report(
      s,
      s.submissions[0].id,
      "Trying to reference private submission.",
      "company",
      "neem",
    ),
  );
  const compCase = report(
    s,
    null,
    "Company issued contradictory compensation band in written terms.",
    "company",
    "neem",
  );
  s.role = "reviewer";
  decide(
    s,
    compCase.id,
    "Confirmed",
    "Confirmed contradictory written terms on audit.",
  );
  s.role = "issuer";
  assert.equal((view(s) as { restricted: boolean }).restricted, true);
  assert.throws(() =>
    issueOffer(s, {
      reference: "OT-BLOCKED-1",
      role: "Blocked",
      ctc: 1000000,
      fixed: 800000,
      variable: 200000,
    }),
  );
  appeal(
    s,
    compCase.id,
    "Corrected clerical template and updated signed records.",
  );
  s.role = "reviewer";
  decide(
    s,
    compCase.id,
    "Overturned",
    "Updated template verified; lifting company restriction.",
  );
  s.role = "issuer";
  assert.equal((view(s) as { restricted: boolean }).restricted, false);
});

test("transparency dashboard, notifications, and ambiguous mixed-period evidence rejection", () => {
  const s = ready();
  const candView = view(s) as {
    analytics?: unknown[];
    comparison?: { deltaFromMedian: number | null }[];
    unreadNotifications?: number;
  };
  assert.equal(candView.analytics?.length, 1);
  assert.equal(candView.comparison?.length, 1);
  assert.equal(candView.comparison?.[0].deltaFromMedian, 0);
  assert.ok((candView.unreadNotifications || 0) >= 1);
  markNotificationsRead(s);
  assert.equal(
    (view(s) as { unreadNotifications?: number }).unreadNotifications,
    0,
  );

  s.role = "reviewer";
  const revView = view(s) as { analytics?: unknown[] };
  assert.equal(revView.analytics?.length, 1);

  const mixedText =
    "All amounts in INR.\nAnnual fixed pay INR 1,200,000\nMonthly stipend INR 50,000\nTotal cost to company (CTC) INR 1,800,000";
  assert.throws(() =>
    validateEvidence(
      {
        ctc: {
          amount: 1800000,
          currency: "INR",
          period: "year",
          quote: "Total cost to company (CTC) INR 1,800,000",
        },
        fixed: { amount: null, currency: null, period: null, quote: null },
        variable: { amount: null, currency: null, period: null, quote: null },
      },
      mixedText,
    ),
  );
});
