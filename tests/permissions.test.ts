import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PERMISSIONS,
  ROLE_PERMISSIONS,
  can,
  requirePermission,
  rolePermissions,
  type Permission,
} from "../src/lib/auth/permissions";
import {
  Denied,
  appeal,
  decide,
  disclosure,
  grant,
  issueOffer,
  lifecycle,
  recordDnsCheck,
  report,
  requestAccess,
  requestOrg,
  reviewOrg,
  reviewSubmission,
  revoke,
  seed,
  upload,
  ORIGINAL_HASH,
  type Role,
} from "../src/lib/domain";

const ALL_ROLES: Role[] = [
  "candidate",
  "recruiter",
  "other-recruiter",
  "issuer",
  "reviewer",
  "student",
];

test("permissions: matrix covers every role and every permission is granted to at least one role", () => {
  for (const role of ALL_ROLES) {
    assert.ok(
      Array.isArray(ROLE_PERMISSIONS[role]),
      `missing matrix entry for ${role}`,
    );
  }
  assert.equal(PERMISSIONS.length, 20);
  for (const p of PERMISSIONS) {
    assert.ok(
      ALL_ROLES.some((r) => can(r, p)),
      `permission ${p} is granted to no role`,
    );
  }
  // No duplicates inside any role's list, and rolePermissions returns a
  // copy: mutating the returned array must not change the matrix.
  for (const role of ALL_ROLES) {
    const list = rolePermissions(role);
    assert.equal(new Set(list).size, list.length);
    list.push("offer.issue");
    assert.equal(
      rolePermissions(role).includes("offer.issue"),
      can(role, "offer.issue"),
      `mutating the copy leaked into the matrix for ${role}`,
    );
  }
});

test("permissions: candidate holds own-document and consent powers, not issuance", () => {
  assert.equal(can("candidate", "offer.upload"), true);
  assert.equal(can("candidate", "consent.grant"), true);
  assert.equal(can("candidate", "consent.revoke"), true);
  assert.equal(can("candidate", "offer.lifecycle"), true);
  assert.equal(can("candidate", "document.read"), true);
  assert.equal(can("candidate", "offer.issue"), false);
  assert.equal(can("candidate", "submission.review"), false);
  assert.equal(can("candidate", "case.decide"), false);
  assert.equal(can("candidate", "org.review"), false);
});

test("permissions: issuer issues and reviews own org, reviewer decides and approves orgs", () => {
  assert.equal(can("issuer", "offer.issue"), true);
  assert.equal(can("issuer", "submission.review"), true);
  assert.equal(can("issuer", "org.request"), true);
  assert.equal(can("issuer", "org.dnsCheck"), true);
  assert.equal(can("issuer", "consent.grant"), false);
  assert.equal(can("issuer", "case.decide"), false);
  assert.equal(can("issuer", "org.review"), false);
  assert.equal(can("reviewer", "case.decide"), true);
  assert.equal(can("reviewer", "org.review"), true);
  assert.equal(can("reviewer", "submission.extract"), true);
  assert.equal(can("reviewer", "offer.issue"), false);
  assert.equal(can("reviewer", "consent.grant"), false);
});

test("permissions: recruiters request and read consent only; placement view is read-only", () => {
  assert.equal(can("recruiter", "consent.request"), true);
  assert.equal(can("recruiter", "consent.read"), true);
  assert.equal(can("recruiter", "document.read"), false);
  assert.equal(can("recruiter", "offer.upload"), false);
  assert.equal(can("recruiter", "case.decide"), false);
  assert.equal(can("other-recruiter", "consent.request"), true);
  assert.equal(can("other-recruiter", "document.read"), false);
  // student is the placement-coordinator view: analytics only.
  assert.equal(can("student", "analytics.read"), true);
  assert.equal(can("student", "verify.public"), true);
  assert.equal(can("student", "offer.upload"), false);
  assert.equal(can("student", "case.report"), false);
  assert.equal(can("student", "audit.read"), false);
  // The public verify lookup is open to every role.
  for (const role of ALL_ROLES) {
    assert.equal(can(role, "verify.public"), true);
  }
});

test("permissions: requirePermission denies with Denied for every denied combination", () => {
  const denied: [Role, Permission][] = [
    ["candidate", "offer.issue"],
    ["candidate", "case.decide"],
    ["recruiter", "document.read"],
    ["recruiter", "offer.upload"],
    ["issuer", "consent.grant"],
    ["issuer", "org.review"],
    ["reviewer", "offer.issue"],
    ["reviewer", "consent.revoke"],
    ["student", "offer.upload"],
    ["student", "case.report"],
    ["student", "org.review"],
    ["other-recruiter", "document.read"],
    ["other-recruiter", "submission.review"],
  ];
  for (const [role, permission] of denied) {
    const s = seed();
    s.role = role;
    assert.throws(
      () => requirePermission(s, permission),
      Denied,
      `${role} should not hold ${permission}`,
    );
  }
  // And allows every granted combination without throwing.
  for (const role of ALL_ROLES) {
    for (const permission of ROLE_PERMISSIONS[role]) {
      const s = seed();
      s.role = role;
      requirePermission(s, permission);
    }
  }
});

test("permissions: domain mutations enforce the matrix (wiring regression)", () => {
  const longReason = "Reviewed with recorded reason for this decision.";
  // Candidate cannot issue or review; issuer cannot grant consent.
  const s = seed();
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
  s.role = "issuer";
  assert.throws(() => grant(s, "recruiter", ["ctc"], 60), Denied);
  assert.throws(() => disclosure(s), Denied);
  // Recruiter cannot upload, review, or decide.
  s.role = "recruiter";
  assert.throws(
    () => upload(s, ORIGINAL_HASH, "issuer-original.pdf", "OT-DEMO-1042"),
    Denied,
  );
  assert.throws(() => reviewSubmission(s, "nope", "Rejected", longReason));
  assert.throws(() => decide(s, "nope", "Confirmed", longReason));
  assert.throws(() => requestOrg(s, "New Co", "newco.example", longReason));
  // Reviewer cannot issue, grant, or appeal.
  s.role = "reviewer";
  assert.throws(
    () =>
      issueOffer(s, {
        reference: "OT-X-2",
        role: "Analyst",
        ctc: 1000000,
        fixed: 900000,
        variable: 100000,
      }),
    Denied,
  );
  assert.throws(() => grant(s, "recruiter", ["ctc"], 60), Denied);
  // Placement view (student) cannot report, appeal, or record a DNS check.
  s.role = "student";
  assert.throws(
    () => report(s, null, "Placement view filing a report here."),
    Denied,
  );
  assert.throws(
    () =>
      recordDnsCheck(s, "neem", {
        domain: "neemlabs.example",
        checked: true,
        txtRecords: [],
        markerFound: false,
        error: null,
        checkedAt: new Date().toISOString(),
      }),
    Denied,
  );
  // Lifecycle is permission-gated: a recruiter cannot move it at all.
  s.role = "recruiter";
  assert.throws(() => lifecycle(s, "Accepted"), Denied);
  // Requesting access is recruiter-only.
  s.role = "candidate";
  assert.throws(() => requestAccess(s, s.requestCode), Denied);
  s.role = "recruiter";
  const res = requestAccess(s, s.requestCode);
  assert.equal(res.status, "Request received. Consent required.");
  // Org review is reviewer-only.
  s.role = "issuer";
  assert.throws(() => reviewOrg(s, "apex", true, longReason), Denied);
  s.role = "reviewer";
  const org = reviewOrg(s, "apex", true, longReason);
  assert.equal(org.approved, true);
  // Revoke is candidate-only.
  s.role = "recruiter";
  assert.throws(() => revoke(s, "nope"), Denied);
  // Appeal is open to the affected subject roles but not the reviewer:
  // report as candidate, confirm as reviewer, then the reviewer may not
  // appeal their own confirmed decision.
  const t = seed();
  const filed = report(t, null, "Candidate submitted forged documents.");
  t.role = "reviewer";
  decide(t, filed.id, "Confirmed", "Verified misleading communication.");
  assert.throws(
    () => appeal(t, filed.id, "Reviewer appealing their own decision."),
    Denied,
  );
  t.role = "candidate";
  const appealed = appeal(
    t,
    filed.id,
    "Account was compromised; 2FA reset and confirmed.",
  );
  assert.equal(appealed.status, "Appealed");
});
