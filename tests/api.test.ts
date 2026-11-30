import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const base = process.env.TEST_URL || "http://localhost:3000";
class Client {
  cookie = "";
  async action(body: object) {
    const r = await fetch(base + "/api/demo", {
      method: "POST",
      headers: {
        Origin: base,
        "Content-Type": "application/json",
        Cookie: this.cookie,
      },
      body: JSON.stringify(body),
    });
    const c = r.headers.get("set-cookie");
    if (c) this.cookie = c.split(";")[0];
    return { status: r.status, body: await r.json(), headers: r.headers };
  }
  async get() {
    const r = await fetch(base + "/api/demo", {
      headers: { Cookie: this.cookie },
    });
    return { status: r.status, body: await r.json() };
  }
  async upload(file = "issuer-original.pdf") {
    const form = new FormData();
    form.set("reference", "OT-DEMO-1042");
    form.set(
      "file",
      new File([readFileSync("fixtures/" + file)], file, {
        type: "application/pdf",
      }),
    );
    const r = await fetch(base + "/api/demo", {
      method: "POST",
      headers: { Origin: base, Cookie: this.cookie },
      body: form,
    });
    return { status: r.status, body: await r.json() };
  }
}
test("real HTTP persistence, concurrent retries, consent/revoke and visitor isolation", async () => {
  const a = new Client(),
    b = new Client();
  assert.equal((await a.get()).status, 403);
  const start = await a.action({ action: "start" });
  assert.equal(start.status, 200);
  const second = await b.action({ action: "start" });
  assert.notEqual(start.body.scenarioId, second.body.scenarioId);
  assert.notEqual(start.body.requestCode, second.body.requestCode);
  const receipts = await Promise.all(
    Array.from({ length: 6 }, () => a.upload()),
  );
  assert.ok(receipts.every((r) => r.status === 200));
  assert.equal(new Set(receipts.map((r) => r.body.receipt.id)).size, 1);
  assert.equal((await a.get()).body.submissions.length, 1);
  assert.equal((await b.get()).body.submissions.length, 0);
  const documentUrl = base + "/api/document/" + receipts[0].body.receipt.id;
  assert.equal(
    (await fetch(documentUrl, { headers: { Cookie: b.cookie } })).status,
    403,
  );
  const download = await fetch(documentUrl, { headers: { Cookie: a.cookie } });
  assert.equal(download.status, 200);
  assert.equal(
    Buffer.from(await download.arrayBuffer()).equals(
      readFileSync("fixtures/issuer-original.pdf"),
    ),
    true,
  );

  await a.action({ action: "role", role: "recruiter" });
  assert.deepEqual((await a.action({ action: "disclosure" })).body, {
    status: "Consent required",
  });
  assert.equal("offer" in (await a.get()).body, false);
  assert.equal(
    (await fetch(documentUrl, { headers: { Cookie: a.cookie } })).status,
    403,
  );
  await a.action({ action: "request", code: start.body.requestCode });
  await a.action({ action: "role", role: "candidate" });
  const g = await a.action({
    action: "grant",
    recipient: "recruiter",
    fields: ["ctc"],
    minutes: 60,
  });
  assert.equal(g.status, 200);
  await a.action({ action: "role", role: "recruiter" });
  const allowed = await a.action({ action: "disclosure" });
  assert.deepEqual(allowed.body, {
    status: "Consent active",
    ctc: { amount: 1200000, currency: "INR", period: "year" },
  });
  assert.match(allowed.headers.get("cache-control")!, /no-store/);
  assert.equal(
    (
      await a.action({
        action: "decide",
        id: g.body.id,
        decision: "Confirmed",
        reason: "No permission for this operation.",
      })
    ).status,
    403,
  );
  await a.action({ action: "role", role: "other-recruiter" });
  assert.deepEqual((await a.action({ action: "disclosure" })).body, {
    status: "Consent required",
  });
  await a.action({ action: "role", role: "candidate" });
  await a.action({ action: "revoke", id: g.body.id });
  await a.action({ action: "role", role: "recruiter" });
  assert.deepEqual((await a.action({ action: "disclosure" })).body, {
    status: "Consent required",
  });
  await a.action({ action: "role", role: "candidate" });
  const changed = await a.upload("candidate-copy.pdf");
  assert.equal(changed.body.receipt.verification, "Pending Verification");
  await a.action({ action: "role", role: "reviewer" });
  const e = await a.action({ action: "extract", id: changed.body.receipt.id });
  assert.equal(e.body.evidence.ctc, 1800000);
  assert.equal(e.body.evidence.ctc - (await a.get()).body.offer.ctc, 600000);
  assert.equal((await a.get()).body.offer.ctc, 1200000);
  assert.equal((await b.get()).body.submissions.length, 0);
  assert.equal(
    (await b.action({ action: "revoke", id: g.body.id })).status,
    403,
  );
  const c = await a.action({
    action: "report",
    id: changed.body.receipt.id,
    evidence: "Private source evidence for investigation.",
    subjectType: "candidate",
    subject: "asha",
  });
  assert.equal(c.body.status, "Investigating");
  await a.action({
    action: "decide",
    id: c.body.id,
    decision: "Confirmed",
    reason: "Reviewed the attached evidence with issuer.",
  });
  await a.action({ action: "role", role: "candidate" });
  assert.equal((await a.get()).body.restricted, true);
  await a.action({
    action: "appeal",
    id: c.body.id,
    reason: "Please recheck the original and re-saved bytes.",
  });
  await a.action({ action: "role", role: "reviewer" });
  await a.action({
    action: "decide",
    id: c.body.id,
    decision: "Overturned",
    reason: "Issuer explanation supports lifting restriction.",
  });
  assert.equal((await a.get()).body.restricted, false);
  await a.action({ action: "restart" });
  assert.equal((await a.get()).body.submissions.length, 0);
  assert.equal((await b.get()).body.scenarioId, second.body.scenarioId);
});
test("real HTTP rejects CSRF, role forgery, arbitrary upload and private product", async () => {
  const c = new Client();
  await c.action({ action: "start" });
  const forged = await fetch(base + "/api/demo", {
    method: "POST",
    headers: {
      Origin: "https://attacker.invalid",
      "Content-Type": "application/json",
      Cookie: c.cookie,
    },
    body: '{"action":"restart"}',
  });
  assert.equal(forged.status, 403);
  assert.equal(
    (await c.action({ action: "role", role: "superadmin" })).status,
    400,
  );
  assert.equal(
    (await fetch(base + "/api/private", { headers: { Cookie: c.cookie } }))
      .status,
    503,
  );
  const form = new FormData();
  form.set("reference", "OT-DEMO-1042");
  form.set(
    "file",
    new File(["%PDF-1.4 real document"], "real.pdf", {
      type: "application/pdf",
    }),
  );
  const r = await fetch(base + "/api/demo", {
    method: "POST",
    headers: { Origin: base, Cookie: c.cookie },
    body: form,
  });
  assert.equal(r.status, 403);
});
test("real auth stays closed without production config and ignores public demo persona", async () => {
  const c = new Client();
  await c.action({ action: "start" });
  await c.action({ action: "role", role: "reviewer" });
  const session = await fetch(base + "/api/auth", {
    headers: { Cookie: c.cookie },
  });
  assert.equal(session.status, 503);
  assert.deepEqual(await session.json(), { enabled: false, user: null });
  const login = await fetch(base + "/api/auth", {
    method: "POST",
    headers: {
      Origin: base,
      "Content-Type": "application/json",
      Cookie: c.cookie,
    },
    body: JSON.stringify({
      action: "signin",
      email: "fictional@example.invalid",
      password: "test-only-password",
    }),
  });
  assert.equal(login.status, 503);
  const csrf = await fetch(base + "/api/auth", {
    method: "POST",
    headers: {
      Origin: "https://attacker.invalid",
      "Content-Type": "application/json",
    },
    body: '{"action":"signout"}',
  });
  assert.equal(csrf.status, 403);
});

test("real HTTP supports HR offer issuance, org approval, multi-subject appeals and notifications", async () => {
  const c = new Client();
  await c.action({ action: "start" });
  // Candidate cannot issue offer or approve org
  await c.action({ action: "role", role: "issuer" });
  const pendingOrg = await c.action({
    action: "requestOrg",
    name: "Nova Labs",
    domain: "novalabs.example",
    evidenceNote: "Domain TXT verification token and registry record.",
  });
  assert.equal(pendingOrg.status, 200);
  // Issuer cannot approve own org
  assert.equal(
    (
      await c.action({
        action: "reviewOrg",
        orgId: pendingOrg.body.id,
        approve: true,
        reason: "Self-approval attempt must be rejected.",
      })
    ).status,
    403,
  );
  // Reviewer approves org
  await c.action({ action: "role", role: "reviewer" });
  const approved = await c.action({
    action: "reviewOrg",
    orgId: pendingOrg.body.id,
    approve: true,
    reason: "Confirmed DNS TXT ownership and corporate registry.",
  });
  assert.equal(approved.status, 200);
  assert.equal(approved.body.approved, true);

  // Issuer issues new offer for approved org
  await c.action({ action: "role", role: "issuer" });
  const issued = await c.action({
    action: "issueOffer",
    issuerId: pendingOrg.body.id,
    reference: "OT-NOVA-3001",
    role: "Platform Engineer",
    ctc: 1500000,
    fixed: 1300000,
    variable: 200000,
  });
  assert.equal(issued.status, 200);
  assert.equal(issued.body.reference, "OT-NOVA-3001");

  // Candidate verifies original PDF against OT-NOVA-3001 and marks notifications read
  await c.action({ action: "role", role: "candidate" });
  assert.ok((await c.get()).body.unreadNotifications >= 1);
  await c.action({ action: "readNotifications" });
  assert.equal((await c.get()).body.unreadNotifications, 0);

  const form = new FormData();
  form.set("reference", "OT-NOVA-3001");
  form.set(
    "file",
    new File(
      [readFileSync("fixtures/issuer-original.pdf")],
      "issuer-original.pdf",
      {
        type: "application/pdf",
      },
    ),
  );
  const verifyNew = await fetch(base + "/api/demo", {
    method: "POST",
    headers: { Origin: base, Cookie: c.cookie },
    body: form,
  });
  assert.equal(verifyNew.status, 200);
  // The bundled fixture PDF is not OT-NOVA-3001's letter (a new offer
  // binds to its own letter digest), so it cannot auto-verify: it goes to
  // human review instead of wrongly inheriting the fixture's match.
  assert.equal(
    (await verifyNew.json()).receipt.verification,
    "Pending Verification",
  );

  // Recruiter fraud report -> confirmed -> restricted -> recruiter appeals -> overturned
  const recReport = await c.action({
    action: "report",
    id: null,
    evidence: "Recruiter misrepresented verified salary components in writing.",
    subjectType: "recruiter",
    subject: "recruiter",
  });
  assert.equal(recReport.status, 200);
  await c.action({ action: "role", role: "reviewer" });
  await c.action({
    action: "decide",
    id: recReport.body.id,
    decision: "Confirmed",
    reason: "Written communication confirms misleading claim.",
  });
  await c.action({ action: "role", role: "recruiter" });
  assert.equal((await c.action({ action: "disclosure" })).status, 403);
  await c.action({
    action: "appeal",
    id: recReport.body.id,
    reason: "Clarified email thread and corrected candidate record.",
  });
  await c.action({ action: "role", role: "reviewer" });
  await c.action({
    action: "decide",
    id: recReport.body.id,
    decision: "Overturned",
    reason: "Verified correction; restriction lifted.",
  });
  await c.action({ action: "role", role: "recruiter" });
  assert.equal((await c.action({ action: "disclosure" })).status, 200);

  const pageRes = await fetch(base + "/");
  assert.equal(pageRes.status, 200);
  assert.equal(pageRes.headers.get("x-frame-options"), "DENY");
  assert.equal(pageRes.headers.get("x-content-type-options"), "nosniff");
  assert.equal(
    pageRes.headers.get("cross-origin-opener-policy"),
    "same-origin",
  );
  assert.match(
    pageRes.headers.get("content-security-policy") || "",
    /default-src 'self'/,
  );
  assert.match(
    pageRes.headers.get("content-security-policy") || "",
    /frame-ancestors 'none'/,
  );

  // Zero-PII public verification endpoint + advisory scanner
  const pubPending = await fetch(base + "/api/verify?reference=OT-DEMO-1042", {
    headers: { Cookie: c.cookie },
  });
  assert.equal(pubPending.status, 200);
  const pendingBody = await pubPending.json();
  assert.equal(pendingBody.found, true);
  assert.equal(pendingBody.verified, false);
  assert.equal(pendingBody.signatureValid, true);
  assert.equal(pendingBody.auditChainValid, true);

  const pubVerify = await fetch(base + "/api/verify?reference=OT-NOVA-3001", {
    headers: { Cookie: c.cookie },
  });
  assert.equal(pubVerify.status, 200);
  const pubBody = await pubVerify.json();
  assert.equal(pubBody.found, true);
  // The fixture upload did not verify OT-NOVA-3001 (it is not that
  // offer's letter), so the offer is Pending Verification until reviewed.
  assert.equal(pubBody.verified, false);
  assert.equal(pubBody.signatureValid, true);
  assert.equal(pubBody.auditChainValid, true);
  assert.equal("ctc" in pubBody, false);

  const scanRes = await fetch(base + "/api/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: "Pay security deposit within 24 hours.",
      senderEmail: "hr@gmail.com",
    }),
  });
  assert.equal(scanRes.status, 200);
  const scanJson = await scanRes.json();
  assert.ok(scanJson.signals.length >= 1);
});
